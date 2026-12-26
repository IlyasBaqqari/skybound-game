import * as T from 'three'
import { matter } from '../../core/art.js'
import { drape, limb, turned } from '../../core/shapes.js'
const { cos, sin, PI } = Math
import { teal, bronze, indigo, gilt, ivory, ember } from './palette.js'

export function windDunes(kit) {
  const { g, mesh, group, practice, power, line, wall } = kit
  // Catch the mint walls at speed. A missed leap falls back onto sand.
  const wind = []
  for (let i = 0; i < 14; i++) {
    const n = i < 7 ? i : 13 - i,
      x = -277 + 13 * n,
      z = i < 7 ? -253 : -224
    wind.push([x, z + (n % 2) * 3, 49.25 + n * 0.96, 7, 'span'])
    if (i % 3 === 0) {
      const h = 14 + n
      const tower = mesh(
        g,
        turned(
          [
            [0, h + 1.9],
            [1, h + 1.6],
            [1.7, h + 0.6],
            [1.9, h],
            [1.5, h - 0.4],
            [1.7, h * 0.5],
            [2.4, 1.2],
            [2.8, 0.6],
            [2.8, -3],
          ],
          18,
        ),
        0xf0cf9c,
        x,
        48,
        z - 9,
      )
      tower.userData.matter = matter.plaster
      const blades = group(g, x, 48 + h, z - 6)
      for (let j = 0; j < 4; j++) {
        const a = group(blades)
        a.rotation.z = i * 0.44 + (j * PI) / 2
        mesh(
          a,
          limb(
            [
              [0, 0, 0],
              [0, 4, 0.1],
              [0, 8.2, 0],
            ],
            [0.18, 0.13, 0.07],
            6,
            3,
          ),
          bronze,
          0,
          0,
          0,
        )
        mesh(
          a,
          drape(4, 5, (u, v) => [
            u * (0.7 + 1.7 * (1 - v)),
            1.7 + 6.1 * v,
            0.36 * sin(u * PI) * sin(v * PI) + 0.06,
          ]),
          j % 2 ? ivory : ember,
          0,
          0,
          0,
        )
      }
    }
  }
  const mills = line(null, wind, 'span')
  wall(-194, -238.5, 63, 2, 26)
  mills[6].dashTo = mills[7]
  mills[7].dashTo = mills[6]
  power(mills[6], 'dash')
  power(mills[7], 'dash')
  practice('Sirocco', 'Dash the bend or run the mint wall', mills)
}

export function splitCrown(kit) {
  const { pad, power, arch, line } = kit
  // The two halves of the fractured mesa. A dash launches from either rim.
  const crags = []
  for (let i = 0; i < 16; i++) {
    const a = (i * PI) / 8
    crags.push([244 + 40 * cos(a), 74 + 26 * sin(a), 45 + 5.25 * (1 - cos(a)), 8, 'rock'])
  }
  const cliffs = line(null, crags, 'rock', false)
  for (const i of [4, 12]) power(cliffs[i], 'jump')
  // Keep the short outer steps clear. Dash across the split between the summits.
  const twin = []
  for (const k of [-1, 1]) {
    const h = k === 1 ? 67 : 68
    const summit = pad(244 + k * 14.7, 74, h, 8.6, 'rock', 18, false)
    power(summit, 'dash')
    twin.push(summit)
    arch(244 + k * 17.8, h, 74, 10, PI / 2, indigo)
  }
  twin[0].dashTo = twin[1]
  twin[1].dashTo = twin[0]
}

export function jadeSteps(kit) {
  const { g, mesh, height, stone, cyl, gem, pad, power, solid, line } = kit
  // Twin highland stair gardens with glazed stone water channels.
  const gardens = []
  for (let i = 0; i < 14; i++) {
    const n = i < 7 ? i : 13 - i
    gardens.push([
      205 + 12 * n,
      -229 + (i < 7 ? 1 : -1) * (25 - 3 * n),
      69 + 1.52 * n,
      8,
      'masonry',
    ])
  }
  // A garden altar projects over the valley between the twin channels.
  const altar = pad(285, -229, 79.4, 6, 'masonry', 7, false)
  for (const side of [-1, 1]) {
    cyl(teal, 287, altar.y + 1, -229 + 2.6 * side, 0.35, 0.46, 2)
    gem(gilt, 287, altar.y + 2.55, -229 + 2.6 * side, 0.67)
  }
  const jade = line('Jade Ribbon', gardens, 'masonry')
  const rear = jade.at(-1)
  const lip = pad(rear.x + 1, rear.z - 9, 68.7, 7, 'rock', 7, false)
  if (lip.y - height(lip.x, lip.z) > 3) {
    const launch = pad(lip.x - 8, lip.z, height(lip.x - 8, lip.z) + 1.2, 6, 'masonry', 6, false)
    power(launch, 'jump')
  }
  for (const p of jade) stone(teal, p.x, p.y + 0.062, p.z, 1.42, 0.036, 6.5)
  for (const k of [-1, 1])
    for (let i = 0; i < 4; i++) {
      const x = 224 + i * 13,
        z = -229 + k * 32
      const y = height(x, z)
      solid(x, y + 10.08, z, 4.2, 4.2).radius = 2.1
      cyl(ivory, x, y + 5, z, 1.2, 1.65, 10)
      cyl(gilt, x, y + 9.8, z, 2.1, 2.1, 0.56)
      mesh(g, new T.ConeGeometry(2.7, 3.5, 5), teal, x, y + 11.8, z)
    }
}
