import assert from 'node:assert/strict'

const names = ['Highland sprint', 'Rift flight', 'Brasa climb', 'level', 'Highland return']
function metrics(sample) {
  assert.equal(sample.scenes.length, 3)
  assert.equal(sample.cycles.length, 2)
  const values = {}
  const exact = {}
  for (const [i, row] of sample.scenes.entries()) {
    assert(row.frames > 0)
    for (const key of ['median', 'p95', 'heap']) values[names[i] + ' ' + key] = row[key]
    for (const key of ['calls', 'listeners', 'loops']) exact[names[i] + ' ' + key] = row[key]
  }
  for (const [n, cycle] of sample.cycles.entries()) {
    assert.equal(cycle.length, 5)
    for (const [i, { heap, ...rest }] of cycle.entries()) {
      const label = 'cycle ' + (n + 1) + ' ' + names[i]
      values[label + ' heap'] = heap
      for (const [key, value] of Object.entries(rest)) exact[label + ' ' + key] = value
    }
  }
  values['return growth'] = sample.cycles[1][4].heap - sample.cycles[0][4].heap
  for (const [key, value] of Object.entries(values)) assert(Number.isFinite(value), key)
  return { values, exact }
}
function checkExact(expected, actual) {
  for (const key of Object.keys(expected)) {
    assert.deepEqual(
      actual[key],
      expected[key],
      key + ' expected ' + JSON.stringify(expected[key]) + ' actual ' + JSON.stringify(actual[key]),
    )
  }
}

// One refresh interval covers quantisation of short frame samples. The two
// unchanged samples provide the observed spread and upper bound per metric.
export function calibrate(first, second) {
  const a = metrics(first),
    b = metrics(second)
  checkExact(a.exact, b.exact)
  const limits = {}
  for (const [key, x] of Object.entries(a.values)) {
    const y = b.values[key]
    const high = Math.max(x, y)
    const floor = key.endsWith('heap') || key === 'return growth' ? 131072 : 1000 / 60
    const spread = Math.abs(x - y)
    assert(
      spread <= Math.max(floor * 2, high * 0.15),
      'Unstable references for ' + key + ' ' + x + ' vs ' + y,
    )
    limits[key] = { high, tolerance: Math.max(floor, spread) }
  }
  return { limits, exact: a.exact }
}

export function compareScenes(reference, sample, pair) {
  const actual = metrics(sample)
  checkExact(reference.exact, actual.exact)
  const control = pair && metrics(pair)
  if (control) checkExact(reference.exact, control.exact)
  const issues = []
  for (const [key, { high, tolerance }] of Object.entries(reference.limits)) {
    const expected = control ? control.values[key] : high
    const value = actual.values[key]
    if (value > expected + tolerance) issues.push({ key, expected, tolerance, actual: value })
  }
  return issues
}

export function assessPair(reference, initial, control, candidate) {
  const paired = compareScenes(reference, candidate, control)
  const noisy = compareScenes(reference, control)
  const persistent = paired.find((change) => initial.some((item) => item.key === change.key))
  if (persistent) return { status: 'failed', issue: persistent }
  if (paired.length || noisy.length) return { status: 'inconclusive', issue: paired[0] || noisy[0] }
  return { status: 'passed' }
}
