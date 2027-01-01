import { previewAmbience, usualAmbience } from '../../effects/ambience.js'
import { usualMusic } from '../../effects/music.js'
import { play } from '../../effects/sound.js'
import { pickupSound } from '../../progression/collectibles.js'
import { tokenCalled } from '../../worlds/format/format.js'
import music from '../../worlds/music.json'
import { blank, readAudio } from '../project.js'
import { titleOf } from '../tracks.js'

// Settings of the whole scene: light, collectibles and sound.
export function createSettings(studio) {
  const {
    $,
    audio,
    change,
    invalidate,
    isLevel,
    navigation,
    notify,
    number,
    redraw,
    refresh,
    region,
    renderer,
    session,
    worldScene,
  } = studio
  const climate = () => navigation.climateFor(session.mode)
  let quiet = null
  function hush() {
    quiet?.()
    quiet = null
    $('hearAmbience').textContent = 'Listen'
  }
  function listen() {
    hush()
    quiet = previewAmbience(studio.draft.ambience ?? usualAmbience(climate()))
    $('hearAmbience').textContent = 'Stop'
  }
  $('hearAmbience').onclick = () => (quiet ? hush() : listen())
  // It stops with the page, which a playtest hides too.
  new IntersectionObserver(([page]) => page.isIntersecting || hush()).observe($('sound'))
  $('ambience').onchange = () => {
    change()
    studio.draft.ambience = $('ambience').value || null
    syncSound()
    listen()
  }
  $('pickup').onchange = () => {
    change()
    studio.draft.pickup = $('pickup').value || null
    syncSound()
    play(pickupSound(region, session.mode))
  }
  $('song').onchange = () => {
    change()
    // A file being tried out gives way to one of the game's tracks.
    studio.music = null
    studio.draft.track = $('song').value || null
    syncSound()
    audio.play()
  }
  // The music that plays here, whether it was chosen or comes with the environment.
  const songId = () => studio.draft.track ?? usualMusic(climate(), isLevel()),
    songName = () => studio.music?.name ?? music.tracks[songId()]?.title ?? 'Removed'
  // The game's tracks, as they are now.
  function listSongs() {
    for (const option of $('song').querySelectorAll('[data-track]')) option.remove()
    for (const [id, { title }] of Object.entries(music.tracks))
      if (id !== 'none') {
        const option = new Option(title, id)
        option.dataset.track = id
        $('noSong').before(option)
      }
  }
  listSongs()
  function syncSound() {
    const { draft, music: file } = studio
    region.ambience = draft.ambience ?? null
    $('ambience').value = draft.ambience ?? ''
    // Its shape can be changed here without the world being built again.
    region.pickup = draft.pickup ?? tokenCalled(draft.style.shape) ?? null
    $('pickup').value = draft.pickup ?? ''
    audio.set(file ? { url: file.url } : { id: songId() })
    $('ownSong').hidden = $('ownSong').disabled = !file
    $('ownSong').textContent = file?.name ?? ''
    // A level's usual music is none, so it needn't offer that twice.
    $('usualSong').textContent = isLevel() ? 'None' : 'Match the environment'
    $('noSong').hidden = isLevel()
    $('song').value = file ? 'own' : (draft.track ?? '')
    $('trackName').textContent = songName()
    $('preview').disabled = !file && songId() === 'none'
    $('remove').hidden = $('trimField').hidden = $('keepSong').hidden = !file
    $('volume').value = studio.draft.volume
    $('loop').checked = studio.draft.loop
    $('trim').checked = studio.draft.trim ?? true
    audio.volume()
    showVolume()
  }
  function light() {
    region.sky = studio.draft.sky
    region.light = studio.draft.light
    region.mist = studio.draft.light.mist
    worldScene.setLook()
    renderer.shadowMap.needsUpdate = true
    invalidate()
  }
  $('upload').onclick = () => $('track').click()
  $('track').onchange = async () => {
    const file = $('track').files[0],
      id = studio.level
    $('track').value = ''
    if (!file) return
    try {
      const next = await readAudio(file)
      if (id !== studio.level) return
      change()
      studio.music = next
      syncSound()
      notify('Track ready. Save to keep it')
    } catch (e) {
      notify(e.message)
    }
  }
  $('keepSong').onclick = async () => {
    const { name, url } = studio.music,
      id = studio.level
    $('keepSong').disabled = true
    notify('Adding ' + name)
    try {
      const track = await studio.files.addTrack(titleOf(name), await (await fetch(url)).blob())
      if (id === studio.level && studio.music?.url === url) {
        change()
        studio.music = null
        studio.draft.track = track
      }
      listSongs()
      syncSound()
      notify('Added to the game. Save to use it here')
    } catch (e) {
      notify('Not added · ' + e.message)
    }
    $('keepSong').disabled = false
  }
  $('remove').onclick = () => {
    change()
    studio.music = null
    syncSound()
  }
  const showVolume = () => ($('volumeOut').textContent = Math.round($('volume').value * 100) + '%')
  $('volume').oninput = () => {
    audio.volume()
    showVolume()
  }
  $('volume').onchange = () => {
    change()
    studio.draft.volume = Number($('volume').value)
  }
  $('loop').onchange = () => {
    change()
    studio.draft.loop = $('loop').checked
    audio.refresh()
  }
  $('trim').onchange = () => {
    change()
    studio.draft.trim = $('trim').checked
    audio.refresh()
  }
  for (const k of ['shape', 'tint', 'size'])
    $(k).onchange = () => {
      change()
      studio.draft.style[k] = k === 'size' ? number(k, 0.25, 3) : $(k).value
      redraw()
    }
  $('resetStyle').onclick = () => {
    change()
    studio.draft.style = blank().style
    redraw()
  }
  for (const k of ['sun', 'fill', 'mist']) {
    $(k).oninput = () => {
      const value = Number($(k).value)
      studio.skyTool.strength(k)
      region.light = { ...studio.draft.light, [k]: value }
      region.mist = region.light.mist
      worldScene.setLook()
      renderer.shadowMap.needsUpdate = true
    }
    $(k).onchange = () => {
      change()
      studio.draft.light[k] = Number($(k).value)
      light()
    }
  }
  $('resetLight').onclick = () => {
    change()
    // Fog has a section of its own.
    studio.draft.light = { ...blank().light, mist: studio.draft.light.mist }
    refresh()
  }
  Object.assign(studio, { listSongs, syncSound, songName, light })
}
