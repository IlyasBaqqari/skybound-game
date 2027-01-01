import { codeOf } from '../worlds/format/code.js'
import { print, read, slug, write, writeMusic } from '../worlds/format/format.js'
import players from '../levels/players.json'
import music from '../worlds/music.json'
import { levelOf } from './level-sets.js'
import { added } from './music.js'
import { fromTemplate } from './templates/index.js'
import { dropWorld, registerWorld, setOrder, worlds } from '../worlds/registry.js'

export const fileKey = (id) => 'file:' + id
export const fileId = (level) => (String(level).startsWith('file:') ? level.slice(5) : null)
// Every world and level that hasn't been deleted since Studio opened.
export const liveWorlds = () => worlds.filter((w) => !w.gone)
// The name itself, or with (1), (2) and so on when it is taken.
export function freeName(base) {
  const taken = new Set(liveWorlds().map((w) => w.name.toLowerCase()))
  let name = base
  for (let n = 1; taken.has(name.toLowerCase()); n++) name = base + ' (' + n + ')'
  return name
}

// World files on disk. Studio opens and saves them directly, and refuses to
// overwrite a file that changed since it was opened.
async function sendSong(about, song) {
  if (song.size > 200 * 2 ** 20) throw Error('Choose a song under 200 MB')
  const response = await fetch('/__studio/track?' + new URLSearchParams(about), {
      method: 'POST',
      headers: { 'content-type': 'application/octet-stream' },
      body: song,
    }),
    text = await response.text()
  if (!response.ok) throw Error(text || 'Could not add the song')
  // The address changes with each mix, so the browser can't play an older one.
  added.set(about.id, ['/assets/music/' + about.id + '.mp3?mix=' + Date.now(), JSON.parse(text)])
}

