import * as T from 'three'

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
    #include <fog_pars_vertex>
    void main() {
      at = position.xz;
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: `
    uniform float time, ring;
    uniform vec3 deep, foam;
    varying vec2 at;
    #include <fog_pars_fragment>
    void main() {
      float r = length(at), a = atan(at.y, at.x);
      // Ripples travel away from the ring where the streams land.
      float wave = sin((abs(r - ring) * 9. - time * 7.) + .8 * sin(a * 8.));
      float splash = exp(-9. * pow(r - ring, 2.)) * (.55 + .45 * cos(a * 8.));
      float glint = smoothstep(.78, 1., wave) * .45;
      vec3 c = mix(deep, foam, clamp(glint + splash * (.7 + .3 * sin(time * 13. + a * 5.)), 0., 1.));
      gl_FragColor = vec4(c, 1.);
      ${finish}
    }`,
}
const streamShader = {
  vertexShader: `
    varying vec2 flow;
    #include <fog_pars_vertex>
    void main() {
      flow = uv;
      vec4 mvPosition = modelViewMatrix * vec4(position, 1.);
      gl_Position = projectionMatrix * mvPosition;
      #include <fog_vertex>
    }`,
  fragmentShader: `
    uniform float time;
    uniform vec3 deep, foam;
    varying vec2 flow;
    #include <fog_pars_fragment>
    void main() {
      float s = flow.x * 9. - time * 5.;
      float streak = .5 + .5 * sin(s + 2. * sin(flow.y * 12.566 + s * .4));
      gl_FragColor = vec4(mix(deep, foam, .35 + .65 * streak), .62 + .3 * streak);
      ${finish}
    }`,
}
const dropShader = {
  vertexShader: `
    uniform float time;
    attribute vec3 velocity;
    attribute vec2 life;
    varying float fade;
    #include <fog_pars_vertex>
    void main() {
      float t = fract(time / life.x + life.y) * life.x;
      vec3 p = position + velocity * t - vec3(0., 4.9 * t * t, 0.);
      fade = 1. - t / life.x;
      vec4 mvPosition = modelViewMatrix * vec4(p, 1.);
      gl_Position = projectionMatrix * mvPosition;
      gl_PointSize = clamp(95. * projectionMatrix[1][1] / -mvPosition.z, 1., 22.) * (.5 + .5 * fade);
      #include <fog_vertex>
    }`,
  fragmentShader: `
    uniform vec3 foam;
    varying float fade;
    #include <fog_pars_fragment>
    void main() {
      if (length(gl_PointCoord - .5) > .5) discard;
      gl_FragColor = vec4(foam, .85 * smoothstep(0., .3, fade));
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
        deep: { value: new T.Color(0x18aeca) },
        foam: { value: new T.Color(0xeaffff) },
        ...extra,
      }),
    })
    m.uniforms.time = waterMaterial.uniforms.time
    return m
  }

  // Heights are relative to the pool surface.
  function fountain({ x, y, z, pool, square, spout, lip, ring, jet, count = 8 }) {
    const root = new T.Group()
    root.position.set(x, y, z)
    scene.add(root)
    const surface = square
      ? new T.PlaneGeometry(2 * pool, 2 * pool)
      : new T.CircleGeometry(pool, 40)
    surface.rotateX(-Math.PI / 2)
    root.add(new T.Mesh(surface, material(poolShader, { ring: { value: ring } })))

    const water = material(streamShader, {}, { transparent: true, depthWrite: false })
    const origins = [],
      velocities = [],
      lives = []
    const drop = (px, py, pz, vx, vy, vz, life) => {
      origins.push(px, py, pz)
      velocities.push(vx, vy, vz)
      lives.push(life, Math.random())
    }
    for (let i = 0; i < count; i++) {
      const a = (i * 2 * Math.PI) / count,
        c = Math.cos(a),
        s = Math.sin(a)
      const points = Array.from({ length: 9 }, (_, n) => {
        const t = n / 8,
          r = lip + (ring - lip) * t
        return new T.Vector3(r * c, spout * (1 - t * t) + 1.5 * t * (1 - t), r * s)
      })
      root.add(new T.Mesh(new T.TubeGeometry(new T.CatmullRomCurve3(points), 14, 0.085, 6), water))
      for (let k = 0; k < 9; k++) {
        const b = Math.random() * 2 * Math.PI,
          v = 0.35 + Math.random() * 0.75
        drop(
          ring * c,
          0.04,
          ring * s,
          v * Math.cos(b),
          1.5 + Math.random() * 1.3,
          v * Math.sin(b),
          0.5,
        )
      }
    }
    // A bubbling centre jet that breaks into drops at the top.
    const column = new T.CylinderGeometry(0.06, 0.17, jet, 8, 6, true)
    const uv = column.attributes.uv
    for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getY(i), uv.getX(i))
    const plume = new T.Mesh(column, water)
    plume.position.y = spout + jet / 2
    root.add(plume)
    for (let k = 0; k < 44; k++) {
      const b = Math.random() * 2 * Math.PI,
        v = 0.25 + Math.random() * 0.55
      drop(0, spout + jet * 0.94, 0, v * Math.cos(b), 0.7 + Math.random(), v * Math.sin(b), 0.85)
    }
    const geometry = new T.BufferGeometry()
    geometry.setAttribute('position', new T.Float32BufferAttribute(origins, 3))
    geometry.setAttribute('velocity', new T.Float32BufferAttribute(velocities, 3))
    geometry.setAttribute('life', new T.Float32BufferAttribute(lives, 2))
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
