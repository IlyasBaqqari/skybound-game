import * as T from 'three'
import { roles } from './sculpt.js'

// One material dresses the whole runner. It looks up each piece's colour and finish
// by role, weaves the fabric, and lets scarves and capes hang in the wind.

// Roughness, metal, glow and the weave: 1 is woven, 2 is brushed or quilted cloth with a
// soft nap, 3 is pebbled leather and 0 is smooth.
const cloths = {
  canvas: [0.95, 0, 0, 1],
  wool: [1, 0, 0, 2],
  nylon: [0.78, 0, 0, 2],
  leather: [0.62, 0, 0, 3],
  feather: [0.85, 0, 0, 2],
  rubber: [0.8, 0, 0, 0],
  satin: [0.62, 0, 0, 0],
  paint: [0.6, 0, 0, 0],
  enamel: [0.4, 0.06, 0, 0],
  steel: [0.36, 0.62, 0, 0],
  brass: [0.38, 0.68, 0.03, 0],
  gold: [0.32, 0.72, 0.05, 0],
  glass: [0.2, 0, 0, 0],
  lamp: [0.5, 0, 1.5, 0],
}
// How much water each one drinks. Thirsty cloth goes dark and heavy and dries slowly,
// and the rest sheds it in beads that are gone much sooner.
const thirst = {
  canvas: 1,
  wool: 1,
  nylon: 0.85,
  feather: 0.8,
  leather: 0.6,
  satin: 0.12,
}
const usual = {
  shell: 'nylon',
  helm: 'paint',
  trim: 'nylon',
  base: 'canvas',
  joint: 'rubber',
  plate: 'satin',
  light: 'lamp',
  glass: 'glass',
  pack: 'canvas',
  ear: 'paint',
  sole: 'rubber',
  steel: 'steel',
}

// The box round the resting figure that its wetness is mapped over, in metres.
export const SOAK = { from: ['-.8', '-.1', '-.6'], size: ['1.6', '2.2', '1.2'] }
const dry = new T.Data3DTexture(new Uint8Array(2), 1, 1, 1)
dry.format = T.RGFormat
dry.needsUpdate = true

