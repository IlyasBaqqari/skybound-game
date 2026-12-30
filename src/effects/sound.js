// Plays the game's sounds. A bank is one MP3 holding every sound, and a list of where each one
// starts and how long it lasts. `tools/sounds` makes both, and sets how loud each sound is.
const files = import.meta.glob('../../assets/sounds/*.mp3', {
    query: '?url',
    import: 'default',
    eager: true,
  }),
  lists = import.meta.glob('../../assets/sounds/*.json', { import: 'default', eager: true })
const folder = '../../assets/sounds/'
export const banks = Object.keys(lists).map((path) => path.slice(folder.length, -'.json'.length))

// The same sound can't start twice within this many seconds.
const APART = 0.03
// Repeated sounds vary in pitch by this much either way.
const DRIFT = 0.02
// Pickups this many seconds apart still count as a streak. Each is higher by `rise`, up to
// `most` of them. They're real objects, so any more sounds like a toy.
const STREAK = { gap: 0.9, rise: 0.035, most: 6 }
// A Flow chain climbs a scale for `climb` links. After that it goes round `round` more, each made
// to sound higher than the one before, so it never stops rising. It's quietest at the first link
// and at its loudest by `full`.
const FLOW = { climb: 7, round: 7, quiet: 0.4, full: 10 }

let context, out, sounds, wanted
const last = new Map(),
  streaks = new Map()

function start() {
  context = new AudioContext({ sampleRate: 48000 })
  // Many sounds at once are rounded off gently rather than clipped.
  const drive = context.createGain(),
    limit = context.createWaveShaper(),
    range = 3,
    knee = 0.7
  drive.gain.value = 1 / range
  limit.curve = Float32Array.from({ length: 4097 }, (_, i) => {
    const x = (i / 2048 - 1) * range,
      over = Math.abs(x) - knee
    return over < 0 ? x : Math.sign(x) * (knee + (1 - knee) * Math.tanh(over / (1 - knee)))
  })
  drive.connect(limit).connect(context.destination)
  out = drive
  // Browsers keep sound off until the page has been used.
  const wake = () => {
    if (context.state !== 'running' && !document.hidden) context.resume().catch(() => {})
  }
  for (const type of ['pointerdown', 'pointerup', 'keydown']) addEventListener(type, wake, true)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) context.suspend().catch(() => {})
    else if (navigator.userActivation?.hasBeenActive ?? true) wake()
  })
}

// Loads one MP3 and its list of sounds, ready to play from.
export async function loadSounds(url, list) {
  if (!context) start()
  const response = await fetch(url),
    buffer = await context.decodeAudioData(await response.arrayBuffer())
  // Browsers add different amounts of silence to the front of an MP3. A click at a known
  // time shows how much.
  const [marker] = list.marker[0],
    found = buffer.getChannelData(0).findIndex((level) => Math.abs(level) > 0.2)
  return { buffer, list, shift: found / buffer.sampleRate - marker, held: new Map() }
}

// Stops every loop still going in what `loadSounds` gave.
export function silence(set) {
  for (const loop of set?.held.values() ?? []) loop.source.stop()
  set?.held.clear()
}

// Whether sound has been turned off.
export const muted = () => wanted !== undefined && !banks.includes(wanted)

// Loads a bank and drops the last one. Call it with nothing to turn sound off. The first call
// holds the page for a moment while audio starts, so make it while the screen is covered.
export async function useBank(name) {
  if (name === wanted) return
  wanted = name
  silence(sounds)
  sounds = null
  if (!banks.includes(name)) return
  try {
    const loaded = await loadSounds(files[folder + name + '.mp3'], lists[folder + name + '.json'])
    if (wanted === name) sounds = loaded
  } catch (error) {
    console.warn('No sound', error)
  }
}

function awake() {
  if (!sounds || document.hidden) return false
  if (context.state === 'running') return true
  if (!navigator.userActivation?.isActive) return false
  context.resume().catch(() => {})
  return true
}

