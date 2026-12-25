// Loop the decoded sample buffer on the audio clock. Never seek or restart
// HTMLMediaElement at an "ended" event, which introduces a main-thread gap.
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
export function soundtrack($, notify) {
  let ctx,
    gain,
    node,
    url,
    buffer,
    timer,
    media,
    loading = false,
    serial = 0
  function stop() {
    serial++
    loading = false
    clearInterval(timer)
    if (media) {
      media.onended = null
      media.pause()
      media = null
    }
    $('elapsed').textContent = 'Stopped'
    $('audioTime').value = 0
    if (node) {
      node.onended = null
      node.stop()
      node.disconnect()
      node = null
    }
    $('preview').textContent = 'Preview'
    $('preview').setAttribute('aria-pressed', 'false')
  }
  function set(track) {
    if (url !== track?.url) {
      stop()
      url = track?.url
      buffer = null
    }
    $('preview').disabled = !url
  }
  function volume() {
    if (gain) gain.gain.value = Number($('volume').value)
    if (media) media.volume = Number($('volume').value)
  }
  function started(time, duration) {
    loading = false
    $('preview').textContent = 'Stop'
    $('preview').setAttribute('aria-pressed', 'true')
    const clock = (t) => Math.floor(t / 60) + ':' + String(Math.floor(t % 60)).padStart(2, '0')
    const update = () => {
      const t = time(),
        d = duration()
      $('audioTime').value = d ? t / d : 0
      $('elapsed').textContent = Number($('volume').value)
        ? clock(t) + ' / ' + clock(d)
        : 'Muted · Increase volume'
    }
    update()
    timer = setInterval(update, 150)
  }
  async function play() {
    stop()
    if (!url) return
    const ticket = serial
    loading = true
    $('preview').textContent = 'Cancel'
    $('elapsed').textContent = 'Loading audio…'
    try {
      if (!ctx) {
        ctx = new AudioContext()
        gain = ctx.createGain()
        gain.connect(ctx.destination)
      }
      await ctx.resume()
      if (ticket !== serial) return
      if (!buffer) {
        const bytes = await (await fetch(url)).arrayBuffer()
        const decoded = await ctx.decodeAudioData(bytes)
        if (ticket !== serial) return
        buffer = decoded
      }
      const [start, end] = loopWindow(buffer, $('trim').checked)
      node = ctx.createBufferSource()
      node.buffer = buffer
      node.loop = $('loop').checked
      node.loopStart = start
      node.loopEnd = end
      node.connect(gain)
      volume()
      node.onended = stop
      const then = ctx.currentTime,
        length = end - start
      if (node.loop) node.start(0, start)
      else node.start(0, start, length)
      started(
        () => (ctx.currentTime - then) % length,
        () => length,
      )
    } catch {
      if (ticket !== serial) return
      try {
        media = new Audio(url)
        media.loop = $('loop').checked
        media.onended = stop
        volume()
        await media.play()
        if (ticket === serial)
          started(
            () => media.currentTime,
            () => media.duration,
          )
      } catch {
        if (ticket !== serial) return
        stop()
        $('elapsed').textContent = 'Playback failed. Try WAV or MP3.'
        notify('Could not play this track.')
      }
    }
  }
  $('preview').onclick = () => (node || media || loading ? stop() : play())
  return {
    play,
    stop,
    set,
    volume,
    refresh() {
      if (node || media) play()
    },
  }
}
