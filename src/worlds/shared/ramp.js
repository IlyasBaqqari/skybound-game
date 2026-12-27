import * as T from 'three'

// A colour that eases between stops, given as [height, colour] pairs in order. The land is a
// coarse grid, so a colour that changed all at once would show the triangles.
export function ramp(...stops) {
  const list = stops.map(([at, c]) => [at, new T.Color(c)])
  return (at, out = new T.Color()) => {
    const next = list.findIndex(([v]) => v > at)
    if (next < 1) return out.copy(list.at(next ? -1 : 0)[1])
    const [low, from] = list[next - 1],
      [high, to] = list[next]
    return out.lerpColors(from, to, T.MathUtils.smoothstep(at, low, high))
  }
}
