import * as T from 'three'
import { envelopeShape, skinned } from './speed-aura.js'
import { lit } from './energy.js'

const { lerp, smoothstep } = T.MathUtils
// One pulse: seconds to swell, and then to sink back. At the edges of the screen it's out of the
// middle of the view, so it takes longer to be sure of being seen.
const rise = 0.09,
  fall = { outline: 0.45, edges: 0.85 },
  // How far the outline stands off the runner at rest and at the top of the pulse, in metres.
  spread = [0.02, 0.072],
  // How far the light at the edges of the screen draws back at rest.
  retreat = 0.1

const pulse = (age, sink) =>
  age < rise ? smoothstep(age, 0, rise) : Math.max(0, 1 - (age - rise) / sink) ** 1.5

// A pulse of a power's own colour as it's picked up. From outside it follows the runner's
// outline. Through their eyes it's round the edges of the screen instead.
export function createPowerGlow(body, inside) {
  let suit
  body.traverse((part) => {
    if (part.isSkinnedMesh) suit ??= part
  })
  const uniforms = {
    tint: { value: new T.Color() },
    swell: { value: 0 },
    level: { value: 0 },
  }
  // Only the far side is drawn, so it surrounds the runner without covering them.
  const outline = new T.SkinnedMesh(
    envelopeShape(),
    new T.ShaderMaterial({
      ...lit,
      side: T.BackSide,
      uniforms,
      vertexShader: skinned(
        'uniform float swell;',
        `at+=way*swell;
 // Straight back from the camera, which looks the same but keeps it behind every fold.
 at+=normalize(at-cameraPosition)*.3;`,
      ),
      fragmentShader: `uniform vec3 tint;
uniform float level;
varying vec3 n,v;
void main(){
 float deep=abs(dot(normalize(n),normalize(v)));
 float a=smoothstep(0.,.45,deep)*level;
 if(a<.004)discard;
 gl_FragColor=vec4(mix(tint,vec3(1.),.1*a),1.);
 #include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*a,a*.85);
}`,
    }),
  )
  outline.bind(suit.skeleton, new T.Matrix4())
  outline.frustumCulled = false
  outline.renderOrder = 0.6
  outline.visible = false
  body.add(outline)

  const edges = document.createElement('div')
  edges.id = 'powerGlow'
  edges.hidden = true
  edges.setAttribute('aria-hidden', 'true')
  document.body.prepend(edges)

  let age = Infinity
  return {
    take(color) {
      age = 0
      uniforms.tint.value.set(color)
      edges.style.color = color
    },
    draw(dt) {
      if (age === Infinity) return
      age += dt
      const eyes = inside(),
        level = pulse(age, eyes ? fall.edges : fall.outline)
      if (!level && age > rise) age = Infinity
      outline.visible = level > 0 && !eyes
      edges.hidden = !level || !eyes
      if (eyes) {
        edges.style.opacity = level
        edges.style.transform = `scale(${1 + retreat * (1 - level)})`
      } else {
        uniforms.level.value = level
        uniforms.swell.value = lerp(...spread, level)
      }
    },
  }
}
