import * as T from 'three'
import { copyView } from './lens-copy.js'

const { smoothstep } = T.MathUtils
const calm = matchMedia('(prefers-reduced-motion: reduce)')
// How thick the picture still is as a line, and how long as a dot.
const LINE = 0.007
const DOT = 0.008

// Each half of the trip by the portal's own clock, which runs faster in first person. The
// picture has gone, or come back, by the end of it.
const shut = (t) => ({
  tall: 1 - (1 - LINE) * smoothstep(t, 0.06, 0.28) ** 1.6,
  wide: 1 - (1 - DOT) * smoothstep(t, 0.27, 0.46),
  heat: smoothstep(t, 0.12, 0.28),
  light: 1 - smoothstep(t, 0.45, 0.58),
})
const open = (t) => {
  // It springs a little past full size and back.
  const k = Math.max(0, Math.min(1, (t - 0.3) / 0.34)),
    spring = 1 + 2.1 * (k - 1) ** 3 + 1.1 * (k - 1) ** 2
  return {
    tall: Math.max(LINE, spring),
    wide: DOT + (1 - DOT) * smoothstep(t, 0.12, 0.3),
    heat: 1 - smoothstep(t, 0.3, 0.56),
    light: smoothstep(t, 0.03, 0.12),
  }
}
export const OPENED = 0.7

// Being taken by a portal in first person, like an old television switching off: the picture
// collapses to a bright line, then a dot, and comes back the same way in the next place.
export function createLensPortal({ scene, camera }) {
  const uniforms = {
    view: { value: null },
    aspect: { value: 1 },
    tall: { value: 1 },
    wide: { value: 1 },
    heat: { value: 0 },
    light: { value: 1 },
    // Used alone when less motion is asked for.
    dark: { value: 0 },
  }
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms,
      vertexShader: 'varying vec2 c;void main(){c=position.xy;gl_Position=vec4(c,0.,1.);}',
      fragmentShader: `uniform sampler2D view;
uniform float aspect,tall,wide,heat,light,dark;
varying vec2 c;
void main(){
 if(dark>0.){gl_FragColor=vec4(0.,0.,0.,dark);return;}
 // The ends close a little sooner than the middle, as on a curved screen.
 float across=c.x/wide,high=tall*(1.-.3*(1.-tall)*min(1.,across*across));
 vec2 at=vec2(across,c.y/high),over=max(abs(c)-vec2(wide,high),0.)*vec2(aspect,1.);
 float soft=max(fwidth(at.y),1e-4),inside=(1.-smoothstep(1.-soft,1.+soft,abs(at.y)))*step(abs(at.x),1.);
 // The colours pull apart as it goes.
 vec2 uv=at*.5+.5;
 float split=.012*(1.-tall)*at.x;
 vec3 colour=vec3(texture2D(view,clamp(uv+vec2(split,0.),.001,.999)).r,texture2D(view,clamp(uv,.001,.999)).g,texture2D(view,clamp(uv-vec2(split,0.),.001,.999)).b);
 // All of its light is squeezed into less and less room.
 float core=exp(-abs(at.y)*1.6);
 colour=mix(colour*(1.+heat),vec3(1.,.93,.78),heat*(.35+.65*core)*smoothstep(.75,.05,tall));
 colour*=inside;
 float away=length(over),glow=heat*(1.-tall);
 colour+=vec3(1.,.62,.24)*glow*(.55*exp(-away*22.)+.22*exp(-away*5.))*(1.-inside)+vec3(1.,.86,.62)*glow*exp(-away*90.)*(1.-inside);
 gl_FragColor=vec4(colour*light,1.);
}`,
    }),
  )
  mesh.frustumCulled = false
  // Last of all, so everything else the lens draws goes with it.
  mesh.renderOrder = 102
  mesh.visible = false
  scene.add(mesh)
  copyView(mesh, uniforms.view)

  // `trip` is which half of the trip it is and how far into it, or null.
  return (on, trip) => {
    const [phase, time] = (on && trip) || []
    mesh.visible = !!phase && !(phase === 'in' && time >= OPENED)
    // The rest of the screen goes with the picture.
    document.body.classList.toggle(
      'zipped',
      mesh.visible && (phase === 'out' ? time > 0.06 : phase === 'menu' || time < 0.36),
    )
    if (!mesh.visible) return
    if (calm.matches) {
      const seen = phase === 'out' ? 1 - smoothstep(time, 0, 0.5) : smoothstep(time, 0.1, 0.65)
      // Never quite nothing, which would mean the picture is squeezed instead.
      uniforms.dark.value = phase === 'menu' ? 1 : Math.max(1e-4, 1 - seen)
      return
    }
    uniforms.dark.value = phase === 'menu' ? 1 : 0
    uniforms.aspect.value = camera.aspect
    const shape = phase === 'in' ? open(time) : shut(time)
    for (const name in shape) uniforms[name].value = shape[name]
  }
}
