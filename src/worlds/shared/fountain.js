import * as T from 'three'
import { detail } from '../../core/art.js'
import { sunWay, waterHue } from '../../effects/particles.js'

// Flowing town fountains. Purely visual: the basin and plinth colliders stay
// with their towns. Everything moves on the GPU from the shared water clock.
const fogged = (uniforms) => T.UniformsUtils.merge([T.UniformsLib.fog, uniforms])
const finish = `
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>`

const poolShader = {
  vertexShader: `
    varying vec2 at;
    varying vec3 look;
    #include <fog_pars_vertex>
    void main() {
      at = position.xz;
      vec4 world = modelMatrix * vec4(position, 1.);
      look = cameraPosition - world.xyz;
      vec4 mvPosition = viewMatrix * world;
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: `
    uniform float time, ring, jets, edge;
    uniform vec3 deep, foam, sunWay, sky;
    uniform sampler2D noise;
    varying vec2 at;
    varying vec3 look;
    #include <fog_pars_fragment>
    void main() {
      float r = length(at), a = atan(at.y, at.x);
      // The nearest landing point, and rings spreading out from it.
      float turn = 6.28318 / jets, near = (floor(a / turn + .5)) * turn;
      vec2 from = at - ring * vec2(cos(near), sin(near));
      float d = length(from);
      float chop = texture2D(noise, at * .16 + time * .02).r + texture2D(noise, at * .31 - time * .03).r - 1.;
      float phase = d * 11. - time * 8. + chop * 5.;
      float fall = exp(-d * 1.5);
      vec2 tilt = from / max(d, .01) * cos(phase) * fall * .32 + vec2(chop, texture2D(noise, at.yx * .2 - time * .025).r - .5) * .3;
      vec3 n = normalize(vec3(tilt.x, 1., tilt.y)), v = normalize(look);
      float rim = .04 + .75 * pow(1. - max(dot(n, v), 0.), 4.);
      vec3 c = mix(deep * .5, deep * 1.25, clamp(.45 + chop * .5 + .3 * sin(phase) * fall, 0., 1.));
      c = mix(c, sky, rim);
      c += pow(max(dot(reflect(-v, n), sunWay), 0.), 160.) * .5;
      // White water boils where each stream lands and thins along the wall.
      float froth = texture2D(noise, at * .55 + vec2(time * .09, -time * .07)).r;
      float white = smoothstep(.34, .62, froth + .75 * exp(-d * d * 7.) - .3 * smoothstep(.1, .9, d));
      white *= exp(-d * d * 2.2);
      white = max(white, .6 * smoothstep(edge - .22, edge, r + .3 * (froth - .5)));
      gl_FragColor = vec4(mix(c, foam, clamp(white, 0., 1.) * .92), 1.);
      ${finish}
    }`,
}
const streamShader = {
  vertexShader: `
    uniform float time;
    uniform sampler2D noise;
    varying vec2 flow;
    varying vec3 n, v;
    #include <fog_pars_vertex>
    void main() {
      flow = uv;
      // Water gathers into lumps as it falls and the stream opens out.
      float lump = texture2D(noise, vec2(uv.x * .55 - time * .5, uv.y * .5)).r - .5;
      vec3 p = position + normal * (lump * .16 * smoothstep(0., .8, uv.x) + .05 * uv.x * uv.x - .02);
      vec4 mvPosition = modelViewMatrix * vec4(p, 1.);
      n = normalMatrix * normal;
      v = -mvPosition.xyz;
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: `
    uniform float time;
    uniform vec3 deep, foam, sunWay, sky;
    uniform sampler2D noise;
    varying vec2 flow;
    varying vec3 n, v;
    #include <fog_pars_fragment>
    void main() {
      float thread = texture2D(noise, vec2(flow.x * .35 - time * .42, flow.y * 1.)).r;
      float fine = texture2D(noise, vec2(flow.x * .8 - time * .8, flow.y * 2. + .3)).r;
      float torn = thread * .6 + fine * .4;
      // Clear glass at the lip, broken white by the time it lands.
      float broken = smoothstep(.25, 1., flow.x);
      if (torn < .43 * broken) discard;
      vec3 m = normalize(n) * (gl_FrontFacing ? 1. : -1.), w = normalize(v);
      vec3 sun = mat3(viewMatrix) * sunWay;
      float rim = pow(1. - abs(dot(m, w)), 2.);
      float white = clamp(smoothstep(.5, .7, torn) * (.35 + .75 * broken) + broken * .3, 0., 1.);
      vec3 c = mix(mix(deep, sky, .3 + .5 * rim), foam * (.78 + .26 * max(dot(m, sun), 0.)), white);
      c += pow(max(dot(reflect(-w, m), sun), 0.), 40.) * .9;
      gl_FragColor = vec4(c, mix(.42 + .4 * rim, .9, white) * smoothstep(0., .04, flow.x));
      ${finish}
    }`,
}
const dropShader = {
  vertexShader: `
    uniform float time;
    attribute vec3 velocity;
    attribute vec3 life;
    varying vec2 fade;
    varying vec2 way;
    #include <fog_pars_vertex>
    void main() {
      float t = fract(time / life.x + life.y) * life.x;
      float mist = life.z;
      vec3 fallen = velocity * t - vec3(0., mix(4.9, .5, mist) * t * t, 0.);
      vec4 mvPosition = modelViewMatrix * vec4(position + fallen, 1.);
      vec3 speed = mat3(modelViewMatrix) * (velocity - vec3(0., 9.8 * t, 0.));
      way = mist > .5 ? vec2(0.) : speed.xy;
      fade = vec2(t / life.x, mist);
      gl_Position = projectionMatrix * mvPosition;
      float size = mix(.085 + .05 * fract(life.y * 7.), .5 + .6 * fade.x, mist);
      gl_PointSize = clamp(size * 500. * projectionMatrix[1][1] / -mvPosition.z, 1., 90.);
      #include <fog_vertex>
    }`,
  fragmentShader: `
    uniform vec3 foam;
    varying vec2 fade;
    varying vec2 way;
    #include <fog_pars_fragment>
    void main() {
      vec2 q = (gl_PointCoord - .5) * vec2(2., -2.);
      float speed = length(way);
      // Drops are drawn out along the way they're moving.
      if (speed > .01) {
        vec2 w = way / speed;
        q = vec2(dot(q, w), dot(q, vec2(-w.y, w.x)) * (1.6 + min(speed, 3.)));
      }
      float r = length(q);
      if (r > 1.) discard;
      float a = fade.y > .5
        ? .2 * (1. - r * r) * (1. - r) * smoothstep(0., .15, fade.x) * (1. - fade.x)
        : .85 * (1. - smoothstep(.45, 1., r)) * (1. - smoothstep(.7, 1., fade.x));
      gl_FragColor = vec4(foam, a);
      ${finish}
    }`,
}

export function createFountains({ scene, waterMaterial }) {
  function material(shader, extra = {}, options = {}) {
    const m = new T.ShaderMaterial({
      ...shader,
      ...options,
      fog: true,
      uniforms: fogged({
        foam: { value: new T.Color(0xf0fbff) },
        sky: { value: new T.Color(0x9fdcf2) },
        noise: { value: null },
        ...extra,
      }),
    })
    Object.assign(m.uniforms, { sunWay, deep: waterHue })
    m.uniforms.noise.value = detail
    m.uniforms.time = waterMaterial.uniforms.time
    return m
  }

  // Heights are relative to the pool surface.
  function fountain({ x, y, z, pool, square, spout, lip, ring, jet, count = 8 }) {
    const root = new T.Group()
    root.position.set(x, y, z)
    scene.add(root)
    const lay = (shape, height, extra) => {
      shape.rotateX(-Math.PI / 2)
      const mesh = new T.Mesh(shape, material(poolShader, extra))
      mesh.position.y = height
      root.add(mesh)
    }
    const still = (ring, edge, jets) => ({
      ring: { value: ring },
      edge: { value: edge },
      jets: { value: jets },
    })
    lay(
      square ? new T.PlaneGeometry(2 * pool, 2 * pool) : new T.CircleGeometry(pool, 48),
      0,
      still(ring, square ? 99 : pool, count),
    )
    // The bowl is full to its lip, and the jet stirs the middle of it.
    lay(new T.CircleGeometry(lip, 40), spout - 0.02, still(0, 99, 1))

    const water = material(streamShader, {}, { transparent: true, side: T.DoubleSide })
    const origins = [],
      velocities = [],
      lives = []
    const drop = (px, py, pz, vx, vy, vz, life, mist = 0) => {
      origins.push(px, py, pz)
      velocities.push(vx, vy, vz)
      lives.push(life, Math.random(), mist)
    }
    for (let i = 0; i < count; i++) {
      const a = (i * 2 * Math.PI) / count,
        c = Math.cos(a),
        s = Math.sin(a)
      // It slides over the lip before it falls.
      const points = Array.from({ length: 11 }, (_, n) => {
        const t = Math.max(0, (n - 1) / 9),
          r = n ? lip + (ring - lip) * t : lip - 0.22
        return new T.Vector3(r * c, spout + 0.02 - (spout + 0.1) * t * t + 0.5 * t * (1 - t), r * s)
      })
      root.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points), 26, 0.1, 9), water))
      for (let k = 0; k < 22; k++) {
        const b = Math.random() * 2 * Math.PI,
          v = 0.3 + Math.random() * 1.1,
          mist = k > 18 ? 1 : 0
        drop(
          ring * c,
          0.04,
          ring * s,
          v * Math.cos(b) * (mist ? 0.4 : 1),
          mist ? 0.7 : 1.1 + Math.random() * 1.7,
          v * Math.sin(b) * (mist ? 0.4 : 1),
          mist ? 1.1 : 0.55,
          mist,
        )
      }
    }
    // A bubbling centre jet that breaks into drops at the top.
    const column = new T.CylinderGeometry(0.1, 0.17, jet, 10, 12, true)
    const uv = column.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, 0.1 + 0.75 * uv.getY(i), uv.getX(i))
    const plume = new T.Mesh(column, water)
    plume.position.y = spout + jet / 2
    root.add(plume)
    for (let k = 0; k < 90; k++) {
      const b = Math.random() * 2 * Math.PI,
        v = 0.15 + Math.random() * 0.75
      drop(
        0,
        spout + jet * (0.8 + 0.2 * Math.random()),
        0,
        v * Math.cos(b),
        0.5 + 1.3 * Math.random(),
        v * Math.sin(b),
        0.8,
      )
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(origins, 3))
    geometry.setAttribute('velocity', new T.Float32BufferAttribute(velocities, 3))
    geometry.setAttribute('life', new T.Float32BufferAttribute(lives, 3))
    const drops = new T.Points(
      geometry,
      material(dropShader, {}, { transparent: true, depthWrite: false }),
    )
    // The shader moves drops beyond their starting bounds.
    drops.frustumCulled = false
    root.add(drops)
    return root
  }

  const village = fountain({
    x: 164,
    y: 21.05,
    z: -80,
    pool: 3.75,
    square: true,
    spout: 1.62,
    lip: 0.95,
    ring: 2.6,
    jet: 1.5,
  })
  const plaza = fountain({
    x: -253,
    y: 20.3,
    z: -118,
    pool: 4.12,
    spout: 2.4,
    lip: 1.86,
    ring: 3.1,
    jet: 1.3,
  })
  return (mode, worldIndex) => {
    village.visible = !mode && worldIndex === 0
    plaza.visible = !mode && worldIndex === 2
  }
}
