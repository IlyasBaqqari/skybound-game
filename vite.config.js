import { Buffer } from 'node:buffer'
import { mkdir, readdir, readFile, rm, unlink, writeFile } from 'node:fs/promises'
import { dirname } from 'node:path'
import { URL } from 'node:url'
import { format, resolveConfig } from 'prettier'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { studioLoading } from './src/studio/loading-screen.js'
import { prepareTrack } from './tools/sounds/track.js'

const editFiles = /\/src\/worlds\/edits\/(highland-park|saffron-rift|solara-isles)\.json$/
const worldFiles = /\/src\/worlds\/files\/([a-z0-9][a-z0-9-]*)\.json$/
const levelFiles = /\/src\/levels\/edits\/([1-9]\d?)\.json$/
const codeFiles = /\/src\/worlds\/code\/([a-z0-9][a-z0-9-]*)\.js$/
const orderFile = '/src/worlds/progression.json'
const trackFiles = /\/assets\/music\/([a-z0-9][a-z0-9-]*)\.(mp3|json)$/
const musicFile = '/src/worlds/music.json'
const playersFile = '/src/levels/players.json'
const presetFile = '/src/studio/presets.json'
const pretty = async (path, value) =>
  format(JSON.stringify(value), { ...(await resolveConfig(path)), filepath: path })

// One change to the files at a time, as some are read, changed and written back.
let last = Promise.resolve()
const inTurn = (job) => (last = last.catch(() => {}).then(job))