function voice(set, rate) {
  const source = context.createBufferSource(),
    gain = context.createGain()
  source.buffer = set.buffer
  source.playbackRate.value = rate
  source.connect(gain).connect(out)
  return { source, gain: gain.gain, node: gain }
}

// Plays one sound from a set of its own, from a side: -1 is left and 1 is right.
export function playFrom(set, id, { gain = 1, rate = 1, pan = 0 } = {}) {
  if (context.state !== 'running') return
  const [from, length] = set.list[id][0],
    { source, gain: level, node } = voice(set, rate),
    side = context.createStereoPanner()
  side.pan.value = pan
  node.disconnect()
  node.connect(side).connect(out)
  level.value = gain
  source.start(0, from + set.shift, length)
}

export function play(id, { gain = 1, rate = 1, delay = 0 } = {}) {
  if (!awake()) return
  const takes = sounds.list[id],
    now = context.currentTime,
    before = last.get(id)
  if (!takes || (before && now + delay - before.at < APART && now + delay >= before.at)) return
  // Never the same take twice in a row.
  let take = Math.floor(Math.random() * takes.length)
  if (takes.length > 1 && take === before?.take) take = (take + 1) % takes.length
  last.set(id, { at: now + delay, take })
  const drift = takes.length > 1 ? 1 + (Math.random() * 2 - 1) * DRIFT : 1,
    [from, length] = takes[take],
    { source, gain: level } = voice(sounds, rate * drift)
  level.value = gain
  source.start(now + delay, from + sounds.shift, length)
}

// The first link of a chain is 1.
export function playFlow(chain) {
  const over = chain - FLOW.climb - 1,
    note = over < 0 ? chain : FLOW.climb + 1 + (over % FLOW.round),
    climbed = Math.min(1, (chain - 1) / (FLOW.full - 1))
  play('flow_' + note, { gain: FLOW.quiet + (1 - FLOW.quiet) * climbed })
}

// Plays a little higher each time in a quick run of the same sound.
export function playStreak(id) {
  if (!awake()) return
  const now = context.currentTime,
    streak = streaks.get(id),
    step = streak && now - streak.at < STREAK.gap ? streak.step + 1 : 0
  streaks.set(id, { at: now, step })
  play(id, { rate: 1 + STREAK.rise * Math.min(step, STREAK.most) })
}

// Keeps a loop going. Call it every frame. It fades out by itself once the calls stop, so
// pausing the game silences it too. `fade` is how slowly it goes, in seconds.
export function hold(id, level = 1, rate = 1, fade = 0.08) {
  if (sounds) holdFrom(sounds, id, { level, rate, fade })
}

// The same for a loop from any set. `ease` is how slowly it changes, in seconds, and `part` is how
// far through the loop it starts.
export function holdFrom(set, id, { level = 1, rate = 1, fade = 0.08, ease = 0.05, part = 0 }) {
  if (context.state !== 'running') return
  const { held, list, shift } = set,
    now = context.currentTime
  let loop = held.get(id)
  if (!loop) {
    if (level < 0.01 || !list[id]) return
    const [from, length] = list[id][0]
    loop = voice(set, rate)
    const { source } = loop
    source.loop = true
    source.loopStart = from + shift
    source.loopEnd = source.loopStart + length
    loop.gain.value = 0
    source.onended = () => held.get(id)?.source === source && held.delete(id)
    source.start(now, source.loopStart + part * length)
    held.set(id, loop)
  }
  loop.source.playbackRate.setTargetAtTime(rate, now, 0.05)
  loop.gain.cancelScheduledValues(now)
  loop.gain.setTargetAtTime(level, now, ease)
  loop.gain.setTargetAtTime(0, now + 0.15, fade)
  loop.source.stop(now + 0.15 + fade * 7)
}

// Cuts a loop short, so it doesn't run on into whatever ended it.
export function stop(id) {
  const loop = sounds?.held.get(id)
  if (!loop) return
  const now = context.currentTime
  loop.gain.cancelScheduledValues(now)
  loop.gain.setTargetAtTime(0, now, 0.01)
  loop.source.stop(now + 0.08)
  sounds.held.delete(id)
}
