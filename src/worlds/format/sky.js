import * as T from 'three'

// The sky, clouds and far scenery of a world. A world file lists only what
// differs from its climate, so an empty sky looks exactly like the originals.
export const skies = {
  auto: { name: 'Match the environment' },
  clear: { name: 'Clear day', top: '#1f6fe0', horizon: '#cfeeff', haze: '#cfeeff', sun: '#fff6e0' },
  dawn: {
    name: 'Dawn',
    top: '#5b7fd6',
    horizon: '#ffcfae',
    haze: '#ffd9bf',
    sun: '#ffd9b0',
    disc: 'sun',
    clouds: { color: '#ffe6dc' },
  },
  sunset: {
    name: 'Sunset',
    top: '#39409e',
    horizon: '#ff8f5a',
    haze: '#ff9f73',
    sun: '#ffb37a',
    disc: 'sun',
    clouds: { color: '#ffc3a8' },
    light: { sun: 2, fill: 1.5 },
  },
  dusk: {
    name: 'Dusk',
    top: '#1b1f52',
    horizon: '#a35a9c',
    haze: '#8d5790',
    sun: '#d9b0f0',
    stars: 0.45,
    clouds: { color: '#8f6fa8' },
    light: { sun: 1.5, fill: 1.2 },
  },
  night: {
    name: 'Night',
    top: '#060a1f',
    horizon: '#24396b',
    haze: '#1b2a4d',
    sun: '#9db6f2',
    stars: 1,
    disc: 'moon',
    clouds: { amount: 0.25, color: '#3b4c78' },
    light: { sun: 1.1, fill: 0.9 },
  },
  overcast: {
    name: 'Overcast',
    top: '#8fa1b3',
    horizon: '#c9d2da',
    haze: '#c2ccd5',
    sun: '#dfe6ee',
    clouds: { amount: 1, color: '#c4cdd6', size: 1.6 },
    light: { sun: 1.3, fill: 2.1 },
  },
  storm: {
    name: 'Storm',
    top: '#2c3644',
    horizon: '#66758a',
    haze: '#5d6b7d',
    sun: '#b9c8dc',
    clouds: { amount: 1, color: '#55606f', size: 1.9, height: 85 },
    light: { sun: 1, fill: 1.4 },
  },
  candy: {
    name: 'Candy',
    top: '#7a5cff',
    horizon: '#ffb8ec',
    haze: '#ffc9f0',
    sun: '#ffe3f4',
    clouds: { color: '#ffd3f1', size: 1.3 },
  },
  alien: {
    name: 'Alien',
    top: '#0d3b3e',
    horizon: '#a8e86b',
    haze: '#9bd873',
    sun: '#e8ffbf',
    stars: 0.3,
    disc: 'moon',
    clouds: { color: '#cdf5a0', amount: 0.3 },
  },
}
export const discs = { none: 'None', sun: 'Sun', moon: 'Moon' }
export const edges = {
  auto: 'Match the environment',
  none: 'None',
  mountains: 'Mountains',
  mesas: 'Mesas',
  hills: 'Rolling hills',
  islands: 'Sea stacks',
  forest: 'Forest',
  spires: 'Rock spires',
  crystals: 'Crystals',
  city: 'City skyline',
  floating: 'Floating islands',
}
// Least, most and usual, for every number a sky can set.
export const skyLimits = {
  stars: [0, 1, 0],
  'clouds.amount': [0, 1, 0.45],
  'clouds.height': [20, 260, 125],
  'clouds.size': [0.3, 3, 1],
  'clouds.flat': [0, 1, 0.45],
  'edge.amount': [0.05, 1, 0.5],
  'edge.height': [0.2, 3, 1],
  'edge.fade': [0, 1, 0.55],
}
const climateSky = {
  highland: {
    top: '#299ef2',
    horizon: '#dcf8ff',
    haze: '#bceafa',
    sun: '#fff3d9',
    cloud: '#ffffff',
  },
  rift: { top: '#5279ce', horizon: '#ffca99', haze: '#ffc494', sun: '#ffdfbc', cloud: '#ffffff' },
  isles: { top: '#299ef2', horizon: '#9debee', haze: '#9debee', sun: '#ffefd8', cloud: '#fffaff' },
}
const edgeColours = {
  mountains: '#48759d',
  mesas: '#c4683f',
  hills: '#5f9e5a',
  islands: '#5d7f86',
  forest: '#2f6e50',
  spires: '#6f6478',
  crystals: '#69cfe6',
  city: '#54698c',
  floating: '#6fae66',
}
// What a sky shows, once its preset and climate have filled the gaps.
export function resolveSky(sky, climate) {
  const preset = skies[sky?.preset] ?? {},
    own = climateSky[climate]
  const kind = sky?.edge?.kind ?? 'auto'
  return {
    ...own,
    ...preset,
    ...Object.fromEntries(Object.entries(sky ?? {}).filter(([, v]) => v != null)),
    stars: sky?.stars ?? preset.stars ?? 0,
    disc: sky?.disc ?? preset.disc ?? 'none',
    clouds: {
      amount: skyLimits['clouds.amount'][2],
      height: skyLimits['clouds.height'][2],
      size: 1,
      flat: skyLimits['clouds.flat'][2],
      color: own.cloud,
      ...preset.clouds,
      ...sky?.clouds,
    },
    edge: { kind, amount: 0.5, height: 1, fade: 0.55, color: edgeColours[kind], ...sky?.edge },
    // Which parts differ from the climate's own.
    dome: !!(preset.top || sky?.top || sky?.horizon || sky?.stars || sky?.disc),
    puffs: !!(preset.clouds || Object.keys(sky?.clouds ?? {}).length),
    far: kind !== 'auto',
  }
}

