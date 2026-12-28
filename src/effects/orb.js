import * as T from 'three'
import { lit, noiseBlock } from './energy.js'

// A power held in a crystal orb. Every orb is one square that faces the camera: the crystal,
// the emblem inside it and the flares coming off it are all worked out in the shader.
const look = {
  radius: 0.82,
  // The square reaches this many radii, which leaves room for the flares.
  reach: 2.15,
  // Seconds to shrink to an ember once taken, and to grow back.
  shrink: 0.11,
  grow: 0.5,
}
const emblems = { jump: 0, dash: 1, surf: 2 }
const square = new T.PlaneGeometry(2 * look.reach, 2 * look.reach)
const uniforms = {
  noise: { value: null },
  tint: { value: new T.Color() },
  // How big the crystal is, how bright its ember is, the time and which emblem it holds.
  state: { value: new T.Vector4() },
}
let crystal

const makeCrystal = () => {
  uniforms.noise.value = noiseBlock()
  return new T.ShaderMaterial({
    ...lit,
    uniforms,
    vertexShader: `varying vec2 at;
void main(){
 at=position.xy;
 vec4 mid=modelViewMatrix*vec4(0.,0.,0.,1.);
 mid.xy+=position.xy*${look.radius};
 // Slide towards the camera without changing size, so the ground can't slice through it.
 mid.xyz*=1.-min(.5,${look.radius}/max(1.,-mid.z));
 gl_Position=projectionMatrix*mid;
}`,
    fragmentShader: `uniform highp sampler3D noise;
uniform vec3 tint;
uniform vec4 state;
varying vec2 at;
float line(vec2 p,vec2 a,vec2 b){
 p-=a;b-=a;
 return length(p-b*clamp(dot(p,b)/dot(b,b),0.,1.));
}
// Distance to the middle of the emblem's strokes: two chevrons, or three wakes.
float emblem(vec2 p,float kind){
 if(kind<1.5){
  if(kind>.5)p=vec2(-p.y,p.x);
  p.x=abs(p.x);
  return min(line(p,vec2(0.,.4),vec2(.36,.1)),line(p,vec2(0.,.0),vec2(.36,-.3)));
 }
 // Three waves, each a zigzag from high on the left to low on the right.
 float across=clamp(p.x,-.4,.4);
 float wave=.0756*(2.*abs(2.*fract((across+.4)/.5333)-1.)-1.);
 float up=(p.y-wave)*.87;
 up=min(abs(up),abs(abs(up)-.2175));
 // A little thinner than the other emblems, so the gaps stay open.
 return length(vec2(p.x-across,up))+.017;
}
// The flat faces of a cut stone. Returns the face's own tone and how close its edge is.
vec2 facet(vec3 n){
 const float A=.5257,B=.8507;
 vec3 axes[6]=vec3[6](vec3(0.,A,B),vec3(0.,-A,B),vec3(A,B,0.),vec3(-A,B,0.),vec3(B,0.,A),vec3(B,0.,-A));
 float first=0.,second=0.,tone=0.;
 for(int i=0;i<6;i++){
  float d=dot(n,axes[i]),m=abs(d);
  if(m>first){second=first;first=m;tone=fract(float(i)*.381+(d>0.?.13:.62));}
  else second=max(second,m);
 }
 return vec2(tone,first-second);
}
void main(){
 float size=state.x,time=state.z,far=length(at);
 vec3 pale=mix(tint,vec3(1.),.62),deep=tint*tint*.34;
 // What stays behind while the power is away: a small, soft ball of light.
 float ember=state.y*(.6*exp(-far*far*6.)+.6*smoothstep(.31,.2,far));
 vec3 sum=linearToOutputTexel(vec4(mix(tint,pale,smoothstep(.3,.0,far)),1.)).rgb*ember;
 float cover=ember*.7;
 if(size>.01){
  vec2 p=at/size;
  float r=length(p);
  // Flares: tongues of light pulled out from the surface, with a tight glow under them.
  vec2 way=p/max(r,.001);
  float slow=texture(noise,vec3(way*.42,time*.05)).r;
  float quick=texture(noise,vec3(way*.95+slow*.3,r*.32-time*.34)).r;
  float ridge=1.-abs(2.*quick-1.);
  float height=.1+1.15*smoothstep(.4,.68,slow)*(.35+.65*quick);
  float up=(r-.97)/height;
  float tongue=smoothstep(1.,.1,up)*smoothstep(.62,.92,ridge+.3*(1.-up));
  float glow=.5*exp(-max(0.,r-1.)*3.6)*smoothstep(${look.reach},1.5,r);
  float flare=step(.94,r)*min(1.,glow+tongue*.7);
  vec3 fire=mix(tint,pale,.85*smoothstep(.7,1.05,flare)*smoothstep(1.4,1.,r));
  float body=smoothstep(1.,.965,r);
  sum=sum*(1.-body)+linearToOutputTexel(vec4(fire,1.)).rgb*flare*(1.-body);
  cover=max(cover*(1.-body),flare*.42*(1.-body));
  if(body>0.){
   float z=sqrt(max(0.,1.-r*r)),c=cos(time*.35),s=sin(time*.35);
   vec3 n=vec3(p,z);
   mat3 turn=mat3(c,0.,-s,s*.3,.954,c*.3,s*.954,-.3,c*.954);
   vec2 front=facet(turn*n),back=facet(turn*normalize(vec3(p*.72,-z)));
   float rim=pow(1.-z,2.2),day=.5+.5*dot(n,vec3(-.38,.76,.53));
   float mist=texture(noise,vec3(p*.3,time*.07)+z*.12).r;
   vec3 c0=mix(deep,tint,.08+.5*day*front.x+.34*back.x*z+.45*smoothstep(.45,.7,mist)*z);
   c0=mix(c0,tint,.75*rim);
   c0+=pale*(.1*smoothstep(.022,.0,front.y)+.05*smoothstep(.03,.0,back.y)*z);
   // The emblem hangs in the middle and turns a little from side to side.
   vec2 e=p*.86;
   e.x/=cos(.5*sin(time*.9));
   float d=emblem(e,state.w);
   c0=mix(c0,mix(tint,pale,.3),.55*smoothstep(.3,.04,d));
   c0=mix(c0,vec3(1.,.995,.95),smoothstep(.088,.066,d));
   // A crisp window of light at the top, and light gathered along the lower edge.
   vec2 w=p-vec2(-.36,.62);
   w=vec2(w.x*.86+w.y*.5,w.y*.86-w.x*.5);
   c0=mix(c0,vec3(1.),.8*smoothstep(1.,.7,length(w/vec2(.25,.09))));
   c0+=pale*.55*smoothstep(.8,.93,r)*smoothstep(.1,.9,dot(way,vec2(.45,-.89)));
   c0=mix(c0,pale,.7*smoothstep(.9,.99,r));
   sum+=linearToOutputTexel(vec4(min(c0,vec3(1.)),1.)).rgb*body;
   cover+=body*.97;
  }
 }
 if(cover<.004)discard;
 gl_FragColor=vec4(sum,min(1.,cover));
}`,
  })
}