export function dressCloth(shader, uniforms) {
  Object.assign(shader.uniforms, uniforms)
  shader.vertexShader =
    `attribute vec4 suit;
varying vec4 vSuit;
varying vec3 vWeave;
uniform vec4 suitWind,suitStride;
` +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      `#include <begin_vertex>
 vSuit=suit;
 vWeave=position;
 if(suit.z>0.){
  // Follow the cloth down from where it is fixed, turning a little further at each step.
  // Waves run along it and grow towards the loose end, and its length never changes.
  float loose=suit.z,part=loose*.25;
  vec2 hang=vec2(0.);
  float drift=0.;
  for(int i=0;i<4;i++){
   float s=(float(i)+.5)*part;
   float free=smoothstep(0.,.5,s);
   float beat=suitWind.x-s*8.5+position.x*2.2;
   float bend=suitWind.y*(.55+.45*free)+suitWind.z*(.35+1.25*free)*(sin(beat)+.35*sin(beat*1.9+position.x*4.));
   hang+=part*vec2(sin(bend),1.-cos(bend));
   drift+=part*(suitWind.w+suitWind.z*free*.55*sin(beat*.63+1.3));
  }
  transformed+=vec3(drift,hang.y,hang.x);
 }else if(suit.z<0.){
  vec2 push=mix(suitStride.xy,suitStride.zw,smoothstep(-.12,.12,position.x));
  float face=smoothstep(-.05,.07,position.z);
  float out_=mix(push.x,push.y,face)*-suit.z;
  transformed.z+=mix(-1.,1.,face)*out_*.92;
  transformed.y+=out_*.3;
 }
`,
    )
  const lit = roles.indexOf('light'),
    glass = roles.indexOf('glass')
  shader.fragmentShader =
    `varying vec4 vSuit;\nvarying vec3 vWeave;
uniform vec3 suitColor[${roles.length}];
uniform vec4 suitFinish[${roles.length}];
uniform vec4 suitEyes;
uniform vec2 suitBrow;
uniform vec3 suitOpen,suitGaze;
uniform vec4 suitAura;
uniform sampler3D suitSoak;
uniform float suitDamp;
uniform float suitThirst[${roles.length}];
float suitWet,suitFilm;
// Beads of water sitting on a hard surface. Each cell of space holds at most one, and
// the small ones dry first.
float beads(float wet){
 vec3 p=vWeave*46.,cell=floor(p);
 vec3 r=fract(sin(vec3(dot(cell,vec3(12.99,78.23,37.72)),dot(cell,vec3(39.35,11.14,83.16)),dot(cell,vec3(73.16,52.24,9.15))))*4375.5);
 float wide=(.16+.2*r.x)*smoothstep(0.,.25,wet-r.y*.7);
 float d=length((p-cell-.5-(r-.5)*.3)*vec3(1.,.8,1.));
 return wide>.03?sqrt(max(0.,1.-d*d/(wide*wide)))*wide:0.;
}
float suitRib;
// How far the cloth stands up at each point, in metres.
float nap(float kind){
 vec3 p=vWeave;
 float across=p.x*.8+p.z*.6;
 if(suitRib>.1)return .0016*abs(sin(atan(p.z,abs(p.x)<.3?p.x:abs(p.x)-.45)*22.));
 if(kind<.5)return 0.;
 if(kind<1.5)return .00055*sin(across*520.)*sin(p.y*520.);
 if(kind<2.5)return .0007*sin(p.y*61.+sin(across*43.)*2.2)*sin(across*57.+sin(p.y*37.)*2.);
 return .0009*sin(across*150.+3.*sin(p.y*83.))*sin(p.y*140.+3.*sin(across*71.));
}
` +
    shader.fragmentShader
      .replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 int suitRole=int(vSuit.x+.5);
 suitRib=fract(vSuit.x+.01);
 vec4 suitOf=suitFinish[suitRole];
 float seen=1.-smoothstep(.0012,.0045,fwidth(vWeave.y)+fwidth(vWeave.x));
 float raised=nap(suitOf.w);
 diffuseColor.rgb*=suitColor[suitRole]*mix(vec3(.6,.56,.8),vec3(1.),min(vSuit.y,1.))*vSuit.y;
 // Warmer and paler towards the top, as a painter would shade it.
 diffuseColor.rgb*=mix(vec3(.8,.8,.98),vec3(1.06,1.03,.99),smoothstep(.0,1.75,vWeave.y));
 // Only what went under the water is wet. See damp.js for the map of it. Cloth dries from
 // the top down and in patches, and stays damp longest in hems and folds.
 suitWet=suitFilm=0.;
 if(suitDamp>0.&&suitOf.z<=1.){
  vec3 ragged=vec3(0.,.03*sin(vWeave.x*19.+vWeave.z*23.)+.015*sin(vWeave.x*47.-vWeave.z*31.),0.);
  vec2 water=texture(suitSoak,(vWeave+ragged-vec3(${SOAK.from.join()}))/vec3(${SOAK.size.join()})).rg;
  float drinks=suitThirst[suitRole];
  float patchy=sin(vWeave.x*13.+2.*sin(vWeave.y*9.))*sin(vWeave.y*15.+vWeave.z*12.+1.7*sin(vWeave.x*7.));
  float lasts=.34+.2*smoothstep(.2,1.6,vWeave.y)+.13*patchy-.3*(1.-min(vSuit.y,1.));
  suitWet=drinks*smoothstep(lasts-.3,lasts+.16,water.r);
  suitFilm=(1.-drinks)*water.g;
 }
 // Soaked cloth is darker and richer in colour, and its weave fills in.
 float grey=dot(diffuseColor.rgb,vec3(.3,.59,.11));
 vec3 deep=max(mix(vec3(grey),diffuseColor.rgb,1.25),0.)*mix(.24,.3,smoothstep(.02,.4,grey));
 diffuseColor.rgb=mix(diffuseColor.rgb,deep,suitWet)*(1.-.22*suitFilm);
 raised*=1.-.55*suitWet;
 diffuseColor.rgb*=1.+(raised*(suitOf.w>2.5?150.:suitRib>.1?170.:95.)-(suitRib>.1?.16:0.))*seen;
 float bead=suitFilm>.02&&seen>.01?beads(suitFilm):0.;
 raised+=bead*.006;
