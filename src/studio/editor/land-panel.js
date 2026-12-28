import { fitTerrain } from '../../worlds/format/assets.js'
import { landControls, landValue } from '../land-controls.js'
import { bumpsOf, controls, seedOf, shapes } from '../../worlds/format/terrain.js'

// The settings of a land shape in the inspector.
export function createLandPanel(studio) {
  const { $, change, chrome, current, invalidate, models, randomSeed, redraw, renderer, ui } =
    studio
  // Bumps and the seed follow other settings until they are chosen.
  const landSetting = (o, key) =>
    key === 'seed'
      ? seedOf(o)
      : key === 'bumps'
        ? bumpsOf(o)
        : (o[key] ?? shapes[o.shape].options[key] ?? 0)
  function landFields(o) {
    const used = controls(o)
    $('landShape').value = o.shape
    $('landSurface').value = o.surface
    $('landSides').value = o.sides
    $('landCap').value = o.capSurface ?? 'snow'
    $('capField').hidden = !o.cap
    $('landGrounded').checked = !o.float
    $('floatField').hidden = ['island', 'sphere'].includes(o.shape)
    $('landClean').disabled = !o.strokes?.length
    for (const key of Object.keys(landControls)) {
      const input = $('land-' + key)
      input.parentElement.hidden = !used.includes(key) || (key === 'ledge' && !o.ledges)
      input.value = landSetting(o, key)
      landLabel(key)
    }
    for (const group of ui.querySelectorAll('.landGroup'))
      group.hidden = ![...group.querySelectorAll('.slide')].some((row) => !row.hidden)
  }
  const landLabel = (key) =>
    ($('land-' + key + 'Out').textContent = landValue(key, +$('land-' + key).value))
  function redrawLand() {
    studio.volume.land()
    fitTerrain(models.get(studio.selected), current())
    renderer.shadowMap.needsUpdate = true
    invalidate()
  }
  // Sliders show the change as you drag, and undo as one step.
  for (const key of Object.keys(landControls)) {
    let sliding = false
    $('land-' + key).oninput = () => {
      const o = current()
      if (o?.kind !== 'Terrain') return
      if (!sliding) change()
      sliding = true
      // Bumps stop following the outline once either is changed.
      if (key === 'rough') o.bumps = bumpsOf(o)
      o[key] = Number($('land-' + key).value)
      landLabel(key)
      redrawLand()
    }
    $('land-' + key).onchange = () => {
      sliding = false
      redraw()
    }
  }
  const landChoice = (id, apply) =>
    ($(id).onchange = () => {
      const o = current()
      if (o?.kind !== 'Terrain') return
      change()
      apply(o, $(id))
      redraw()
    })
  landChoice('landSurface', (o, { value }) => (o.surface = value))
  landChoice('landSides', (o, { value }) => (o.sides = value))
  landChoice('landCap', (o, { value }) => (o.capSurface = value))
  function landEdit(id, apply) {
    $(id).onclick = () => {
      const o = current()
      if (o?.kind !== 'Terrain') return
      change()
      apply(o)
      redraw()
    }
  }
  landEdit('landShuffle', (o) => (o.seed = randomSeed()))
  landEdit('landClean', (o) => delete o.strokes)
  landEdit('landReset', (o) => {
    const { surface, sides } = o
    clearShape(o)
    Object.assign(o, shapes[o.shape].options, { surface, sides })
  })
  $('landSculpt').onclick = () => {
    studio.landPageName = 'brushes'
    chrome.open('terrainTab')
  }
  function clearShape(o) {
    for (const key of [...Object.keys(landControls), 'capSurface'])
      if (key !== 'seed') delete o[key]
  }
  landChoice('landGrounded', (o, { checked }) => (o.float = !checked))
  // Keep the size, place and surface, and take the new shape's usual sides.
  landChoice('landShape', (o, { value }) => {
    const from = shapes[o.shape],
      { name, options } = shapes[value]
    if (o.name === from.name) o.name = name
    clearShape(o)
    Object.assign(o, options, { shape: value, surface: o.surface, sides: o.sides })
  })
  Object.assign(studio, { landFields })
}