// What Studio can write, and nothing else. This exists only on the Studio
// server and accepts requests from the Studio page alone.
const writers = {
  async edits(root, { file, edits }) {
    const path = root + '/src/worlds/edits/' + file + '.json'
    if (!editFiles.test(path) || !Array.isArray(edits)) throw Error('Unknown world')
    await writeFile(path, await pretty(path, { edits }))
  },
  // The text Studio last saw comes back with each save. If the file has changed
  // since, someone else edited it, so their work is kept.
  async worlds(root, { id, text, was }) {
    const path = root + '/src/worlds/files/' + id + '.json'
    if (!worldFiles.test(path) || JSON.parse(text).id !== id) throw Error('Unknown world')
    await replace(path, text, was)
  },
  // Never one that players can reach.
  async remove(root, { id, was }) {
    const path = root + '/src/worlds/files/' + id + '.json'
    if (!worldFiles.test(path)) throw Error('Unknown world')
    const { worlds } = JSON.parse(await readFile(root + orderFile, 'utf8'))
    if (worlds.some((w) => w.id === id)) throw Error('Remove it from the game first')
    await unchanged(path, was)
    await unlink(path)
  },
  async progression(root, { value, was }) {
    if (!Array.isArray(value?.worlds)) throw Error('The world order is not valid')
    if (!value.levelSets?.every((set) => set.id && set.title && Array.isArray(set.levels)))
      throw Error('The level sets are not valid')
    const text = await pretty(root + orderFile, value)
    await replace(root + orderFile, text, was)
    return text
  },
  // One original world or level's choice, so nothing else in the file can be lost.
  async music(root, { key, choice }) {
    const value = JSON.parse(await readFile(root + musicFile, 'utf8')),
      { track } = choice
    if (!/^([1-9]\d?|highland-park|saffron-rift|solara-isles)$/.test(key))
      throw Error('Unknown world or level')
    if (track !== undefined && !Object.hasOwn(value.tracks, track)) throw Error('Unknown track')
    if (Object.keys(choice).length) value.originals[key] = choice
    else delete value.originals[key]
    await writeFile(root + musicFile, await pretty(root + musicFile, value))
  },
  // Renames one of the game's tracks, or takes it out if it's given no title. Never one that's used.
  async tracks(root, { id, title }) {
    const value = JSON.parse(await readFile(root + musicFile, 'utf8')),
      [mp3, list] = trackPaths(root, id)
    if (id === 'none' || !Object.hasOwn(value.tracks, id)) throw Error('Unknown track')
    if (title) value.tracks[id].title = trackTitle(title)
    else {
      const files = Object.values(await readFolder(root + '/src/worlds/files/')),
        used = [
          ...Object.values(value.usual),
          ...Object.values(value.originals).map(({ track }) => track),
          ...files.map((text) => JSON.parse(text).music?.track),
        ]
      if (used.includes(id)) throw Error('A world or level still uses this track')
      delete value.tracks[id]
    }
    await writeFile(root + musicFile, await pretty(root + musicFile, value))
    if (!title) for (const path of [mp3, list]) await rm(path, { force: true })
  },
  // What one original level gives the player.
  async player(root, { level, player: { slots, badges, gear } }) {
    const value = JSON.parse(await readFile(root + playersFile, 'utf8'))
    if (!Object.hasOwn(value, level)) throw Error('Unknown level')
    value[level] = { slots, badges, gear }
    await writeFile(root + playersFile, await pretty(root + playersFile, value))
  },
  // What Studio has changed in one original level. Without any text, nothing has.
  async level(root, { level, text, was }) {
    const path = root + '/src/levels/edits/' + level + '.json'
    if (!levelFiles.test(path)) throw Error('Unknown level')
    if (text) {
      JSON.parse(text)
      return replace(path, text, was)
    }
    await unchanged(path, was)
    await unlink(path)
  },
  async presets(root, { value, was }) {
    if (!Array.isArray(value?.presets)) throw Error('The presets are not valid')
    const text = await pretty(root + presetFile, value)
    await replace(root + presetFile, text, was)
    return text
  },
}
function trackPaths(root, id) {
  const paths = ['.mp3', '.json'].map((end) => root + '/assets/music/' + id + end)
  if (!paths.every((path) => trackFiles.test(path))) throw Error('Unknown track')
  return paths
}
function trackTitle(title) {
  const text = String(title).trim()
  if (!text || text.length > 48) throw Error('Give it a name of up to 48 letters')
  return text
}
// A song of the user's becomes one of the game's tracks. The list goes last, once the song is there.
// Without a title, it takes the place of the track with that id, which keeps its own.
async function addTrack(root, { id, title }, file) {
  const [mp3, list] = trackPaths(root, id),
    name = title === undefined ? null : trackTitle(title),
    made = await prepareTrack(file)
  return inTurn(async () => {
    const value = JSON.parse(await readFile(root + musicFile, 'utf8'))
    if (name) {
      if (Object.hasOwn(value.tracks, id)) throw Error('There is already a track called ' + id)
      value.tracks[id] = { title: name }
    } else if (id === 'none' || !Object.hasOwn(value.tracks, id)) throw Error('Unknown track')
    await writeFile(mp3, made.mp3)
    await writeFile(list, await pretty(list, made.list))
    if (name) await writeFile(root + musicFile, await pretty(root + musicFile, value))
    return JSON.stringify(made.list)
  })
}
async function unchanged(path, was) {
  const now = await readFile(path, 'utf8').catch(() => null)
  if (now !== was) throw Object.assign(Error('This file has changed on disk'), { status: 409 })
}
async function replace(path, text, was) {
  await unchanged(path, was)
  await mkdir(dirname(path), { recursive: true })
  await writeFile(path, text)
}
async function readFolder(folder) {
  const files = {}
  // Nobody has saved anything here yet.
  const names = await readdir(folder).catch((e) => {
    if (e.code === 'ENOENT') return []
    throw e
  })
  for (const name of names)
    if (name.endsWith('.json')) files[name.slice(0, -5)] = await readFile(folder + name, 'utf8')
  return files
}
async function readWorlds(root) {
  return JSON.stringify({
    files: await readFolder(root + '/src/worlds/files/'),
    levels: await readFolder(root + '/src/levels/edits/'),
    progression: await readFile(root + orderFile, 'utf8'),
  })
}
const studioFiles = (root) => async (req, res) => {
  function reply(status, text = '') {
    res.statusCode = status
    res.end(text)
  }
  const { origin, host, 'content-type': type } = req.headers,
    name = req.url.replace(/^\/|[?].*/g, '')
  try {
    if (req.method === 'GET' && name === 'worlds') return reply(200, await readWorlds(root))
    if (req.method === 'GET' && name === 'presets')
      return reply(200, await readFile(root + presetFile, 'utf8'))
    if (req.method === 'POST' && type === 'application/octet-stream' && name === 'track') {
      if (origin !== 'http://' + host) return reply(403)
      const chunks = []
      let size = 0
      for await (const chunk of req) {
        size += chunk.length
        if (size > 200 * 2 ** 20) return reply(413, 'Choose a song under 200 MB')
        chunks.push(chunk)
      }
      const { searchParams } = new URL(req.url, origin)
      return reply(
        200,
        await addTrack(root, Object.fromEntries(searchParams), Buffer.concat(chunks)),
      )
    }
    if (req.method !== 'POST' || type !== 'application/json' || !Object.hasOwn(writers, name))
      return reply(405)
    if (origin !== 'http://' + host) return reply(403)
    // Whole characters, even where one is split between two chunks.
    req.setEncoding('utf8')
    let body = ''
    for await (const chunk of req) {
      body += chunk
      if (body.length > 20_000_000) return reply(413, 'Too much to save')
    }
    const wanted = JSON.parse(body)
    reply(200, (await inTurn(() => writers[name](root, wanted))) ?? '')
  } catch (e) {
    reply(e.status ?? 500, e.message)
  }
}
// World files that progression.json doesn't list are drafts, and so is their code. Leave
// them out of the game players get, and out of the developer tools, which work on that
// same game.
const draftWorlds = {
  name: 'draft-worlds',
  apply: (_, { command, mode }) => command === 'build' || mode === 'devtools',
  enforce: 'pre',
  async load(id) {
    const [, world] = worldFiles.exec(id) ?? [],
      [, code] = codeFiles.exec(id) ?? []
    if (!world && !code) return
    const { root } = this.environment.config
    const { worlds } = JSON.parse(await readFile(root + orderFile, 'utf8'))
    if (world) return worlds.some((w) => w.id === world) ? undefined : 'null'
    // Code goes wherever a world built on it goes.
    for (const { id } of worlds) {
      const file = await readFile(root + '/src/worlds/files/' + id + '.json', 'utf8').catch(
        () => null,
      )
      if (file && JSON.parse(file).code === code) return
    }
    return 'export default null'
  },
  // The page reloads when the list changes. Look at each world again when it does.
  hotUpdate({ file }) {
    if (!file.endsWith(orderFile)) return
    const { moduleGraph } = this.environment
    for (const [path, modules] of moduleGraph.fileToModulesMap)
      if (worldFiles.test(path) || codeFiles.test(path))
        for (const module of modules) moduleGraph.invalidateModule(module)
  },
}
// The game players get is one file, so leave out any background sound or music that nowhere in it
// uses. Studio can still choose from them all.
const soundFiles = /\/assets\/(ambience|music)\/([a-z0-9-]+)\.mp3\?url$/
const unusedSounds = {
  name: 'unused-sounds',
  apply: 'build',
  enforce: 'pre',
  async load(id) {
    const [, kind, name] = soundFiles.exec(id) ?? []
    if (!kind) return
    const { root } = this.environment.config,
      json = async (path) => JSON.parse(await readFile(root + '/src/worlds/' + path, 'utf8'))
    const { usual, originals = {}, places, tracks } = await json(kind + '.json')
    // Water and lava aren't places, and are wherever the ground has them.
    if (!Object.hasOwn(places ?? tracks, name)) return
    const used = new Set(Object.values(usual))
    for (const { track } of Object.values(originals)) used.add(track)
    for (const text of Object.values(await readFolder(root + '/src/levels/edits/')))
      used.add(JSON.parse(text).ambience)
    for (const { id } of (await json('progression.json')).worlds) {
      // The original worlds have no file.
      const world = await json('files/' + id + '.json').catch(() => null)
      used.add(kind === 'music' ? world?.music?.track : world?.ambience)
    }
    if (!used.has(name)) return "export default ''"
  },
}
// Isolate the playtest profile before even the campaign imports read storage.
export default ({ mode }) => ({
  plugins: [
    viteSingleFile(),
    draftWorlds,
    unusedSounds,
    mode === 'studio' && {
      name: 'studio-profile',
      apply: 'serve',
      configureServer(server) {
        server.middlewares.use('/__studio/', studioFiles(server.config.root))
      },
      // Studio already has what it wrote. Reloading would lose the open draft,
      // but the next load should read the new file.
      enforce: 'post',
      hotUpdate({ file, modules }) {
        const saved = [orderFile, musicFile, playersFile].some((name) => file.endsWith(name))
        if (
          !saved &&
          ![editFiles, worldFiles, levelFiles, trackFiles].some((files) => files.test(file))
        )
          return
        for (const module of modules) this.environment.moduleGraph.invalidateModule(module)
        return []
      },
      transformIndexHtml(html) {
        return {
          html: studioLoading(html),
          tags: [
            {
              tag: 'script',
              injectTo: 'head-prepend',
              children:
                "Object.defineProperty(window,'localStorage',{value:window.sessionStorage})",
            },
          ],
        }
      },
    },
  ],
  server: { allowedHosts: ['.preview.chatgpt.site'] },
})
