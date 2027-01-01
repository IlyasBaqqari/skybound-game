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
    // Checkpoints, finishes and out of bounds areas that Studio has placed in a level.
    added: [],
    bounds: [],
  }

  const airSchool = () => session.mode === 11 || session.mode === 27 || session.mode === 28
  const gateCount = () => (session.mode ? (route.at(-1)?.order || 0) / 4 : 0)
  const placed = (style) => race.added.filter((o) => o.style === style).length
  const taken = () => route.filter((p) => p.gone && p.kind === 'check').length
  const checkpoints = () => gateCount() / 2 - 1 - taken() + placed('check')
  // The gate after this one, past any that Studio has taken away.
  function gateAfter(order) {
    do order += 4
    while (route.find((p) => p.order === order)?.gone)
    return order
  }

  function update() {
    drawProgress(race.score, race.elapsed, race.passed, checkpoints())
  }
  return { race, route, session, airSchool, gateCount, checkpoints, gateAfter, update }
}
