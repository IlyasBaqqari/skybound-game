import { isleSites, sliceGeometry } from '../solara-isles/isles.js'
import { riftSites, coinShape } from '../saffron-rift/rift.js'
import { yards } from '../highland-park/valley.js'
import * as T from 'three'

export function createCollections() {
  const ringGeometry = new T.TorusGeometry(0.45, 0.097, 8, 32)
  const gold = new T.MeshStandardMaterial({
    color: 0xffbb00,
    emissive: 0xff9000,
    emissiveIntensity: 0.42,
    metalness: 0.22,
    roughness: 0.32,
  })
  // Heights use the same diagonal split as the rendered grid.
  const regions = [
    ['Basecamp', 0, 0, 14, 54],
    ['Sunset Town', 164, -80, 20, 48],
    ['Pine Ridge', -148, -98, 38, 40],
    ['High Peak', -38, -214, 25, 54],
    ['Windmill Hill', 208, 161, 35, 40],
    ['Red Canyon', -216, 135, 24, 51],
    ['Orchard Farm', 0, 245, 10, 34],
    ['Sky Beacon', 246, -242, 54, 32],
    ['Hollow Keep', -255, -242, 46, 32],
  ]
  // Explicit ownership keeps the whole mountain trail together and leaves
  // interconnecting routes gold even when they skirt a named destination.
  const palette = [
    '#ff6c19',
    '#ff489d',
    '#28ed91',
    '#e7ffff',
    '#ac5bff',
    '#ff3339',
    '#a3ed22',
    '#416eff',
    '#e8a97d',
    '#19e3e5',
    '#12aaff',
    '#ff68ed',
    '#86ffd3',
    '#ff385c',
  ]
  const areas = [...regions, ...yards].map(([name, x, z, , radius], i) => {
    const color = palette[i],
      material = gold.clone()
    material.color.set(color)
    material.emissive.set(color)
    material.emissiveIntensity = 0.28
    return { name, x, z, radius, color, material, total: 0, found: 0 }
  })
  const trails = { name: 'Trails', color: '#ffbb00', material: gold, total: 0, found: 0 }
  const coinGeometry = coinShape()
  const coinAreas = riftSites.map(([name, x, z, , radius, total], i) => {
    const color = palette[i] || '#ffbb00'
    const material = new T.MeshStandardMaterial({
      color,
      emissive: color,
      emissiveIntensity: 0.23,
      metalness: 0.29,
      roughness: 0.26,
      vertexColors: true,
    })
    return { name, x, z, radius, total, found: 0, color, material, coin: true, index: i }
  })
  const makeSlice = sliceGeometry()
  const sliceAreas = isleSites.map(([name, x, z, radius, total, , , color], index) => {
    const material = new T.MeshStandardMaterial({
      emissive: color,
      emissiveIntensity: 0.09,
      roughness: 0.31,
      vertexColors: true,
    })
    return {
      name,
      x,
      z,
      radius,
      total,
      color,
      material,
      geometry: makeSlice(color),
      index,
      slice: true,
      found: 0,
    }
  })
  return { ringGeometry, gold, regions, areas, trails, coinGeometry, coinAreas, sliceAreas }
}
