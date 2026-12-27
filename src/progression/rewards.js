import { nextWorld, worlds } from '../worlds/registry.js'
import { outfits } from '../cosmetics/outfits.js'
import { sliceSlotCost } from '../player/abilities.js'
import '../../styles/rewards.css'

const $ = (id) => document.getElementById(id)
const portalArt = `<svg class="rewardArt" viewBox="0 0 120 120" aria-hidden="true">
<path fill="#8be4de" opacity=".25" d="M17 91V20Q60-4 103 20V91Z"/>
<ellipse cx="60" cy="96" rx="51" ry="17" fill="#14292f"/>
<ellipse cx="60" cy="91" rx="46" ry="15" fill="#f1ae47" stroke="#f7e399" stroke-width="5"/>
<ellipse cx="60" cy="89" rx="36" ry="10" fill="#fff6a2"/>
<g stroke="#c7f2ef" stroke-width="3" stroke-linecap="round"><path d="M25 79V42M94 72V27M78 49v14M41 81V57M53 46V18M66 84V68"/></g>
<path fill="#fff" d="M63 35l5 13 11 4-11 5-5 13-5-13-11-5 11-4z"/></svg>`
export const slotArt = `<svg class="rewardArt" viewBox="0 0 120 120" aria-hidden="true">
<rect x="28" y="12" width="80" height="80" rx="19" fill="#169c9c" stroke="#8be4d2" stroke-width="5"/>
<rect x="12" y="28" width="80" height="80" rx="19" fill="#16333b" stroke="#83e2c5" stroke-width="5"/>
<path d="M52 49v38M33 68h38" stroke="#8be4c6" stroke-linecap="round" stroke-width="9"/></svg>`
const mystery =
  '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 10V7a5 5 0 0 1 10 0v3"/><rect x="4" y="10" width="16" height="12" rx="3"/><path d="M12 14v4"/></svg>'
const check = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m4 12 5 5L20 6"/></svg>'

export function milestones(index, first, end) {
  const steps = outfits.slice(first, end).map(({ name, cost, accent }, i) => ({
    name,
    cost,
    accent,
    look: first + i,
    type: 'Outfit',
    kind: 'New outfit',
  }))
  const destination = worlds[nextWorld(index)]
  steps.push({
    cost: worlds[index].goal,
    kind: 'World portal',
    name: destination ? destination.name + ' portal' : 'Outer ring charged',
    type: 'Portal',
    art: portalArt,
    accent: '#f2aa57',
  })
  if (index === 2)
    steps.push({
      cost: sliceSlotCost,
      kind: 'Extra power slot',
      name: 'Extra power slot',
      type: 'Storage',
      art: slotArt,
      accent: '#7fe1c4',
    })
  return steps.sort((a, b) => a.cost - b.cost)
}

const dialog = $('milestones'),
  track = $('rewardTrack'),
  viewport = $('trackWindow')
$('closeRewards').onclick = () => dialog.close()
function centerTrack() {
  if (!dialog.open) return
  const focus = track.querySelector('.upcoming') || track.lastElementChild
  // Keep the player's position and the next milestone together in portrait.
  const current = (track.clientHeight * parseFloat(track.style.getPropertyValue('--filled'))) / 100
  viewport.scrollTop =
    track.offsetTop +
    (current + focus.offsetTop + focus.offsetHeight / 2) / 2 -
    viewport.clientHeight / 2
  viewport.scrollLeft =
    track.offsetLeft + focus.offsetLeft + focus.offsetWidth / 2 - viewport.clientWidth / 2
}
new ResizeObserver(centerTrack).observe(viewport)

export function showRewards(index, count, first, end, portrait) {
  const world = worlds[index],
    steps = milestones(index, first, end)
  const next = steps.find((step) => step.cost > count),
    feature = next || steps.at(-1)
  const remaining = feature.cost - count
  dialog.dataset.region = index
  dialog.style.setProperty('--prize', feature.accent)
  $('rewardsRegion').textContent = world.name
  $('rewardsHeading').textContent = world.token[0].toUpperCase() + world.token.slice(1) + ' rewards'
  $('rewardsCount').innerHTML = '<i></i>' + count + ' <span>/ ' + world.total + '</span>'
  const hero = $('highlight')
  hero.innerHTML =
    '<div class="rewardCopy"><b>' +
    (next ? 'Next reward · ' + feature.cost : 'Collection complete') +
    '</b><h3>' +
    // Unearned rewards show their category, never what they are.
    (next ? feature.kind : feature.name) +
    '</h3><span>' +
    (next
      ? remaining + ' more ' + world.token + (remaining === 1 ? '' : 's')
      : 'All ' + world.total + ' ' + world.token + 's collected') +
    '</span></div><div class="showpiece">' +
    (feature.art || '<canvas width="432" height="432"></canvas>') +
    '</div>'
  hero.classList.toggle('concealed', !!next && !feature.art)
  if (!feature.art) portrait(hero.querySelector('canvas'), feature.look)
  track.style.setProperty('--filled', (100 * count) / world.total + '%')
  track.dataset.current = count
  track.setAttribute('aria-label', count + ' of ' + world.total + ' ' + world.token + 's collected')
  track.replaceChildren()
  for (const step of steps) {
    const earned = step.cost <= count,
      soon = step === next
    const item = document.createElement('li')
    item.className = earned ? 'earned' : soon ? 'upcoming' : 'later'
    item.classList.toggle('concealed', soon && !step.art)
    item.style.setProperty('--at', (100 * step.cost) / world.total + '%')
    const label = earned ? step.name : soon ? step.kind : step.type
    item.title = step.cost + ' · ' + label
    item.innerHTML =
      '<div class="medallion">' +
      (earned || soon ? step.art || '<canvas width="132" height="132"></canvas>' : mystery) +
      '</div>' +
      '<i>' +
      (earned ? check : '') +
      '</i><b>' +
      step.cost +
      '</b><span>' +
      label +
      '</span>'
    if (soon) item.setAttribute('aria-current', 'step')
    if (item.querySelector('canvas')) portrait(item.querySelector('canvas'), step.look)
    track.append(item)
  }
  dialog.showModal()
  centerTrack()
}
