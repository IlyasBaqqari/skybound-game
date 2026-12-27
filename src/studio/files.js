import { emptyWorld, print, read, slug, write } from '../worlds/format/format.js'
import { starterCourse } from './starter-course.js'
import { registerWorld, setOrder, worlds } from '../worlds/registry.js'

export const fileKey = (id) => 'file:' + id
export const fileId = (level) => (String(level).startsWith('file:') ? level.slice(5) : null)
// Studio's own playground. It has a place of its own, apart from the real worlds.
export const testWorld = fileKey('test-world')

// World files on disk. Studio opens and saves them directly, and refuses to
// overwrite a file that changed since it was opened.
export function createFiles() {
  const seen = new Map()
  let orderText = '',
    presetText = ''
  async function refresh() {
    const response = await fetch('/__studio/worlds')
    if (!response.ok) throw Error('Could not read the world files')
    const { files, progression } = await response.json()
    return { files, progression }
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
  const files = {
    async open(id) {
      const text = (await refresh()).files[id]
      if (!text) throw Error('There is no world file called ' + id)
      const file = JSON.parse(text),
        draft = read(file)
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
      const base = slug(options.name) || 'world',
        { files: taken } = await refresh(),
        used = (id) => taken[id] || worlds.some((w) => w.id === id)
      let id = base
      for (let n = 2; used(id); n++) id = base + '-' + n
      const file = emptyWorld({ ...options, id })
      await files.save(read(options.starter ? starterCourse(file) : file))
      return fileKey(id)
    },
    async add(file) {
      if (worlds.some((w) => w.id === file.id))
        throw Error('There is already a world called ' + file.id)
      seen.delete(file.id)
      await files.save(read(file))
      return fileKey(file.id)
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
