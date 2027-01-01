import { startMusic } from '../effects/sound.js'
import music from '../worlds/music.json'
import { worlds } from '../worlds/registry.js'
import { node } from './dom.js'
import { liveWorlds } from './files.js'
import { findTrack } from './music.js'
import { sceneOf } from './level-sets.js'
import { environments, sceneInfo } from './scenes.js'

// A name for a song, from its file's.
export const titleOf = (name) =>
  name
    .replace(/\.[a-z0-9]{1,5}$/i, '')
    .replace(/[_\s]+/g, ' ')
    .trim()
    .slice(0, 48) || 'Untitled'

// The game's music: every track that a world or level can be given.
export function createTracks($, files, { getDraft, changed, replaced }) {
  const dialog = $('musicDialog')
  let playing = null,
    heard = null,
    going = '',
    mixing = '',
    busy = false
  const say = (text) => ($('musicState').textContent = text)

  // The worlds and levels that have it.
  function usesOf(id) {
    const list = []
    for (const [climate, track] of Object.entries(music.usual))
      if (track === id) list.push(environments[climate] + ' worlds')
    for (const [key, { track }] of Object.entries(music.originals)) {
      const at = worlds.findIndex((w) => w.id === key)
      if (track === id) list.push(sceneInfo(at < 0 ? sceneOf(+key) : at).title)
    }
    for (const { name, file } of liveWorlds()) if (file?.music?.track === id) list.push(name)
    if (!list.length && getDraft()?.track === id) list.push('the open scene, once it’s saved')
    return list
  }
  function hush() {
    playing?.stop(0.03)
    playing = heard = null
  }
  async function hear(id) {
    const same = heard === id
    hush()
    if (same) return render()
    heard = id
    render()
    try {
      const track = await findTrack(id)
      // Something else was pressed while it loaded.
      if (heard !== id || playing || !dialog.open) return
      playing = startMusic(track, { level: music.volume, loop: true })
    } catch {
      say('Could not play this track')
      hush()
      render()
    }
  }
  function row([id, { title }]) {
    const uses = usesOf(id),
      on = heard === id,
      sure = going === id,
      button = (text, label, props) =>
        node('button', { textContent: text, ariaLabel: label, ...props }),
      root = node(
        'div',
        { className: 'musicRow' },
        button(on ? 'Stop' : 'Play', (on ? 'Stop ' : 'Play ') + title, { onclick: () => hear(id) }),
        node(
          'div',
          {},
          node('input', {
            value: title,
            maxLength: 48,
            ariaLabel: 'Name',
            onchange: (e) => rename(id, e.target.value.trim()),
          }),
          node('small', {
            textContent: uses.length ? 'Used by ' + uses.join(', ') : 'Not used yet',
          }),
        ),
        button('Replace', 'Replace ' + title, {
          disabled: busy,
          title: 'Swap in a new mix. Everywhere that uses it gets the new one',
          onclick() {
            mixing = id
            $('mixFile').click()
          },
        }),
        button(sure ? 'Delete for good' : 'Delete', 'Delete ' + title + (sure ? ' for good' : ''), {
          className: 'danger',
          disabled: busy || uses.length > 0,
          title: uses.length ? 'Choose other music there first' : 'Delete it from the game',
          onclick: () => remove(id, title),
        }),
      )
    root.dataset.track = id
    return root
  }
  function render() {
    $('addMusic').disabled = busy
    $('musicList').replaceChildren(
      ...Object.entries(music.tracks)
        .filter(([id]) => id !== 'none')
        .map(row),
    )
  }
  async function rename(id, title) {
    if (title && title !== music.tracks[id].title)
      try {
        await files.renameTrack(id, title)
        say('Renamed')
        changed()
      } catch (e) {
        say('Not renamed · ' + e.message)
      }
    render()
  }
  // The song's file goes too, so it asks first.
  async function remove(id, title) {
    if (going !== id) {
      going = id
      return render()
    }
    going = ''
    if (heard === id) hush()
    try {
      await files.removeTrack(id)
      say('Deleted ' + title)
      changed()
    } catch (e) {
      say('Not deleted · ' + e.message)
    }
    render()
  }
  async function replace(id, song) {
    const { title } = music.tracks[id]
    busy = true
    if (heard === id) hush()
    render()
    say('Replacing ' + title)
    try {
      await files.replaceTrack(id, song)
      replaced(id)
      say('Replaced ' + title)
    } catch (e) {
      say('Not replaced · ' + e.message)
    }
    busy = false
    render()
  }
  async function add(songs) {
    const problems = []
    busy = true
    render()
    for (const song of songs) {
      say('Adding ' + song.name)
      try {
        await files.addTrack(titleOf(song.name), song)
      } catch (e) {
        problems.push(song.name + ': ' + e.message)
      }
      render()
    }
    busy = false
    say(problems.length ? 'Not added · ' + problems.join(', ') : 'Added to the game')
    changed()
    render()
  }
  $('menuMusic').onclick = () => {
    going = ''
    say('')
    render()
    dialog.showModal()
  }
  $('addMusic').onclick = () => $('musicFile').click()
  $('musicFile').onchange = () => {
    const songs = [...$('musicFile').files]
    $('musicFile').value = ''
    if (songs.length) add(songs)
  }
  $('mixFile').onchange = () => {
    const [song] = $('mixFile').files
    $('mixFile').value = ''
    if (song) replace(mixing, song)
  }
  $('musicClose').onclick = () => dialog.close()
  dialog.addEventListener('close', hush)
}
