import { variant } from '../worlds/format/assets.js'
import { fieldsOf, formOf, idleOf, trimForm, types } from '../worlds/format/generic.js'
import {
  applyPreset,
  blank,
  matches,
  originalsOf,
  presetOf,
  presetSize,
  readPresets,
  startersOf,
} from '../worlds/format/presets.js'
import { settingsType, typeOf } from '../worlds/format/styles.js'
import { slug } from '../worlds/format/format.js'

// The shape of one piece: its preset, every setting it has, and the presets you
// keep. Settings are copied into a piece, so changing a preset later never
// changes what is already placed.
export function createShapes($, thumbnail, files, tools) {
  const { everyone, change, redraw, notify, live, allowed, place, listed } = tools
  let mine = [],
    shown = null,
    built = null,
    rows = {}
  const shaped = (o) => o && !o.native && ['Platform', 'Prop'].includes(o.kind)
  const el = (tag, props = {}, ...children) => {
    const node = Object.assign(document.createElement(tag), props)
    node.append(...children)
    return node
  }
  // A group shares its settings when its pieces are the same kind of thing.
  const same = (o) =>
    everyone().filter(
      (p) => shaped(p) && typeOf(p) === typeOf(o) && settingsType(p) === settingsType(o),
    )

  // ---- Settings
  const value = (f, v) =>
    f.unit === '%' ? Math.round(v * 100) + '%' : +(+v).toFixed(2) + (f.unit ?? '')
  function edit(key, v) {
    for (const o of same(shown)) {
      const type = settingsType(o)
      o.form = trimForm(type, { ...o.form, [key]: v })
    }
  }
  function row(key, f) {
    const set = (v) => {
      change()
      edit(key, v)
      redraw()
    }
    if (f.color) {
      const input = el('input', { type: 'color', ariaLabel: f.name }),
        reset = el('button', { textContent: 'Reset', title: 'Use the original colour' })
      input.onchange = () => set(input.value)
      reset.onclick = () => set(f.usual)
      return {
        node: el('div', { className: 'pick' }, el('span', { textContent: f.name }), reset, input),
        show(v) {
          input.value = v
          reset.hidden = v === f.usual
        },
      }
    }
    if (f.options) {
      const input = el(
        'select',
        {},
        ...Object.entries(f.options).map(([id, name]) => new Option(name, id)),
      )
      input.onchange = () => set(input.value)
      return { node: el('label', {}, f.name, input), show: (v) => (input.value = v) }
    }
    if (f.flag) {
      const input = el('input', { type: 'checkbox' })
      input.onchange = () => set(input.checked)
      return {
        node: el('label', { className: 'check' }, f.name, input),
        show: (v) => (input.checked = v),
      }
    }
    const { min, max, step } = f,
      input = el('input', { type: 'range', min, max, step }),
      out = el('output')
    let sliding = false,
      waiting = 0
    const show = (v) => {
      input.value = v
      out.textContent = value(f, v)
    }
    // The change shows as you drag, and undoes as one step.
    input.oninput = () => {
      if (!sliding) change()
      sliding = true
      edit(key, +input.value)
      out.textContent = value(f, input.value)
      waiting ||= requestAnimationFrame(() => {
        waiting = 0
        if (sliding) live(same(shown))
      })
    }
    input.onchange = () => {
      sliding = false
      redraw()
    }
    const node = el(
      'label',
      { className: 'slide' },
      el('span', {}, el('span', { textContent: f.name }), out),
      input,
    )
    if (f.seed) {
      const shuffle = el('button', { className: 'wide', textContent: 'Try another seed' })
      shuffle.onclick = () => set(Math.floor(Math.random() * 10000))
      return { node: el('div', {}, node, shuffle), show }
    }
    return { node, show }
  }
  function build(type) {
    built = type ?? 'original'
    rows = {}
    const fields = fieldsOf(type),
      parts = { Shape: [], Colours: [], 'Bend and twist': [] }
    for (const [key, f] of Object.entries(fields)) {
      rows[key] = row(key, f)
      const own = types[type]?.fields[key]
      parts[f.color ? 'Colours' : own ? 'Shape' : 'Bend and twist'].push(rows[key].node)
    }
    const reset = el('button', { className: 'wide', textContent: 'Reset the shape' })
    reset.onclick = () => {
      change()
      for (const o of same(shown)) o.form = undefined
      redraw()
    }
    $('formConfig').replaceChildren(
      ...(type
        ? []
        : [
            el('p', {
              className: 'note',
              textContent:
                'One of the game’s own models. Recolour, resize and bend it here, or choose a blank preset to change how it is built.',
            }),
          ]),
      ...Object.entries(parts)
        .filter(([, list]) => list.length)
        .map(([title, list]) =>
          el(
            'details',
            { className: 'fold', open: title !== 'Bend and twist' || !type },
            el('summary', { textContent: title }),
            ...list,
          ),
        ),
      reset,
    )
  }
  function fields(o) {
    shown = shaped(o) ? o : null
    $('presetConfig').hidden = $('formConfig').hidden = !shown
    if (!shown) return
    const type = settingsType(o)
    if (built !== (type ?? 'original')) build(type)
    const form = formOf(type, o.form),
      hidden = idleOf(type, o.form)
    for (const [key, { node, show }] of Object.entries(rows)) {
      node.hidden = hidden.has(key)
      show(form[key])
    }
    choices(o)
  }

  // ---- Presets
  const groupsOf = (type) => [
    ['Blank', [blank(type)]],
    ['My presets', mine.filter((p) => p.type === type)],
    ['Starting points', startersOf(type)],
    ['From the worlds', originalsOf(type).filter((p) => allowed(p.only))],
  ]
  function choices(o) {
    const groups = groupsOf(typeOf(o)),
      found = groups.flatMap(([, list]) => list).find((p) => matches(o, p))
    $('preset').replaceChildren(
      ...(found ? [] : [new Option('Custom', '', true, true)]),
      ...groups
        .filter(([, list]) => list.length)
        .map(([label, list]) =>
          el(
            'optgroup',
            { label },
            ...list.map((p) => new Option(p.name + (p.world ? ' · ' + p.world : ''), p.id)),
          ),
        ),
    )
    $('preset').value = found?.id ?? ''
  }
  $('preset').onchange = () => {
    const type = typeOf(shown),
      chosen = groupsOf(type)
        .flatMap(([, list]) => list)
        .find((p) => p.id === $('preset').value),
      some = everyone().filter((o) => shaped(o) && typeOf(o) === type)
    if (!chosen || !some.length) return
    change()
    const names = new Set(
      groupsOf(type)
        .flatMap(([, list]) => list.map((p) => p.name))
        .concat(types[type].name),
    )
    for (const o of some) {
      applyPreset(o, chosen, $('presetSized').checked)
      // Follow the preset's name until the piece has one of its own.
      if (names.has(o.name.replace(/ \d+$/, '')))
        o.name = chosen.name === 'Blank' ? types[type].name : chosen.name
    }
    redraw()
  }
  const pieceOf = (p) => {
    const kind = p.type === 'platform' ? 'Platform' : 'Prop',
      o = applyPreset(variant(kind, p.style), p, true)
    o.name = p.name === 'Blank' ? types[p.type].name : p.name
    return o
  }

  async function store(next, text) {
    const before = mine
    mine = next
    try {
      await files.savePresets({ presets: next })
      $('presetState').textContent = text
    } catch (e) {
      mine = before
      $('presetState').textContent = e.message
      notify('Could not save the presets. ' + e.message)
      // Someone else edited the file, so show what it holds now.
      await load()
    }
    render()
    listed()
    if (shown) choices(shown)
  }
  function unused(name) {
    const base = slug(name) || 'preset'
    let id = base
    for (let n = 2; mine.some((p) => p.id === id); n++) id = base + '-' + n
    return id
  }
  let removed = null
  function render() {
    const o = shown,
      type = o && typeOf(o)
    $('presetNew').hidden = !o
    $('presetNote').textContent = o
      ? 'Keeps the shape, colours, material and size of the selected ' +
        types[type].name.toLowerCase() +
        '. Pieces you have already placed never change with a preset.'
      : 'Select a platform or prop to save its settings as a preset.'
    $('presetList').replaceChildren(
      ...(removed
        ? [
            el(
              'div',
              { className: 'presetRow gone' },
              el('span', { textContent: 'Deleted ' + removed.p.name }),
              Object.assign(el('button', { textContent: 'Restore' }), {
                onclick() {
                  const { p, i } = removed
                  removed = null
                  store(mine.toSpliced(i, 0, p), 'Restored ' + p.name)
                },
              }),
            ),
          ]
        : []),
      ...mine.map((p, i) => {
        const shot = el('span', { className: 'shot' }),
          name = el('input', { value: p.name, maxLength: 48, ariaLabel: 'Preset name' }),
          button = (textContent, onclick, more = {}) =>
            el('button', { textContent, onclick, ...more })
        name.onchange = () => {
          const next = name.value.trim()
          if (!next) return (name.value = p.name)
          store(mine.with(i, { ...p, name: next }), 'Renamed to ' + next)
        }
        requestAnimationFrame(() => shot.isConnected && thumbnail(pieceOf(p), shot))
        return el(
          'div',
          { className: 'presetRow' },
          shot,
          el('div', {}, name, el('small', { textContent: types[p.type].name })),
          button('Place', () => {
            $('presetDialog').close()
            place(pieceOf(p))
          }),
          button(
            'Update',
            () => store(mine.with(i, presetOf(shown, p.name, p.id)), 'Updated ' + p.name),
            {
              disabled: type !== p.type,
              title:
                type === p.type
                  ? 'Replace its settings with the selected piece’s'
                  : 'Select a ' + types[p.type].name.toLowerCase() + ' to update this from',
            },
          ),
          button('Duplicate', () => {
            const copy = { ...structuredClone(p), name: p.name + ' copy' }
            copy.id = unused(copy.name)
            store(mine.toSpliced(i + 1, 0, copy), 'Duplicated ' + p.name)
          }),
          button(
            'Delete',
            () => {
              removed = { p, i }
              store(mine.toSpliced(i, 1), '')
            },
            { className: 'danger' },
          ),
        )
      }),
    )
    if (!mine.length && !removed)
      $('presetList').append(
        el('p', { className: 'note', textContent: 'You have no presets yet.' }),
      )
  }
  function open(naming) {
    $('presetState').textContent = ''
    removed = null
    render()
    $('presetDialog').showModal()
    if (!naming || !shown) return
    $('presetName').value = shown.name
    $('presetName').focus()
    $('presetName').select()
  }
  $('presetSave').onclick = () => open(true)
  $('presetManage').onclick = () => open(false)
  $('presetClose').onclick = () => $('presetDialog').close()
  $('presetNew').onsubmit = (e) => {
    e.preventDefault()
    const name = $('presetName').value.trim()
    if (!name || !shown) return
    store([...mine, presetOf(shown, name, unused(name))], 'Saved ' + name)
    $('presetName').value = ''
  }
  async function load() {
    try {
      const { presets, faults } = readPresets(await files.presets())
      mine = presets
      if (faults.length) notify('Some presets were left out. ' + faults[0])
    } catch (e) {
      notify('Could not read the presets. ' + e.message)
    }
    listed()
  }
  load()

  return {
    fields,
    // What the collision leaves out, if anything.
    collision(o) {
      if (o.pitch || o.roll) return 'Collision uses an upright box around the tilted piece.'
      const f = o.form ?? {}
      if (['twist', 'bend', 'leanX', 'leanZ', 'bulge', 'rough'].some((k) => f[k]))
        return o.kind === 'Platform'
          ? 'The top is solid exactly as it looks. Collision ignores the bend below it.'
          : 'Collision ignores the bend, so keep it for pieces players only pass.'
      const type = settingsType(o)
      if (type === 'platform' || type === 'solid' || types[type]?.boxes) return ''
      return o.yaw % 90 ? 'Collision uses an upright box around the turned piece.' : ''
    },
    // Blank pieces first, then presets, for the asset library.
    items: () => {
      const item = (category, type, p, note) => ({
        category,
        type,
        name: category === 'Blank' ? types[p.type].name : p.name,
        note,
        asset: p.id,
        load: () => pieceOf(p),
      })
      return [
        ...Object.keys(types).map((type) =>
          item(
            'Blank',
            'Shape it yourself',
            blank(type),
            presetSize(blank(type)).join(' × ') + ' m',
          ),
        ),
        ...mine.map((p) => item('Presets', 'My presets', p, types[p.type].name)),
        ...Object.keys(types).flatMap((type) =>
          startersOf(type).map((p) =>
            item('Presets', types[type].name + ' presets', p, 'Fully editable'),
          ),
        ),
      ]
    },
  }
}
