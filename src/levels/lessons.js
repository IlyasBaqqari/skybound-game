// Illustrations and instructions share a vocabulary with the course markings.
const lessons = {
  27: [
    'Ride the breeze',
    'glider',
    '#6efab9',
    'Jump and press Q once clear of the ledge.',
    'Jump off the ledge and tap Paraglider.',
    'Steer through the hoops. Push forward for range or pull back to slow down. Land on the striped terrace.',
  ],
  28: [
    'Dive into the bay',
    'dive',
    '#64d6ff',
    'Press Q on the ledge to ready the wingsuit, then jump.',
    'Tap Wingsuit on the ledge, then jump.',
    'The suit opens as you fall. Bank through the hoops and fly into the water target. Deep water is safe at speed.',
  ],

  24: [
    'Two jumps, one climb',
    'summit',
    '#55cbff',
    'Store both blue pickups. Hold and release Shift for each climb.',
    'Store both blue pickups. Hold and release Power for each climb.',
    'On the high climb, launch from the stripe to the ledge, then again to the top. Use a full charge for both.',
  ],
  25: [
    'Across the divide',
    'twin',
    '#cb8cff',
    'Charge each Dash with Shift.',
    'Charge each Dash with Power.',
    'Near the end, save both pickups. Dash through the first hoop, then charge again in midair. The oldest pickup fires first.',
  ],
  13: [
    'From ramp to pier',
    'relay',
    '#ffdb42',
    'Tap Shift to run. Hold Shift in the air to aim Dash.',
    'Tap Power to run. Hold it in the air to aim Dash.',
    'On the final dock, collect gold then purple. Ride the ramp and dash through the violet hoop to the pier.',
  ],
  26: [
    'Three in reserve',
    'triple',
    '#c995ff',
    'Hold Shift to charge each move.',
    'Hold Power to charge each move.',
    'Near the finish, bank a Jump and two Dashes. Launch up, then use both Dashes across the gap. The left slot fires first.',
  ],
  1: [
    'Find your rhythm',
    'jump',
    '#76fcb7',
    'Move with WASD. Press Space to jump.',
    'Move with the stick. Tap the jump arrow to jump.',
    'Follow the arrows. Jump again as you land to chain Flow. Mint gates save your progress.',
  ],
  2: [
    'Jump from the edge',
    'edge',
    '#ffbc46',
    'Double-tap W and hold the second press to sprint.',
    'Tap Sprint and keep the stick forward.',
    'Build speed, then jump at the orange stripe. An edge jump carries you higher and farther.',
  ],
  14: [
    'Run the wall',
    'wall',
    '#48fbd2',
    'Double-tap W, hold it and jump beside the mint stripe.',
    'Turn on Sprint and jump beside the mint stripe.',
    'Approach almost parallel. Keep moving forward to follow the curve. Jump again to kick away.',
  ],
  15: [
    'Switch before landing',
    'transfer',
    '#88efff',
    'Press Q to ready the suit, then jump. Press Q again for the parachute.',
    'Tap Wingsuit, then jump. Tap again for the parachute.',
    'Fly towards the pad. The parachute drops almost straight down, so open it just before the target. It takes 0.4 s to fill.',
  ],
  4: [
    'Bank through turns',
    'hoop',
    '#48f3de',
    'Press Q before each launch, then turn with A and D.',
    'Tap Wingsuit before each launch, then turn with the stick.',
    'Follow the hoops in order. Passing through collects the gold ring. Open the parachute over the landing pad.',
  ],
  11: [
    'Thread the hoops',
    'hoop',
    '#ffae70',
    'Press Q on the edge, jump, then steer with A and D.',
    'Tap Wingsuit on the edge, jump, then steer with the stick.',
    'Pass through each hoop. Mint hoops save your flight. Open the parachute as you reach the landing.',
  ],
  6: [
    'Super Jump',
    'rise',
    '#53caff',
    'Hold Shift on solid ground and release at stage I or II. Space cancels.',
    'Hold Power on solid ground and release at stage I or II. Tap Jump to cancel.',
    'Collect the blue pickup. Stage I lifts you 15 m and stage II lifts you 30 m. Letting go early keeps the power.',
  ],
  10: [
    'Pick your charge',
    'rise',
    '#64caff',
    'Hold Shift to stage I for low ledges and stage II for tall ones.',
    'Hold Power to stage I for low ledges and stage II for tall ones.',
    'Read the height on each stripe. Stage I is quicker and reaches 15 m. Wait for the second pulse to reach 30 m.',
  ],
  7: [
    'Super Dash',
    'dash',
    '#c089ff',
    'Hold Shift to aim. Release at stage I or II. Space cancels.',
    'Hold Power and drag to aim. Release at stage I or II. Tap Jump to cancel.',
    'Start near the purple stripe. A full charge covers 27 m. Hold forward as you land to keep some speed.',
  ],
  20: [
    'Super Run',
    'run',
    '#ffdb42',
    'Collect the gold pickup and tap Shift.',
    'Collect the gold pickup and tap the wave button.',
    'You keep moving until the bar empties. Steer through the flags and up the ramp. Touching any solid wall ends the run in flames.',
  ],
  21: [
    'Clear the booms',
    'hurdle',
    '#ffbe47',
    'Press Space a few steps before each orange bar.',
    'Tap Jump a few steps before each orange bar.',
    'Aim between the flags. Turn early to bank through the bends and land on the water before the next ramp.',
  ],
  16: [
    'Climb and leap',
    'run',
    '#ffac32',
    'Ride the last ramp straight on.',
    'Ride the last ramp straight on.',
    'Climbing burns charge faster. Take both yellow refills on the mountain. At the lake, let the ramp throw you onto the bridge.',
  ],
}
function diagram(type) {
  const color = 'currentColor',
    ink = '#122746',
    cream = '#fffbea'
  const stroke = (d, c, w, extra = '') =>
    '<path d="' +
    d +
    '" fill="none" stroke="' +
    c +
    '" stroke-width="' +
    w +
    '" stroke-linecap="round" stroke-linejoin="round" ' +
    extra +
    '/>'
  const path = (d, c) => '<path d="' + d + '" fill="' + c + '"/>'
  const ring = (x, y, r, c, w) =>
    '<circle cx="' +
    x +
    '" cy="' +
    y +
    '" r="' +
    r +
    '" stroke="' +
    c +
    '" stroke-width="' +
    w +
    '" fill="none"/>'
  const deck = (x, y, w) =>
    path('M' + x + ' ' + y + 'h' + w + 'v105h-' + w + 'Z', ink) +
    path('M' + x + ' ' + y + 'h' + w + 'v6h-' + w + 'Z', color)
  const runner = (x, y, s = 1, turn = 0) =>
    '<g transform="translate(' +
    x +
    ' ' +
    y +
    ') scale(' +
    s +
    ' 1) rotate(' +
    turn +
    ')">' +
    stroke('M-3 -17L8 -12L11 0M-1 -14L-10 -3L-20 -7', ink, 7) +
    stroke('M-13 -18L-3 -28L6 -21L15 -27', '#e9f9ff', 5) +
    stroke('M-3 -16L1 -30', '#ff6922', 13) +
    path('M-5 -43Q-4 -51 5 -50Q16 -50 14 -39L9 -34H-2Z', '#ff762e') +
    stroke('M6 -42h7', ink, 5) +
    stroke('M-7 -27v8', ink, 7) +
    '</g>'
  const arc = (d) => stroke(d, 'white', 2.8, 'stroke-dasharray="3 7" marker-end="url(#tip)"')
  let art =
    path('M0 120L68 70L113 88L201 44L330 110L377 54L428 89V180H0Z', '#315c79') +
    path('M0 149L86 112L180 153L266 105L389 128L428 108V180H0Z', '#244866')
  if (type === 'welcome' || type === 'explore') {
    art = '<circle cx="320" cy="65" r="41" fill="#ffe592"/>' + art
    art += path('M0 126L74 74L97 94L154 31L204 111L278 78L361 144L428 94V175H0Z', '#286073')
    art += path('M129 59L154 31L174 63L153 51L145 62L145 54Z', cream)
    for (const [x, y] of [
      [26, 120],
      [52, 126],
      [79, 115],
      [351, 120],
      [391, 107],
      [419, 113],
    ])
      art += path('M' + x + ' ' + y + 'l-15 4 15-39 15 39-12-4v25h-6Z', ink)
    if (type === 'welcome') {
      art += deck(0, 129, 126) + deck(310, 119, 120) + arc('M127 110Q210 5 306 94')
      art +=
        runner(211, 76, 1, 17) +
        ring(271, 62, 13, '#ffcf39', 6) +
        stroke('M151 50h32M172 39h15', cream, 3)
    } else {
      art +=
        path('M0 135Q149 74 249 112T428 104V170H0Z', '#4bab8f') +
        path('M161 174Q80 150 236 134T230 107Q373 122 257 140T264 174', cream)
      art +=
        deck(0, 132, 87) +
        runner(61, 129) +
        ring(121, 110, 12, '#ffcf39', 5) +
        ring(169, 102, 10, '#ffcf39', 5)
      art += ring(337, 106, 26, '#ff8a35', 7) + ring(337, 106, 18, cream, 2)
    }
  } else if (type === 'modes') {
    art +=
      deck(0, 146, 428) +
      '<circle cx="214" cy="38" r="24" fill="#112640"/>' +
      stroke('M208 32v14M220 32v14', cream, 5)
    art +=
      '<rect x="46" y="73" width="336" height="55" rx="16" fill="#112640"/><rect x="52" y="79" width="161" height="43" rx="11" fill="#f96821"/><g fill="white" text-anchor="middle" font-family="Barlow,sans-serif" font-size="19"><text x="132" y="107">Playground</text><text x="298" y="107">Levels</text></g>'
    art += path('M328 107l35 22-16 2 6 14-7 4-7-15-10 11Z', cream)
  } else if (type === 'glider' || type === 'dive') {
    art += deck(0, 55, 64) + arc('M48 40Q182 81 343 130')
    if (type === 'glider') {
      art +=
        deck(321, 145, 110) +
        path('M122 43Q174 -24 226 43Q174 22 122 43', color) +
        stroke('M122 43L174 92L226 43', cream, 2) +
        runner(174, 117) +
        ring(268, 98, 39, color, 4)
    } else
      art +=
        path('M120 65L213 103L158 91L105 106L132 78Z', color) +
        runner(180, 102, 1, 69) +
        path('M190 146Q224 132 246 146T302 146T358 146T428 146V175H190Z', '#24bdd4') +
        stroke('M311 131l-10 -16M360 132l11 -16', cream, 4)
  } else if (['twin', 'triple', 'summit', 'relay'].includes(type)) {
    const purple = '#cb8cff',
      up = type === 'triple' || type === 'summit'
    const mark = (x, y, hue, d) => {
      art +=
        ring(x, y, 14, hue, 3) +
        stroke(
          d ? 'M-5 -6L1 0L-5 6M2 -6L8 0L2 6' : 'M-6 6L0 0L6 6M-6 -2L0 -8L6 -2',
          hue,
          2.4,
          'transform="translate(' + x + ' ' + y + ')"',
        )
    }
    if (type === 'summit') {
      art +=
        deck(0, 149, 140) +
        deck(289, 45, 140) +
        runner(98, 149) +
        arc('M119 127Q127 92 164 90') +
        arc('M194 80Q215 14 297 33')
      mark(180, 88, color, false)
      mark(240, 30, color, false)
    } else if (type === 'relay') {
      art += path('M0 144L68 136L153 142L257 128L423 142V170H0Z', '#20b5b3') + deck(339, 76, 100)
      art += stroke('M0 138H76Q146 138 146 76', color, 8) + runner(74, 132)
      art += arc('M93 123Q181 12 228 52H348')
      mark(249, 52, purple, true)
    } else {
      art += deck(0, up ? 146 : 89, 100) + runner(63, up ? 146 : 89) + deck(350, 85, 82)
      if (up) {
        art += arc('M81 123Q95 54 130 54')
        mark(110, 78, '#55cbff', false)
      }
      art += arc('M' + (up ? 139 : 88) + ' 54H363')
      for (const x of [185, 294]) mark(x, 54, purple, true)
    }
  } else if (type === 'transfer') {
    art +=
      deck(0, 55, 55) +
      deck(329, 144, 104) +
      arc('M38 39Q99 48 183 87') +
      arc('M218 95Q317 129 362 136')
    art += path('M63 42L141 81L99 65L62 80L79 57Z', color) + runner(104, 80, 1, 69)
    art +=
      path('M234 56Q284 -14 334 56Q284 33 234 56', color) +
      stroke('M234 56L284 101L334 56 M258 49L284 101L310 49', cream, 2) +
      runner(284, 123)
    art += ring(198, 91, 13, '#ffc74d', 4) + stroke('M194 85l6 6-6 6', cream, 3)
    for (let i = 0; i < 10; i++)
      art += path('M' + (329 + i * 10) + ' 144h10v10h-10Z', i % 2 ? ink : cream)
  } else if (type === 'hoop') {
    art += deck(0, 64, 55) + deck(348, 146, 80) + arc('M41 49Q180 92 273 116T378 137')
    art += path('M95 41L185 88L114 66L84 81L106 57Z', color) + runner(167, 89, 1, 68)
    art += ring(220, 93, 44, color, 6) + ring(220, 93, 37, ink, 2)
    art +=
      path('M283 68Q323 -4 364 68Q323 44 283 68', color) +
      stroke('M283 68L324 109L364 68', cream, 1.6) +
      runner(323, 131)
  } else if (type === 'rise' || type === 'double') {
    art +=
      deck(0, 151, 208) +
      deck(243, 65, 185) +
      runner(128, 150) +
      arc('M154 141Q171 83 206 45Q227 22 276 51')
    art += runner(202, 75, 1, 12)
    if (type === 'double') art += arc('M40 143Q65 83 108 105')
    art += stroke('M280 127l14 -12 14 12M280 107l14 -12 14 12', color, 6)
  } else if (type === 'wall') {
    art +=
      deck(0, 147, 96) + deck(342, 103, 86) + path('M78 77Q179 22 365 12V109Q166 139 78 178Z', ink)
    art +=
      stroke('M86 136Q188 78 355 77', color, 7) +
      arc('M54 129Q156 45 358 82') +
      runner(203, 99, 1, 15)
  } else if (['run', 'hurdle', 'kick'].includes(type)) {
    art += path(
      'M0 144Q22 131 42 144T84 144T126 144T168 144T210 144T252 144T294 144T336 144T378 144T428 144V180H0Z',
      '#16c2c2',
    )
    art +=
      stroke('M216 141Q352 141 352 27', ink, 21) +
      stroke('M216 136Q345 136 345 27', color, 6) +
      runner(117, 136, 1, 12)
    if (type === 'kick')
      art += deck(129, 67, 77) + runner(334, 102, 1, -63) + arc('M328 65Q276 -8 197 46')
    else if (type === 'hurdle') art += deck(205, 118, 16) + arc('M137 115Q196 37 262 114')
    else art += arc('M139 126Q329 156 332 34')
    art += stroke('M30 110H77M57 97H88M51 125H65', color, 4)
  } else {
    const dash = type === 'dash',
      edge = type === 'edge'
    art += deck(0, 139, 128) + deck(dash || edge ? 309 : 275, 120, 160) + runner(101, 137, 1, 10)
    art += arc(dash ? 'M131 79H324' : edge ? 'M121 114Q209 -36 331 101' : 'M120 115Q197 2 295 103')
    if (dash)
      art +=
        '<g opacity=".7">' +
        runner(345, 97, 1, 15) +
        '</g>' +
        stroke('M170 97l12 9 -12 9M189 97l12 9 -12 9', color, 5)
    else art += ring(214, edge ? 41 : 58, 12, '#ffdc53', 5)
    if (edge) art += stroke('M24 117h38M40 100h33M105 136h21', color, 5)
  }
  return (
    '<svg viewBox="0 0 428 170" aria-hidden="true"><defs><marker id="tip" markerWidth="6" markerHeight="6" refX="4" refY="3" orient="auto"><path fill="white" d="M0 0L6 3L0 6Z"/></marker></defs>' +
    art +
    '</svg>'
  )
}
export const hasLesson = (id) => !!lessons[id]
const key = 'skybound-lessons-1'
const card = document.createElement('dialog')
card.id = 'lesson'
card.setAttribute('aria-labelledby', 'lessonName')
document.body.append(card)
let read = []
try {
  read = JSON.parse(localStorage.getItem(key)) || []
} catch {}
export function newLesson(id) {
  return !!lessons[id] && !read.includes(id)
}
export function clearLessons() {
  read = []
  localStorage.removeItem(key)
}
const autoInstructions = {
  2: 'Press W to toggle sprint. Hold S to stop.',
  14: 'Press W to toggle sprint and jump beside the mint stripe.',
}
export function teach(id, title, done, autoRun = false) {
  const [name, type, color, desktop, touch, notes] = lessons[id]
  const mobile = matchMedia('(pointer:coarse)').matches
  const controls = mobile ? touch : (autoRun && autoInstructions[id]) || desktop
  present(
    title + ' &nbsp; / &nbsp; Technique',
    name,
    type,
    color,
    controls,
    notes,
    'Got it',
    () => {
      if (!read.includes(id)) {
        read.push(id)
        try {
          localStorage.setItem(key, JSON.stringify(read))
        } catch {}
      }
      done()
    },
  )
}
export function introduction(stage, done) {
  const coarse = matchMedia('(pointer:coarse)').matches
  const pause = coarse ? 'Tap Pause' : 'Press Esc or click Pause'
  const cards = {
    welcome: [
      'Footwork',
      'Welcome to Skybound',
      '#ffab56',
      'Run, jump and find your own lines across three worlds.',
      'Start with three short courses to learn the moves. Then the playground is yours.',
      'Start training',
    ],
    explore: [
      'Highland Park',
      'Playground',
      '#74fbc1',
      'Explore at your own pace. Collect rings for outfits and find puzzle pieces to unlock Super Jump.',
      'Gather 200 rings to open the portal to Saffron Rift.',
      'Next',
    ],
    modes: [
      'Pause menu',
      'Switch modes',
      '#88e8ff',
      pause + ', then choose Levels for timed courses or Playground to explore.',
      'Try Frostline Pass in Levels to earn Street Rebel and four flight sets.',
      'Start exploring',
    ],
    glider: [
      'New equipment',
      'Paraglider',
      '#6efab9',
      (coarse ? 'Jump, then tap Paraglider' : 'Jump, then press Q') +
        ' once you are over 10 m up. It works after a Super Jump too.',
      (coarse ? 'Tap the bag icon' : 'Press G') + ' to open Gear and choose what you carry.',
      'Got it',
    ],
    wingsuit: [
      'New equipment',
      'Wingsuit',
      '#ffae70',
      (coarse ? 'Tap Wingsuit' : 'Press Q') +
        ' on the ground to ready the suit, then leave the edge. It opens as you fall.',
      (coarse ? 'Tap it again' : 'Press Q again') +
        ' for the emergency parachute, which drops almost straight down. ' +
        (coarse ? 'The bag icon' : 'G') +
        ' opens Gear.',
      'Got it',
      'hoop',
    ],
  }
  const [label, name, color, first, second, button, art = stage] = cards[stage]
  present(label, name, art, color, first, second, button, done)
}
function present(label, name, type, color, first, second, button, done) {
  card.style.setProperty('--ink', color)
  card.innerHTML =
    '<div>' +
    diagram(type) +
    '</div><article><small>' +
    label +
    '</small><h2 id="lessonName">' +
    name +
    '</h2><p>' +
    first +
    '</p><p>' +
    second +
    '</p><button>' +
    button +
    ' &nbsp; ›</button></article>'
  card.onclose = done
  card.scrollTop = 0
  card.querySelector('button').onclick = () => card.close()
  card.showModal()
}
