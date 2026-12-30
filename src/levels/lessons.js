// A picture from play for each card, named after the move it shows.
const pictures = import.meta.glob('../../assets/lessons/*.webp', { eager: true, import: 'default' })
const picture = (name) => pictures[`../../assets/lessons/${name}.webp`]

// Each lesson: heading, picture, accent, keyboard line, touch line, then what to do on the course.
const lessons = {
  27: [
    'Ride the breeze',
    'glider',
    '#89dfc0',
    'Jump off the ledge and press Q to open the paraglider.',
    'Jump off the ledge and tap the paraglider button.',
    'Steer through the hoops. Push forward to go further or pull back to slow down. Touch down on the striped terrace.',
  ],
  28: [
    'Dive into the bay',
    'dive',
    '#7ac8e9',
    'Press Q on the ledge to ready the wingsuit, then jump.',
    'Tap the wingsuit button on the ledge, then jump.',
    'The suit opens as you fall. Bank through the hoops. Push forward to dive faster or pull back to stay up. Finish in the rings on the water, which is safe at any speed.',
  ],

  24: [
    'Two jumps, one climb',
    'summit',
    '#6dc2e7',
    'Store both blue orbs. Hold and release Shift for each jump.',
    'Store both blue orbs. Hold and release Power for each jump.',
    'On the tall climb, jump from the blue stripe to the ledge, then again to the top. Both need a full charge.',
  ],
  25: [
    'Across the divide',
    'twin',
    '#cb8cff',
    'Hold Shift to aim each Dash, then let go.',
    'Hold Power to aim each Dash, then let go.',
    'Near the end, store both purple orbs. Dash through the first hoop, then aim again in mid-air. The newest orb fires first.',
  ],
  13: [
    'From ramp to pier',
    'relay',
    '#f2cb4f',
    'Tap Shift to run. Hold it in the air to aim Dash.',
    'Tap Power to run. Hold it in the air to aim Dash.',
    'On the last dock, take the purple orb, then the gold. Ride the ramp and dash through the violet hoop to the pier.',
  ],
  26: [
    'Three in reserve',
    'triple',
    '#c995ff',
    'Hold Shift to charge each move, then let go.',
    'Hold Power to charge each move, then let go.',
    'Near the finish, store two Dashes, then a Jump. Launch up, then cross the gap with both Dashes. The largest orb fires first.',
  ],
  1: [
    'Find your rhythm',
    'jump',
    '#91e1b8',
    'Move with WASD. Press Space to jump.',
    'Move with the stick. Tap the arrow button to jump.',
    'Follow the arrows. Jump again as you land to build a Flow chain. Mint gates save your progress.',
  ],
  2: [
    'Jump from the edge',
    'edge',
    '#f2b053',
    'Double-tap W and hold the second press to sprint.',
    'Tap the runner button to sprint. It glows while it’s on.',
    'Build up speed, then jump at the orange stripe. Leaving right at the edge carries you higher and further.',
  ],
  14: [
    'Run the wall',
    'wall',
    '#6ad9b8',
    'Double-tap W, hold it and jump beside the mint stripe.',
    'Turn on sprint and jump beside the mint stripe.',
    'Come in almost parallel to the wall. Keep moving forward to follow it round, then jump again to kick away.',
  ],
  15: [
    'Switch before landing',
    'transfer',
    '#8bdee4',
    'Press Q to ready the wingsuit, then jump. Press Q again for the parachute.',
    'Tap the wingsuit button, then jump. Tap it again for the parachute.',
    'Fly at the target. The parachute takes a moment to open, then drops almost straight down. Open it before you’re overhead.',
  ],
  4: [
    'Bank through turns',
    'bank',
    '#68d3be',
    'Press Q before each launch, then bank with A and D.',
    'Tap the wingsuit button before each launch, then bank with the stick.',
    'Take the hoops in order. Flying through one collects its gold ring. Open the parachute over the landing pad.',
  ],
  11: [
    'Thread the hoops',
    'thread',
    '#f29e77',
    'Press Q on the edge, jump, then bank with A and D.',
    'Tap the wingsuit button on the edge, jump, then bank with the stick.',
    'Fly through every hoop. Mint ones save your progress. Open the parachute as you reach the landing.',
  ],
  6: [
    'Super Jump',
    'rise',
    '#6bc2e7',
    'Hold Shift on solid ground and let go at stage I or II. Space cancels.',
    'Hold Power on solid ground and let go at stage I or II. Tap Jump to cancel.',
    'Collect the blue orb. Stage I lifts you 15 m and stage II lifts you 30 m. Let go too early and you keep the orb.',
  ],
  10: [
    'Pick your charge',
    'charge',
    '#7ac8e9',
    'Hold Shift to stage I for low ledges and stage II for tall ones.',
    'Hold Power to stage I for low ledges and stage II for tall ones.',
    'Look up at the ledge before you charge. Stage I is quicker and reaches 15 m. Wait for the second pulse to reach 30 m.',
  ],
  7: [
    'Super Dash',
    'dash',
    '#c089ff',
    'Hold Shift to aim. Let go at stage I or II. Space cancels.',
    'Hold Power and drag to aim. Let go at stage I or II. Tap Jump to cancel.',
    'Your ghost shows where you’ll end up. A full charge covers 27 m. Hold forward as you land to keep some speed.',
  ],
  20: [
    'Super Run',
    'run',
    '#f2cb4f',
    'Collect the gold orb and tap Shift.',
    'Collect the gold orb and tap Power.',
    'You run on water until the bar empties. Steer between the flags and up the ramp. Hitting a wall ends the run in flames.',
  ],
  21: [
    'Clear the booms',
    'hurdle',
    '#f2b254',
    'Press Space a few steps before each striped bar.',
    'Tap Jump a few steps before each striped bar.',
    'Aim between the flags. Turn early to carve through the bends, then land on the water before the next ramp.',
  ],
  16: [
    'Climb and leap',
    'ramp',
    '#f1a040',
    'Ride the last ramp straight on.',
    'Ride the last ramp straight on.',
    'Climbing drains the run faster, so take both gold orbs on the mountain. At the lake, the ramp throws you onto the bridge.',
  ],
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
      '#f09860',
      'Run, jump and fly your own way across three worlds.',
      'Three short courses teach you the moves. After that, the playground is yours.',
      'Start training',
    ],
    explore: [
      'Highland Park',
      'Playground',
      '#8ee1c3',
      'Explore at your own pace. Collect rings for outfits, and puzzle pieces to unlock Super Jump.',
      'Gather 200 rings to open the portal to the next world.',
      'Next',
    ],
    modes: [
      'Pause menu',
      'Switch modes',
      '#8bd9e4',
      pause + ', then choose Levels for timed courses or Playground to explore.',
      'Clear Frostline Pass in Levels to earn the Street Rebel outfit and four wraps.',
      'Start exploring',
    ],
  }
  const [label, name, color, first, second, button] = cards[stage]
  present(label, name, stage, color, first, second, button, done)
}
function present(label, name, type, color, first, second, button, done) {
  card.style.setProperty('--ink', color)
  card.innerHTML =
    '<img src="' +
    picture(type) +
    '" width="856" height="340" alt=""><article><small>' +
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
