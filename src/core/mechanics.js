// The numbers and rules that shape how Skybound plays. Tune the game here.
// Settings only. Live state, such as speed or Flow points, stays with its owner.
// Read values when they are used, so the developer tools can change them mid-game.
// Two limits: flight-limits.js and speeds.js copy a few values when the game
// loads, and fast jumps between level decks (fitJump in jumps.js) set their own
// launch speed to suit the gravity at takeoff.
// Units are metres, seconds and metres per second.
export const mechanics = {
  time: { scale: 1 },
  // Super Run and its ramps keep the lighter gravity they were built around.
  // Flow Charge takes three tenths off, close to how the game first felt.
  gravity: { normal: 36, flowCharge: 25.2, superRun: 24, wingsuitOpening: 22 },
  movement: { walk: 9, jog: 11, run: 15, paceTime: 1.65, wallRunTime: 1.3 },
  climb: {
    // How far above their feet a runner in the air can catch a ledge with their arms up.
    reach: 2.4,
    // A ledge further above their feet than this is only a roof to pass under for now.
    overhead: 6,
    // Running into a ledge no higher than this climbs it without a jump.
    onFoot: 1.4,
    // A jump on the spot catches a ledge ahead from this far away, drifting up to it this fast.
    aside: 0.92,
    drift: 3,
  },
  // Heading at a wall squarely enough, a runner faces it and pushes. Otherwise they slide along
  // it. These are how much of their heading points at the wall when that starts and is complete,
  // about 37 and 26 degrees off square.
  brace: { from: 0.8, full: 0.9 },
  jump: {
    // Launch speeds. A faster run gives a flatter jump.
    walking: 10.3,
    running: 8.65,
    // An edge jump adds this much launch speed upwards, and this much forwards.
    edgeBonus: 1.4,
    edgeSpeed: 1.2,
    // Jumping up a sloping piece adds this share of the climb, up to slopeLift. It fades out
    // over the last slopeFade seconds of slope, so the top gives an ordinary jump.
    slopeCarry: 0.7,
    slopeLift: 4,
    slopeFade: 0.25,
    // The ring an edge jump leaves, in metres and seconds.
    edgeEffect: { ringSize: 0.95, ringTime: 0.42 },
    wallKick: 13.2,
    // Launch speeds that don't come from a run: spring pads and leaving water.
    pad: 18.4,
    swimExit: 9.8,
    // Longest ground contact that still links a Flow chain, and the one that ends it.
    chainContact: 0.18,
    fastChainContact: 0.32,
    chainEnds: 0.34,
    // Least time in the air since the last jump for the next one to add to the
    // chain. Anything shorter, such as quick hops up a hill, ends it.
    chainAirTime: 0.3,
  },
  // Open ground too steep to stand on. A grade is metres climbed per metre
  // forward, so 1.2 is about 50 degrees and 2.75 about 70.
  slope: {
    slides: true,
    // Running stops at 1.15. Ground slides from slideGrade and drops the runner
    // from fallGrade.
    slideGrade: 1.2,
    fallGrade: 2.75,
    // A slide carries on until the ground is gentler than settleGrade, and a drop
    // until it is gentler than catchGrade. The gaps stop them flickering. Respawn
    // points have to be gentler than settleGrade too.
    settleGrade: 1,
    catchGrade: 2.5,
    // Seconds of footing kept when running from firm ground onto a steep bank.
    foothold: 0.12,
    // Speed along the hill at slideGrade, rising evenly to the one at fallGrade.
    slowest: 9,
    fastest: 26,
    // Holding downhill or uphill changes that speed by this share.
    lean: 0.2,
    // Fastest sideways drift, and how quickly steering reaches it.
    drift: 5,
    driftRate: 4,
    // How hard a slide stops an uphill run, and how fast it sheds extra speed.
    uphillBrake: 70,
    speedFade: 5,
    // Jumping off a slide, and the height to lose before steering back or
    // jumping again.
    kickAway: 7,
    kickLift: 7.5,
    kickDrop: 1.5,
    // The furthest a kick can drop and still land in a slide. Longer is a fall.
    kickFall: 30,
    // Speed away from a face while dropping down it.
    dropAway: 1.5,
    // How much of their speed swimmers get back when a steep bank turns them.
    bankGlide: 1.4,
    // The High Peak trail keeps its footing this far to either side and down, so
    // jumps across its gaps can land on the edge.
    trailReach: 3.2,
    trailDepth: 5,
  },
  // Drops that cause a crash, and the longer one allowed under light gravity. The warning
  // comes this many metres before the drop is long enough.
  falling: {
    hardLanding: 16,
    lightLanding: 25,
    warnAhead: 7,
    canCrash: true,
    // How a crash throws the runner. They keep `carry` of their speed along the ground, at
    // least `shove`. `kick` of the fall and `leap` of their speed throw them back up, so the
    // harder they come in the further they fly. They pitch and roll over in the air, in
    // radians a second, and `whirl` more for each metre a second they were going.
    tumble: {
      carry: 0.85,
      shove: 2.6,
      kick: 0.14,
      leap: 0.28,
      pitch: 5,
      whirl: 0.25,
      roll: 1.8,
      bounce: 0.35,
      // The ground holds them with `grip`, less the steeper it is and not at all at `sheer`,
      // the sine of its slope. From `rolls` upwards they start to roll down it as well.
      grip: 0.9,
      sheer: 0.6,
      rolls: 0.18,
      // Any ground takes a full hold once they've been on it a while, from and to in seconds.
      settles: [0.3, 0.9],
      // Water takes the speed off them at `drag` a second. It bears more than the weight
      // of the body and less than the limbs', so they float with their arms and legs
      // hanging. A swell this high, passing `pace` radians a second, rocks them for the
      // `afloat` seconds they're in it.
      water: { drag: 4, body: 1.45, limbs: 0.9, swell: 0.22, pace: 4, afloat: 2.6 },
      // It ends once they've slowed to `still`, within these limits in seconds.
      least: 1.1,
      most: 2.3,
      still: 0.6,
    },
  },
  lava: { burns: true },
  flight: {
    minHeight: 10,
    suitOpenTime: 0.7,
    chuteOpenTime: 0.4,
    // The wingsuit's emergency parachute. The suit keeps flying, and falling, until it's open.
    domeOpenTime: 0.8,
    // The wingsuit flies between three positions: level with nothing held, diving forward and
    // pulled back. Speed always costs height, and the turn is in radians a second. A dive
    // carves wide, and a slow suit turns in little more than half the room of a level one.
    wingsuitSpeed: 25,
    wingsuitSink: 8,
    wingsuitTurn: 1.65,
    diveSpeed: 36,
    diveSink: 18,
    diveTurn: 1.2,
    // Looking down steepens a dive towards these, so it's faster overall but covers less
    // ground. It starts just below the usual view and is all the way there by the second
    // angle, both in radians of camera pitch.
    steepSpeed: 30,
    steepSink: 52,
    steepView: [0.25, 1.05],
    brakeSpeed: 19,
    brakeSink: 5.5,
    brakeTurn: 2.2,
    // How quickly it tips from one to another.
    tipRate: 3.5,
    // How firmly the wingsuit, and then the glider or parachute, is drawn into the bank being
    // held. A bank gathers pace and eases off, so the lower this is the heavier it feels.
    suitBank: 5,
    canopyBank: 4,
    // How quickly anything in flight takes up a new speed or descent.
    settleRate: 5,
    // Leaning the glider forward or back changes its speed by this much.
    gliderSpeed: 7,
    speedLean: 5,
    gliderSink: 3,
    // The wingsuit's emergency parachute drops almost straight down.
    domeSpeed: 2.2,
    domeSink: 4.2,
  },
  flow: {
    gaugeSize: 9,
    chainStart: 3,
    chainNext: 1,
    // The chain at which its sparks and count are at their liveliest.
    liveliest: 9,
    boltPoints: 4,
    // Seconds of light gravity from a full gauge.
    chargeTime: 4,
    // Super Jumps get the light gravity too.
    liftsSuperJump: true,
    // Extra jump height at chains of one, two, and three or more.
    firstLift: 1.056,
    secondLift: 1.128,
    fullLift: 1.2,
  },
  // Seconds of standing still before an outfit's own idle movement, and between one and the next.
  idle: { habitAfter: 10, habitGap: 15 },
  hud: {
    // Seconds without any input before the HUD fades out.
    hideAfter: 6,
    // Tips about the gear in hand, near the top of the screen. Off until there are tips
    // worth interrupting for.
    hints: false,
  },
  storage: { extraSlots: 0, maxSlots: 3, powersAreSpent: true, needsPuzzle: true },
  // Charges have two stages, reached at stageOneTime and at the full chargeTime.
  // Letting go before the first cancels. The launch factor turns height into
  // launch speed. It is twice normal gravity, and separate on purpose: a jump
  // during a Flow Charge then rises higher.
  superJump: {
    stageOneTime: 0.625,
    chargeTime: 1.25,
    stageOneHeight: 15,
    stageTwoHeight: 30,
    // Badge level III keeps a full charge for this long once the player moves.
    bankTime: 5,
    launchFactor: 72,
  },
  superDash: {
    stageOneTime: 0.375,
    chargeTime: 0.9,
    stageOneDistance: 15,
    stageTwoDistance: 27,
    // Holding forward keeps this speed on exit, fading to a sprint.
    exitSpeed: 30,
    exitFade: 6,
    // Badge level III aims up and down, in degrees from level.
    maxTilt: 45,
  },
  superRun: {
    speed: 22.5,
    duration: 20,
    tidalLiftDuration: 10.5,
    // Seconds of run used per second, per metre climbed and by wave ramps.
    drain: 1,
    climbDrain: 0.085,
    rampDrain: 1.65,
    // Climbing a hill at badge level I burns through the run at up to this rate.
    hillDrain: 0.8,
    // Jumping off a hill steeper than this throws the player clear and spends some
    // of the run. Level III turns that jump into a long leap.
    steepGrade: 1.15,
    // The steepest rise per metre a run can follow. Meeting anything steeper head-on
    // is a crash, unless the runner was on ground too steep to stand on within
    // climbMemory seconds. Then the run ends and they slide or fall.
    climbLimit: 9,
    climbMemory: 0.5,
    slopeJumpCost: 3,
    hopLift: 9,
    hopAway: 4,
    leapLift: 17,
    leapAway: 16,
  },
  pickups: {
    reach: 2.25,
    landedReach: 2.85,
    superJumpReach: 4,
    // Seconds before a power taken in a world can be taken again, once its badge is earned.
    powerReturn: 30,
    // Sooner if it's essential or the badge isn't earned yet. It then takes another half a
    // second to grow back.
    quickReturn: 1.4,
    // Essential pickups in a course. Its other ones are once an attempt.
    courseReturn: 2,
    // Before its badge is earned, a power is only held for this long.
    borrowTime: 4,
    // A pickup that lends the full charge does so this close to it, and all over its deck.
    lendReach: 4,
    // Before there's any storage, its case takes this long to zip shut when it's lost.
    borrowClose: 0.3,
    // Powers take this long to shrink out of a storage slot, then as long again to grow into another.
    swapTime: 0.2,
  },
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
    // Nothing closer than this is drawn. The further it is, the better distant
    // surfaces keep their order, so it only comes in when something is close by.
    near: { open: 0.5, tight: 0.17, eyes: 0.1 },
    // It keeps this far above water, and follows a diver only `dips` below it.
    overWater: 0.4,
    dips: 1.6,
    // Radians for each pixel dragged.
    turnSpeed: 0.006,
    tiltSpeed: 0.004,
    haze: 1,
    // Seen through the runner's eyes. Heights are in metres from the feet.
    firstPerson: {
      fov: 74,
      portraitFov: 86,
      // The narrowest view while charging a power, and how much further a full charge goes.
      chargeFov: 58,
      fullChargeFov: 10,
      // How much of the usual widening at speed is used. The lens starts out wider here.
      widen: 0.62,
      height: 1.62,
      // While treading water.
      afloat: 1.34,
      aboveNeck: 0.27,
      ahead: 0.06,
      // How far looking down brings the eyes forward.
      crane: 0.44,
      // And how far forward they are down a slide, wherever the player looks.
      slideCrane: 0.42,
      lookDown: 0.4,
      hillCrane: 0.5,
      overWater: 0.18,
      stepUp: 0.4,
      landingDip: 0.2,
      // How far each step moves the view up and down, walking and at a sprint, and how much
      // of that it sways from foot to foot. It's still when the runner is.
      walkBob: 0.022,
      sprintBob: 0.05,
      // A Super Run takes ten steps a second, each one a short sharp jolt with a nod to it.
      superRunBob: 0.062,
      superRunNod: 0.01,
      sway: 0.6,
      bobRoll: 0.006,
      // The pitch that looks straight ahead.
      level: 0.13,
      // How far the body can point away from the view, in radians.
      standingTurn: 0.6,
      movingTurn: 0.85,
      // How quickly the view swings round after a kick off a wall, and down a slide. Looking the
      // other way takes this many times as much off the turn.
      kickTurn: 17,
      slideTurn: 7,
      turnRefusal: 3,
      // How much of the body's lean tips the view.
      roll: 0.3,
      // The eyes in a crash, up and forward from the neck.
      crashEyes: [0.17, 0.15],
    },
  },
}
