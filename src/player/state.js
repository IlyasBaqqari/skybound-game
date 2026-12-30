// The avatar owns the position vector used by physics and rendering.
export function createPlayer(avatar, abilities) {
  const player = {
    vx: undefined,
    vy: undefined,
    vz: undefined,
    yaw: undefined,
    pitch: undefined,
    ground: undefined,
    grace: undefined,
    buffer: undefined,
    phase: 0,
    camY: undefined,
    wallTime: 0,
    kicked: false,
    chain: 0,
    impact: 0,
    contact: 1,
    // Seconds in the air since the last jump.
    airTime: 0,
    flight: '',
    deploy: 0,
    // How far the wingsuit is tipped, from -1 in a full dive to 1 pulled right back.
    lean: 0,
    // How far looking down has steepened the dive, from 0 to 1.
    steep: 0,
    // How far anything in flight is banked, from -1 to 1 for the right, and how fast that's changing.
    bank: 0,
    bankRate: 0,
    apex: 0,
    safe: null,
    crash: null,
    swimming: false,
    // How far they've levelled out in the water, from 0 to 1.
    // How stretched out a swimmer is, how far tipped forward, and how deep under.
    stroke: 0,
    tilt: 0,
    under: 0,
    // Counts down from 1 as a landing in water turns into swimming.
    entry: 0,
    cutAway: false,
    prepared: false,
    dome: false,
    pace: 0,
    edgeTime: 0,
    slopeLift: 0,
    wall: null,
    runTime: 0,
    // Seconds since they last moved.
    stood: 0,
    // How long a drop is, once it's clear that it ends in a crash.
    badDrop: 0,
    // The jump that just left the ground, for the marks it leaves there.
    sprung: null,
    // Which side the wall is on during a wall run, 1 for the right, and how far the
    // runner has leaned into it.
    wallSide: 0,
    wallPose: { side: 1, amount: 0, lean: 0, tilt: 0, time: 0 },
    // A jump out of a Super Run: which leg leads, how far through it is and how much shows.
    soar: null,
    kickLock: 0,
    climb: null,
    // How high an ordinary jump will take them, while they're in one.
    peak: null,
    // Whether they're under a ledge that jump will catch, and how far their arms are up for it.
    reaching: false,
    armsUp: 0,
    // The direction out of the wall that stopped them in the last step, if one did.
    brace: null,
    pivot: null,
    // On ground too steep to stand on: whether it has given way, whether it is so
    // steep the runner is dropping down it, seconds spent on it so far, a spot that
    // holds anyway, and the last jump off a slide.
    sliding: false,
    slipping: false,
    // Just put somewhere by a respawn, so the first person view starts afresh.
    placed: false,
    // Drawn running backwards, facing the view. Only in first person.
    backwards: false,
    // How far a portal underfoot has charged, from 0 to 1.
    beckoned: 0,
    loose: 0,
    wedge: null,
    // Slid back down a hill they are still beside, so it won't be climbed again.
    repelled: false,
    // Seconds left of having just run on ground too steep to stand on.
    climbing: 0,
    slopeKick: null,
    slidePose: 0,
    // Straight downhill as a unit vector, and how steep it is.
    fall: { x: 0, z: 0, grade: 0 },
    // How wildly the limbs flail, from 0 to 1, and how long they have.
    flail: 0,
    flailTime: 0,
  }
  const powerState = {
    surfTime: 0,
    surfYaw: 0,
    surfSpan: 20,
    // Where the current run began, or the last safe ground before it.
    runStart: null,
    grade: 0,
    // How far a run tips the runner to stand square to the hill, fore and aft and sideways.
    tip: { pitch: 0, roll: 0 },
    hover: null,
    // A charge was dropped in the air, so the next one waits for a landing.
    hoverSpent: false,
    // Seconds left to use a banked Super Jump, and whether one is charging in the
    // air. Both need badge level III.
    banked: 0,
    airCharge: false,
    // Jumping off a steep hill during a Super Run, until landing.
    leap: false,
    dash: null,
    powerHold: null,
    // In a Super Jump.
    boostJump: false,
    autoChute: false,
    // Flow Charge time left, and whether its gravity lasts until landing.
    flowTime: 0,
    floating: false,
    // The same for a Super Run that ran out in the air.
    coasting: false,
    dashCarry: false,
    deferredRelease: false,
  }
  return { avatar, abilities, player, powerState, pos: avatar.runner.position }
}
