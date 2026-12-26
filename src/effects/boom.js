import * as T from 'three'
import { lit, noiseBlock } from './energy.js'
import { kinds, particlePool } from './particles.js'

const { smoothstep } = T.MathUtils
const UP = new T.Vector3(0, 1, 0)
const LIFE = 0.36
const REACH = 11
const SIDES = 96
const ROWS = 8
const DUST = 16

// The sonic boom of a Super Run starting. A ring stands upright behind the runner, square
// to the way they went, and snaps open into the air. It stays where it was made.
export function createBoom(scene) {
  const spot = new T.Vector3(),
    along = new T.Vector3(),
    across = new T.Vector3()
  // Each point only knows how far round it is and how far in from the front.
  const marks = [],
    index = []
  for (let row = 0; row < ROWS; row++)
    for (let i = 0; i <= SIDES; i++) {
      marks.push((i / SIDES) * Math.PI * 2, row / (ROWS - 1), 0)
      if (!row || i === SIDES) continue
      const b = row * (SIDES + 1) + i,
        a = b - SIDES - 1
      index.push(a, b, a + 1, a + 1, b, b + 1)
    }
  const shape = new T.BufferGeometry()
  shape.setIndex(index)
  shape.setAttribute('position', new T.Float32BufferAttribute(marks, 3))
  const rings = [0, 1].map((echo) => {
    const uniforms = {
      noise: { value: noiseBlock() },
      // How wide it is, how old and how bright.
      form: { value: new T.Vector3() },
    }
    const mesh = new T.Mesh(
      shape,
      new T.ShaderMaterial({
        ...lit,
        side: T.DoubleSide,
        forceSinglePass: true,
        uniforms,
        vertexShader: `uniform vec3 form;
varying vec3 m;
varying float high;
void main(){
 float a=position.x,s=position.y;
 m=vec3(cos(a),sin(a),s);
 // A shallow cone of pressed air with a rolled front, so it has depth from the side too.
 float deep=form.x*.42*s;
 float back=(.5+.07*form.x)*sin(3.14159*pow(s,.45))-.22*deep;
 high=1.05+m.y*(form.x-deep);
 gl_Position=projectionMatrix*modelViewMatrix*vec4(m.xy*(form.x-deep),back,1.);
}`,
        fragmentShader: `uniform highp sampler3D noise;
uniform vec3 form;
varying vec3 m;
varying float high;
void main(){
 float s=m.z;
 // Fine streaks run in from the front, where the air was torn.
 float n=texture(noise,vec3(m.xy*1.7,s*.22-form.y*.5)).r;
 float fine=texture(noise,vec3(m.xy*5.3,s*.3-form.y*.8)).r;
 float edge=s+.05*(n-.5);
 float line=smoothstep(0.,.035,edge)*exp(-max(0.,edge-.035)*mix(13.,24.,form.y));
 float haze=smoothstep(1.,.05,s)*smoothstep(0.,.05,edge)*smoothstep(.4,.7,.5*n+.5*fine);
 float a=min(1.,(line*(.75+.6*n)+haze*.6*(1.-.5*form.y))*form.z);
 // It melts away where it meets the ground.
 a*=smoothstep(-.35,.9,high);
 if(a<.004)discard;
 vec3 tint=mix(vec3(1.,.62,.03),vec3(1.,.86,.3),smoothstep(.1,.5,a));
 gl_FragColor=vec4(mix(tint,vec3(1.,.99,.88),smoothstep(.5,.95,line)),1.);
 #include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*a,a*.5);
}`,
      }),
    )
    mesh.frustumCulled = false
    mesh.renderOrder = 3
    mesh.visible = false
    scene.add(mesh)
    return { mesh, form: uniforms.form.value, late: echo * 0.07, size: 1 - 0.42 * echo }
  })
  const pool = particlePool(scene, DUST + 1, 2.9)
  let age = LIFE * 2

  return {
    // `yaw` is the way the runner sets off.
    fire(pos, yaw) {
      age = 0
      spot.copy(pos)
      along.set(Math.sin(yaw), 0, Math.cos(yaw))
      across.crossVectors(UP, along)
      for (const { mesh } of rings) {
        mesh.position.copy(pos).addScaledVector(UP, 1.05)
        mesh.rotation.y = yaw
      }
    },
    reset() {
      age = LIFE * 2
    },
    draw(dt) {
      const live = age < LIFE * 2
      age += dt
      if (!live) {
        pool.mesh.visible = false
        for (const { mesh } of rings) mesh.visible = false
        return
      }
      for (const { mesh, form, late, size } of rings) {
        const t = (age - late) / LIFE
        mesh.visible = t > 0 && t < 1
        if (!mesh.visible) continue
        const open = 1 - (1 - t) ** 2.3
        form.set(0.5 + (REACH * size - 0.5) * open, t, (late ? 0.6 : 1.1) * (1 - t ** 2.2))
      }
      pool.begin()
      pool.put(kinds.glow, spot.x, spot.y + 1.05, spot.z, 3.6, 0xffd75a, 0.75 * Math.exp(-age * 17))
      // Dust is kicked up to either side, along the line where the ring cuts the ground.
      const wear = Math.min(1, age / (LIFE * 2))
      for (let i = 0; i < DUST; i++) {
        const side = (i % 2 ? 1 : -1) * (1 + ((i * 0.618) % 1) * 5) * (1 - Math.exp(-age * 12)),
          off = (((i * 0.37) % 1) - 0.5) * 1.1
        pool.put(
          kinds.puff,
          spot.x + side * across.x + off * along.x,
          spot.y + 0.2 + 0.6 * wear,
          spot.z + side * across.z + off * along.z,
          0.3 + 0.7 * wear,
          0xfff0cf,
          0.45 * smoothstep(age, 0, 0.05) * (1 - wear),
          wear,
          i,
        )
      }
      pool.end()
    },
  }
}
