// Undo and redo. A step shares every piece that did not change with the one before.
export function createHistory(studio) {
  const { $, chrome, copyOf, invalidate, lands, renderer } = studio
  const past = [],
    future = [],
    keys = new Set()
  function setDirty(value) {
    invalidate()
    studio.dirty = value
    $('dirty').textContent = value ? 'Save' : 'Saved'
    $('save').classList.toggle('todo', value)
    $('undo').disabled = !past.length
    $('redo').disabled = !future.length
    if (value) studio.minimap.refresh()
  }
  // Undo steps share the copy of every piece that didn't change between them.
  const copies = new WeakMap()
  function unchanged(o, copy) {
    const keys = Object.keys(o)
    return (
      keys.length === Object.keys(copy).length &&
      keys.every((k) =>
        k === 'arrows' ? JSON.stringify(o[k]) === JSON.stringify(copy[k]) : o[k] === copy[k],
      )
    )
  }
  function keep(o) {
    const last = copies.get(o)
    if (last && unchanged(o, last)) return last
    const copy = copyOf(o)
    copies.set(o, copy)
    return copy
  }
  // Bring a step back as pieces that can be edited without changing the step.
  function revive(entry) {
    const objects = entry.draft.objects.map((copy) => {
      const o = copyOf(copy)
      copies.set(o, copy)
      return o
    })
    return { ...entry, draft: { ...entry.draft, objects } }
  }
  function snapshot(soil = false) {
    if (soil)
      return {
        soil: true,
        brushes: studio.draft.brushes.map((b) => (b.id ? { ...b } : b)),
        volumes: studio.draft.volumes.slice(),
        strokes: lands().map((o) => [o.id, o.strokes]),
      }
    // Replica geometry is immutable; keep a single copy throughout undo history.
    const copy = structuredClone({ ...studio.draft, objects: [] })
    copy.objects = studio.draft.objects.map(keep)
    return {
      draft: copy,
      music: studio.music,
      selected: studio.selected,
      picks: new Set(studio.picks),
    }
  }
  function change(soil = false) {
    // Any edit can cover the ground or clear it, so plant the grass again once it's done.
    studio.bare = true
    // Scrolling a number through many values is one step back.
    if (chrome.scrub.joins()) return setDirty(true)
    past.push(snapshot(soil))
    if (past.length > 50) past.shift()
    future.length = 0
    setDirty(true)
  }
  // Back out of an edit that turned out to be impossible, leaving no undo step.
  function cancelChange() {
    const entry = revive(past.pop())
    studio.draft = entry.draft
    studio.music = entry.music
    setDirty(past.length > 0)
  }
  // The name, goal, rules and what the player has aren't part of the scene, and the land, its height and what
  // surrounds it change in place. The rest needs the world built again.
  const fixed = (world) =>
    world &&
    JSON.stringify({
      ...world,
      name: '',
      goal: 0,
      rules: '',
      player: null,
      ground: { ...world.ground, height: 0, sea: 0, below: 0, open: 0 },
    })
  const groundMade = ({ world, land, brushes, volumes, pools }) =>
    JSON.stringify([world, land, brushes, volumes, pools])
  function restore(from, to) {
    if (!from.length) return
    const entry = from.pop()
    to.push(snapshot(entry.soil))
    if (entry.soil) {
      const { brushes, volumes, objects } = studio.draft,
        same = (a, b) => a.length === b.length && a.every((item, i) => item === b[i]),
        // Dig and Grow leave the ground's own heights alone, so only they need undoing.
        only =
          same(brushes, entry.brushes) &&
          [...entry.strokes].every(
            ([id, strokes]) => objects.find((item) => item.id === id)?.strokes === strokes,
          ),
        moved = [...volumes, ...entry.volumes].filter(
          (op) => volumes.includes(op) !== entry.volumes.includes(op),
        )
      studio.draft.brushes = entry.brushes
      studio.draft.volumes = entry.volumes
      for (const [id, strokes] of entry.strokes) {
        const o = studio.draft.objects.find((item) => item.id === id)
        if (o) o.strokes = strokes
      }
      if (only && studio.volume.restroke(moved)) studio.basins.rebuild(false)
      else studio.rebuildTerrain()
      studio.refitLand()
      studio.fields()
      renderer.shadowMap.needsUpdate = true
    } else {
      const activeTool = studio.brush || studio.liquid
      const before = fixed(studio.draft.world),
        ground = groundMade(studio.draft),
        { brushes, volumes } = studio.draft
      ;({
        draft: studio.draft,
        music: studio.music,
        selected: studio.selected,
        picks: studio.picks,
      } = revive(entry))
      // Settings such as the climate need the world built again.
      if (fixed(studio.draft.world) !== before)
        return studio.load(studio.level, true, {
          draft: studio.draft,
          music: studio.music,
          dirty: true,
          history: true,
        })
      // The ground is as it was, so only what stands on it is drawn again.
      const same = groundMade(studio.draft) === ground
      if (same) Object.assign(studio.draft, { brushes, volumes })
      studio.refresh(!same)
      studio.landscape.render()
      if (studio.draft.world) {
        $('sceneTitle').textContent = studio.draft.world.name
        studio.files.preview(studio.draft)
      }
      if (activeTool) studio.landTool(activeTool)
    }
    setDirty(true)
  }
  $('undo').onclick = () => restore(past, future)
  $('redo').onclick = () => restore(future, past)
  Object.assign(studio, { past, future, keys, setDirty, change, cancelChange })
}