`,
      )
      .replace(
        '#include <normal_fragment_maps>',
        `#include <normal_fragment_maps>
 if(seen>.01){
  vec3 dx=dFdx(-vViewPosition),dy=dFdy(-vViewPosition);
  vec3 r1=cross(dy,normal),r2=cross(normal,dx);
  float det=dot(dx,r1);
  vec3 tilt=sign(det)*(dFdx(raised)*r1+dFdy(raised)*r2);
  normal=normalize(abs(det)*normal-tilt*seen*.9);
 }`,
      )
      .replace(
        '#include <roughnessmap_fragment>',
        `float roughnessFactor=mix(mix(suitOf.x,min(suitOf.x,.36),suitWet),.14,suitFilm);`,
      )
      .replace('#include <metalnessmap_fragment>', `float metalnessFactor=suitOf.y;`)
      .replace(
        '#include <emissivemap_fragment>',
        `#include <emissivemap_fragment>
 vec3 lamp=suitColor[${lit}];
 // Lamps burn towards white in the middle and light up whatever is beside them.
 if(suitOf.z>1.)totalEmissiveRadiance+=mix(lamp,vec3(1.),.3)*suitOf.z;
 else totalEmissiveRadiance+=diffuseColor.rgb*suitOf.z+lamp*vSuit.w*(.3+diffuseColor.rgb)*.9;
 if(suitRole==${glass}&&vWeave.z<-.12&&vWeave.y>1.3){
  vec2 p=vec2(abs(vWeave.x-suitGaze.x)-suitEyes.x,vWeave.y-suitGaze.y-suitEyes.y);
  float c=cos(suitBrow.x),s=sin(suitBrow.x);
  p=vec2(c*p.x+s*p.y,c*p.y-s*p.x);
  vec2 wide=suitEyes.zw*.5*suitOpen.xy;
  float r=min(wide.x,wide.y)*suitBrow.y;
  vec2 q=abs(p)-wide+r;
  float d=length(max(q,0.))+min(max(q.x,q.y),0.)-r;
  float edge=max(fwidth(d),.0008);
  float shape=1.-smoothstep(-edge,edge,d);
  // The visor is a screen: fine dark rows across all of it, with a slow band of light
  // rolling down. They blend away with distance, before they could shimmer.
  float clear=1.-smoothstep(.0011,.0032,fwidth(vWeave.y));
  float line=.5+.5*sin(vWeave.y*560.);
  float rows=1.-.3*clear*line;
  float roll=fract(vWeave.y*1.9+suitOpen.z*.22);
  float band=smoothstep(.0,.12,roll)*(1.-smoothstep(.12,.3,roll));
  totalEmissiveRadiance+=lamp*(1.-line)*(.035+.075*band)*clear;
  float core=smoothstep(0.,.03,-d);
  totalEmissiveRadiance+=lamp*(.42*exp(-max(d,0.)*34.)+.05)*(1.-shape);
  totalEmissiveRadiance+=mix(lamp,vec3(1.),.22+.4*core)*shape*1.45*rows;
 }
