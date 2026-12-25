import * as T from 'three'
const { cos, sin, PI, abs } = Math
const { smoothstep: fade } = T.MathUtils
import { brasaX, brasaZ, lavaY } from './terrain.js'

// Sample fissures in world space so that they follow the actual folds of the
// cliff. The heat is strongest in the vault and fades on the outer slopes.
export function shadeBrasa(shader, clock) {
  shader.uniforms.heatTime = clock
  shader.vertexShader =
    'varying vec3 vent;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vent=position-vec3(-276.,0.,-278.);',
    )
  shader.fragmentShader =
    'varying vec3 vent;uniform float heatTime;\n' +
    shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
 float radius=length(vent.xz);
 if(radius<125.&&vent.y>14.){
 float outside=smoothstep(45.,50.,radius);
 float a=atan(vent.z,vent.x);
 float h=vent.y;
 float rift=sin(7.*a+.36*sin(.066*h+3.*a)+.16*cos(.21*h+5.*a)+.05*sin(.63*h));
 float mask=mix(1.-smoothstep(54.,177.,h),smoothstep(76.+26.*cos(3.*a),174.,h),outside);
 mask*=1.-smoothstep(193.,201.,h);
 float glow=.64+.32*sin(.27*h+heatTime*1.6+13.*a);
 float ember=1.-smoothstep(.025,.088,abs(rift));
 float crack=1.-smoothstep(.08,.26,abs(rift));
 totalEmissiveRadiance+=mask*glow*(vec3(.56,.029,.002)*crack+vec3(1.23,.23,.022)*ember);
 }`,
    )
}
export function lavaMaterial() {
  return new T.ShaderMaterial({
    uniforms: { t: { value: 0 }, mist: { value: 0 } },
    vertexShader: `varying vec2 v;varying vec3 worldPoint;void main(){v=position.xy;worldPoint=(modelMatrix*vec4(position,1.)).xyz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `uniform float t,mist;varying vec2 v;varying vec3 worldPoint;
 void main(){
 vec2 p=v*.58;
 p+=.7*sin(p.yx*1.3+t*.5)+.3*cos(p*.78-t*.3);
 float a=abs(sin(p.x+t*.4)+sin(p.y-t*.3)+.59*cos(p.y*2.+p.x));
 vec3 col=mix(vec3(1.,.18,.006),vec3(.24,.009,.004),smoothstep(.18,.9,a));
 col+=vec3(.73,.68,.04)*(1.-smoothstep(.0,.16,a));
 float eye=length(cameraPosition-worldPoint);
 gl_FragColor=vec4(mix(vec3(.345,.831,.855),col,exp(-pow(eye*mist,2.))),1.);
 #include <colorspace_fragment>
 }`,
  })
}
export function islandEffects(scene) {
  const root = new T.Group()
  root.position.set(brasaX, lavaY, brasaZ)
  scene.add(root)
  const lava = new T.Mesh(new T.CircleGeometry(41, 64), lavaMaterial())
  lava.rotation.x = -PI / 2
  root.add(lava)
  const sparks = new T.InstancedMesh(
    new T.OctahedronGeometry(0.21),
    new T.MeshBasicMaterial({ color: 0xffbc35 }),
    130,
  )
  root.add(sparks)
  const smoke = new T.InstancedMesh(
    new T.IcosahedronGeometry(1),
    new T.MeshStandardMaterial({
      color: 0xa78c99,
      flatShading: true,
      transparent: true,
      opacity: 0.47,
      depthWrite: false,
    }),
    16,
  )
  root.add(smoke)
  smoke.frustumCulled = sparks.frustumCulled = false
  const m = new T.Matrix4()
  return (enabled, t) => {
    root.visible = enabled
    if (!enabled) return
    lava.material.uniforms.t.value = t
    lava.material.uniforms.mist.value = scene.fog.density
    for (let j = 0; j < 130; j++) {
      const a = j * 2.4,
        r = 36 * abs(sin(j * 23)),
        u = (j * 0.619 + t * 0.19) % 1
      sparks.setMatrixAt(
        j,
        m
          .makeScale(1, 1 + u * 4, 1)
          .setPosition(r * cos(a) + sin(t * 2 + j), u * u * 22, r * sin(a)),
      )
    }
    for (let i = 0; i < 16; i++) {
      const u = (i / 16 + t * 0.038) % 1,
        r = (5 + u * 16) * (1 - fade(u, 0.76, 1))
      smoke.setMatrixAt(
        i,
        m
          .makeScale(r, r * 0.84, r)
          .setPosition(-10 - u * u * 71 + sin(18 * u) * 6, 178 + u * 106, 4 * cos(21 * u)),
      )
    }
    sparks.instanceMatrix.needsUpdate = smoke.instanceMatrix.needsUpdate = true
  }
}
