// Keeps frames evenly spaced on fast displays. A game that can almost keep up with 120 Hz
// swings between 120 and 60 frames a second, which looks worse than an even 60. When that
// goes on for a few seconds, only every second refresh is drawn. Slower displays are left
// alone, because half of 90 or 100 Hz is worse than uneven.
const sample = 120,
  fast = 9,
  // How many refreshes to stay at half before trying the full rate again: half a minute at
  // first, and twice as long each time that turns out to be too soon.
  patience = 3600

export function createPace() {
  let last = NaN,
    gaps = [],
    uneven = 0,
    half = false,
    odd = false,
    wait = patience,
    left = 0

  // Try the full rate again, as in a new world or a smaller window.
  function reset() {
    half = odd = false
    uneven = 0
    gaps = []
    wait = patience
  }

  // Ask once for each refresh. True means sit this one out.
  function skip(now) {
    const gap = now - last
    last = now
    // Loading, hidden tabs and hitches say nothing about steady speed.
    if (gap > 0 && gap < 100) gaps.push(gap)
    if (half && --left <= 0) half = odd = false
    if (gaps.length === sample) {
      gaps.sort((a, b) => a - b)
      const refresh = gaps[sample / 10],
        late = gaps.filter((g) => g > refresh * 1.5).length
      gaps = []
      // Moved to a slower display, where every refresh is needed.
      if (refresh > fast) half = false
      uneven = !half && refresh <= fast && late > sample / 10 ? uneven + 1 : 0
      if (uneven === 2) {
        half = true
        uneven = 0
        left = wait
        wait *= 2
      }
    }
    return half && (odd = !odd)
  }
  return { reset, skip }
}
