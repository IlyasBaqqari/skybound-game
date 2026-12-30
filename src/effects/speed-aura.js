import * as T from 'three'
import { husk } from '../cosmetics/robot.js'
import { sculptor } from '../cosmetics/sculpt.js'
import { firstPersonLens, lensFade, lit, noiseBlock } from './energy.js'

const GHOSTS = 11
const LIFE = 0.62
// How far a ghost's shape reaches beyond its joints, in metres.
const FLESH = 0.6

export const skinned = (pars, move) => `#include <common>
#include <skinning_pars_vertex>
varying vec3 n,v;
${pars}
void main(){
 #include <beginnormal_vertex>
 #include <skinbase_vertex>
 #include <skinnormal_vertex>
 #include <begin_vertex>
 #include <skinning_vertex>
 vec3 at=(modelMatrix*vec4(transformed,1.)).xyz,way=normalize(mat3(modelMatrix)*objectNormal);
 ${move}
 vec4 p=viewMatrix*vec4(at,1.);
 n=mat3(viewMatrix)*way;
 v=-p.xyz;
 gl_Position=projectionMatrix*p;
}`

const outline = (whole) => {
  const s = sculptor()
  husk(s, whole)
  return s.finish(true).whole
}
let soft
// The runner melted into one soft shape, shared by everything that glows round them.
export const envelopeShape = () => (soft ??= outline(true))

