import { toast } from '../../ui/hud.js'
import { play } from '../../effects/sound.js'
import { buildGate, reaches } from '../format/gates.js'

export function createPractice({
  region,
  markers,
  geometry,
  blocks,
  powerState,
  trials,
  nearDeck,
  withinDeck,
  pos,
  course,
}) {
  const { gate } = markers
  const { mint, group, chevron } = geometry
  // Steps from a world file can be any piece, or a spot on open ground.
  const near = (p) => (p.style && (!p.deck || p.style === 'hoop') ? reaches(p, pos) : nearDeck(p)),
    within = (p) => (p.style && !p.deck ? reaches(p, pos) : withinDeck(p))

  const runs = []
  // Keep the exact record keys even when a level unloads the playground.
  const practiceRecords = new Set()
  const practiceKey = (name, dir) =>
    (region.isles ? 'skybound-isles-run-' : region.rift ? 'skybound-rift-run-' : 'valley-') +
    name +
    (dir < 0 ? '-reverse' : '')

  // World files give each route a record key, so renaming one keeps its times.
  function practice(name, skill, points, key) {
    const run = {
      name,
      skill,
      points,
      key: (dir) => (key ? key + (dir < 0 ? '-reverse' : '') : practiceKey(name, dir)),
    }
    for (const dir of [1, -1]) practiceRecords.add(run.key(dir))
    runs.push(run)
    for (let i = 0; i < points.length; i++) {
      const p = points[i],
        end = i === points.length - 1
      p.practice = runs.length
      p.stage = i
      if (p.style) buildGate(blocks, p, geometry)
      else if (!i || end) {
        const neighbor = points[end ? i - 1 : 1]
        gate(p, mint, Math.abs(neighbor.x - p.x) > Math.abs(neighbor.z - p.z))
      } else if (p.save) {
        const next = points[i + 1]
        gate(p, 0xffb44a, Math.abs(next.x - p.x) > Math.abs(next.z - p.z))
      }
      if (p.style === 'none' || p.style === 'hoop') continue
      for (const dir of region.level ? [1] : [1, -1]) {
        const q = points[i + dir]
        if (!q) continue
        const g = group(blocks, p.x, p.y + (p.h ?? 0) + 0.065, p.z)
        g.rotation.y = Math.atan2(p.x - q.x, p.z - q.z)
        chevron(g, mint, 0, -0.52, 0.3, 0.78, 0.05, 0.21, 0.54)
      }
    }
  }
  // Trigger both ends on entry, without restarting the timer every tick.

  function checkPracticeGates() {
    if (region.level) return course().step()
    if (region.isles && powerState.surfTime > 0) {
      const point = trials.attempt?.run.points[trials.attempt.next]
      if (point?.wave && nearDeck(point)) {
        practiceLanding(point)
        return
      }
    }

    // Steps on open ground have no deck to land on.
    const next = trials.attempt?.run.points[trials.attempt.next]
    if (next?.marker && near(next)) {
      practiceLanding(next)
      return
    }

    if (trials.practiceGate && within(trials.practiceGate)) return
    trials.practiceGate = null
    for (const run of runs) {
      for (const p of [run.points[0], run.points.at(-1)]) {
        if ((!p.wave || powerState.surfTime > 0) && near(p)) {
          practiceLanding(p)
          return
        }
      }
    }
  }

  // A level keeps its own order, and a ring has to be flown through.
  function landedOn(p) {
    if (!region.level && p.style !== 'hoop') practiceLanding(p)
  }
  function practiceLanding(p) {
    const run = runs[p.practice - 1]
    if (!run) return
    const last = run.points.length - 1
    if (p.stage === 0 || p.stage === last) {
      if (p === trials.practiceGate) return
      trials.practiceGate = p
    }
    if (trials.attempt?.run === run && trials.attempt.next === p.stage) {
      const { dir, time } = trials.attempt
      trials.attempt.next += dir
      if (trials.attempt.next < 0 || trials.attempt.next > last) {
        const key = run.key(dir)
        let best = time,
          before = 0
        try {
          before = Number(localStorage.getItem(key))
          best = Math.min(before || Infinity, best)
          localStorage.setItem(key, best)
        } catch {}
        play(before > time ? 'best' : 'finish')
        toast(
          run.name +
            (dir < 0 ? ' ←' : ' →') +
            ' · ' +
            time.toFixed(2) +
            's · Best ' +
            best.toFixed(2) +
            's',
        )
        trials.attempt = null
      } else if (p.save) {
        trials.attempt.saved = { point: p, next: trials.attempt.next }
        play('checkpoint')
        toast('Checkpoint')
      } else play('gate')
      return
    }
    if (p.stage === 0 || p.stage === last) {
      const dir = p.stage === 0 ? 1 : -1
      trials.attempt = { run, dir, next: p.stage + dir, time: 0 }
      play('go')
      toast(run.skill)
    }
  }
  return {
    trials,
    runs,
    practiceRecords,
    practiceKey,
    practice,
    checkPracticeGates,
    practiceLanding: landedOn,
  }
}
