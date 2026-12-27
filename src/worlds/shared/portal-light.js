import * as T from 'three'
import { lit, noiseBlock } from '../../effects/energy.js'

// The light in a portal: the glow round its goal rings and lamps, and the well of
// energy that opens under the deck once it's unlocked.
export function portalLight(root) {
  const uniforms = {
    noise: { value: noiseBlock() },
    time: { value: 0 },
    charge: { value: 0 },
    seen: { value: 1 },
    flash: { value: 0 },
    open: { value: 0 },
    inner: { value: 0 },
    outer: { value: 0 },
    tint: { value: new T.Color() },
  }
  const plane = (radius, y, material) => {
    const mesh = new T.Mesh(new T.CircleGeometry(radius, 64), material)
    mesh.rotation.x = -Math.PI / 2
    mesh.position.y = y
    root.add(mesh)
    return mesh
  }
  const vertexShader = `varying vec2 v;
varying vec3 way;
void main(){
 v=position.xy;
 vec4 p=modelMatrix*vec4(position,1.);
 way=p.xyz-cameraPosition;
 gl_Position=projectionMatrix*viewMatrix*p;
}`
  const well = plane(
    3.9,
    0.297,
    new T.ShaderMaterial({
      uniforms,
      vertexShader,
      fragmentShader: `uniform highp sampler3D noise;
uniform float time,charge,seen,flash;
varying vec2 v;
varying vec3 way;
void main(){
 // Four layers of the whirl, each deeper than the last, so it slides as you move.
 vec2 slide=vec2(way.x,-way.z)/max(.35,-way.y);
 vec3 sum=vec3(.17,.03,.004);
 for(int i=0;i<4;i++){
  float k=float(i);
  vec2 p=v+slide*(.15+k*.42);
  float r=length(p),a=atan(p.y,p.x)+1.9*log(r+.35)+time*(.5+.12*k)+k*1.3;
  float n=texture(noise,vec3(cos(a),sin(a),r*.55+time*.12)*.55+k*.27).r;
  float arm=smoothstep(.46,.78,n+.16*sin(a*3.));
  float shine=arm*(1.05-.2*k)+.32*exp(-r*r*.9);
  sum+=mix(vec3(1.,.3,.02),vec3(1.,.82,.36),clamp(shine,0.,1.))*shine*.62;
 }
 float r=length(v);
 sum+=vec3(1.,.5,.1)*smoothstep(3.1,3.9,r)*.75;
 sum*=1.+.5*charge+flash;
 gl_FragColor=vec4(mix(vec3(.75,.6,.45),min(sum,1.25),seen),1.);
 #include <colorspace_fragment>
}`,
    }),
  )
  const halo = plane(
    7.4,
    0.345,
    new T.ShaderMaterial({
      ...lit,
      uniforms,
      vertexShader,
      fragmentShader: `uniform float time,charge,seen,flash,open,inner,outer;
uniform vec3 tint;
varying vec2 v;
varying vec3 way;
const vec3 gold=vec3(1.,.42,.035);
// x is the soft glow, y the white-hot line down the middle.
vec2 band(float r,float turn,float at,float wide,float part){
 float d=abs(r-at),end=(part-turn)*6.2832*at,start=turn*6.2832*at;
 float on=part>.999?1.:smoothstep(-.35,.05,min(end,start));
 float head=part>.999?0.:exp(-(end*end+d*d)*3.)*step(.002,part);
 float run=pow(fract(turn*3.-time*.22),14.)*step(turn,part);
 float glow=exp(-max(0.,d-wide)*4.2)*(.5+.25*step(d,wide));
 float line=exp(-d*d/(wide*wide)*9.)*(.42+.58*run);
 return vec2(glow*on+head,line*on+head*.8);
}
void main(){
 float r=length(v),turn=fract(atan(v.x,v.y)/6.2832+1.);
 vec2 a=band(r,turn,4.53,.32,inner),b=band(r,turn,5.17,.17,outer);
 if(inner<=0.)a=vec2(0.);
 if(outer<=0.)b=vec2(0.);
 float s=(fract(turn*8.+.5)-.5)*.7854;
 vec2 q=vec2(r*sin(s),r*cos(s)-3.36);
 float mark=exp(-length(q)*4.)*(.55+.45*open);
 s=(fract(turn*8.)-.5)*.7854;
 q=vec2(r*sin(s),r*cos(s)-5.58);
 float lamp=exp(-length(q)*4.5)*(.5+.5*open);
 float side=exp(-abs(r-5.85)*3.2)*.3*open;
 float beat=.88+.12*sin(time*2.6);
 vec3 sum=gold*(a.x*.62*beat+mark+lamp+side)+vec3(1.,.93,.75)*(a.y*.8+pow(mark+lamp,3.)*.6);
 sum+=tint*b.x*.6*beat+mix(tint,vec3(1.),.75)*b.y*.75;
 sum*=(1.+.6*charge+flash)*smoothstep(7.4,6.4,r);
 float most=max(sum.r,max(sum.g,sum.b));
 if(most<.004)discard;
 float k=min(1.,most);
 gl_FragColor=vec4(sum/most,1.);
 #include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*k,k*.2)*seen;
}`,
    }),
  )
  halo.renderOrder = 2
  return {
    set({ ready, inner, outer, tint }) {
      well.visible = ready
      uniforms.open.value = ready ? 1 : 0
      uniforms.inner.value = inner
      uniforms.outer.value = outer
      uniforms.tint.value.copy(tint)
    },
    // The goal ring sweeps shut as a new world is found.
    wind(outside, part) {
      uniforms[outside ? 'outer' : 'inner'].value = part
    },
    draw(time, charge, seen, flash) {
      uniforms.time.value = time % 1000
      uniforms.charge.value = charge
      uniforms.seen.value = seen
      uniforms.flash.value = flash
    },
  }
}
