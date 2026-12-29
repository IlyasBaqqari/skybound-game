// What is hidden or locked while editing. This is only for the person at the desk: it is kept
// in the browser, never in the file, and a playtest shows everything.
export function createSight(studio) {
  const { layer, models, props, renderer, store } = studio,
    sight = { hidden: new Set(), locked: new Set() }
  const isHidden = (id) => sight.hidden.has(id),
    isLocked = (id) => sight.locked.has(id)
  // Models are made again after most edits, so this runs after each one.
  function applySight(all = false) {
    props.veil(all ? new Set() : sight.hidden)
    for (const id of sight.hidden) if (models.has(id)) models.get(id).visible = all
  }
  function keep() {
    const key = 'sight:' + studio.level,
      { hidden, locked } = sight
    const done =
      hidden.size || locked.size
        ? store.set(key, { hidden: [...hidden], locked: [...locked] })
        : store.remove(key)
    done.catch(() => {})
  }
  function setSight(kind, ids, on) {
    for (const id of ids) sight[kind][on ? 'add' : 'delete'](id)
    keep()
    if (kind === 'hidden') {
      if (!on) for (const id of ids) if (models.has(id)) models.get(id).visible = true
      applySight()
      props.sync(studio.draft.objects.filter((o) => o.kind === 'Prop'))
      studio.syncLand()
      renderer.shadowMap.needsUpdate = true
      // Something you can't see shouldn't be in hand.
      if (on && studio.everyone().some((o) => ids.includes(o?.id))) return studio.select(null)
    }
    studio.select(studio.selected)
  }
  async function loadSight(level) {
    const kept = await store.get('sight:' + level).catch(() => null)
    sight.hidden = new Set(kept?.hidden)
    sight.locked = new Set(kept?.locked)
  }
  // What the pointer can reach. Locked pieces let it through to what is behind them.
  const reachable = () =>
    layer.children.filter((m) => m !== props.root && m.visible && !isLocked(m.userData.id))
  Object.assign(studio, { sight, isHidden, isLocked, applySight, setSight, loadSight, reachable })
}