const random = (seed) => () => (seed = (seed * 16807) % 2147483647) / 2147483647

export function createSkyline({ scene, lighting, skyLayers, lowClouds, water }) {
  const { sky, sun } = lighting,
    { uniforms } = sky.material,
    { scenery, balloons, clouds, tradeClouds } = skyLayers,
    layers = [clouds, tradeClouds, lowClouds],
    puffs = new T.Group(),
    far = new T.Group()
  scene.add(puffs, far)
  let usual = null,
    cloudKey = '',
    farKey = ''
  function empty(group) {
    for (const mesh of group.children) {
      mesh.geometry.dispose()
      mesh.material.dispose()
      mesh.dispose?.()
    }
    group.clear()
  }
  // Remember the climate's own look, so a chosen sky can be taken off again.
  function capture() {
    usual = {
      haze: scene.fog.color.clone(),
      sun: sun.color.clone(),
      scenery: scenery.visible,
      balloons: balloons.visible,
      clouds: layers.map((c) => c.visible),
    }
    uniforms.custom.value = false
    puffs.visible = far.visible = false
    water.uniforms.sky.value.setRGB(0.345, 0.831, 0.855)
  }
  function restore() {
    scene.fog.color.copy(usual.haze)
    sun.color.copy(usual.sun)
    scenery.visible = usual.scenery
    balloons.visible = usual.balloons
    layers.forEach((c, i) => (c.visible = usual.clouds[i]))
    uniforms.custom.value = false
    puffs.visible = far.visible = false
    water.uniforms.sky.value.setRGB(0.345, 0.831, 0.855)
  }
  function apply(value, { climate, limit = 320, ground = 14 }) {
    if (!usual) capture()
    restore()
    if (!value || !Object.keys(value).length) return
    const look = resolveSky(value, climate)
    if (look.dome) {
      uniforms.custom.value = true
      uniforms.top.value.set(look.top)
      uniforms.horizon.value.set(look.horizon)
      uniforms.stars.value = look.stars
      uniforms.disc.value = ['none', 'sun', 'moon'].indexOf(look.disc)
      water.uniforms.sky.value.set(look.haze)
    }
    if (look.dome || value.haze) {
      scene.fog.color.set(look.haze)
      water.uniforms.sky.value.set(look.haze)
    }
    if (look.dome || value.sun) sun.color.set(look.sun)
    if (look.puffs) {
      for (const c of layers) c.visible = false
      puffs.visible = true
      const key = JSON.stringify([look.clouds, ground, limit])
      if (key !== cloudKey) drawClouds(look.clouds, ground, limit)
      cloudKey = key
    }
    if (look.far) {
      scenery.visible = balloons.visible = false
      far.visible = true
      const key = JSON.stringify([look.edge, look.haze, ground, limit])
      if (key !== farKey) drawEdge(look, ground, limit)
      farKey = key
    }
  }
  function drawClouds({ amount, height, size, flat, color }, ground, limit) {
    empty(puffs)
    const count = Math.round(amount * 220)
    if (!count) return
    const rand = random(97),
      material = new T.MeshStandardMaterial({ color, flatShading: true }),
      mesh = new T.InstancedMesh(new T.DodecahedronGeometry(1, 0), material, count * 5),
      m = new T.Matrix4(),
      wide = limit + 170
    let n = 0
    for (let i = 0; i < count; i++) {
      const a = rand() * 6.283,
        r = Math.sqrt(rand()) * wide,
        x = Math.sin(a) * r,
        z = Math.cos(a) * r,
        y = ground + height + (rand() - 0.5) * 26,
        s = size * (0.7 + rand() * 0.6),
        turn = rand() < 0.5
      for (let j = -2; j <= 2; j++) {
        const along = j * 15 * s,
          drift = (rand() - 0.5) * 9 * s,
          tall = (9 + rand() * 12 - Math.abs(j) * 3) * s * (1.55 - 1.25 * flat)
        m.makeScale(20 * s, Math.max(1.2, tall), 20 * s)
        m.setPosition(x + (turn ? drift : along), y, z + (turn ? along : drift))
        mesh.setMatrixAt(n++, m)
      }
    }
    skyLayers.nearFade(material)
    mesh.frustumCulled = false
    puffs.add(mesh)
  }
  // Far scenery stands past the playable area on every side of a world.
  function drawEdge({ edge, haze }, ground, limit) {
    empty(far)
    const { kind, amount, height, fade } = edge
    if (kind === 'none' || !shapes[kind]) return
    const rand = random(kind.length * 131 + 7),
      parts = new Map(),
      tone = new T.Color(),
      air = new T.Color(haze),
      m = new T.Matrix4(),
      q = new T.Quaternion(),
      up = new T.Vector3(0, 1, 0)
    // Distance softens colour here, as the fog alone would hide it all.
    function put(model, colour, shade, x, y, z, w, h, d, turn = 0) {
      if (!parts.has(model)) parts.set(model, [])
      q.setFromAxisAngle(up, turn)
      m.compose(new T.Vector3(x, y, z), q, new T.Vector3(w, h, d))
      tone.set(colour).multiplyScalar(shade).lerp(air, fade)
      parts.get(model).push([m.clone(), tone.clone()])
    }
    const { many, draw } = shapes[kind],
      count = Math.max(4, Math.round(many * amount))
    for (let i = 0; i < count; i++) {
      const a = ((i + rand() * 0.9) / count) * 6.283,
        s = Math.sin(a),
        c = Math.cos(a),
        r = Math.min(
          800,
          Math.max(limit + 230, limit / Math.max(Math.abs(s), Math.abs(c)) + 110) + rand() * 80,
        )
      draw({
        put,
        rand,
        x: s * r,
        z: c * r,
        base: ground - 66,
        sea: ground - 14,
        k: height,
        colour: edge.color,
      })
    }
    for (const [model, list] of parts) {
      const mesh = new T.InstancedMesh(
        models[model](),
        new T.MeshStandardMaterial({ flatShading: true, fog: false }),
        list.length,
      )
      list.forEach(([matrix, colour], i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, colour)
      })
      mesh.frustumCulled = false
      far.add(mesh)
    }
  }
  return { capture, apply, clouds: puffs, far }
}

