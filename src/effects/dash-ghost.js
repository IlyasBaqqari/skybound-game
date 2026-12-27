import * as T from 'three'
import { clone } from 'three/addons/utils/SkeletonUtils.js'

// Skinned copies of the runner made of light. `lit` colours them from how edge-on each
// point is, and `far` fades the copy.
const lightSuit = (lit, uniforms) =>
  new T.ShaderMaterial({
    uniforms,
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader: `#include <common>
#include <skinning_pars_vertex>
varying vec3 n,v;
varying float high;
void main(){
 #include <beginnormal_vertex>
 #include <skinbase_vertex>
 #include <skinnormal_vertex>
 #include <begin_vertex>
 #include <skinning_vertex>
 vec4 p=modelViewMatrix*vec4(transformed,1.);
 n=normalMatrix*objectNormal;
 v=-p.xyz;
 high=position.y;
 gl_Position=projectionMatrix*p;
}`,
    fragmentShader: `varying vec3 n,v;
varying float high;
${lit}`,
  })

// Clone before flight gear and charge effects are attached. Keep geometry shared
// with the runner, but give the projection its own pose and one glowing material.
export function dashGhost(body) {
  const ghost = clone(body)
  ghost.visible = false
  const uniforms = {
    tint: { value: new T.Color() },
    glow: { value: 0.5 },
    time: { value: 0 },
  }
  const material = lightSuit(
    `uniform vec3 tint;
uniform float glow,time;
void main(){
 float rim=pow(1.-abs(dot(normalize(n),normalize(v))),1.8);
 float scan=.72+.28*smoothstep(-.3,.6,sin(high*70.-time*7.));
 float sweep=exp(-pow((fract(high*.5-time*.55)-.5)*9.,2.));
 vec3 c=tint*(.16+1.5*rim+.55*sweep)+vec3(1.)*pow(rim,3.)*.7;
 gl_FragColor=vec4(c*scan*glow,1.);
 #include <colorspace_fragment>
}`,
    uniforms,
  )
  // Fill in depth first, so only the nearest surface glows.
  const solid = new T.MeshBasicMaterial({ colorWrite: false })
  const extra = []
  ghost.traverse((part) => {
    if (!part.isSkinnedMesh) return
    part.material = material
    part.renderOrder = 4
    const under = new T.SkinnedMesh(part.geometry, solid)
    under.renderOrder = 3
    under.frustumCulled = false
    under.bind(part.skeleton, new T.Matrix4())
    extra.push([part.parent, under])
  })
  for (const [parent, under] of extra) parent.add(under)
  // A lunge: one knee driven forward, the other leg trailing, arms swept back.
  const count = { leg: 0, arm: 0 }
  ghost.traverse((joint) => {
    if (!(joint.name in count)) return
    const k = count[joint.name]++ ? 1 : -1
    if (joint.name === 'leg') {
      joint.rotation.set(k > 0 ? 0.95 : -0.62, 0, 0)
      joint.getObjectByName('shin').rotation.x = k > 0 ? -1.15 : -0.35
    } else {
      joint.rotation.set(k > 0 ? -0.85 : 0.75, 0, k * 0.22)
      joint.getObjectByName('fore').rotation.x = 0.8
    }
  })
  // Grey while a release would only cancel, purple at stage I, vivid at stage II.
  const grey = new T.Color(0x8c94a8),
    purple = new T.Color(0x9b45ff)
  // It fades out next to the runner, so the two never blend into each other.
  ghost.userData.showStage = (stage, away = 9) => {
    uniforms.tint.value.copy(grey).lerp(purple, [0, 0.8, 1][stage])
    uniforms.glow.value = [0.4, 0.8, 1.15][stage] * T.MathUtils.smoothstep(away, 1.4, 4.5)
    uniforms.time.value = (performance.now() / 1000) % 1000
  }
  ghost.userData.showStage(1)
  return ghost
}
