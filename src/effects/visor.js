import * as T from 'three'
import { flowOrigin } from '../ui/flow-text.js'
import { firstPersonLens, lit, noiseBlock } from './energy.js'

const { damp, clamp } = T.MathUtils
const calm = matchMedia('(prefers-reduced-motion: reduce)')

// The bright colour of each power's light and the deep one at its edge.
const lights = {
  jump: [0x2fa8ff, 0x0b2bff],
  dash: [0xb84dff, 0x5a08ff],
  surf: [0xffd23a, 0xff8a00],
  strain: [0xff8a2a, 0xf02c00],
  flow: [0x2dff8c, 0x04b85a],
  spring: [0xe8fbff, 0x8fd9ff],
}
const strained = lights.strain.map((c) => new T.Color(c))
const WAVE = 0.55
// How strongly each power tints the whole view while it carries the runner.
const washes = { jump: 0.2, dash: 0.21, surf: 0.19 }

// In first person, the light that would surround the runner surrounds the view instead: fire
// and lightning round the edges, a wave of light as a power is let go, and a faint tint for as
// long as it lasts. One draw, and none when nothing's on.
export function createVisor({ scene, camera, player, powerState, abilities, incline }) {
  const uniforms = {
    noise: { value: noiseBlock() },
    aspect: { value: 1 },
    time: { value: 0 },
    // How far the fire has streamed. Its speed changes, so it's counted separately.
    stream: { value: 0 },
    flick: { value: 0 },
    tint: { value: new T.Color() },
    deep: { value: new T.Color() },
    arcTint: { value: new T.Color(lights.flow[0]) },
    waveTint: { value: new T.Color() },
    washTint: { value: new T.Color() },
    wash: { value: 0 },
    fire: { value: 0 },
    rise: { value: 0 },
    arcs: { value: 0 },
    wave: { value: 1 },
    surge: { value: 1 },
    // Where the wave starts, as a place on screen, and how far it goes.
    source: { value: new T.Vector3(0, 0, 1.75) },
  }
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      ...lit,
      depthTest: false,
      uniforms,
      vertexShader: 'varying vec2 c;void main(){c=position.xy;gl_Position=vec4(c,0.,1.);}',
      fragmentShader: `uniform highp sampler3D noise;
uniform vec3 tint,deep,arcTint,waveTint,washTint,source;
uniform float aspect,time,stream,flick,wash,fire,rise,arcs,wave,surge;
varying vec2 c;
vec4 sum=vec4(0.);
// Light glows over what's behind it; cover hides it.
void add(vec3 colour,float a,float cover){sum=vec4(colour*a+sum.rgb*(1.-a*cover),a*cover+sum.a*(1.-a*cover));}
void main(){
 vec2 q=abs(c),p=c*vec2(max(aspect,1.),max(1./aspect,1.));
 // 0 in the middle and 1 at every edge, a little more in the corners.
 float edge=pow(pow(q.x,3.)+pow(q.y,3.),.3333);
 vec2 way=normalize(p+1e-4);
 float d=length(p);
 if(fire>.004){
  // Streaming past from ahead, or climbing from below.
  vec3 along=vec3(way*1.15,log(max(d,.05))*.75-stream),upward=vec3(p.x*1.05,p.y*.6-stream,time*.16);
  vec3 at=mix(along,upward,step(.5,rise));
  float n=texture(noise,at).r;
  n=.6*texture(noise,at*1.7+.24*(n-.5)).r+.4*texture(noise,at*3.6-.3*n).r;
  float reach=edge-.17*rise*c.y+(n-.5)*.62;
  float body=reach-(1.13-.3*fire);
  float a=smoothstep(0.,.3,body)*min(1.,fire*1.3);
  vec3 glow=mix(deep,tint,smoothstep(.06,.26,body));
  glow=mix(glow,mix(tint,vec3(1.),.6),smoothstep(.27,.46,body));
  add(glow,a*.82,.5);
 }
 if(arcs>.004){
  // Bolts are the lines where two halves of the noise meet, so they fork and never cross.
  vec3 at=vec3(way*.62+flick*.37,edge*.6+flick*.73);
  float n=texture(noise,at).r+.22*(texture(noise,at*4.3).r-.5);
  float line=abs(n-.5),round=smoothstep(.66,1.02,edge)*smoothstep(.3,.6,texture(noise,vec3(way*.3,flick*.41)).r);
  float core=smoothstep(.013,.003,line),halo=pow(smoothstep(.1,0.,line),2.5)*.5;
  add(mix(arcTint,vec3(1.),core*.8),min(1.,core+halo)*round*arcs,.35);
  add(arcTint,.17*arcs*smoothstep(.72,1.25,edge),.1);
 }
 if(wave<1.){
  vec2 off=p-source.xy*vec2(max(aspect,1.),max(1./aspect,1.));
  float gone=length(off),r=.07*source.z+source.z*(1.-pow(1.-wave,2.2)),n=texture(noise,vec3(normalize(off+1e-4)*.7,wave*.5)).r;
  float back=r-gone;
  float a=(exp(-pow(back*15.,2.))+.4*exp(-back*(4.+5.*n))*step(0.,back))*pow(1.-wave,1.4);
  add(mix(waveTint,vec3(1.),.45*step(1.,surge)*exp(-pow(back*22.,2.))),a*surge*smoothstep(.08,.34,gone/source.z),surge<1.?1.:.3);
 }
 if(wash<.002&&sum.a<.002&&max(sum.r,max(sum.g,sum.b))<.002)discard;
 gl_FragColor=vec4(sum.rgb,1.);
 #include <colorspace_fragment>
 gl_FragColor.a=sum.a;
 // The tint lies under the rest, lighter in the middle.
 float w=wash*mix(.75,1.5,smoothstep(.2,1.1,edge));
 gl_FragColor+=vec4(washTint*w,w)*(1.-sum.a);
}`,
    }),
  )
  mesh.frustumCulled = false
  mesh.renderOrder = 100
  mesh.visible = false
  scene.add(mesh)

  const ink = new T.Color(),
    shade = new T.Color()
  let burst = 0,
    was = {}

  function release(kind) {
    burst = WAVE
    uniforms.surge.value = 1
    uniforms.source.value.set(0, 0, 1.75)
    uniforms.waveTint.value.set(lights[kind][0])
  }
  // Each link of a chain sends a small one out from its count.
  function pulse() {
    const { x, y } = flowOrigin()
    release('flow')
    uniforms.surge.value = 0.3
    uniforms.waveTint.value.set(0x35d873)
    uniforms.source.value.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2, 0.5)
  }
  // Waves go out at the moment something is let go or caught.
  function watch() {
    const now = {
      dash: !!powerState.dash,
      jump: powerState.boostJump,
      surf: powerState.surfTime > 0,
      flow: powerState.flowTime > 0,
      chain: player.chain,
    }
    for (const kind of ['dash', 'jump', 'surf', 'flow'])
      if (now[kind] && was[kind] === false) release(kind)
    // Don't cut short a power's own.
    const busy = burst > 0 && uniforms.surge.value === 1
    if (now.chain > was.chain && !busy && flowOrigin()) pulse()
    was = now
  }

  return (dt, on) => {
    firstPersonLens.value = on ? 1 : 0
    if (!on) {
      mesh.visible = false
      uniforms.wash.value = uniforms.fire.value = uniforms.arcs.value = burst = 0
      was = {}
      return
    }
    if (dt) watch()
    const { surfTime, dash, flowTime, floating, banked } = powerState
    const charging = abilities.charge !== null,
      kind = dash ? 'dash' : charging || banked ? abilities.armed : surfTime ? 'surf' : null
    // How strongly the fire shows. The last second of a run flickers, as it does outside.
    let fire = 0
    if (dash) fire = 1
    else if (charging)
      fire = [0.32, 0.62, 0.95][abilities.chargeStage] * (kind === 'jump' ? 0.8 : 1)
    else if (banked) fire = banked < 2 ? 0.35 + 0.25 * Math.sin(banked * 14) : 0.4
    else if (surfTime)
      fire = surfTime < 1.2 && !calm.matches ? 0.48 + 0.24 * Math.sin(surfTime * 26) : 0.66
    const { value: level } = uniforms.fire
    uniforms.fire.value = damp(level, fire, fire > level ? 13 : 7, dt)
    if (kind) {
      const [bright, deep] = lights[kind]
      ink.set(bright)
      shade.set(deep)
      if (kind === 'surf') {
        const strain = clamp(incline(), 0, 1)
        ink.lerp(strained[0], strain)
        shade.lerp(strained[1], strain)
      }
      const blend = level < 0.05 ? 1 : 1 - Math.exp(-12 * dt)
      uniforms.tint.value.lerp(ink, blend)
      uniforms.deep.value.lerp(shade, blend)
      uniforms.rise.value = kind === 'jump' ? 1 : 0
    }
    // The tint belongs to the move under way, whatever is being charged for the next one.
    // A jump's holds for the whole climb and fades from the top.
    const climbing = powerState.boostJump && player.vy > 0
    const move = dash ? 'dash' : climbing ? 'jump' : surfTime ? 'surf' : null
    const wash = move ? washes[move] : 0,
      { value: washed } = uniforms.wash
    uniforms.wash.value = damp(washed, wash, wash > washed ? 14 : 5, dt)
    if (move) {
      ink.set(lights[move][0])
      if (move === 'surf') ink.lerp(strained[0], clamp(incline(), 0, 1))
      // Mixed as it looks on screen, so it stays as faint as it says.
      ink.convertLinearToSRGB()
      uniforms.washTint.value.lerp(ink, washed < 0.01 ? 1 : 1 - Math.exp(-12 * dt))
    }
    const pace = dash ? 2.6 : surfTime ? 1.25 : charging ? 0.35 + 0.5 * fire : 0.4
    uniforms.stream.value = (uniforms.stream.value + dt * pace) % 64
    uniforms.time.value = (uniforms.time.value + dt) % 640

    // It lasts for seconds at a time, so Flow is kept faint, and fainter still in the air.
    const crackle =
      flowTime > 0
        ? player.ground
          ? 0.6
          : 0.4
        : floating
          ? 0.25
          : charging && fire > 0.6
            ? fire * 0.6
            : 0
    uniforms.arcs.value = damp(uniforms.arcs.value, crackle, flowTime > 0 ? 9 : 5, dt)
    if (crackle)
      uniforms.arcTint.value.set(lights[flowTime > 0 || floating ? 'flow' : (kind ?? 'flow')][0])
    // A new set of bolts strikes about fifteen times a second, or far less often if asked.
    uniforms.flick.value = Math.floor(uniforms.time.value * (calm.matches ? 1.5 : 15)) % 97

    burst = Math.max(0, burst - dt)
    uniforms.wave.value = burst ? 1 - burst / WAVE : 1

    uniforms.aspect.value = camera.aspect
    mesh.visible =
      uniforms.wash.value > 0.003 ||
      uniforms.fire.value > 0.01 ||
      uniforms.arcs.value > 0.01 ||
      burst > 0
  }
}
