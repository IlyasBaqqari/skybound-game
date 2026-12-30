export function createFeedback() {
  const effects = {
    action: '',
    actionKind: 'move',
    actionTime: 0,
    runMessage: false,
    flowFlash: 0,
    approach: 0,
    victoryLeft: 0,
    airflow: 0,
    drift: 0,
  }
  function say(kind, text, duration, duringRun) {
    effects.action = text
    effects.actionKind = kind
    effects.actionTime = duration
    effects.runMessage = duringRun
  }
  // Something the runner just did, or that happened to them.
  const feedback = (text, duration = 0.55, duringRun = false) =>
    say('move', text, duration, duringRun)
  // A plain word about the controls or gear, such as why a button did nothing.
  const notice = (text, duration = 0.55, duringRun = false) =>
    say('notice', text, duration, duringRun)
  return { effects, feedback, notice }
}
