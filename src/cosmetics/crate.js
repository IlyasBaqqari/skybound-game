import * as T from 'three'
import { createCloth } from './cloth.js'
import { pivots, sculptor } from './sculpt.js'

function makeBox() {
  const s = sculptor()
  s.on('torso')
  s.slab('pack', [0, -0.34, 0], [1.46, 0.07, 1.0])
  for (const k of [-1, 1]) {
    for (let i = 0; i < 4; i++) {
      const y = -0.275 + i * 0.185,
        role = (i + (k > 0)) % 2 ? 'shell' : 'pack'
      s.slab(role, [0, y, k * 0.5], [1.46, 0.176, 0.06], [0, 0, 0.006 * (i % 2 ? 1 : -1)], {
        bevel: 0.2,
      })
      s.slab(role, [k * 0.71, y, 0], [1.0, 0.176, 0.06], [0, Math.PI / 2, 0], { bevel: 0.2 })
    }
    for (const j of [-1, 1]) {
      s.slab('base', [k * 0.71, 0, j * 0.52], [0.13, 0.8, 0.07])
      s.slab('base', [k * 0.75, 0, j * 0.46], [0.07, 0.8, 0.13])
      for (const y of [-0.3, 0.3])
        s.ball('plate', [k * 0.71, y, j * 0.56], [0.026, 0.026, 0.016], { seg: 10, rows: 5 })
    }
    s.tube(
      'joint',
      [
        [k * 0.75, 0.12, -0.2],
        [k * 0.84, 0.02, -0.12],
        [k * 0.86, -0.02, 0],
        [k * 0.84, 0.02, 0.12],
        [k * 0.75, 0.12, 0.2],
      ],
      0.028,
    )
  }
  // A painted panel with the pine and sun.
  s.slab('trim', [0, 0, 0.545], [0.52, 0.44, 0.03])
  s.ball('plate', [0.1, 0.07, 0.562], [0.075, 0.075, 0.012], { seg: 16, rows: 6 })
  for (const [y, w] of [
    [-0.09, 0.15],
    [-0.01, 0.115],
    [0.07, 0.075],
  ])
    s.loft(
      'base',
      'y',
      [
        [y - 0.05, -0.05, 0.565, w, 0.014],
        [y + 0.07, -0.05, 0.565, 0.006, 0.01],
      ],
      { seg: 12 },
    )
  return s.finish().torso.translate(...pivots.torso)
}
function makeLid() {
  const s = sculptor()
  s.on('torso')
  for (let i = 0; i < 5; i++)
    s.slab(i % 2 ? 'shell' : 'pack', [0, 0, -0.44 + i * 0.22], [1.6, 0.07, 0.212], undefined, {
      bevel: 0.2,
    })
  for (const k of [-1, 1]) {
    s.slab('base', [k * 0.62, 0.05, 0], [0.13, 0.05, 1.14])
    for (const z of [-0.44, 0, 0.44])
      s.ball('plate', [k * 0.62, 0.08, z], [0.026, 0.014, 0.026], { seg: 10, rows: 5 })
  }
  return s.finish().torso.translate(...pivots.torso)
}

// A planked supply crate with rope handles, brass studs and a separate lid.
export function makeCrate() {
  const wood = createCloth()
  wood.dye(
    Object.fromEntries(
      Object.entries({
        shell: 0xd98a4a,
        trim: 0xf0eadb,
        base: 0x234f5c,
        plate: 0xf4c25a,
        light: 0x4ce0c4,
        glass: 0x14202e,
        pack: 0xa9622f,
        ear: 0x234f5c,
        helm: 0xd98a4a,
        joint: 0xc9a067,
        sole: 0x2a2a30,
        steel: 0x9aa6b4,
      }).map(([role, hex]) => [role, new T.Color(hex)]),
    ),
    { shell: 'canvas', trim: 'satin', pack: 'canvas', joint: 'canvas' },
  )
  const crate = new T.Mesh(makeBox(), wood.material),
    lid = new T.Mesh(makeLid(), wood.material)
  lid.position.y = 0.43
  crate.add(lid)
  return { crate, lid }
}
