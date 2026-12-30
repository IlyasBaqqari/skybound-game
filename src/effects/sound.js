// Plays everything the game can be heard doing. The sound effects are all in one MP3, with a list
// of where each one starts and how long it lasts. `tools/sounds` makes both, and sets how loud each
// sound is. The places in `ambience.js` and the music in `music.js` have files of their own.
import list from '../../assets/sounds/effects.json'
import file from '../../assets/sounds/effects.mp3?url'
import { gainOf, onVolume } from './volume.js'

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

let context, out, musicOut, sounds, loading
const last = new Map(),
  streaks = new Map()

// Browsers keep sound off until the page has been used.
const used = () => navigator.userActivation?.hasBeenActive ?? true
const wake = () => {
  if (context.state !== 'running' && !document.hidden) context.resume().catch(() => {})
}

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
  // One way out for each of the player's volumes.
  const output = (kind) => {
    const node = context.createGain()
    node.gain.value = gainOf(kind)
    node.connect(drive)
    onVolume(kind, () => node.gain.setTargetAtTime(gainOf(kind), context.currentTime, 0.02))
    return node
  }
  out = output('sound')
  musicOut = output('music')
  // Some browsers only count a press once it's let go.
  for (const type of ['pointerdown', 'pointerup', 'keydown', 'keyup'])
    addEventListener(type, wake, true)
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) context.suspend().catch(() => {})
    else if (used()) wake()
  })
}

export async function decode(url) {
  if (!context) start()
  const response = await fetch(url)
  return context.decodeAudioData(await response.arrayBuffer())
}

// Loads one MP3 and its list of sounds, ready to play from.
export async function loadSounds(url, list) {
  const buffer = await decode(url)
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

// Whether the player has turned the sound right down.
export const muted = () => !gainOf('sound')

// Loads the sound effects, once. It holds the page for a moment while audio starts, so call it
// while the screen is covered.
export async function loadEffects() {
  if (loading) return
  loading = true
  try {
    sounds = await loadSounds(file, list)
  } catch (error) {
    console.warn('No sound', error)
  }
}

function awake() {
  if (!sounds || muted() || document.hidden) return false
  if (context.state === 'running') return true
  if (!navigator.userActivation?.isActive) return false
  context.resume().catch(() => {})
  return true
}

function voice(set, rate, to = out) {
  const source = context.createBufferSource(),
    gain = context.createGain()
  source.buffer = set.buffer
  source.playbackRate.value = rate
  source.connect(gain).connect(to)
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
  if (sounds && !muted()) holdFrom(sounds, id, { level, rate, fade })
}

// The same for a loop from any set. `ease` is how slowly it changes, in seconds, and `part` is how
// far through the loop it starts.
export function holdFrom(set, id, { level = 1, rate = 1, fade = 0.08, ease = 0.05, part = 0 }) {
  // At nothing, one that's going is left to fade out as if the calls had stopped.
  if (context.state !== 'running' || level < 0.01) return
  const { held, list, shift } = set,
    now = context.currentTime
  let loop = held.get(id)
  if (!loop) {
    if (!list[id]) return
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

// Plays `length` seconds of a track, over and over if it loops. Looping is up to the browser's audio
// clock, so there's no gap.
export function startMusic(track, { level, loop, onended = null }) {
  // A key pressed on the loading screen counts too.
  if (used()) wake()
  const { from, length } = track,
    { source, gain } = voice(track, 1, musicOut),
    began = context.currentTime
  gain.value = level
  source.loop = loop
  source.loopStart = from
  source.loopEnd = from + length
  source.onended = onended
  if (loop) source.start(0, from)
  else source.start(0, from, length)
  return {
    level: (value) => gain.setTargetAtTime(value, context.currentTime, 0.02),
    time: () => (context.currentTime - began) % length,
    // `fade` is how slowly it goes, in seconds.
    stop(fade = 0.25) {
      const now = context.currentTime
      source.onended = null
      gain.setTargetAtTime(0, now, fade)
      source.stop(now + fade * 7)
    },
  }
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
