import * as T from 'three'

// One persistent particle pool for footfalls, strokes and impact crowns.
export function waterSpray(scene) {
  const beads = new T.InstancedMesh(new T.IcosahedronGeometry(1, 0), new T.MeshBasicMaterial(), 164)
  const foam = new T.InstancedMesh(
    new T.RingGeometry(0.945, 1, 48).rotateX(-Math.PI / 2),
    new T.MeshBasicMaterial({ transparent: true, opacity: 0.72, depthWrite: false }),
    22,
  )
  const m = new T.Matrix4(),
    color = new T.Color(),
    teal = new T.Color(0x2fbcc8)
  const drops = [],
    ripples = []
  let delay = 0,
    side = 1
  for (const mesh of [beads, foam]) {
    mesh.frustumCulled = false
    mesh.count = 0
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    scene.add(mesh)
  }
  function emit(x, y, z, size, n) {
    const seed = Math.random() * 6
    for (let i = 0; i < n; i++) {
      const a = seed + i * 2.4,
        t = 0.45 + Math.random() * 0.55
      const speed = Math.sqrt(size) * (1.4 + Math.random() * 2.4)
      drops.push({
        x,
        y,
        z,
        vx: speed * Math.sin(a),
        vz: speed * Math.cos(a),
        vy: Math.sqrt(18 * size) * t,
        r: Math.sqrt(size) * (0.038 + Math.random() * 0.062),
        age: 0,
      })
    }
    ripples.push({ x, y, z, age: 0, life: 0.39 + Math.sqrt(size) * 0.49, size: 0.26 + size * 1.18 })
  }
  function impact(p, y, height) {
    const size = 0.93 + Math.min(6.8, Math.sqrt(Math.max(0, height)) * 0.51)
    emit(p.x, y, p.z, size, Math.round(24 + size * 10))
    emit(p.x, y, p.z, size * 0.49, 27)
    delay = 0.24
  }
  function step(dt, p, y, wading, swimming, vx, vz) {
    const speed = Math.hypot(vx, vz)
    delay -= dt
    if (delay <= 0 && (wading || swimming) && speed > 0.5) {
      side = -side
      const offset = side * (swimming ? 0.46 : 0.18)
      emit(
        p.x - (vz / speed) * offset,
        y,
        p.z + (vx / speed) * offset,
        swimming ? 0.61 : 0.27,
        swimming ? 9 : 5,
      )
      delay = swimming ? 0.16 : 0.21
    }
    let n = 0
    for (let i = drops.length - 1; i >= 0; i--) {
      const q = drops[i],
        t = (q.age += dt),
        h = t * (q.vy - 9 * t)
      if (h < 0 || n >= 164) {
        drops.splice(i, 1)
        continue
      }
      const r = q.r * (1 - (0.55 * t * 9) / q.vy)
      m.makeScale(r, r * (1 + Math.abs(q.vy - 18 * t) * 0.16), r).setPosition(
        q.x + q.vx * t,
        q.y + h,
        q.z + q.vz * t,
      )
      beads.setColorAt(n, color.set(i % 3 ? 0xf3ffff : 0x80eeff))
      beads.setMatrixAt(n++, m)
    }
    beads.count = n
    if (n) {
      beads.instanceMatrix.needsUpdate = true
      beads.instanceColor.needsUpdate = true
    }
    n = 0
    for (let i = ripples.length - 1; i >= 0; i--) {
      const q = ripples[i],
        t = (q.age += dt) / q.life
      if (t > 1 || n >= 22) {
        ripples.splice(i, 1)
        continue
      }
      const r = q.size * (0.1 + 0.9 * Math.sqrt(t))
      m.makeScale(r, 1, r).setPosition(q.x, q.y + 0.046, q.z)
      foam.setColorAt(n, color.set(0xe8ffff).lerp(teal, t))
      foam.setMatrixAt(n++, m)
    }
    foam.count = n
    if (n) {
      foam.instanceMatrix.needsUpdate = true
      foam.instanceColor.needsUpdate = true
    }
  }
  return {
    impact,
    step,
    clear() {
      drops.length = ripples.length = beads.count = foam.count = delay = 0
    },
  }
}
