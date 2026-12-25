// The numbers and rules that shape how Skybound plays. Tune the game here.
// Settings only. Live state, such as speed or Flow points, stays with its owner.
// Read values when they are used, so the developer tools can change them mid-game.
// Two limits: flight-limits.js and speeds.js copy a few values when the game
// loads, and fast jumps between level decks (fitJump in jumps.js) set their own
// launch speed for normal gravity.
// Units are metres, seconds and metres per second.
export const mechanics = {
  time: { scale: 1 },
  gravity: { normal: 24, wingsuitOpening: 22 },
  movement: { walk: 9, jog: 11, run: 15, paceTime: 1.65, wallRunTime: 1.3 },
  jump: {
    // Launch speeds. A faster run gives a flatter jump.
    walking: 10.3,
    running: 8.65,
    edgeBonus: 2.3,
    // Longest ground contact that still links a Flow chain, and the one that ends it.
    chainContact: 0.18,
    fastChainContact: 0.32,
    chainEnds: 0.34,
  },
  falling: { hardLanding: 16, canCrash: true },
  lava: { burns: true },
  flight: {
    minHeight: 10,
    suitOpenTime: 0.7,
    chuteOpenTime: 0.4,
    // Leaning forward or back changes speed and sink by these amounts.
    wingsuitSpeed: 25,
    gliderSpeed: 7,
    speedLean: 5,
    wingsuitSink: 7,
    gliderSink: 3,
    sinkLean: 2,
  },
  flow: {
    gaugeSize: 12,
    chainStart: 3,
    chainNext: 1,
    boltPoints: 6,
    needsPuzzle: true,
  },
  storage: { extraSlots: 0, maxSlots: 4, powersAreSpent: true },
  // The launch factor turns height into launch speed. It is separate from
  // gravity on purpose, so heavier gravity gives a lower Super Jump.
  superJump: { chargeTime: 1.25, minHeight: (2 * 10.3 ** 2) / 48, maxHeight: 35, launchFactor: 48 },
  superDash: { chargeTime: 0.75, minDistance: 8, maxDistance: 30 },
  superRun: {
    speed: 22.5,
    duration: 20,
    tidalLiftDuration: 10.5,
    // Seconds of run used per second, per metre climbed and by wave ramps.
    drain: 1,
    climbDrain: 0.085,
    rampDrain: 1.65,
  },
  pickups: { reach: 2.25, landedReach: 2.85, superJumpReach: 4 },
  // Angles in degrees, distances in metres.
  camera: {
    fov: 56,
    portraitFov: 72,
    // Added while moving, at full speed and during Super Run.
    movingFov: 3,
    speedFov: 15,
    superRunFov: 21,
    distance: 6.4,
    portraitDistance: 7.8,
    flightDistance: 11,
    height: 1.73,
    side: 0,
    avoidsWalls: true,
    // Radians for each pixel dragged.
    turnSpeed: 0.006,
    tiltSpeed: 0.004,
    haze: 1,
  },
}
