import { toast } from '../../ui/hud.js'
import { play } from '../../effects/sound.js'
import { contains } from '../shared/areas.js'
import { reaches } from './gates.js'

// Runs a level built from a file: a clock from the start, checkpoints in
// order, a finish, and whatever sends the player back.
export function createCourse({
  region,
  platforms,
  race,
  trials,
  player,
  pos,
  terrain,
  transition,
  recovery,
  gates,
  feedback,
  notice,
}) {
  const { fieldFloor } = terrain
  let run = null,
    spawns = -1,
    stood = false,
    dry = false,
    inside = false,
    warned = null,
    finished = null
  const at = (p) => (p.deck && p.style !== 'hoop' && gates.nearDeck(p)) || reaches(p, pos)
  // A finish takes foot contact, as in the game's own levels. Hoops are flown through.
  const crossed = (p) =>
    p.style === 'hoop'
      ? reaches(p, pos)
      : platforms.includes(p)
        ? gates.standsOn(p)
        : !!player.ground && reaches(p, pos)
  function begin() {
    spawns = transition.spawns
    stood = dry = inside = false
    warned = null
    if (!trials.attempt) {
      finished = null
      race.checkpoint = race.start
      if (run) {
        trials.attempt = { run, dir: 1, next: 0, time: 0, level: true }
        play('go')
      }
    }
  }
  // Come back to where the step was reached, facing the way it was run.
  function save(p) {
    const { ground, flight } = player
    trials.attempt.saved = {
      next: trials.attempt.next,
      point: ground
        ? { x: pos.x, y: pos.y, z: pos.z, surface: ground, heading: player.yaw, facing: true }
        : flight && p.style === 'hoop'
          ? {
              x: p.x,
              y: p.y + p.h + p.hoopRadius,
              z: p.z,
              hoop: true,
              heading: p.heading,
              facing: true,
            }
          : {
              x: p.x,
              y: p.y + p.h,
              z: p.z,
              w: p.w,
              d: p.d,
              kind: 'check',
              heading: p.heading,
              facing: true,
            },
    }
  }
  function finish() {
    const { time } = trials.attempt,
      key = run.key(1)
    let best = time,
      before = 0
    try {
      before = Number(localStorage.getItem(key))
      best = Math.min(before || Infinity, time)
      localStorage.setItem(key, best)
    } catch {}
    finished = { time, best }
    trials.attempt = null
    race.checkpoint = race.start
    gates.cheer(before > time)
    feedback('Finish', 1.6)
    toast('Finished in ' + time.toFixed(2) + 's · Best ' + best.toFixed(2) + 's')
  }
  function progress() {
    const { attempt } = trials
    if (!attempt || !run) return
    const { points } = run,
      last = points.length - 1
    // Plain steps only show the way. Checkpoints and the finish can't be skipped.
    let must = attempt.next
    while (must < last && !points[must].save) must++
    for (let i = attempt.next; i <= must; i++) {
      const p = points[i]
      if (!(i === last ? crossed(p) : at(p))) continue
      if (i === last) return finish()
      attempt.next = i + 1
      if (p.save) {
        save(p)
        play('checkpoint')
        toast('Checkpoint')
      } else play('gate')
      return
    }
    if (must < last && at(points[last]) && warned !== must) {
      warned = must
      toast('Reach the checkpoint first')
    }
  }
  function lost() {
    const { ground } = player,
      { falls, bounds } = region.level
    // The sloping top of a piece is not the ground below the course.
    const landed = ground === fieldFloor && !fieldFloor.piece
    // Only once the player has been somewhere safe, so no start can loop.
    if (ground && !landed && ground.surface !== fieldFloor) stood = true
    if (!player.swimming) dry = true
    const head = { x: pos.x, y: pos.y + 1.7, z: pos.z },
      out = bounds.some((zone) => contains(zone, pos) || contains(zone, head)),
      left = out && inside
    if (!out) inside = true
    return left || (falls.ground && stood && landed) || (falls.water && dry && player.swimming)
  }
  return {
    load(next) {
      run = next
      finished = null
      spawns = -1
    },
    step() {
      if (transition.wipe || player.crash) return
      if (spawns !== transition.spawns) begin()
      if (lost()) {
        notice('Out of bounds', 1.2)
        recovery.requestRespawn(true)
      } else progress()
    },
    get finished() {
      return finished
    },
  }
}
