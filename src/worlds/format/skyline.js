import * as T from 'three'
import { randomFrom, veilAir } from '../../core/art.js'
import { display } from '../../core/climate.js'
import { boulder, crag, orb } from '../../core/shapes.js'
import { resolveSky } from './sky.js'

const number = (c) => parseInt(c.slice(1), 16)
// Anywhere the clouds have to stay clear of. This box is far outside the world, so they
// drift over all of it.
const nowhere = [[1e5, 1e5, 1e5, 1e5, 0]]

// Draws the clouds and far scenery a world file asks for, in place of the climate's own.
export function createSkyline({ scene, skyLayers }) {
  const { air, clouds, tradeClouds, drifting, cloudMaterial, cloudBatch } = skyLayers,
    puffs = new T.Group(),
    far = new T.Group(),
    cloudShade = cloudMaterial(nowhere),
    farShade = edgeMaterial(air)
  scene.add(puffs, far)
  drifting.push(puffs)
  puffs.visible = far.visible = false
  let cloudKey = '',
    farKey = ''

  function empty(group) {
    for (const mesh of group.children) {
      mesh.geometry.dispose()
      if (mesh.material !== cloudShade && mesh.material !== farShade) mesh.material.dispose()
      mesh.dispose?.()
    }
    group.clear()
  }
  function apply(value, { climate, limit = 320, ground = 14 }) {
    puffs.visible = far.visible = false
    if (!value || !Object.keys(value).length) return
    const look = resolveSky(value, climate)
    if (look.puffs) {
      clouds.visible = tradeClouds.visible = false
      puffs.visible = true
      const { amount, height, size, flat } = look.clouds,
        key = [amount, height, size, flat, ground].join()
      if (key !== cloudKey) drawClouds(look.clouds, ground)
      cloudKey = key
    }
    if (look.far) {
      far.visible = true
      const key = JSON.stringify([look.edge, look.horizon, ground, limit])
      if (key !== farKey) drawEdge(look, ground, limit)
      farKey = key
    }
  }
  function drawClouds({ amount, height, size, flat }, ground) {
    empty(puffs)
    const count = Math.round(amount * 133),
      rand = randomFrom(97)
    if (!count) return
    for (let i = 0; i < count; i++)
      skyLayers.puffs(
        puffs,
        (rand() - 0.5) * 1040,
        ground + height - 23 + rand() * 40,
        (rand() - 0.5) * 1040,
        size * (13 + rand() * 14),
        Math.max(2, size * (12 + rand() * 14) * (1.57 - 1.27 * flat)),
        rand,
      )
    cloudBatch(puffs, cloudShade, rand)
  }
  // Far scenery stands past the playable area on every side of a world.
  function drawEdge({ edge, horizon }, ground, limit) {
    empty(far)
    const { kind, amount, height, fade } = edge
    if (kind === 'mountains') return drawRanges(edge, horizon, limit)
    if (!shapes[kind]) return
    const rand = randomFrom(kind.length * 131 + 7),
      parts = new Map(),
      tone = new T.Vector3(),
      haze = display(number(horizon)),
      m = new T.Matrix4(),
      q = new T.Quaternion(),
      up = new T.Vector3(0, 1, 0)
    // Distance softens colour here, as the fog alone would hide it all.
    function put(model, colour, shade, x, y, z, w, h, d, turn = 0) {
      if (!parts.has(model)) parts.set(model, [])
      q.setFromAxisAngle(up, turn)
      m.compose(new T.Vector3(x, y, z), q, new T.Vector3(w, h, d))
      display(number(colour), tone).multiplyScalar(shade).lerp(haze, fade)
      parts.get(model).push([m.clone(), new T.Color(tone.x, tone.y, tone.z)])
    }
    const { many, draw } = shapes[kind],
      count = Math.max(4, Math.round(many * amount))
    for (let i = 0; i < count; i++) {
      const a = ((i + rand() * 0.9) / count) * 6.283,
        s = Math.sin(a),
        c = Math.cos(a),
        r = Math.min(
          790,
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
    farShade.uniforms.foot.value.set(ground - 60, kind === 'floating' ? 1 : 130)
    for (const [model, list] of parts) {
      const mesh = new T.InstancedMesh(models[model](), farShade, list.length)
      list.forEach(([matrix, colour], i) => {
        mesh.setMatrixAt(i, matrix)
        mesh.setColorAt(i, colour)
      })
      mesh.frustumCulled = false
      mesh.renderOrder = -9
      far.add(mesh)
    }
  }
  // The same two ranges the originals have, in a colour of their own.
  function drawRanges({ amount, height, fade, color }, horizon, limit) {
    const reach = Math.max(0, limit - 320) * 0.6,
      haze = display(number(horizon))
    for (const [radius, base, peak, seed, away] of [
      [660, -70, 230, 1.7, 0.35],
      [585, -80, 158, 4.1, 0],
    ]) {
      const material = skyLayers.rangeMaterial(),
        mesh = new T.Mesh(
          skyLayers.range(radius + reach, base, peak * height, seed, (amount - 0.5) * 0.5),
          material,
        )
      display(number(color), material.uniforms.body.value).lerp(
        haze,
        Math.min(1, fade + away * 0.6),
      )
      mesh.renderOrder = -9 - away
      mesh.frustumCulled = false
      far.add(mesh)
    }
  }
  return { apply }
}

// Painted like the far mountains: broad light and shade, worn by noise, melting into the
// horizon towards the foot.
const edgeMaterial = (air) =>
  new T.ShaderMaterial({
    uniforms: { ...air, foot: { value: new T.Vector2() } },
    vertexShader: `varying vec3 w,n,body;
 void main(){
 vec4 p=instanceMatrix*vec4(position,1.);
 mat3 m=mat3(instanceMatrix);
 n=normalize(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
 w=p.xyz;body=instanceColor;
 gl_Position=projectionMatrix*viewMatrix*p;
 }`,
    fragmentShader: `uniform vec3 horizon,toLight;uniform vec2 foot;uniform sampler2D noise;varying vec3 w,n,body;
 ${veilAir}
 void main(){
 vec3 m=normalize(n),a=abs(m);
 vec2 q=a.y>.7?w.xz:vec2(a.x>a.z?w.z:w.x,w.y);
 float rough=texture2D(noise,q*.006).r,chips=texture2D(noise,q*.017+.3).r;
 float sun=smoothstep(-.2,.5,dot(m,toLight)+.4*(rough-.5)+.2*(chips-.5));
 vec3 c=body*mix(.8,1.1,sun)*(.9+.18*chips);
 c=mix(horizon,c,.15+.85*smoothstep(foot.x,foot.x+foot.y,w.y));
 gl_FragColor=vec4(inVeil(c,w-cameraPosition),1.);
 }`,
  })

// Every model stands on its base and is one unit tall and wide.
const models = {
  tree: () => new T.ConeGeometry(0.5, 1, 9, 3).translate(0, 0.5, 0),
  mesa: () =>
    crag(10, 10, 10, { rough: 0.7, spread: 0.12, lip: 0.4, step: 1.2 })
      .scale(0.082, 0.1, 0.082)
      .translate(0, 0.5, 0),
  rock: () => boulder().clone().scale(0.5, 0.5, 0.5).translate(0, 0.5, 0),
  dome: () => orb().clone().scale(0.5, 0.5, 0.5),
  under: () => new T.ConeGeometry(0.5, 1, 11, 3).rotateX(Math.PI).translate(0, -0.5, 0),
  box: () => new T.BoxGeometry().translate(0, 0.5, 0),
  crystal: () => new T.CylinderGeometry(0.12, 0.5, 1, 6).toNonIndexed().translate(0, 0.5, 0),
}
const shapes = {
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
