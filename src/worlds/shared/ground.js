import * as T from 'three'
import { joinCells, tileSurface } from '../../core/tiles.js'

// Squares along each side of a tile while the ground can still be edited.
const TILE = 64

// The ground as it's drawn. `geometry` holds one point for each point of the grid and its
// index lists every square in order, which the water and digging both rely on. What shows
// is a set of tiles that share those points, so the camera skips the ones out of view.
export function createGround(group, { geometry, material, grid, heights }) {
  const { stride, xGrid, zGrid } = grid,
    wide = stride - 1,
    deep = zGrid.length - 1,
    { position, normal } = geometry.attributes
  let drawn = null

  // Fixed squares to a tile, so any one of them can be hidden or moved without sorting
  // the rest again.
  function editable() {
    for (const tile of group.children) tile.geometry.dispose()
    group.clear()
    const from = geometry.index.array
    drawn = new T.BufferAttribute(new Uint32Array(from.length), 1)
    let start = 0
    for (let j = 0; j < deep; j += TILE)
      for (let i = 0; i < wide; i += TILE) {
        const w = Math.min(TILE, wide - i),
          d = Math.min(TILE, deep - j),
          g = new T.BufferGeometry()
        for (let row = 0; row < d; row++) {
          const at = ((j + row) * wide + i) * 6
          drawn.array.set(from.subarray(at, at + w * 6), start + row * w * 6)
        }
        g.index = drawn
        g.attributes = geometry.attributes
        g.setDrawRange(start, w * d * 6)
        g.boundingBox = new T.Box3()
        g.boundingSphere = new T.Sphere()
        const tile = new T.Mesh(g, material)
        tile.userData.squares = { i, j, w, d, start }
        measure(tile)
        group.add(tile)
        start += w * d * 6
      }
    dress()
  }
  function measure({ geometry: g, userData: { squares } }) {
    const { i, j, w, d } = squares
    let low = Infinity,
      high = -Infinity
    for (let z = j; z <= j + d; z++)
      for (let k = z * stride + i; k <= z * stride + i + w; k++) {
        if (heights[k] < low) low = heights[k]
        if (heights[k] > high) high = heights[k]
      }
    g.boundingBox.min.set(xGrid[i], low, zGrid[j])
    g.boundingBox.max.set(xGrid[i + w], high, zGrid[j + d])
    g.boundingBox.getBoundingSphere(g.boundingSphere)
  }
  function dress() {
    for (const tile of group.children) {
      tile.receiveShadow = true
      // Drawn after the scenery, so ground hidden behind it costs nothing.
      tile.renderOrder = 1
    }
  }

  // Hide one square, or show it again. A tunnel's own walls are drawn in its place.
  function cut(k, hidden) {
    const i = k % stride,
      j = Math.floor(k / stride),
      square = hidden
        ? [0, 0, 0, 0, 0, 0]
        : [k, k + stride, k + 1, k + stride, k + stride + 1, k + 1]
    geometry.index.array.set(square, (j * wide + i) * 6)
    if (!drawn) return
    const ti = i - (i % TILE),
      tj = j - (j % TILE),
      w = Math.min(TILE, wide - ti),
      { start } = group.children[(tj / TILE) * Math.ceil(wide / TILE) + ti / TILE].userData.squares,
      at = start + ((j - tj) * w + i - ti) * 6
    drawn.array.set(square, at)
    drawn.addUpdateRange(at, 6)
    drawn.needsUpdate = true
  }

  // Follow the heights between two corners of the grid, or all of them.
  function follow(i0 = 0, j0 = 0, i1 = wide, j1 = deep) {
    const all = i0 <= 0 && j0 <= 0 && i1 >= wide && j1 >= deep
    // The slope at a point leans on its neighbours.
    ;[i0, j0] = [Math.max(0, i0 - 1), Math.max(0, j0 - 1)]
    ;[i1, j1] = [Math.min(wide, i1 + 1), Math.min(deep, j1 + 1)]
    for (const a of [position, normal]) if (all) a.clearUpdateRanges()
    for (let j = j0; j <= j1; j++) {
      const up = Math.max(0, j - 1),
        down = Math.min(deep, j + 1),
        dz = zGrid[down] - zGrid[up]
      for (let i = i0; i <= i1; i++) {
        const k = j * stride + i,
          left = Math.max(0, i - 1),
          right = Math.min(wide, i + 1),
          x =
            (heights[j * stride + left] - heights[j * stride + right]) /
            (xGrid[right] - xGrid[left]),
          z = (heights[up * stride + i] - heights[down * stride + i]) / dz,
          size = 1 / Math.hypot(x, 1, z)
        position.array[k * 3 + 1] = heights[k]
        normal.array[k * 3] = x * size
        normal.array[k * 3 + 1] = size
        normal.array[k * 3 + 2] = z * size
      }
      if (all) continue
      for (const a of [position, normal]) a.addUpdateRange((j * stride + i0) * 3, (i1 - i0 + 1) * 3)
    }
    position.needsUpdate = normal.needsUpdate = true
    if (drawn)
      for (const tile of group.children) {
        const { i, j, w, d } = tile.userData.squares
        if (i <= i1 && i + w >= i0 && j <= j1 && j + d >= j0) measure(tile)
      }
  }

  // Once nothing will be edited, draw wide blocks wherever `value` is as good as flat.
  function settle(value, slip) {
    drawn = null
    const index = value
      ? joinCells(geometry.index.array, stride, value, slip)
      : geometry.index.array
    tileSurface(group, { attributes: geometry.attributes, index: { array: index } }, material)
    dress()
  }
  return { geometry, material, tiles: group, editable, cut, follow, settle }
}
