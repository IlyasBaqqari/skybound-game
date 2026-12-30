import * as T from 'three'
import { envelopeShape, skinned } from './speed-aura.js'
import { lit } from './energy.js'

const { smoothstep } = T.MathUtils
// Seconds to come up and to fade away again, and how far the outline spreads, in metres.
const rise = 0.07,
  life = 0.65,
  spread = [0.05, 0.13]

// A flash of a power's own colour as it's picked up. From outside it follows the runner's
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
      vertexShader: skinned('uniform float swell;', 'at+=way*swell;'),
      fragmentShader: `uniform vec3 tint;
uniform float level;
varying vec3 n,v;
void main(){
 float deep=abs(dot(normalize(n),normalize(v)));
 float a=smoothstep(0.,.7,deep)*level;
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

  let age = life
  return {
    take(color) {
      age = 0
      uniforms.tint.value.set(color)
      edges.style.color = color
    },
    draw(dt) {
      if (age >= life && !outline.visible && edges.hidden) return
      age += dt
      const on = age < life,
        level = smoothstep(age, 0, rise) * (1 - smoothstep(age, rise, life)),
        eyes = inside()
      outline.visible = on && !eyes
      edges.hidden = !on || !eyes
      uniforms.level.value = 0.8 * level
      uniforms.swell.value = T.MathUtils.lerp(...spread, age / life)
      edges.style.opacity = 0.9 * level
    },
  }
}
