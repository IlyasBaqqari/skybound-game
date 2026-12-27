// Short synthesised cues for moments that need an unmistakable signal.
let context
// Starting up audio holds the page for a quarter of a second, so do it while the screen is
// covered. It stays silent until the first chime wakes it.
export function warmSound() {
  try {
    context ??= new AudioContext()
  } catch {}
}
export function chime(...notes) {
  warmSound()
  try {
    if (context.state === 'suspended') context.resume()
    const start = context.currentTime
    notes.forEach((pitch, i) => {
      const at = start + i * 0.07
      const tone = context.createOscillator(),
        gain = context.createGain()
      tone.type = 'triangle'
      tone.frequency.value = pitch
      gain.gain.setValueAtTime(0.0001, at)
      gain.gain.exponentialRampToValueAtTime(0.07, at + 0.012)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.24)
      tone.connect(gain).connect(context.destination)
      tone.start(at)
      tone.stop(at + 0.26)
    })
  } catch {}
}
