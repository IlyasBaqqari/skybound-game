// Keep full triangle data only for the active page or a saved placement.
export function library($, native, thumbnail, game, storage, choose, notify) {
  let page = 0,
    matches = [],
    revision = 0
  const scope = () => (game.session.mode ? 'level' : 'world')
  async function filter(tab) {
    const ticket = ++revision
    const query = $('search').value.trim().toLowerCase(),
      group = $('nativeFamily').value
    page = 0
    if (tab === 'nativeTab') {
      matches = native.library.filter(
        (r) =>
          r.label !== 'start' &&
          (!$('nativeFamily').selectedIndex ||
            group === 'All copies' ||
            group === (r.family ?? 'Vegetation')) &&
          (r.label + ' ' + r.id).toLowerCase().includes(query),
      )
      if (group !== 'All copies') {
        const seen = new Set()
        matches = matches.filter((r) => {
          const key = native.familyKey(r)
          if (seen.has(key)) return false
          seen.add(key)
          return true
        })
      }
      if (!$('nativeFamily').selectedIndex && !query)
        matches.sort((a, b) => Number(!!b.p) - Number(!!a.p))
    } else {
      const keys = (await storage?.keys()) ?? []
      if (revision !== ticket) return
      matches = keys.filter(
        (k) =>
          k.startsWith('kit:' + scope() + ':') &&
          k
            .slice(k.indexOf(':', 4) + 1)
            .toLowerCase()
            .includes(query),
      )
    }
    render()
  }
  async function render() {
    const ticket = ++revision,
      start = page * 10
    $('variants').replaceChildren()
    $('older').disabled = !page
    $('newer').disabled = start + 10 >= matches.length
    $('pageNo').textContent = matches.length
      ? start + 1 + '–' + Math.min(start + 10, matches.length) + ' of ' + matches.length
      : 'No matches'
    for (const entry of matches.slice(start, start + 10)) {
      await new Promise(requestAnimationFrame)
      if (ticket !== revision || $('variants').hidden) return
      const o = typeof entry === 'string' ? await storage(entry) : native.replica(entry)
      if (!o || ticket !== revision) continue
      const b = document.createElement('button')
      const kind = o.kind ?? 'Replica'
      thumbnail(kind, o, b)
      b.lastChild.textContent = o.name
      b.title = o.name + ' · ' + [o.w, o.h, o.d].map((v) => v.toFixed(1)).join(' × ') + ' m'
      b.onclick = () => {
        choose(o, kind)
        for (const item of $('variants').children) item.classList.toggle('on', item === b)
      }
      $('variants').append(b)
    }
  }
  $('older').onclick = () => {
    page--
    render()
  }
  $('newer').onclick = () => {
    page++
    render()
  }
  $('nativeFamily').onchange = () => filter('nativeTab')
  async function save(o) {
    const value = o.native ? native.replica(native.entries.get(o.id)) : o
    if (!storage || !value) return notify('Cannot save this variant')
    try {
      await storage('kit:' + scope() + ':' + o.name, { ...value, name: o.name })
      notify('Saved to Assets › Saved · ' + o.name)
      if ($('savedTab').classList.contains('on')) filter('savedTab')
    } catch {
      notify('Could not save this variant. Check browser storage.')
    }
  }
  return { filter, save }
}
