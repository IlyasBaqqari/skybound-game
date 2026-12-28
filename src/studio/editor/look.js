import { partsOf, platformStyles, paints } from '../../worlds/format/styles.js'
import { own } from '../../worlds/format/materials.js'
import { effects, groundOf, surfaces } from '../../worlds/format/surfaces.js'
import { plainTint } from '../../worlds/format/format.js'

// Colours, materials and effects in the inspector.
export function createLook(studio) {
  const { $, change, current, everyone, isGroup, redraw, styled } = studio
  // The colours a piece shows until you choose others.
  function usualColour(o, side) {
    const tint = o.kind === 'Platform' && platformStyles[o.style].tint,
      top =
        o.kind === 'Terrain'
          ? (surfaces[o.surface] ??
            surfaces[studio.draft.world ? groundOf(studio.draft.world) : 'grass'])
          : surfaces[o.material]
    if (side)
      return (surfaces[o.sides] ?? surfaces[top?.sides])?.color ?? own(o.color) ?? usualColour(o)
    if (tint) return plainTint(o.material)
    if (o.kind === 'Terrain' && !surfaces[o.surface] && studio.draft.world?.ground.color)
      return studio.draft.world.ground.color
    return top?.color ?? '#ffffff'
  }
  function lookFields(o, none) {
    const sides =
        o.kind === 'Platform' || o.kind === 'Terrain' || (o.kind === 'Prop' && o.material),
      base = usualColour(o)
    studio.forms.fields(none ? null : o)
    $('lookConfig').hidden = none
    if (none) return
    $('materialField').hidden = !['Platform', 'Prop'].includes(o.kind)
    const made = ['Platform', 'Prop'].includes(o.kind)
    // A piece with parts chooses a material for each of them, under Materials and colours.
    const parts = made ? partsOf(o).filter((p) => !p.unused) : [],
      worn = new Set(parts.map(({ key }) => o.materials?.[key] ?? ''))
    $('materialName').textContent = parts.length ? 'All parts' : 'Material'
    $('material').value = o.material ?? (worn.size > 1 ? 'mixed' : ([...worn][0] ?? ''))
    $('sidesField').hidden = !made || !o.material || parts.length > 0
    $('sides').value = o.sides ?? ''
    const usual = o.color === base || (!own(o.color) && styled(o))
    $('colourName').textContent = o.kind === 'Terrain' ? 'Top colour' : 'Colour'
    $('color').value = usual ? base : o.color
    $('colourReset').hidden = usual || !styled(o)
    $('sideField').hidden = !sides
    $('sideColor').value = o.sideColor ?? usualColour(o, true)
    $('sideReset').hidden = !o.sideColor
    $('effectField').hidden = !styled(o)
    $('effect').value = o.effect ?? 'standard'
    for (const option of $('effect').options)
      option.hidden = o.kind === 'Terrain' && !!effects[option.value].pieces
  }
  // White means no colour of its own, so a chosen white is a hair darker.
  const chosen = (value) => (value === '#ffffff' ? '#fefefe' : value)
  function lookEdit(id, event, apply) {
    $(id)[event] = () => {
      const some = everyone().filter((o) => o && !o.native && (!isGroup() || styled(o))),
        { value } = $(id)
      if (!some.length) return
      change()
      for (const o of some) {
        // Glass needs a piece of its own, so land in a mixed group keeps its look.
        if (id === 'effect' && o.kind === 'Terrain' && effects[value]?.pieces) continue
        apply(o, value)
      }
      redraw()
    }
  }
  lookEdit('color', 'onchange', (o, value) => (o.color = styled(o) ? chosen(value) : value))
  lookEdit(
    'colourReset',
    'onclick',
    (o) => (o.color = platformStyles[o.style]?.tint ? usualColour(o) : '#ffffff'),
  )
  lookEdit('sideColor', 'onchange', (o, value) => (o.sideColor = chosen(value)))
  lookEdit('sideReset', 'onclick', (o) => (o.sideColor = null))
  lookEdit('effect', 'onchange', (o, value) => (o.effect = value === 'standard' ? null : value))
  $('material').onchange = () => {
    const material = $('material').value || null
    const some = everyone().filter((o) => ['Platform', 'Prop'].includes(o?.kind))
    if (!some.length) return
    change()
    for (const o of some) {
      // A plain shape follows its material until it has a colour of its own.
      if (platformStyles[o.style]?.tint && o.color === usualColour(o)) o.color = plainTint(material)
      o.material = material
      o.materials = undefined
      if (!material) o.sides = undefined
    }
    redraw()
  }
  $('sides').onchange = () => {
    const some = everyone().filter((o) => ['Platform', 'Prop'].includes(o?.kind) && o.material)
    if (!some.length) return
    change()
    for (const o of some) o.sides = $('sides').value || undefined
    redraw()
  }
  function swatches(parent, colours, active, pick) {
    $(parent).replaceChildren(
      ...colours.map((color, i) => {
        const b = document.createElement('button')
        b.style.background = b.title = color
        b.classList.toggle('on', i === active)
        b.onclick = () => pick(color, i)
        return b
      }),
    )
  }
  function paintSwatches(o, style) {
    const colours = style.paints ?? paints
    $('paintField').hidden = style.paint === undefined
    swatches('paint', colours, o.paint ?? style.paint, (_, i) => {
      change()
      current().paint = i
      redraw()
    })
  }
  Object.assign(studio, { lookFields, swatches, paintSwatches })
}