export function createFiles() {
  const seen = new Map(),
    levels = new Map()
  let orderText = '',
    presetText = ''
  async function refresh() {
    const response = await fetch('/__studio/worlds')
    if (!response.ok) throw Error('Could not read the world files')
    return response.json()
  }
  async function send(name, body) {
    const response = await fetch('/__studio/' + name, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(body),
    })
    const text = await response.text()
    if (!response.ok)
      throw Object.assign(Error(text || 'Could not save'), { status: response.status })
    return text
  }
  async function freeId(name) {
    const base = slug(name) || 'world',
      { files: taken } = await refresh(),
      used = (id) => taken[id] || liveWorlds().some((w) => w.id === id)
    let id = base
    for (let n = 2; used(id); n++) id = base + '-' + n
    return id
  }
  // Where the text that Studio last saw for a scene is kept.
  const place = (scene) => {
    const level = levelOf(scene)
    return [typeof level === 'number' ? levels : seen, level]
  }
  const files = {
    // That text has to outlast a page load, or the next save couldn't tell whether the file has
    // changed since.
    lastSeen(scene) {
      const [texts, key] = place(scene)
      return texts.get(key) ?? null
    },
    remember(scene, text) {
      const [texts, key] = place(scene)
      texts.set(key, text)
    },
    async open(id) {
      const text = (await refresh()).files[id]
      if (!text) throw Error('There is no world file called ' + id)
      const file = JSON.parse(text),
        draft = read(file)
      // Say so now if its code is missing, before the open world is put away.
      codeOf(draft.world)
      seen.set(id, text)
      registerWorld(file)
      return draft
    },
    // Read the written file back first, so a broken one never reaches the disk.
    async save(draft) {
      const { id } = draft.world,
        text = print(write(draft)),
        file = JSON.parse(text)
      read(file)
      try {
        await send('worlds', { id, text, was: seen.get(id) ?? null })
      } catch (e) {
        // Saving again replaces the other version, now that you know about it.
        if (e.status === 409) {
          seen.set(id, (await refresh()).files[id] ?? null)
          throw Error(
            'The file was changed outside Studio. Reopen it to see that version, or save again to replace it',
            { cause: e },
          )
        }
        throw e
      }
      seen.set(id, text)
      registerWorld(file)
      return 'src/worlds/files/' + id + '.json'
    },
    text: (draft) => print(write(draft)),
    // Use the open draft in the game before it is saved.
    preview: (draft) => registerWorld(JSON.parse(print(write(draft)))),
    async create(options) {
      const id = await freeId(options.name)
      await files.save(fromTemplate(options.template, { ...options, id }))
      return fileKey(id)
    },
    // A copy of the file, or of the draft when the world is open.
    async duplicate(from, draft) {
      const file = draft ? write(draft) : JSON.parse((await refresh()).files[from]),
        name = freeName(file.name.replace(/ \(\d+\)$/, '').slice(0, 42)),
        id = await freeId(name)
      seen.delete(id)
      await files.save(read({ ...file, id, name }))
      return fileKey(id)
    },
    // Only the name changes. The file and its id stay, so nothing that points to it breaks.
    async rename(id, name) {
      const text = (await refresh()).files[id]
      if (seen.has(id) && seen.get(id) !== text)
        throw Error('The file was changed outside Studio. Reopen it first')
      const draft = await files.open(id)
      draft.world.name = name
      await files.save(draft)
    },
    // Gives back a way to undo it.
    async remove(id) {
      const text = (await refresh()).files[id]
      await send('remove', { id, was: text })
      seen.delete(id)
      dropWorld(id)
      return async () => {
        await send('worlds', { id, text, was: null })
        seen.set(id, text)
        registerWorld(JSON.parse(text))
      }
    },
    async add(file) {
      if (liveWorlds().some((w) => w.id === file.id))
        throw Error('There is already a world called ' + file.id)
      seen.delete(file.id)
      await files.save(read(file))
      return fileKey(file.id)
    },
    // An original has no file, so the game's list of music keeps its choice. `key` is from
    // `originalKey`.
    async saveMusic(key, draft) {
      const choice = JSON.stringify(writeMusic(draft))
      if (choice === JSON.stringify(music.originals[key] ?? {})) return
      await send('music', { key, choice: JSON.parse(choice) })
      music.originals[key] = JSON.parse(choice)
    },
    // Make a song one of the game's tracks. Gives back its id.
    async addTrack(title, song) {
      const base = slug(title) || 'track'
      let id = base
      for (let n = 2; Object.hasOwn(music.tracks, id); n++) id = base + '-' + n
      await sendSong({ id, title }, song)
      music.tracks[id] = { title }
      return id
    },
    // A new mix of a track, which keeps its name and everywhere it's used.
    replaceTrack: (id, song) => sendSong({ id }, song),
    async renameTrack(id, title) {
      await send('tracks', { id, title })
      music.tracks[id].title = title
    },
    async removeTrack(id) {
      await send('tracks', { id })
      delete music.tracks[id]
      added.delete(id)
    },
    // An original level's slots, badges and gear. Gives back whether they'd changed.
    async savePlayer(level, player) {
      if (JSON.stringify(player) === JSON.stringify(players[level])) return false
      await send('player', { level, player })
      players[level] = structuredClone(player)
      return true
    },
    // What Studio has changed in an original level, or null. It's in the game already.
    async openLevel(level) {
      const text = (await refresh()).levels[level] ?? null
      levels.set(level, text)
      return text
    },
    async saveLevel(level, text) {
      const was = levels.get(level) ?? null
      if (text === was) return
      try {
        await send('level', { level, text, was })
      } catch (e) {
        if (e.status === 409) {
          await files.openLevel(level)
          throw Error(
            'The level was changed outside Studio. Reopen it to see that version, or save again to replace it',
            { cause: e },
          )
        }
        throw e
      }
      levels.set(level, text)
    },
    async presets() {
      const response = await fetch('/__studio/presets')
      if (!response.ok) throw Error('Could not read the presets')
      presetText = await response.text()
      return JSON.parse(presetText)
    },
    async savePresets(value) {
      presetText = await send('presets', { value, was: presetText })
    },
    async order() {
      orderText = (await refresh()).progression
      return JSON.parse(orderText)
    },
    async saveOrder(value) {
      orderText = await send('progression', { value, was: orderText })
      setOrder(value)
    },
  }
  return files
}
