// Keeps frames evenly spaced on fast displays. A game that can almost keep up with 120 Hz
// swings between 120 and 60 frames a second, which looks worse than an even 60. When that
// goes on for a few seconds, only every second refresh is drawn.
const sample = 120,
  fast = 12

export function createPace() {
  let last = NaN,
    gaps = [],
    uneven = 0,
    half = false,
    odd = false

  // Try the full rate again, as in a new world or a smaller window.
  function reset() {
    half = odd = false
    uneven = 0
    gaps = []
  }

  // Ask once for each refresh. True means sit this one out.
  function skip(now) {
    const gap = now - last
    last = now
    // Loading, hidden tabs and hitches say nothing about steady speed.
    if (gap > 0 && gap < 100) gaps.push(gap)
    if (gaps.length === sample) {
      gaps.sort((a, b) => a - b)
      const refresh = gaps[sample / 10],
        late = gaps.filter((g) => g > refresh * 1.5).length
      gaps = []
      // Moved to a slower display, where every refresh is needed.
      if (refresh > fast) half = false
      uneven = !half && refresh <= fast && late > sample / 10 ? uneven + 1 : 0
      if (uneven === 2) half = true
    }
    return half && (odd = !odd)
  }
  return { reset, skip }
}
