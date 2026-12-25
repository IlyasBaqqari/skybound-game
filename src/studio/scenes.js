import { sets, courseInfo, names } from '../levels/campaign.js'
import { worlds } from '../worlds/shared/portal.js'

function landscape(i) {
  const [sky, back, front] = [
    ['#69c4f6', '#4675a3', '#3e925c'],
    ['#ffc58a', '#dd8146', '#944338'],
    ['#55d6f4', '#438886', '#16769d'],
  ][i]
  const details = [
    '<path fill="#f2fdff" d="M124 64L171 8l42 47-27-10-12 7-13-14z"/><path fill="#63a15e" d="M0 70l42-22 96 24 92-15 70 18v95H0z"/><path fill="#225345" d="M60 29L40 76h40zM22 43L4 82h36zM237 38l-23 48h46z"/>',
    '<path fill="#b15131" d="M0 95L18 31h60l10 53 65 4 10-43h28l10 43 24-66h46l29 63v88H0z"/><path fill="#ffb252" d="M18 31h60l2 8H15zM225 22h46l4 7h-53z"/><path fill="#70314b" d="M108 93l13-58h10l9 57z"/>',
    '<path fill="#166077" d="M180 86l42-71 45 71z"/><path fill="#ffa258" d="M204 45l18-30 15 27-10-6-6 10-5-11z"/><path fill="#00c3cd" d="M0 72h300v90H0z"/><ellipse cx="94" cy="79" rx="60" ry="10" fill="#ffe49f"/><path stroke="#7d513d" stroke-width="5" d="M91 80l-6-36"/><path fill="#166b48" d="M85 45Q55 23 40 56l37-9-19 20 27-16 31 11-19-16 29 3Q103 24 85 45"/>',
  ][i]
  const svg =
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 300 170"><path fill="' +
    sky +
    '" d="M0 0h300v170H0z"/><circle cx="114" cy="27" r="16" fill="#fff5c1"/><path fill="' +
    back +
    '" d="M0 90l79-53 34 39 58-68 71 65 58-30v130H0z"/><path fill="' +
    front +
    '" d="M0 60l144 32 156-30v110H0z"/>' +
    details +
    '</svg>'
  return 'url("data:image/svg+xml,' + encodeURIComponent(svg) + '")'
}

// Course order is editorial. Persist using the same IDs as the existing drafts.
export function scenes($, storage, load, getLevel) {
  const dialog = $('browser'),
    grid = $('catalogue'),
    search = $('sceneSearch')
  const titles = [...worlds.map((w) => w.name), ...names]
  let scope = 'All',
    saved = new Set(),
    pins = []
  try {
    pins = JSON.parse(sessionStorage.getItem('studio-pins') || '[]')
  } catch {}
  function render() {
    grid.replaceChildren()
    const query = search.value.trim().toLowerCase()
    function group(title, ids) {
      const section = document.createElement('section')
      const heading = document.createElement('h3')
      heading.textContent = title
      section.append(heading)
      for (const id of ids) {
        const course = id >= 3 ? courseInfo(id - 2) : null
        if ((scope === 'Pinned' && !pins.includes(id)) || (scope === 'Drafts' && !saved.has(id)))
          continue
        if ((scope === 'Worlds' && course) || (scope === 'Levels' && !course)) continue
        const subtitle = course
          ? course.skill
          : worlds[id].total + ' collectibles · ' + (id === 2 ? 'Checkpoint' : 'Standard')
        if (!(titles[id] + ' ' + title + ' ' + subtitle).toLowerCase().includes(query)) continue
        const tile = document.createElement('div')
        tile.className = course ? 'courseCard' : 'worldCard'
        tile.dataset.scene = id
        if (!course) tile.style.setProperty('--landscape', landscape(id))
        tile.style.setProperty('--tone', course?.color ?? ['#90efad', '#ffc088', '#80d8ff'][id])
        const open = document.createElement('button')
        open.className = 'openScene'
        open.innerHTML =
          '<small>' +
          (course ? 'LEVEL ' + String(id - 2).padStart(2, '0') : 'WORLD 0' + (id + 1)) +
          (saved.has(id) ? ' · SAVED' : '') +
          '</small><b>' +
          titles[id] +
          '</b><span>' +
          subtitle +
          '</span>'
        if (id === getLevel()) {
          open.classList.add('current')
          open.querySelector('small').append(' · OPEN')
        }
        open.onclick = () => {
          dialog.close()
          if (id !== getLevel()) load(id)
        }
        const pin = document.createElement('button')
        pin.textContent = pins.includes(id) ? '★' : '☆'
        pin.title = (pins.includes(id) ? 'Unpin ' : 'Pin ') + titles[id]
        pin.className = 'pin'
        pin.onclick = () => {
          pins = pins.includes(id) ? pins.filter((n) => n !== id) : [...pins, id]
          try {
            sessionStorage.setItem('studio-pins', JSON.stringify(pins))
          } catch {}
          render()
        }
        tile.append(open, pin)
        section.append(tile)
      }
      if (section.children.length > 1) grid.append(section)
    }
    group('Playground worlds', [0, 1, 2])
    for (const set of sets)
      group(
        set.title,
        set.ids.map((id) => id + 2),
      )
    if (!grid.childElementCount)
      grid.textContent = 'No matching scenes. Try All or clear the search.'
  }
  $('browse').onclick = async () => {
    search.value = ''
    dialog.showModal()
    search.focus()
    try {
      saved = new Set(
        ((await storage?.keys()) ?? [])
          .filter((k) => String(k).startsWith('scene:'))
          .map((k) => Number(k.split(':')[1])),
      )
    } catch {}
    render()
  }
  $('closeBrowser').onclick = () => dialog.close()
  search.oninput = render
  $('filters').onclick = (e) => {
    if (e.target.tagName !== 'BUTTON') return
    scope = e.target.textContent
    for (const b of $('filters').children) b.classList.toggle('on', b === e.target)
    render()
  }
  const sequence = [0, 1, 2, ...sets.flatMap((s) => s.ids.map((id) => id + 2))]
  function step(d) {
    load(sequence[(sequence.indexOf(getLevel()) + d + sequence.length) % sequence.length])
  }
  $('prevScene').onclick = () => step(-1)
  $('nextScene').onclick = () => step(1)
  return (id) => {
    $('sceneTitle').textContent = titles[id]
    $('sceneType').textContent =
      id < 3
        ? 'World 0' + (id + 1)
        : sets[courseInfo(id - 2).set].title + ' / ' + String(id - 2).padStart(2, '0')
    $('level').selectedIndex = id
  }
}