export function createOrb(kind, color) {
  crystal ??= makeCrystal()
  const mesh = new T.Mesh(square, crystal),
    tint = new T.Color(color),
    state = new T.Vector4(0, 0, 0, emblems[kind])
  mesh.renderOrder = 2
  // The square always faces the camera, so its size on screen doesn't come from its turn.
  mesh.onBeforeRender = () => {
    uniforms.tint.value = tint
    uniforms.state.value = state
    crystal.uniformsNeedUpdate = true
  }
  let grown = null,
    glow = 0
  return {
    mesh,
    // `ready` orbs can be taken. The rest shrink to an ember, or to nothing when `spent`.
    show(ready, spent, time, dt) {
      grown ??= ready ? 1 : 0
      grown = T.MathUtils.clamp(grown + (ready ? dt / look.grow : -dt / look.shrink), 0, 1)
      glow = T.MathUtils.damp(glow, ready || spent ? 0 : 1, 14, dt)
      // Gone at a touch, and a little past full size on the way back.
      const back = grown - 1
      state.x = ready ? Math.max(0, 1 + back * back * (2.7 * back + 1.7)) : grown
      state.y = glow * (0.8 + 0.2 * Math.sin(time * 2.2))
      state.z = time % 1000
      mesh.visible = state.x > 0.01 || state.y > 0.01
    },
  }
}

// An orb on its own, at its fullest, for Studio to copy, scale and photograph. The ones in play
// share a material and set it up as each is drawn, which a copy of the mesh would miss.
export function stillOrb(kind, color) {
  crystal ??= makeCrystal()
  const material = new T.ShaderMaterial({
    ...lit,
    uniforms: {
      noise: uniforms.noise,
      tint: { value: new T.Color(color) },
      state: { value: new T.Vector4(1, 0, 1.2, emblems[kind]) },
    },
    vertexShader: crystal.vertexShader.replace(
      'position.xy*',
      'position.xy*length(modelMatrix[0].xyz)*',
    ),
    // A saved picture can't be brighter than it is solid, so its flares cover what's behind.
    fragmentShader: crystal.fragmentShader.replace('flare*.42', 'flare'),
  })
  const geometry = square.clone()
  // Frame the crystal, and let the ends of the flares reach past it.
  geometry.boundingBox = new T.Box3(new T.Vector3(-1.3, -1.3, 0), new T.Vector3(1.3, 1.3, 0))
  const mesh = new T.Mesh(geometry, material)
  mesh.renderOrder = 2
  return mesh
}
