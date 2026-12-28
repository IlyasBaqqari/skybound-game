import { variant } from '../worlds/format/assets.js'
import { fieldsOf, formOf, idleOf, trimForm, types } from '../worlds/format/generic.js'
import {
  applyPreset,
  blank,
  matches,
  originalsOf,
  presetOf,
  readPresets,
  startersOf,
} from '../worlds/format/presets.js'
import { partsOf, settingsType, typeOf } from '../worlds/format/styles.js'
import { surfaces } from '../worlds/format/surfaces.js'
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
  // Choosing one part's material first gives the others the one the whole piece had.
  function wear(o, key, id) {
    const parts = partsOf(o)
    if (!parts.some((p) => p.key === key)) return
    const next = {
      ...(o.materials ?? (o.material && Object.fromEntries(parts.map((p) => [p.key, o.material])))),
    }
    if (id) next[key] = id
    else delete next[key]
    if (o.material) o.sideColor = null
    o.material = null
    o.sides = undefined
    o.materials = Object.keys(next).length ? next : undefined
  }
  // A part of the piece: its material, and its colour when it has one to change.
  function partRow({ key, name }, f) {
    const field = key + 'Color',
      select = el(
        'select',
        { ariaLabel: name + ' material' },
        new Option('Original', ''),
        ...Object.entries(surfaces).map(([id, s]) => new Option(s.name, id)),
      ),
      colour = f && el('input', { type: 'color', ariaLabel: name + ' colour' }),
      reset =
        f &&
        el('button', {
          className: 'undoOne',
          title: 'Use the original colour',
          ariaLabel: 'Use the original colour for ' + name.toLowerCase(),
          textContent: '↺',
        }),
      paint = (v) => {
        change()
        edit(field, v)
        redraw()
      }
    select.onchange = () => {
      change()
      for (const o of same(shown)) wear(o, key, select.value)
      redraw()
    }
    if (f) {
      colour.onchange = () => paint(colour.value)
      reset.onclick = () => paint(f.usual)
    }
    return {
      node: el(
        'div',
        { className: 'partRow' },
        el('span', { textContent: name }),
        select,
        ...(f ? [colour, reset] : []),
      ),
      show(v, o) {
        const id = o.material ?? o.materials?.[key] ?? ''
        select.value = id
        if (!f) return
        const own = v !== f.usual
        colour.value = own ? v : (surfaces[id]?.color ?? v)
        reset.style.visibility = own ? '' : 'hidden'
      },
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
  const looksOf = 'Materials and colours'
  // The game's own models each have parts of their own.
  const builtFor = (o) =>
    settingsType(o) ??
    'original ' +
      partsOf(o)
        .map(({ name }) => name)
        .join()
  function build(o) {
    const type = settingsType(o),
      made = partsOf(o)
    built = builtFor(o)
    rows = {}
    const fields = fieldsOf(type),
      parts = { [looksOf]: [], Shape: [], 'Bend and twist': [] }
    if (!type)
      for (const part of made) {
        rows[part.key] = partRow(part)
        parts[looksOf].push(rows[part.key].node)
      }
    for (const [key, f] of Object.entries(fields)) {
      const part = f.color && made.find((p) => p.key + 'Color' === key)
      rows[key] = part ? partRow(part, f) : row(key, f)
      const own = types[type]?.fields[key]
      parts[f.color ? looksOf : own ? 'Shape' : 'Bend and twist'].push(rows[key].node)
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
                'One of the game’s own models. Change its materials, resize and bend it here, or choose a blank preset to change how it is built.',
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
    if (built !== builtFor(o)) build(o)
    const form = formOf(type, o.form),
      hidden = idleOf(type, o.form)
    for (const [key, { node, show }] of Object.entries(rows)) {
      node.hidden = hidden.has(key)
      show(form[key], o)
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
        thumbnail(shot, () => pieceOf(p))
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
    // The pieces with settings of their own, for the asset library: one to shape yourself for
    // each type, then your presets, then the ready-made ones.
    items: () => {
      const item = (p, name, note) => ({
        shape: p.type,
        name,
        note,
        asset: p.id,
        load: () => pieceOf(p),
      })
      return Object.entries(types).flatMap(([type, { name }]) => [
        item(blank(type), 'Custom ' + name.toLowerCase(), 'Shape your own'),
        ...mine.filter((p) => p.type === type).map((p) => item(p, p.name, 'My preset')),
        ...startersOf(type).map((p) => item(p, p.name, 'Adjustable')),
      ])
    },
  }
}