`,
      )
      .replace(
        '#include <lights_fragment_end>',
        `#include <lights_fragment_end>
 // Broad, soft highlights. A small hot dot is what makes a surface look like plastic.
 reflectedLight.directSpecular*=mix(.16+.34*suitWet+.6*suitFilm,1.,suitOf.y);`,
      )
      .replace(
        '#include <opaque_fragment>',
        `// A simple sky, horizon and ground to shine in metal, paint and glass.
 vec3 toEye=normalize(vViewPosition);
 vec3 bounce=inverseTransformDirection(reflect(-toEye,normal),viewMatrix);
 float gloss=(1.-suitOf.x)*(1.-suitOf.x)*min(vSuit.y,1.);
 vec3 sheen=mix(vec3(.14,.16,.16),vec3(.6,.78,1.),smoothstep(-.3,.7,bounce.y));
 float edge=pow(1.-saturate(dot(normal,toEye)),3.);
 // Metal is mostly reflection: dark below the horizon, a bright band, then sky.
 vec3 metal=mix(vec3(.12,.12,.15),vec3(.36,.38,.44),smoothstep(-.8,-.1,bounce.y));
 metal=mix(metal,vec3(1.3,1.24,1.14),smoothstep(-.14,.03,bounce.y));
 metal=mix(metal,vec3(.74,.82,.96),smoothstep(.1,.55,bounce.y));
 metal+=vec3(.7,.65,.55)*smoothstep(.55,.92,dot(bounce,vec3(.42,.76,.5)));
 outgoingLight=mix(outgoingLight,outgoingLight*.38+metal*diffuseColor.rgb*(.45+.55*min(vSuit.y,1.)),suitOf.y);
 outgoingLight+=sheen*gloss*(.06+.5*edge)*(1.-suitOf.y);
 // Wet cloth only glistens where it turns away. A film of water over hard parts is a
 // clear coat, with a crisp skyline and a bright window of sun in it.
 if(suitWet+suitFilm>0.){
  float sun=dot(bounce,vec3(.42,.76,.5));
  vec3 coat=mix(vec3(.05,.08,.09),vec3(.75,.9,1.),smoothstep(.02,.16,bounce.y))*(.55+.45*bounce.y);
  outgoingLight+=vec3(.5,.62,.75)*suitWet*(.16*edge+.1*smoothstep(.55,.95,sun));
  outgoingLight+=(coat*(.05+.7*edge)+vec3(1.,.96,.88)*(.75*smoothstep(.86,.93,sun)+.3*bead))*suitFilm;
 }
 // Cloth catches light round its outline, tinted by its own dye.
 outgoingLight+=(diffuseColor.rgb*.34+vec3(.02,.028,.04))*edge*(1.-min(suitOf.z,1.));
 // A power lights its owner up from the edges in, in waves that climb the body.
 if(suitAura.w>0.){
  float climb=.65+.35*sin(vWeave.y*7.-suitGaze.z);
  float rim=pow(1.-abs(dot(normal,toEye)),1.7);
  outgoingLight+=(suitAura.rgb*(.07+1.5*rim*climb)+vec3(.55)*pow(rim,3.)*climb)*suitAura.w;
 }
#include <opaque_fragment>`,
      )
}

export function createCloth() {
  const wind = new T.Vector4(0, 0.1, 0.2, 0),
    // How far each thigh swings: left forward, left back, right forward, right back.
    stride = new T.Vector4(),
    aura = new T.Vector4(),
    // Where the clothes are wet, and whether any of them are.
    soak = { map: { value: dry }, any: { value: 0 } }
  const uniforms = {
    suitWind: { value: wind },
    suitStride: { value: stride },
    suitColor: { value: roles.map(() => new T.Color()) },
    suitEyes: { value: new T.Vector4() },
    suitBrow: { value: new T.Vector2() },
    suitOpen: { value: new T.Vector3(1, 1, 1) },
    suitGaze: { value: new T.Vector3() },
    suitAura: { value: aura },
    suitSoak: soak.map,
    suitDamp: soak.any,
    suitThirst: { value: roles.map((role) => thirst[usual[role]] ?? 0) },
    suitFinish: { value: roles.map((role) => new T.Vector4(...cloths[usual[role]])) },
  }
  const material = new T.MeshStandardMaterial({ side: T.DoubleSide })
  material.onBeforeCompile = (shader) => dressCloth(shader, uniforms)
  material.customProgramCacheKey = () => 'suit'
  function dye(colors, worn = {}) {
    roles.forEach((role, i) => {
      uniforms.suitColor.value[i].copy(colors[role])
      const finish = worn[role] ?? usual[role]
      uniforms.suitFinish.value[i].set(...cloths[finish])
      uniforms.suitThirst.value[i] = thirst[finish] ?? 0
    })
  }
  // The eyes are moved like any joint, but only a picture on the visor changes.
  const face = {
    scale: uniforms.suitOpen.value,
    position: uniforms.suitGaze.value,
    draw({ x, y, size, slant, round }) {
      uniforms.suitEyes.value.set(x, y, ...size)
      uniforms.suitBrow.value.set(slant, round)
    },
  }
  // Lights the runner's outline in a power's colour, until it's set again.
  const glow = new T.Color()
  function light(tint, level, time = 0) {
    glow.set(tint)
    aura.set(glow.r, glow.g, glow.b, level)
    uniforms.suitGaze.value.z = (time * 9) % (Math.PI * 200)
  }
  return { material, uniforms, wind, stride, dye, face, light, soak }
}