// Super Run's light: a golden aura that clings to the runner and streams off them, and
// yellow ghosts of where they were a moment ago.
export function createSpeedAura(scene, body) {
  const root = new T.Group()
  root.visible = false
  scene.add(root)
  let suit
  body.traverse((part) => {
    if (part.isSkinnedMesh) suit = part
  })
  const { skeleton } = suit
  const wash = { value: new T.Vector3(0, 1, 0) },
    time = { value: 0 },
    level = { value: 0 },
    strain = { value: 0 }
  const frozen = () => {
    const joints = skeleton.bones.map(() => ({ matrixWorld: new T.Matrix4() }))
    return new T.Skeleton(joints, skeleton.boneInverses)
  }
  const make = (geometry, material, bones, order) => {
    const mesh = new T.SkinnedMesh(geometry, material)
    mesh.frustumCulled = false
    mesh.bindMode = 'detached'
    mesh.bind(bones, new T.Matrix4())
    mesh.renderOrder = order
    root.add(mesh)
    return mesh
  }

  // Two envelopes, one tight and bright and one loose and soft. Only their far sides are
  // drawn, so they surround the runner without covering them.
  const envelope = envelopeShape()
  const envelopes = [
    [0.045, 0.34, 0.95, 0.6],
    [0.13, 0.95, 0.6, 0.5],
  ].map(([swell, reach, strength, order]) =>
    make(
      envelope,
      new T.ShaderMaterial({
        ...lit,
        side: T.BackSide,
        uniforms: {
          lens: firstPersonLens,
          noise: { value: noiseBlock() },
          wash,
          time,
          level,
          strain,
          shape: { value: new T.Vector3(swell, reach, strength) },
        },
        vertexShader: skinned(
          `uniform highp sampler3D noise;
uniform vec3 wash,shape;
uniform float time,level;
varying vec3 spot;
varying float far;`,
          `// Points facing down the slipstream are drawn out into tongues of light.
 vec3 q=at-wash*time*6.;
 float curl=texture(noise,q*.42).r;
 float lee=smoothstep(-.35,1.,dot(way,wash));
 far=lee*smoothstep(.3,.78,curl);
 at+=way*shape.x*(.7+.6*curl)*level+wash*shape.y*far*level;
 spot=at;`,
        ),
        fragmentShader: `${lensFade}
uniform highp sampler3D noise;
uniform vec3 wash,shape;
uniform float time,level,strain;
varying vec3 n,v,spot;
varying float far;
void main(){
 float deep=abs(dot(normalize(n),normalize(v)));
 // Fine threads run through the light in the direction it's flowing.
 vec3 q=spot-wash*dot(spot,wash)*.8-wash*time*1.6;
 float thread=smoothstep(.42,.75,texture(noise,q*1.15).r);
 float a=smoothstep(0.,.62,deep)*(1.-.72*far)*(.62+.5*thread)*shape.z*level*clearOfLens(length(v)*1.5);
 if(a<.004)discard;
 a=min(a,1.);
 vec3 edge=mix(vec3(1.,.55,.02),vec3(1.,.1,0.),strain),heart=mix(vec3(1.,.9,.42),vec3(1.,.42,.06),strain);
 vec3 tint=mix(edge,heart,smoothstep(.25,.95,a+.25*thread));
 gl_FragColor=vec4(tint,1.);
 #include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*a,a*.45);
}`,
      }),
      skeleton,
      order,
    ),
  )

  const figure = outline(false),
    // The back of each ghost blurs along the way they came, joining it to the next.
    blurred = skinned(
      'uniform vec3 wash;\nuniform float smear;',
      'at+=wash*smear*smoothstep(-.1,1.,dot(way,wash));',
    )
  const ghosts = Array.from({ length: GHOSTS }, () => {
    const uniforms = { fade: { value: 0 }, smear: { value: 0 }, strain: { value: 0 }, wash },
      bones = frozen(),
      bounds = new T.Sphere()
    const parts = [
      // Fill in depth first, so the limbs don't show through each other.
      make(
        figure,
        new T.ShaderMaterial({
          uniforms,
          vertexShader: blurred,
          fragmentShader: 'void main(){gl_FragColor=vec4(0.);}',
          colorWrite: false,
          transparent: true,
        }),
        bones,
        1,
      ),
      make(
        figure,
        new T.ShaderMaterial({
          ...lit,
          uniforms,
          vertexShader: blurred,
          fragmentShader: `uniform float fade,strain;
varying vec3 n,v;
void main(){
 float rim=pow(1.-abs(dot(normalize(n),normalize(v))),1.6);
 // They thin out close to the camera, so the way ahead stays clear.
 float a=(.5+.5*rim)*fade*smoothstep(.9,3.4,v.z);
 gl_FragColor=vec4(mix(mix(vec3(1.,.52,.004),vec3(1.,.13,0.),strain),mix(vec3(1.,.8,.12),vec3(1.,.38,.04),strain),rim),1.);
 #include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*a,a*.96);
}`,
        }),
        bones,
        1.5,
      ),
    ]
    // Through the runner's eyes they're nearly always behind, where drawing them is wasted.
    for (const part of parts) {
      part.frustumCulled = true
      part.boundingSphere = bounds
    }
    return {
      parts,
      bones,
      bounds,
      joints: new T.Sphere(),
      fade: uniforms.fade,
      smear: uniforms.smear,
      strain: uniforms.strain,
      age: 1,
    }
  })
  const spots = skeleton.bones.map(() => new T.Vector3())
  let clock = 0,
    index = 0
  // `gone` is once the runner has blown up: only the ghosts behind them are left.
  return (
    dt,
    { level: amount = 0, time: now = 0, wash: way, effort = 0, running = false, gone = false } = {},
  ) => {
    root.visible = amount > 0.02
    if (!root.visible) {
      clock = 0
      for (const ghost of ghosts) {
        ghost.age = 1
        for (const part of ghost.parts) part.visible = false
      }
      return
    }
    for (const part of envelopes) part.visible = !gone
    level.value = amount
    strain.value = effort
    time.value = now % 1000
    wash.value.copy(way)
    body.updateWorldMatrix(true, true)
    if (running && (clock -= dt) <= 0) {
      clock = LIFE / GHOSTS
      const ghost = ghosts[index++ % GHOSTS]
      ghost.age = 0
      // Each keeps the colour of the moment it was left.
      ghost.strain.value = effort
      ghost.bones.bones.forEach(({ matrixWorld }, i) => {
        matrixWorld.copy(skeleton.bones[i].matrixWorld)
        spots[i].setFromMatrixPosition(matrixWorld)
      })
      ghost.joints.setFromPoints(spots)
    }
    for (const ghost of ghosts) {
      ghost.age = Math.min(1, ghost.age + dt / LIFE)
      ghost.parts.forEach((part, i) => {
        part.visible = ghost.age < 1
        // Newest first, so older ones nearer the camera blend over them.
        part.renderOrder = 6 + ghost.age + i * 0.001
      })
      // Each one waits until the runner has left it behind.
      ghost.fade.value =
        0.8 * (1 - ghost.age) ** 1.15 * T.MathUtils.smoothstep(ghost.age, 0.03, 0.1)
      const smear = (ghost.smear.value = 0.25 + 1.5 * ghost.age)
      ghost.bounds.center.copy(ghost.joints.center).addScaledVector(way, smear / 2)
      ghost.bounds.radius = ghost.joints.radius + FLESH + smear / 2
    }
  }
}
