import { previewAmbience, usualAmbience } from '../../effects/ambience.js'
import { blank, readAudio } from '../project.js'

// Settings of the whole scene: light, collectibles and music.
export function createSettings(studio) {
  const {
    $,
    audio,
    change,
    invalidate,
    notify,
    number,
    redraw,
    refresh,
    region,
    renderer,
    worldScene,
  } = studio
  let quiet = null
  function hush() {
    quiet?.()
    quiet = null
    $('hearAmbience').textContent = 'Listen'
  }
  function listen() {
    hush()
    quiet = previewAmbience(studio.draft.ambience ?? usualAmbience(region.climate))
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
  function syncSound() {
    region.ambience = studio.draft.ambience ?? null
    $('ambience').value = studio.draft.ambience ?? ''
    audio.set(studio.music)
    $('trackName').textContent = studio.music?.name || 'No track'
    $('remove').disabled = !studio.music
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
  Object.assign(studio, { syncSound, light })
}
