import * as T from 'three'
import { lit, noiseBlock } from './energy.js'

// The light round a floating puzzle piece: a glow that follows its outline, wisps drifting up
// off it and a few slow twinkles. One square facing the camera, drawn in the shader.
const reach = 2
const square = new T.PlaneGeometry(2 * reach, 2 * reach)
const uniforms = {
  noise: { value: null },
  tint: { value: new T.Color() },
  // The time, and a number of its own so no two move together.
  state: { value: new T.Vector2() },
  // How face-on the piece is, from 1 to -1.
  turn: { value: 1 },
}
let light

const makeLight = () => {
  uniforms.noise.value = noiseBlock()
  return new T.ShaderMaterial({
    ...lit,
    uniforms,
    vertexShader: `varying vec2 at;
void main(){
 at=position.xy;
 vec4 mid=modelViewMatrix*vec4(0.,0.,0.,1.);
 mid.xy+=position.xy;
 gl_Position=projectionMatrix*mid;
 // Sort it behind the whole piece, or it covers the far side of one that has turned.
 vec4 behind=projectionMatrix*(mid-vec4(0.,0.,1.,0.));
 gl_Position.z=behind.z/behind.w*gl_Position.w;
}`,
    fragmentShader: `uniform highp sampler3D noise;
uniform vec3 tint;
uniform vec2 state;
uniform float turn;
varying vec2 at;
// A square with a knob on the right and one on top, as wide as the piece looks from here.
float outline(vec2 p){
 float edge=sqrt(1.-turn*turn)*.1;
 float d=length(max(abs(p)-vec2(.5*abs(turn)+edge,.5),0.))-.12;
 return min(d,min(length(p-vec2(.8*turn,0.)),length(p-vec2(0.,.8)))-.17);
}
void main(){
 float d=outline(at),time=state.x,far=max(d,0.);
 float fade=smoothstep(${reach.toFixed(1)},1.1,length(at));
 float glow=.5*exp(-far*7.)+.26*exp(-far*2.4);
 float drift=texture(noise,vec3(at.x*.34+state.y,at.y*.2-time*.1,time*.04)).r;
 float wisp=smoothstep(.5,.74,drift)*smoothstep(1.15,.05,far)*smoothstep(-1.,.7,at.y);
 float shine=(glow+.5*wisp)*fade;
 float star=0.;
 for(int i=0;i<5;i++){
  float n=float(i),turn=n*2.4+state.y*9.,beat=fract(time*.22+n*.37+state.y);
  vec2 p=at-vec2(cos(turn),sin(turn))*(1.12+.22*sin(n*4.1))-vec2(0.,.35*beat-.17);
  float size=.2*sin(3.1416*beat);
  p=sqrt(abs(p));
  star=max(star,smoothstep(1.,.72,(p.x+p.y)/sqrt(size+.0001)));
 }
 vec3 pale=mix(tint,vec3(1.),.75);
 vec3 color=mix(mix(tint,pale,.35*exp(-far*9.)),pale,star);
 float strength=max(shine,star);
 if(strength<.004)discard;
 gl_FragColor=vec4(linearToOutputTexel(vec4(color,1.)).rgb*strength,strength*mix(.7,1.,star));
}`,
  })
}

export function createAura() {
  light ??= makeLight()
  const mesh = new T.Mesh(square, light),
    tint = new T.Color(),
    state = new T.Vector2(0, Math.random())
  mesh.renderOrder = 2
  mesh.onBeforeRender = (renderer, scene, camera) => {
    const a = mesh.matrixWorld.elements,
      b = camera.matrixWorld.elements
    uniforms.turn.value = T.MathUtils.clamp(a[0] * b[0] + a[1] * b[1] + a[2] * b[2], -1, 1)
    uniforms.tint.value = tint
    uniforms.state.value = state
    light.uniformsNeedUpdate = true
  }
  return {
    mesh,
    show(color, time) {
      tint.set(color)
      state.x = time
    },
  }
}
