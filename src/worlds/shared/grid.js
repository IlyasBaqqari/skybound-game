// How far the ground's picture reaches across, which its paths and grass are laid out on.
export const widest = 1080
export const spanOf = (region) => (region.wide ? widest : 800)

export function createGrid({ region }) {
  const gridAxis = (a, b) => {
    const out = []
    for (let x = -400; x <= 400; x += x >= a && x < b ? 1 : 2) out.push(x)
    return out
  }
  const wideGrid = Array.from({ length: 481 }, (_, i) => i * 2.25 - 540)
  const localX = gridAxis(-164, 76),
    localZ = gridAxis(-320, -92)
  const grid = { xGrid: localX, zGrid: localZ, stride: localX.length }

  const heights = new Float32Array(grid.stride * grid.zGrid.length)
  const flooded = new Uint8Array(heights.length)

  function axisIndex(x, a, b) {
    if (region.wide) return (x + 540) / 2.25
    return x < a ? (x + 400) / 2 : (a + 400) / 2 + (x < b ? x - a : b - a + (x - b) / 2)
  }

  function baseHeight(x, z) {
    const u = axisIndex(x, -164, 76),
      v = axisIndex(z, -320, -92),
      i = Math.floor(u),
      j = Math.floor(v)
    const a = u - i,
      b = v - j,
      k = i + grid.stride * j
    const y =
      a + b <= 1
        ? heights[k] * (1 - a - b) + heights[k + 1] * a + heights[k + grid.stride] * b
        : heights[k + grid.stride + 1] * (a + b - 1) +
          heights[k + 1] * (1 - b) +
          heights[k + grid.stride] * (1 - a)
    return y
  }
  // The land here. Where it has layers, `from` is the height to look down from, or the
  // runner's own.
  function land(x, z, from) {
    const y = baseHeight(x, z)
    return grid.volumeFloor?.(x, z, y, from) ?? y
  }
  // What there is to stand on: the land, or the sloping top of a piece on it.
  function height(x, z, from) {
    const y = land(x, z, from)
    return grid.pieceFloor?.(x, z, y, from) ?? y
  }
  return { wideGrid, localX, localZ, grid, heights, flooded, axisIndex, height, land, baseHeight }
}
