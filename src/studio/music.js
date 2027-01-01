import { loadTrack, readTrack } from '../effects/music.js'
import { decode, startMusic } from '../effects/sound.js'

// Songs added or replaced since this page loaded, which it finds for itself the next time. Each has
// where it is and its list.
export const added = new Map()
export const findTrack = (id) => (added.has(id) ? readTrack(...added.get(id)) : loadTrack(id))

// The part of a file to loop, in seconds, without any silence at its ends if `trim` is on.
export function loopWindow(buffer, trim) {
  let first = 0,
    end = buffer.length
  if (trim) {
    const channels = Array.from({ length: buffer.numberOfChannels }, (_, i) =>
      buffer.getChannelData(i),
    )
    const quiet = (i) => channels.every((c) => Math.abs(c[i]) < 0.0001)
    while (first < end && quiet(first)) first++
    while (end > first && quiet(end - 1)) end--
    if (first === end) {
      first = 0
      end = buffer.length
    }
  }
  return [first / buffer.sampleRate, end / buffer.sampleRate]
}

// Plays the scene's music in Studio, on the Sound page and in playtests. It's either one of the
// game's tracks, by its `id`, or a file someone is trying out, by its `url`.
export function soundtrack($, notify) {
  let choice = {},
    song = null,
    playing = null,
    timer,
    loading = false,
    serial = 0
  function stop() {
    serial++
    loading = false
    clearInterval(timer)
    playing?.stop(0.03)
    playing = null
    $('elapsed').textContent = 'Stopped'
    $('audioTime').value = 0
    $('preview').textContent = 'Preview'
    $('preview').setAttribute('aria-pressed', 'false')
  }
  function set(next) {
    if (next.id === choice.id && next.url === choice.url) return
    stop()
    choice = next
    song = null
  }
  // One of the game's tracks has a new mix.
  function replaced(id) {
    if (choice.id !== id) return
    stop()
    song = null
  }
  const level = () => Number($('volume').value)
  function started(length) {
    loading = false
    $('preview').textContent = 'Stop'
    $('preview').setAttribute('aria-pressed', 'true')
    const clock = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')
    const update = () => {
      const t = playing.time()
      $('audioTime').value = t / length
      $('elapsed').textContent = level()
        ? clock(t) + ' / ' + clock(length)
        : 'Muted · Increase volume'
    }
    update()
    timer = setInterval(update, 150)
  }
  async function play() {
    stop()
    const ticket = serial
    loading = true
    $('preview').textContent = 'Cancel'
    $('elapsed').textContent = 'Loading audio…'
    try {
      const found =
        song ?? (choice.url ? { buffer: await decode(choice.url) } : await findTrack(choice.id))
      if (ticket !== serial) return
      if (!found) return stop()
      song = found
      let track = song
      if (choice.url) {
        const [from, end] = loopWindow(song.buffer, $('trim').checked)
        track = { buffer: song.buffer, from, length: end - from }
      }
      playing = startMusic(track, { level: level(), loop: $('loop').checked, onended: stop })
      started(track.length)
    } catch {
      if (ticket !== serial) return
      stop()
      $('elapsed').textContent = 'Playback failed.' + (choice.url ? ' Try WAV or MP3.' : '')
      notify('Could not play this track.')
    }
  }
  $('preview').onclick = () => (playing || loading ? stop() : play())
  return {
    play,
    stop,
    set,
    replaced,
    volume: () => playing?.level(level()),
    refresh() {
      if (playing) play()
    },
  }
}
