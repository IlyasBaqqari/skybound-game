import { edges, resolveSky, skies, skyLimits } from '../worlds/format/sky.js'

const colours = ['top', 'horizon', 'haze', 'sun', 'clouds.color', 'edge.color']
const id = (key) => 'sky-' + key.replace('.', '-')

// The sky, light and scenery on the Surroundings page. Everything shows as you change it, and
// a whole drag is one undo step. Only what you choose is kept in the draft.
export function createSkyTool($, { getDraft, change, apply, climate }) {
  function put(key, value) {
    const { sky } = getDraft(),
      [group, name] = key.split('.')
    if (!name) {
      if (value === undefined) delete sky[key]
      else sky[key] = value
      return
    }
    const part = { ...sky[group] }
    if (value === undefined) delete part[name]
    else part[name] = value
    if (Object.keys(part).length) sky[group] = part
    else delete sky[group]
  }
  const chosen = (key) => {
    const [group, name] = key.split('.'),
      { sky } = getDraft()
    return name ? sky[group]?.[name] : sky[group]
  }
  function edit(key, value) {
    change()
    put(key, value)
    apply()
    render()
  }
  const strength = (k) =>
    ($(k + 'Out').textContent = $(k).value > 0 ? Math.round($(k).value * 100) + '%' : 'None')
  function label(key) {
    const value = +$(id(key)).value
    $(id(key) + 'Out').textContent = ['clouds.height', 'fog.from', 'fog.over'].includes(key)
      ? value + ' m'
      : value
        ? Math.round(value * 100) + '%'
        : 'None'
  }
  for (const key of Object.keys(skyLimits)) {
    let sliding = false
    $(id(key)).oninput = () => {
      if (!sliding) change()
      sliding = true
      put(key, +$(id(key)).value)
      label(key)
      apply()
    }
    $(id(key)).onchange = () => {
      sliding = false
      render()
    }
  }
  for (const key of colours) {
    let picking = false
    $(id(key)).oninput = () => {
      if (!picking) change()
      picking = true
      put(key, $(id(key)).value)
      apply()
    }
    $(id(key)).onchange = () => {
      if (!picking) edit(key, $(id(key)).value)
      picking = false
      render()
    }
    $(id(key) + '-reset').onclick = () => edit(key)
  }
  $('sky-disc').onchange = () => edit('disc', $('sky-disc').value || undefined)
  $('sky-edge-kind').onchange = () => {
    const { value } = $('sky-edge-kind')
    change()
    // Each kind has its own colour to start from.
    put('edge.color')
    put('edge.kind', value === 'auto' ? undefined : value)
    apply()
    render()
  }
  // Starts out clearing a little above the ground, which is what fog mostly does.
  $('fogLayer').onchange = () => {
    const { ground } = getDraft().world ?? {}
    change()
    if ($('fogLayer').checked)
      getDraft().sky.fog = { above: 0, from: (ground?.height ?? 14) + 6, over: 30 }
    else delete getDraft().sky.fog
    apply()
    render()
  }
  $('skyClouds').onclick = () => edit('clouds')
  // A preset replaces the colours and clouds, and keeps the scenery.
  $('skyPreset').onchange = () => {
    const draft = getDraft(),
      { value } = $('skyPreset')
    change()
    draft.sky = {
      ...(value !== 'auto' && { preset: value }),
      ...(draft.sky.edge && { edge: draft.sky.edge }),
      ...(draft.sky.fog && { fog: draft.sky.fog }),
    }
    draft.light = { sun: 1, fill: 1, mist: draft.light.mist, ...skies[value].light }
    apply()
    render()
  }
  $('skyReset').onclick = () => {
    change()
    getDraft().sky = {}
    getDraft().light = { sun: 1, fill: 1, mist: 1 }
    apply()
    render()
  }
  function render() {
    const draft = getDraft()
    draft.sky ??= {}
    const look = resolveSky(draft.sky, climate()),
      at = (key) => key.split('.').reduce((o, k) => o?.[k], look)
    $('skyPreset').value = draft.sky.preset ?? 'auto'
    $('sky-disc').value = chosen('disc') ?? ''
    $('sky-edge-kind').value = look.edge.kind
    $('edgeMore').hidden = ['auto', 'none'].includes(look.edge.kind) || !edges[look.edge.kind]
    for (const key of Object.keys(skyLimits)) {
      $(id(key)).value = at(key)
      label(key)
    }
    for (const key of colours) {
      $(id(key)).value = at(key) ?? '#ffffff'
      $(id(key) + '-reset').hidden = chosen(key) === undefined
    }
    $('fogLayer').checked = !!draft.sky.fog
    $('fogFields').hidden = !draft.sky.fog
    $('skyClouds').hidden = !draft.sky.clouds
    for (const k of ['sun', 'fill', 'mist']) {
      $(k).value = draft.light[k]
      strength(k)
    }
  }
  return { render, strength }
}
