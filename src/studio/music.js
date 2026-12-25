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
    serial = 0
  function stop() {
    serial++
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
  }
  async function play() {
    stop()
    if (!url) return
    const ticket = serial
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
      node.onended = () => {
        node = null
        $('preview').textContent = 'Preview'
        $('preview').setAttribute('aria-pressed', 'false')
      }
      node.start(0, node.loop ? start : 0)
      $('preview').textContent = 'Stop'
      $('preview').setAttribute('aria-pressed', 'true')
    } catch {
      stop()
      notify('Could not decode this track. Try another format.')
    }
  }
  $('preview').onclick = () => (node ? stop() : play())
  return {
    play,
    stop,
    set,
    volume,
    refresh() {
      if (node) play()
    },
  }
}
