const vec = (v) => ({ x: v.x, y: v.y, z: v.z })

// The lists of placed pieces, original pieces and saved views.
export function createSceneList(studio) {
  const { $, camera, change, current, isGroup, native, notify, orbit, select } = studio
  function button(parent, title, fn, on = false) {
    const b = document.createElement('button')
    b.textContent = title
    b.onclick = fn
    b.classList.toggle('on', on)
    $(parent).append(b)
  }
  // Several pieces in a file can share a name, so show the id as well.
  const titleOf = (o) => (studio.draft.world ? o.name + ' · ' + o.id : o.name)
  // Groups take one row. Opening one lists its pieces under it.
  const PAGE = 60
  let rows = PAGE
  function hierarchy() {
    const q = $('findPlaced').value.trim().toLowerCase(),
      open = isGroup() ? studio.selected : current()?.group,
      seen = new Map(),
      list = []
    for (const o of studio.draft.objects) {
      if (q && !titleOf(o).toLowerCase().includes(q)) continue
      if (!o.group || q) list.push({ id: o.id, name: titleOf(o) })
      else if (!seen.has(o.group)) {
        const row = { id: o.group, group: true, pieces: [] }
        seen.set(o.group, row)
        list.push(row)
      }
      seen.get(o.group)?.pieces.push(o)
    }
    list.sort((a, b) => !!b.group - !!a.group)
    $('objects').replaceChildren()
    const go = (id) => () => {
      select(id)
      $('focus').click()
    }
    for (const row of list.slice(0, rows)) {
      const name = row.group ? studio.groups.titleOf(row.pieces) : row.name
      button('objects', name, go(row.id), studio.selected === row.id)
      if (row.group) $('objects').lastChild.classList.add('groupRow')
      if (row.id !== open) continue
      for (const o of row.pieces.slice(0, rows)) {
        button('objects', titleOf(o), go(o.id), studio.selected === o.id)
        $('objects').lastChild.classList.add('inGroup')
      }
    }
    const most = Math.max(list.length, seen.get(open)?.pieces.length ?? 0)
    if (most > rows)
      button('objects', 'Show more', () => {
        rows += PAGE * 3
        hierarchy()
      })
    if (!list.length) $('objects').textContent = q ? 'Nothing matches that search.' : ''
    originalList()
    $('marks').replaceChildren()
    studio.draft.bookmarks.forEach((b, i) =>
      button('marks', 'View ' + (i + 1), () => {
        orbit.target.copy(b.target)
        camera.position.copy(b.eye)
        orbit.update()
      }),
    )
  }
  function originalList() {
    const q = $('findOriginal').value.toLowerCase()
    const list = Array.from(native.entries.values()).filter((r) =>
      (native.describe(r).name + ' ' + r.id + ' ' + (studio.draft.edits[r.id]?.name || ''))
        .toLowerCase()
        .includes(q),
    )
    const start = studio.sourcePage * 24
    $('originals').replaceChildren()
    for (const r of list.slice(start, start + 24)) {
      const o = studio.draft.edits[r.id]
      button(
        'originals',
        (o?.removed ? 'Hidden · ' : '') + (o?.name ?? native.describe(r).name),
        () => {
          select(r.id)
          $('focus').click()
        },
        studio.selected === r.id,
      )
    }
    $('prevPage').disabled = !studio.sourcePage
    $('nextPage').disabled = start + 24 >= list.length
  }
  $('findPlaced').oninput = () => {
    rows = PAGE
    hierarchy()
  }
  $('findOriginal').oninput = () => {
    studio.sourcePage = 0
    originalList()
  }
  $('prevPage').onclick = () => {
    studio.sourcePage--
    originalList()
  }
  $('nextPage').onclick = () => {
    studio.sourcePage++
    originalList()
  }
  $('bookmark').onclick = () => {
    if (studio.draft.bookmarks.length >= 20) return notify('20 viewpoints saved')
    change()
    studio.draft.bookmarks.push({ eye: vec(camera.position), target: vec(orbit.target) })
    hierarchy()
  }
  Object.assign(studio, { hierarchy })
}
