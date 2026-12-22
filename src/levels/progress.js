import { drawProgress } from '../ui/hud.js'

export function createProgress(session) {
  const route = []
  const race = {
    nextGate: 4,
    summitStage: 0,
    summitSave: null,
    start: undefined,
    checkpoint: undefined,
    passed: 0,
    score: 0,
    elapsed: 0,
    started: false,
    won: false,
  }

  const airSchool = () => session.mode === 11 || session.mode === 27 || session.mode === 28
  const gateCount = () => (session.mode ? (route.at(-1)?.order || 0) / 4 : 0)
  const checkpoints = () => gateCount() / 2 - 1

  function update() {
    drawProgress(race.score, race.elapsed, race.passed, checkpoints())
  }
  return { race, route, session, airSchool, gateCount, checkpoints, update }
}
