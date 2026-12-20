export function createFeedback() {
  const effects = {
    action: '',
    actionTime: 0,
    runMessage: false,
    flowFlash: 0,
    approach: 0,
    victoryLeft: 0,
    airflow: 0,
    drift: 0,
  }
  function feedback(text, duration = 0.55, duringRun = false) {
    effects.action = text
    effects.actionTime = duration
    effects.runMessage = duringRun
  }
  return { effects, feedback }
}
