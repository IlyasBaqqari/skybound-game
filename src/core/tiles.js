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