// Every model stands on its base and is one unit tall and wide.
const models = {
  cone: () => new T.ConeGeometry(0.5, 1, 7).translate(0, 0.5, 0),
  tree: () => new T.ConeGeometry(0.5, 1, 6).translate(0, 0.5, 0),
  mesa: () => new T.CylinderGeometry(0.4, 0.5, 1, 9).translate(0, 0.5, 0),
  rock: () => new T.DodecahedronGeometry(0.5, 0).translate(0, 0.5, 0),
  dome: () => new T.IcosahedronGeometry(0.5, 1),
  under: () => new T.ConeGeometry(0.5, 1, 8).rotateX(Math.PI).translate(0, -0.5, 0),
  box: () => new T.BoxGeometry().translate(0, 0.5, 0),
  crystal: () => new T.CylinderGeometry(0.12, 0.5, 1, 6).translate(0, 0.5, 0),
}
const shapes = {
  mountains: {
    many: 130,
    draw({ put, rand, x, z, base, k, colour }) {
      const h = (85 + rand() * 110) * k,
        w = 136 + rand() * 70
      put('cone', colour, 0.85 + rand() * 0.3, x, base, z, w, h, w, rand() * 6)
      if (h > 120) put('cone', '#ffffff', 1, x, base + h * 0.8, z, w * 0.215, h * 0.21, w * 0.215)
    },
  },
  mesas: {
    many: 60,
    draw({ put, rand, x, z, base, k, colour }) {
      const h = (90 + rand() * 60) * k,
        w = 70 + rand() * 110,
        turn = rand() * 6
      put('mesa', colour, 0.8, x, base, z, w * 1.35, h * 0.62, w * 1.2, turn)
      put('mesa', colour, 1, x, base + h * 0.6, z, w, h * 0.3, w * 0.9, turn)
      put('mesa', colour, 1.25, x, base + h * 0.88, z, w * 0.86, h * 0.12, w * 0.77, turn)
    },
  },
  hills: {
    many: 90,
    draw({ put, rand, x, z, base, k, colour }) {
      const w = 170 + rand() * 130
      put(
        'dome',
        colour,
        0.8 + rand() * 0.4,
        x,
        base + 30,
        z,
        w,
        (90 + rand() * 80) * k,
        w * 0.8,
        rand() * 6,
      )
    },
  },
  islands: {
    many: 70,
    draw({ put, rand, x, z, sea, k, colour }) {
      const n = 1 + Math.floor(rand() * 3)
      for (let i = 0; i < n; i++) {
        const w = 24 + rand() * 40,
          h = (30 + rand() * 70) * k,
          at = [x + (rand() - 0.5) * 80, z + (rand() - 0.5) * 80]
        put('mesa', colour, 0.8 + rand() * 0.3, at[0], sea - 20, at[1], w, h + 20, w, rand() * 6)
        put('dome', '#69a56b', 1, at[0], sea + h, at[1], w * 0.86, 9, w * 0.86)
      }
    },
  },
  forest: {
    many: 420,
    draw({ put, rand, x, z, base, k, colour }) {
      const h = (110 + rand() * 45) * (0.55 + 0.45 * k),
        w = 26 + rand() * 20
      put('tree', colour, 0.75 + rand() * 0.5, x, base, z, w * 1.5, h * 0.82, w * 1.5, rand() * 6)
      put('tree', colour, 0.9 + rand() * 0.5, x, base + h * 0.5, z, w, h * 0.5, w, rand() * 6)
    },
  },
  spires: {
    many: 110,
    draw({ put, rand, x, z, base, k, colour }) {
      const w = 22 + rand() * 34,
        h = (90 + rand() * 150) * k
      put('crystal', colour, 0.75 + rand() * 0.4, x, base, z, w * 1.5, h, w * 1.3, rand() * 6)
      put('rock', colour, 0.7, x, base, z, w * 2.4, 74, w * 2.2, rand() * 6)
    },
  },
  crystals: {
    many: 60,
    draw({ put, rand, x, z, base, k, colour }) {
      for (let i = 0; i < 4; i++) {
        const w = 14 + rand() * 22
        put(
          'crystal',
          colour,
          0.75 + rand() * 0.6,
          x + (rand() - 0.5) * 60,
          base,
          z + (rand() - 0.5) * 60,
          w,
          (80 + rand() * 120) * k,
          w,
          rand() * 6,
        )
      }
    },
  },
  city: {
    many: 260,
    draw({ put, rand, x, z, base, k, colour }) {
      const w = 18 + rand() * 26,
        h = 66 + (12 + rand() ** 2.4 * 170) * k
      put(
        'box',
        colour,
        0.7 + rand() * 0.6,
        x,
        base,
        z,
        w,
        h,
        18 + rand() * 24,
        Math.round(rand() * 4) * 0.4,
      )
    },
  },
  floating: {
    many: 46,
    draw({ put, rand, x, z, base, k, colour }) {
      const w = 40 + rand() * 60,
        y = base + 100 + rand() * 150 * k
      put('dome', colour, 0.9 + rand() * 0.3, x, y, z, w, w * 0.26, w * 0.9)
      put('under', '#7b685e', 1, x, y, z, w * 0.94, w * (0.6 + rand() * 0.5), w * 0.84, rand() * 6)
    },
  },
}
