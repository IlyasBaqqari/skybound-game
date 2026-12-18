// Live runtime tuning parameters. Defaults match base Skybound gameplay bit-for-bit.
// Mutated exclusively by the dev-only Developer Tools menu.
export const DEFAULT_TUNING = Object.freeze({
  // Powerups
  infinitePowers: false,
  infiniteSurf: false,
  surfDuration: 20,
  surfSpeedScale: 1,
  surfDrainScale: 1,
  jumpChargeScale: 1,
  jumpHeightScale: 1,
  dashChargeScale: 1,
  dashDistanceScale: 1,

  // Flow gauge
  alwaysFullFlow: false,
  flowAlwaysEnabled: false,
  flowMax: 12,
  flowGainScale: 1,
  flowBoltGain: 6,
  chainWindowScale: 1,
  extraSlots: 0,

  // Physics & player mechanics
  timeScale: 1,
  noCrash: false,
  noLavaBurn: false,
  speedScale: 1,
  gravityScale: 1,
  jumpPowerScale: 1,
  wallRunDurationScale: 1,
  pickupRadiusScale: 1,

  // Flight (wingsuit & glider)
  anyAltitudeFlight: false,
  flightSpeedScale: 1,
  flightSinkScale: 1,
})

export const tuning = { ...DEFAULT_TUNING }

export function resetTuning(keys) {
  if (Array.isArray(keys)) {
    for (const k of keys) if (k in DEFAULT_TUNING) tuning[k] = DEFAULT_TUNING[k]
  } else {
    Object.assign(tuning, DEFAULT_TUNING)
  }
}

export function activeTuningOverrides() {
  const out = []
  for (const [k, def] of Object.entries(DEFAULT_TUNING)) {
    if (tuning[k] !== def) out.push([k, tuning[k], def])
  }
  return out
}
