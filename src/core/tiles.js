import * as T from 'three'

// Splits a wide surface into squares that can each be skipped when out of view.
// Every square draws its own stretch of one shared set of vertices.
export function tileSurface(group, geometry, material, size = 130) {
  for (const tile of group.children) tile.geometry.dispose()
  group.clear()
  const { position } = geometry.attributes,
    source = geometry.index.array,
    tiles = new Map(),
    point = new T.Vector3()
  for (let i = 0; i < source.length; i += 3) {
    const a = source[i]
    const key = Math.floor(position.getX(a) / size) * 4096 + Math.floor(position.getZ(a) / size)
    let tile = tiles.get(key)
    if (!tile) tiles.set(key, (tile = { index: [], box: new T.Box3() }))
    for (let j = i; j < i + 3; j++) {
      tile.index.push(source[j])
      tile.box.expandByPoint(point.fromBufferAttribute(position, source[j]))
    }
  }
  const index = new T.BufferAttribute(new Uint32Array(source.length), 1)
  let start = 0
  for (const { index: part, box } of tiles.values()) {
    index.array.set(part, start)
    const g = new T.BufferGeometry()
    g.index = index
    g.attributes = geometry.attributes
    g.setDrawRange(start, part.length)
    g.boundingBox = box
    g.boundingSphere = box.getBoundingSphere(new T.Sphere())
    start += part.length
    group.add(new T.Mesh(g, material))
  }
}

// Joins cells of a grid wherever `value` is so close to flat that the difference can't be
// seen. Each joined block keeps every point round its rim, so it meets its neighbours
// without a crack. `value` gives nothing where a cell has to stay as it is, and `slip` says
// how far off is too far to see.
export function joinCells(index, stride, value, slip) {
  const across = stride - 1,
    down = index.length / 6 / across,
    out = []
  function level(i, j, size) {
    const half = size / 2,
      at = (x, z) => value(i + half + x + (j + half + z) * stride),
      middle = at(0, 0)
    if (middle === undefined) return false
    const most = slip(middle)
    for (let z = -half; z <= half; z++)
      for (let x = -half; x <= half; x++) {
        const v = at(x, z)
        if (v === undefined) return false
        const reach = Math.max(Math.abs(x), Math.abs(z))
        if (!reach || reach === half) continue
        // Where a line from the middle through this point meets the rim.
        const u = (x * half) / reach,
          w = (z * half) / reach,
          a = at(Math.floor(u), Math.floor(w)),
          b = at(Math.ceil(u), Math.ceil(w))
        if (a === undefined || b === undefined) return false
        const rim = a + (b - a) * (u - Math.floor(u) + w - Math.floor(w))
        if (Math.abs(middle + ((rim - middle) * reach) / half - v) > most) return false
      }
    return true
  }
  function join(i, j, size) {
    if (size > 2 && i + size <= across && j + size <= down && level(i, j, size)) {
      const middle = i + size / 2 + (j + size / 2) * stride,
        a = i + j * stride,
        b = a + size * stride
      for (let n = 0; n < size; n++) {
        out.push(middle, a + n + 1, a + n, middle, b + n, b + n + 1)
        out.push(middle, a + n * stride, a + (n + 1) * stride)
        out.push(middle, a + size + (n + 1) * stride, a + size + n * stride)
      }
    } else if (size > 2)
      for (const [x, z] of [
        [0, 0],
        [size / 2, 0],
        [0, size / 2],
        [size / 2, size / 2],
      ])
        join(i + x, j + z, size / 2)
    else
      for (let z = j; z < Math.min(j + size, down); z++)
        for (let x = i; x < Math.min(i + size, across); x++) {
          const at = (z * across + x) * 6
          for (let n = 0; n < 6; n++) out.push(index[at + n])
        }
  }
  for (let j = 0; j < down; j += 16) for (let i = 0; i < across; i += 16) join(i, j, 16)
  return out
}
