import { icon } from '../dom.js'
import { flatten, homeOf, pathTo, sceneTree, signOf } from './scene-tree.js'

const vec = (v) => ({ x: v.x, y: v.y, z: v.z })
const ROW = 32,
  // A press this soon after another on the same row is a double click.
  TWICE = 380

// Everything in the scene, to find, pick, name, sort into groups, hide and lock. Only the rows
// in view exist, so it stays quick however much a world holds.
export function createSceneList(studio) {
  const {
    $,
    camera,
    change,
    chrome,
    everyone,
    isGroup,
    native,
    notify,
    orbit,
    redraw,
    select,
    ui,
  } = studio
  const box = $('sceneRows'),
    // Sections are open and everything else closed, until you say otherwise.
    turned = new Set(),
    isOpen = (node) => !!(node.section && node.key !== 'section:originals') !== turned.has(node.key)
  let tree = [],
    rows = [],
    shown = null,
    naming = null,
    anchor = null,
    query = '',
    level = null

  // ---- What isn't a placed piece
  const visit = (page, act) => () => {
    chrome.open(page)
    act()
  }
  function others() {
    const { draft } = studio
    return {
      water: studio.basins.rows().map(({ pool, name, show }, i) => ({
        key: 'pool:' + (pool.id ?? i),
        name,
        sign: pool.kind === 'Lava' ? 'lava' : 'water',
        open: visit('terrainTab', () => {
          studio.landPage('pools')
          show()
        }),
      })),
      routes: [
        ...(draft.routes ?? []).map((r) => ({
          key: r.id,
          name: r.name,
          sign: 'route',
          open: visit('routesTab', () => studio.routes.choose(r.id)),
          rename: (name) => (r.name = name),
        })),
        ...studio.paths.rows().map((p) => ({
          key: 'path:' + p.id,
          name: p.name,
          sign: 'paths',
          open: visit('pathsTab', () => studio.paths.choose(p.id)),
        })),
        ...studio.areas.list().map((o) => ({
          key: o.id,
          name: o.name,
          sign: 'place',
          ids: [o.id],
          select: o.id,
        })),
      ],
      ...Object.groupBy(originals(), (row) => row.home),
    }
  }
  // What was already in the world. Pickups and the like are listed with the ones you add.
  const originals = () =>
    Array.from(native.entries.values(), (r) => {
      const o = studio.draft.edits[r.id],
        piece = native.describe(r),
        { name } = piece,
        home = homeOf(piece),
        listed = ['essentials', 'collectibles'].includes(home),
        own = r.part ? '' : r.id.split(':').slice(1).join(':')
      return {
        key: r.id,
        name: o && o.name !== name ? o.name : own ? name.slice(0, -own.length - 3) : name,
        also: r.id,
        home: listed ? home : studio.draft.world ? 'code' : 'originals',
        sign: listed ? signOf(piece) : r.stand ? 'tree' : 'box',
        ids: [r.id],
        select: r.id,
        gone: !!o?.removed,
      }
    })

  // ---- Drawing it
  let held = new Set()
  const every = (ids, test) => !!ids?.length && ids.every(test)
  function rowNode({ node, depth, opened }, i) {
    const row = document.createElement('div')
    row.className = 'treeRow'
    row.dataset.row = i
    row.style.top = i * ROW + 'px'
    row.style.paddingLeft = 6 + depth * 16 + 'px'
    row.setAttribute('role', 'treeitem')
    const open = opened ?? isOpen(node),
      arrow = node.children
        ? `<button class="turn" data-act="fold" aria-label="${open ? 'Close' : 'Open'}">${icon(open ? 'down' : 'right')}</button>`
        : '<i class="turn"></i>'
    if (node.children) row.setAttribute('aria-expanded', open)
    if (node.section) {
      row.classList.add('sectionRow')
      row.innerHTML = arrow + '<b class="name"></b>'
    } else {
      const hidden = every(node.ids, studio.isHidden),
        locked = every(node.ids, studio.isLocked),
        toggles = node.piece
          ? `<button data-act="locked" class="sight ${locked ? 'on' : ''}" title="${locked ? 'Unlock' : 'Lock'}">${icon(locked ? 'locked' : 'unlocked')}</button>` +
            `<button data-act="hidden" class="sight ${hidden ? 'on' : ''}" title="${hidden ? 'Show' : 'Hide'}">${icon(hidden ? 'hidden' : 'shown')}</button>`
          : ''
      row.innerHTML =
        arrow +
        `<span class="sign ${node.sign}">${icon(node.sign === 'lava' ? 'water' : node.sign)}</span><span class="name"></span>` +
        toggles
      const on = every(node.ids, (id) => held.has(id))
      row.classList.toggle('on', on)
      // Its whole group is held, rather than this one.
      row.classList.toggle(
        'within',
        on && node.group === studio.selected && node.key !== node.group,
      )
      row.classList.toggle('off', hidden || !!node.gone)
    }
    row.querySelector('.name').textContent = node.name
    row.title = node.name
    if (naming === node.key) {
      const input = document.createElement('input')
      input.id = 'rowName'
      input.maxLength = 52
      input.setAttribute('aria-label', 'Name')
      input.value = node.name
      input.onchange = input.onblur = () => nameIt(node, input.value.trim())
      row.querySelector('.name').replaceWith(input)
    }
    return row
  }
  function draw() {
    if (naming && ui.activeElement?.id === 'rowName') return
    const from = Math.max(0, Math.floor(box.scrollTop / ROW) - 6),
      to = Math.min(rows.length, Math.ceil((box.scrollTop + box.clientHeight) / ROW) + 6)
    $('sceneAll').style.height = rows.length * ROW + 'px'
    $('sceneAll').replaceChildren(...rows.slice(from, to).map((row, i) => rowNode(row, from + i)))
    $('sceneNone').hidden = rows.length > 0
    $('sceneNone').textContent = query ? 'Nothing matches' : 'Nothing here yet'
  }
  function hierarchy() {
    marks()
    if (chrome.tool !== 'sceneTab') return
    if (level !== studio.level) {
      // Another world starts afresh, without the last one's search.
      level = studio.level
      turned.clear()
      shown = anchor = null
      $('findPlaced').value = query = ''
    }
    tree = sceneTree(studio.draft, studio.groups, others())
    held = new Set(
      everyone()
        .filter(Boolean)
        .map((o) => o.id),
    )
    // Something picked in the world is brought into view here.
    const id = isGroup() && studio.selected === '*' ? [...held][0] : studio.selected,
      fresh = id && id !== shown
    shown = id
    if (fresh) for (const key of pathTo(tree, id)) reveal(key)
    rows = flatten(tree, isOpen, query)
    draw()
    if (!fresh) return
    const i = rows.findIndex(({ node }) => node.select === id)
    if (i < 0) return
    const top = i * ROW,
      { scrollTop, clientHeight } = box
    if (top < scrollTop || top > scrollTop + clientHeight - ROW)
      box.scrollTop = top - clientHeight / 2
  }
  function reveal(key) {
    const usual = key.startsWith('section:') && key !== 'section:originals'
    turned[usual ? 'delete' : 'add'](key)
  }
  function fold(node) {
    turned[turned.has(node.key) ? 'delete' : 'add'](node.key)
    rows = flatten(tree, isOpen, query)
    draw()
  }
  box.addEventListener('scroll', draw, { passive: true })
  new ResizeObserver(draw).observe(box)
  $('findPlaced').oninput = () => {
    query = $('findPlaced').value.trim().toLowerCase()
    rows = flatten(tree, isOpen, query)
    box.scrollTop = 0
    draw()
  }

  // ---- Names
  function rename(node) {
    if (!node.rename) return
    naming = node.key
    draw()
    ui.getElementById('rowName')?.select()
  }
  function nameIt(node, name) {
    if (naming !== node.key) return
    naming = null
    // Its count is part of the name it was given, not one that you chose.
    if (name && name !== node.name) {
      change()
      node.rename(name)
      redraw()
    }
    hierarchy()
  }
  function stopNaming() {
    naming = null
    ui.activeElement?.blur()
    draw()
  }

  // ---- Picking
  const rowAt = (e) => rows[e.target.closest?.('.treeRow')?.dataset.row]
  function pick(node, e) {
    if (node.section || (!node.ids && !node.open)) return fold(node)
    if (node.open) return node.open()
    if (node.piece && (e.metaKey || e.ctrlKey)) studio.pickToo(node.ids)
    else if (node.piece && e.shiftKey && anchor) {
      const [a, b] = [anchor, node.key].map((key) => rows.findIndex((row) => row.node.key === key))
      if (a < 0 || b < 0) return
      const some = rows.slice(Math.min(a, b), Math.max(a, b) + 1)
      shown = null
      return studio.pickAll(some.flatMap(({ node }) => (node.piece ? node.ids : [])))
    } else if (node.select) {
      shown = node.select
      select(node.select)
    } else if (node.piece) {
      shown = node.ids[0]
      studio.pickAll(node.ids)
    } else fold(node)
    anchor = node.key
  }
  let press = null,
    last = { key: null, at: 0 }
  box.addEventListener('pointerdown', (e) => {
    const row = rowAt(e)
    if (!row || e.button !== 0 || e.target.closest('input')) return
    press = { row, x: e.clientX, y: e.clientY, act: e.target.closest('[data-act]')?.dataset.act }
  })
  window.addEventListener('pointermove', (e) => {
    if (!press) return
    if (!press.drag) {
      const { row, act, x, y } = press
      if (act || !row.node.piece || Math.hypot(e.clientX - x, e.clientY - y) < 6) return
      startDrag(row.node)
    }
    drag(e)
  })
  window.addEventListener('pointerup', () => {
    const { row, act, drag: dragged } = press ?? {}
    press = null
    if (!row) return
    if (dragged) return drop(dragged)
    const { node } = row
    if (act === 'fold') return fold(node)
    if (act)
      return studio.setSight(act, node.ids, !every(node.ids, (id) => studio.sight[act].has(id)))
  })
  // Clicks are counted here, as picking something draws the rows again between them.
  box.addEventListener('click', (e) => {
    const row = rowAt(e)
    if (!row || e.target.closest('[data-act], input') || moved) return (moved = false)
    const now = performance.now(),
      { node } = row,
      twice = last.key === node.key && now - last.at < TWICE
    last = { key: node.key, at: twice ? 0 : now }
    if (!twice) return pick(node, e)
    if (e.target.closest('.name') && node.rename) rename(node)
    else if (node.select || node.piece) $('focus').click()
  })
  window.addEventListener('pointercancel', () => {
    if (press?.drag) endDrag()
    press = null
  })
  box.addEventListener('pointermove', (e) => {
    const { node } = rowAt(e) ?? {}
    if (press || e.buttons) return
    if (node?.ids && !every(node.ids, studio.isHidden))
      studio.preview(node.select ?? node.key, node.ids)
    else studio.clearHover()
  })
  box.addEventListener('pointerleave', () => studio.clearHover())

  // ---- Dragging into and out of groups
  let moved = false
  const tag = $('dragTag')
  function startDrag(node) {
    // One piece of a held group comes out by itself. Several picked by hand move together.
    const picked = studio.selected === '*' && node.ids.every((id) => held.has(id))
    press.drag = { ids: picked ? [...held] : node.ids, to: undefined }
    tag.textContent = picked ? held.size + ' pieces' : node.name
    tag.hidden = false
    studio.clearHover()
  }
  function drag(e) {
    const { clientX: x, clientY: y } = e,
      edge = box.getBoundingClientRect(),
      over = ui.elementFromPoint(x, y)?.closest?.('.treeRow'),
      node = rows[over?.dataset.row]?.node
    tag.style.transform = `translate(${x + 12}px, ${y + 10}px)`
    if (y < edge.top + 26) box.scrollTop -= 9
    else if (y > edge.bottom - 26) box.scrollTop += 9
    const inside = x > edge.left && x < edge.right && y > edge.top && y < edge.bottom
    // Over a group, or anything in it, joins it. Over the rest of the list leaves one.
    press.drag.to = inside ? (node?.group ?? null) : undefined
    for (const row of $('sceneAll').children) {
      const { group } = rows[row.dataset.row].node
      row.classList.toggle('into', !!group && group === press.drag.to)
    }
  }
  function endDrag() {
    tag.hidden = true
    moved = true
    setTimeout(() => (moved = false))
    draw()
  }
  function drop({ ids, to }) {
    endDrag()
    if (to === undefined) return
    const some = new Set(ids),
      list = studio.draft.objects.filter((o) => some.has(o.id) && (o.group ?? null) !== to)
    if (!list.length) return
    change()
    for (const o of list)
      if (to) o.group = to
      else delete o.group
    redraw()
  }

  // ---- Saved views, beside the other camera buttons
  function marks() {
    const { bookmarks } = studio.draft
    $('marks').replaceChildren(
      ...bookmarks.map((b, i) => {
        const holder = document.createElement('span'),
          go = document.createElement('button'),
          gone = document.createElement('button')
        go.textContent = i + 1
        go.title = 'Saved view ' + (i + 1)
        go.onclick = () =>
          studio.glide(camera.position.clone().copy(b.eye), orbit.target.clone().copy(b.target))
        gone.className = 'gone'
        gone.title = gone.ariaLabel = 'Remove view ' + (i + 1)
        gone.innerHTML = icon('close')
        gone.onclick = () => {
          change()
          studio.draft.bookmarks = bookmarks.filter((other) => other !== b)
          marks()
        }
        holder.append(go, gone)
        return holder
      }),
    )
  }
  $('bookmark').onclick = () => {
    if (studio.draft.bookmarks.length >= 20) return notify('20 views saved')
    change()
    studio.draft.bookmarks.push({ eye: vec(camera.position), target: vec(orbit.target) })
    marks()
  }
  Object.assign(studio, { hierarchy, stopNaming })
}
