import * as T from 'three'
import { sunWay } from './climate.js'

// The game's look lives here. Every lit material shares one soft cel-shaded
// light: a warm key, cool shadows, a sky rim and air that takes the colour of
// the sun. Scenery adds procedural surfaces on top, so nothing needs a texture
// file and large boxes gain worn edges without extra triangles.

export const matter = {
  paint: 0,
  wood: 1,
  stone: 2,
  plaster: 3,
  tiles: 4,
  leaf: 5,
  turf: 6,
  metal: 7,
  blade: 8,
  grass: 9,
  crystal: 10,
  // Painted, but it shines through any fog.
  light: -1,
}
// Say what a piece is made of when its colour would not give it away.
export function of(kind, piece) {
  piece.userData.matter = matter[kind]
  return piece
}

// Colour is a good guess at material across the kits: browns are timber, greys
// are stone, creams are limewash and rounded greens are leaves.
const tone = new T.Color(),
  hsl = {}
const guesses = new Map()
export function matterOf(c, round = false) {
  const key = round ? -c - 1 : c
  if (guesses.has(key)) return guesses.get(key)
  tone.setHex(c).getHSL(hsl, T.SRGBColorSpace)
  const hue = hsl.h * 360,
    { s, l } = hsl
  let kind = matter.paint
  if (hue > 66 && hue < 170 && s > 0.16 && l < 0.72)
    kind = round ? matter.leaf : s < 0.7 ? matter.turf : matter.paint
  else if (s < 0.17 && l > 0.2 && l < 0.84) kind = matter.stone
  else if (hue > 195 && hue < 330 && s < 0.32 && l > 0.2 && l < 0.65) kind = matter.stone
  else if (hue > 22 && hue < 62 && l > 0.79) kind = matter.plaster
  else if (hue > 6 && hue < 42 && s > 0.17 && s < 0.78 && l > 0.13 && l < 0.6) kind = matter.wood
  guesses.set(key, kind)
  return kind
}

// Time in seconds, wind strength, wetness of the light and how far night has fallen. The typed
// array is shared by reference, so one write reaches every material.
export const mood = new Float32Array([0, 1, 0, 0])

// The runner's shadow: feet and strength, two axes across the light, the way to the
// light, then thirteen strokes seen from it. Filled in by shadow.js.
export const cast = new Float32Array(17 * 4)

// The water: its level, the tarn's level and how fast it hides things, then where
// the tarn lies, then its three colours as display values. Filled in by water.js.
export const sea = new Float32Array(5 * 4)

// Fog that changes with height: how thick it is below and above, the height where that starts
// to change and over how many metres. The last is zero in worlds where it is the same all over.
// Filled in by view.js.
export const layer = new Float32Array(4)
// Looking through it, what counts is how thick it is on average along the way. It changes
// evenly with height, so that can be worked out exactly instead of in steps.
export const layerAir = /* glsl */ `
uniform vec4 artFog;
float airAlong(vec4 fog,float from,float to){
 vec2 h=(vec2(from,to)-fog.z)/fog.w,c=clamp(h,0.,1.);
 vec2 sum=c*c*.5+max(h-1.,0.);
 float far=h.y-h.x;
 return mix(fog.x,fog.y,abs(far)<.001?c.x:(sum.y-sum.x)/far);
}
float airBetween(float usual,float from,float to){
 return artFog.w<=0.?usual:airAlong(artFog,from,to);
}
`

// The sky, clouds and far scenery are painted with the usual distance already in them, so only
// fog thicker than a climate's own has to cover them. This is that extra, laid out like
// `layer`, then the fog's colour and how much it warms towards the sun.
export const veil = { value: new Float32Array(4) }
export const veilTone = { value: new T.Vector4() }
export const veilUniforms = { artVeil: veil, artVeilTone: veilTone, artVeilSun: sunWay }
export const veilAir = /* glsl */ `
${layerAir}
uniform vec4 artVeil,artVeilTone;uniform vec3 artVeilSun;
// The same colour that the land fades to in that direction.
vec3 veilColor(vec3 way){
 float toSun=max(0.,dot(way,artVeilSun));
 return mix(artVeilTone.rgb,vec3(1.,.9,.74),.55*artVeilTone.w*toSun*toSun*toSun);
}
// What to add to something that already fades to the fog's plain colour, so that it warms
// towards the sun like the land around it.
vec3 veilGlow(vec3 way){
 float air=900.*max(artVeil.x,artVeil.y);
 return (veilColor(normalize(way))-artVeilTone.rgb)*(1.-exp(-air*air));
}
// The way leads from the camera to what is seen. Colours are display values.
vec3 inVeil(vec3 color,vec3 way){
 if(max(artVeil.x,artVeil.y)<=0.)return color;
 float far=length(way),air=far*airAlong(artVeil,cameraPosition.y,cameraPosition.y+way.y);
 return mix(color,veilColor(way/far),1.-exp(-air*air));
}
`

const size = 512

// A small deterministic source, separate from the one that lays out the world.
export function randomFrom(seed) {
  let s = seed
  return () => {
    s = (s + 0x6d2b79f5) | 0
    let t = Math.imul(s ^ (s >>> 15), 1 | s)
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function tilingNoise(random, cellsX, cellsY) {
  const grid = Float32Array.from({ length: cellsX * cellsY }, random)
  const ease = (t) => t * t * (3 - 2 * t)
  return (u, v) => {
    const x = u * cellsX,
      y = v * cellsY
    const i = Math.floor(x),
      j = Math.floor(y)
    const a = ease(x - i),
      b = ease(y - j)
    const at = (p, q) => grid[(p % cellsX) + (q % cellsY) * cellsX]
    return (
      (at(i, j) * (1 - a) + at(i + 1, j) * a) * (1 - b) +
      (at(i, j + 1) * (1 - a) + at(i + 1, j + 1) * a) * b
    )
  }
}

// Overlapping leaves, brightest on top. Drawn nine times so the tile wraps.
function leafPattern(random) {
  const canvas = document.createElement('canvas')
  canvas.width = canvas.height = size
  const c = canvas.getContext('2d', { willReadFrequently: true })
  c.fillStyle = '#1c1c1c'
  c.fillRect(0, 0, size, size)
  const count = 1500
  for (let i = 0; i < count; i++) {
    const x = random() * size,
      y = random() * size,
      turn = random() * Math.PI * 2,
      length = 17 + random() * 15,
      width = length * (0.34 + random() * 0.14)
    const tone = Math.round(48 + (i / count) * 120 + random() * 84)
    for (const dx of [-size, 0, size])
      for (const dy of [-size, 0, size]) {
        if (x + dx < -40 || x + dx > size + 40 || y + dy < -40 || y + dy > size + 40) continue
        c.save()
        c.translate(x + dx, y + dy)
        c.rotate(turn)
        c.beginPath()
        c.moveTo(-length, 0)
        c.quadraticCurveTo(-length * 0.1, -width * 1.5, length, 0)
        c.quadraticCurveTo(-length * 0.1, width * 1.5, -length, 0)
        c.fillStyle = `rgb(${tone},${tone},${tone})`
        c.fill()
        c.strokeStyle = `rgba(0,0,0,.28)`
        c.lineWidth = 1.6
        c.stroke()
        c.restore()
      }
  }
  return c.getImageData(0, 0, size, size).data
}

// R: soft clouds of tone. G: leaves. B: fibres running along u. A: chipped cells.
function createDetail() {
  const random = randomFrom(71)
  const octaves = [4, 8, 16, 32, 64].map((n) => tilingNoise(random, n, n))
  const fibres = [
    [3, 48],
    [7, 128],
    [18, 256],
  ].map(([x, y]) => tilingNoise(random, x, y))
  const cells = 9
  const points = Array.from({ length: cells * cells }, () => [random(), random(), random()])
  const leaves = leafPattern(random)
  const data = new Uint8Array(size * size * 4)
  for (let y = 0; y < size; y++)
    for (let x = 0; x < size; x++) {
      const u = x / size,
        v = y / size,
        k = 4 * (y * size + x)
      let soft = 0,
        weight = 0.5
      for (const noise of octaves) {
        soft += noise(u, v) * weight
        weight *= 0.55
      }
      data[k] = Math.max(0, Math.min(255, (soft / 1.04 - 0.5) * 420 + 128))
      data[k + 1] = leaves[k]
      const grain = fibres[0](u, v) * 0.45 + fibres[1](u, v) * 0.35 + fibres[2](u, v) * 0.2
      data[k + 2] = Math.max(0, Math.min(255, (grain - 0.5) * 430 + 128))
      // Distance to the second nearest point less the nearest gives chipped facets.
      const gx = u * cells,
        gy = v * cells
      let first = 9,
        second = 9,
        shade = 0
      for (let j = -1; j <= 1; j++)
        for (let i = -1; i <= 1; i++) {
          const cx = Math.floor(gx) + i,
            cy = Math.floor(gy) + j
          const p = points[((cx + cells) % cells) + ((cy + cells) % cells) * cells]
          const d = Math.hypot(cx + p[0] - gx, cy + p[1] - gy)
          if (d < first) {
            second = first
            first = d
            shade = p[2]
          } else if (d < second) second = d
        }
      const crack = Math.min(1, (second - first) * 7)
      data[k + 3] = Math.round(255 * crack * (0.45 + 0.55 * shade))
    }
  const texture = new T.DataTexture(data, size, size)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.magFilter = T.LinearFilter
  texture.minFilter = T.LinearMipmapLinearFilter
  texture.generateMipmaps = true
  texture.anisotropy = 4
  texture.needsUpdate = true
  // Three copies uniforms for every material. All of them should share this one.
  texture.clone = () => texture
  return texture
}

const vertexSetup = /* glsl */ `
#ifdef STANDARD
uniform vec4 artMood;
#endif
#ifdef ART_MATTER
attribute vec4 facing;
attribute float matter;
varying vec4 vFacing;
flat varying float vMatter;
#endif
#ifdef ART_GROUND
attribute vec3 cliff;
varying vec3 vCliff;
#endif
`

// Foliage bends with the wind and every plant gets its own shade.
const vertexMove = /* glsl */ `
#ifdef ART_GROUND
vCliff=cliff;
#endif
#ifdef ART_MATTER
vFacing=facing;
vMatter=matter;
#ifdef USE_INSTANCING
{
 vec3 root=instanceMatrix[3].xyz;
 float grow=length(instanceMatrix[1].xyz);
 float seed=fract(sin(dot(root.xz,vec2(12.98,78.23)))*43758.54);
 if(matter>4.5&&matter<5.5)vFacing.xyz*=grow;
 float bend=transformed.y*transformed.y*(matter>4.5?1.:.5);
 float gust=sin(artMood.x*1.1+root.x*.045+root.z*.06)*.6+sin(artMood.x*2.3+seed*6.3+transformed.x*4.)*.4;
 if(matter>8.5)bend*=matter>9.5?0.:9.;
 transformed.xz+=vec2(.8,.6)*bend*gust*.022*artMood.y;
 if(matter>4.5&&matter<5.5||matter>7.5&&matter<8.5){
  vColor.rgb*=.86+.28*seed;
  vColor.rg*=vec2(.93+.16*fract(seed*7.3),1.);
 }
}
#endif
#endif
`

const fragmentSetup = /* glsl */ `
#ifdef STANDARD
uniform sampler2D artDetail;
uniform vec4 artMood;
uniform vec4 artSea[5];
${layerAir}
float artRim=1.;
float artSun=1.;
#ifndef ART_RUNNER
uniform vec4 artCast[17];
const float artGirth[13]=float[13](.27,.2,.18,.12,.115,.14,.115,.09,.12,.115,.14,.115,.09);
void artShadow(vec3 world){
 vec3 q=world-artCast[0].xyz;
 // Along the light: their own shape, crisp at the feet and softer with distance.
 float away=-dot(q,artCast[3].xyz);
 vec2 p=vec2(dot(q,artCast[1].xyz),dot(q,artCast[2].xyz));
 if(away>-.7&&away<30.&&dot(p-vec2(0.,.7),p-vec2(0.,.7))<4.){
  // The edge blurs with distance, so the feet stay crisp while the head is soft. The
  // strokes melt into each other by about as much, so they read as one figure.
  float soft=.022+.05*clamp(away+.25,0.,7.),melt=.09+soft*.9;
  float gap=9.;
  for(int i=0;i<13;i++){
   vec4 s=artCast[4+i];
   vec2 a=p-s.xy,b=s.zw-s.xy;
   float d=length(a-b*clamp(dot(a,b)/max(dot(b,b),1e-5),0.,1.))-artGirth[i];
   float near=max(melt-abs(gap-d),0.)/melt;
   gap=min(gap,d)-near*near*melt*.25;
  }
  gap+=soft*.25;
  artSun*=1.-.94*(1.-smoothstep(-soft,soft,gap))*smoothstep(-.7,-.4,away)*(1.-smoothstep(10.,30.,away));
 }
}
#endif
#endif
#ifdef ART_MATTER
varying vec4 vFacing;
flat varying float vMatter;
#endif
#ifdef ART_GROUND
varying vec3 vCliff;
#endif
`

// Runs once the surface normal is known and before any light is added.
const surface = /* glsl */ `
#ifdef STANDARD
vec3 artView=-vViewPosition;
vec3 artWorld=cameraPosition+(vec4(artView,0.)*viewMatrix).xyz;
vec3 artNormal=normalize((vec4(normal,0.)*viewMatrix).xyz);
float artFar=length(vViewPosition);
#ifdef USE_FOG
// Broad cloud shadows cross the land with the wind.
artSun=1.-.2*smoothstep(.5,.78,texture2D(artDetail,artWorld.xz*.0021-artMood.x*vec2(.004,.0016)).r);
#endif
#ifndef ART_RUNNER
if(artCast[0].w>0.)artShadow(artWorld);
#endif
#endif
#ifdef ART_MATTER
{
 vec2 p=vFacing.xy,halfSize=vFacing.zw;
 float kind=vMatter;
 bool boxed=halfSize.x>0.&&(kind<4.5||kind>5.5);
 if(boxed)artRim=0.;
 // World axes of this face, so patterns follow a turned plank or wall.
 vec3 dx=dFdx(artView),dy=dFdy(artView);
 vec2 du=dFdx(p),dv=dFdy(p);
 float det=du.x*dv.y-du.y*dv.x;
 float pixel=max(length(du),length(dv));
 vec3 along=vec3(0.),across=vec3(0.);
 if(boxed&&abs(det)>1e-12){
  along=normalize((dx*dv.y-dy*du.y)*sign(det));
  across=normalize((dy*du.x-dx*dv.x)*sign(det));
 }
 // Stains and weathering lie across the world, so no two copies of a wall match.
 vec3 facingUp=abs(artNormal);
 vec2 land=facingUp.y>.72?artWorld.xz:vec2(facingUp.x>facingUp.z?artWorld.z:artWorld.x,artWorld.y);
 if(!boxed&&(kind<4.5||kind>9.5))p=land;
 vec2 push=vec2(0.);
 float shade=1.;
 #ifdef ART_LEAVES
 if(kind>4.5&&kind<5.5){
  // Leaves. The outline breaks up where the canopy turns away from the eye.
  vec3 q=vFacing.xyz*.42,w=pow(abs(normalize(vFacing.xyz+artNormal*.001)),vec3(1.));
  w=pow(abs(artNormal),vec3(3.));w/=w.x+w.y+w.z;
  float leaf=texture2D(artDetail,q.zy).g*w.x+texture2D(artDetail,q.xz).g*w.y+texture2D(artDetail,q.xy).g*w.z;
  float near=1.-smoothstep(90.,260.,artFar);
  float facingEye=abs(dot(normal,normalize(vViewPosition)));
  if(facingEye<(.62-leaf)*.62*near)discard;
  float tone=mix(.5,leaf,near);
  shade=.6+.8*tone;
  diffuseColor.rgb*=mix(vec3(.72,.86,.94),vec3(1.12,1.1,.82),smoothstep(.2,.75,tone));
  normal=normalize(normal+(leaf-.45)*.55*near*normalize(vViewPosition));
  artRim=.8;
 }else
 #endif
 if(kind>5.5&&kind<6.5){
  float n=texture2D(artDetail,artWorld.xz*.34).r;
  float leaf=texture2D(artDetail,artWorld.xz*.9).g;
  shade=.74+.3*n+.22*leaf;
  if(artNormal.y<.4){diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.23,.14,.085),step(p.y,halfSize.y*.35-.1*n));}
  artRim=0.;
 }else if(kind>9.5){
  // Cut crystal, polished, with cloudy layers further in that slide
  // about as the eye moves, and colours that turn towards the edges.
  vec3 eye=normalize(vViewPosition);
  vec3 inward=(vec4(refract(-eye,normal,.68),0.)*viewMatrix).xyz;
  vec3 n=abs(artNormal),q=artWorld+inward*1.1;
  vec2 deep=n.y>.72?q.xz:vec2(n.x>n.z?q.z:q.x,q.y);
  float layers=texture2D(artDetail,deep*vec2(.12,.05)).r;
  float rim=pow(1.-saturate(dot(normal,eye)),2.5);
  vec3 turn=.5+.5*cos(6.283*(vec3(.02,.36,.68)+dot(eye,normal)*.7+layers*.35));
  diffuseColor.rgb*=.5+.62*layers;
  diffuseColor.rgb=mix(diffuseColor.rgb,turn,.08+.2*rim);
  // Bright bars slide across each face like light through a window.
  vec3 bounce=(vec4(reflect(-eye,normal),0.)*viewMatrix).xyz;
  float bars=smoothstep(.72,.8,sin(dot(bounce,vec3(5.1,8.3,4.3))+layers*.9));
  bars+=.5*smoothstep(.93,.97,sin(dot(bounce,vec3(5.1,8.3,4.3))+layers*.9+1.5));
  totalEmissiveRadiance+=diffuseColor.rgb*(.05+.26*layers*layers+.35*rim)+bars*(.12+.2*diffuseColor.rgb);
  roughnessFactor=.12;
  metalnessFactor=.5;
  artRim=1.;
 }else if(kind>7.5){
  // Thin leaves keep the light of their upper side from both directions.
  normal=normalize(vNormal);
  artRim=.3;
 }else if(kind>.5&&kind<1.5){
  // Timber. Grain follows the long side, and broad faces are laid in boards.
  bool flip=halfSize.x<halfSize.y;
  vec2 q=flip?p.yx:p.xy,s=flip?halfSize.yx:halfSize.xy;
  float seam=0.;
  float id=floor(dot(vFacing.zw,vec2(17.3,9.1)));
  if(boxed&&s.y>.42){
   float rows=max(1.,floor(s.y*2./.42));
   float r=(q.y+s.y)/(2.*s.y)*rows;
   id+=floor(r)*3.7;
   float edge=min(fract(r),1.-fract(r))*2.*s.y/rows;
   float show=1.-smoothstep(.035,.15,pixel);
   seam=(1.-smoothstep(.012,.03,edge))*show;
   push.y+=(1.-smoothstep(.0,.05,edge))*(fract(r)<.5?-1.:1.)*.5*show;
  }
  vec2 g=vec2(q.x*.16+id*.371,q.y*.62+id*.173);
  float grain=texture2D(artDetail,g).b;
  float broad=texture2D(artDetail,g*vec2(.4,.23)).r;
  shade=(.74+.42*grain)*(.86+.26*broad)*(.92+.16*fract(id*.618))*(1.-.6*seam);
  diffuseColor.rgb=mix(diffuseColor.rgb,diffuseColor.rgb*vec3(1.08,.95,.82),broad);
 }else if(kind>1.5&&kind<2.5){
  // Dressed stone on walls, chipped faces on anything small or natural.
  float show=1.-smoothstep(.05,.22,pixel);
  float chips=texture2D(artDetail,land*.31).a,soft=texture2D(artDetail,land*.085).r;
  shade=.8+.24*soft+.14*chips*show;
  if(boxed&&min(halfSize.x,halfSize.y)>.62){
   float rows=max(1.,floor(halfSize.y*2./.72+.5));
   float r=(p.y+halfSize.y)/(2.*halfSize.y)*rows;
   float shift=.5*mod(floor(r),2.);
   float c=p.x/1.34+shift+.17*sin(floor(r)*7.);
   vec2 cell=vec2(floor(c),floor(r));
   float tone=fract(sin(dot(cell,vec2(12.9,78.2)))*437.5);
   vec2 e=vec2(min(fract(c),1.-fract(c))*1.34,min(fract(r),1.-fract(r))*2.*halfSize.y/rows);
   float gap=1.-smoothstep(.015,.05,min(e.x,e.y)-.02*chips);
   shade*=mix(1.,.87+.24*tone,show)*(1.-.42*gap*show);
   push+=vec2(fract(c)<.5?-1.:1.,fract(r)<.5?-1.:1.)*vec2(1.-smoothstep(.0,.08,e.x),1.-smoothstep(.0,.08,e.y))*.5*show;
  }
 }else if(kind>2.5&&kind<3.5){
  // Limewash with faint patches, and brick showing where it has worn away.
  float soft=texture2D(artDetail,land*.07).r,fine=texture2D(artDetail,land*.33+.37).r;
  shade=.88+.12*soft+.08*fine;
  float show=1.-smoothstep(.03,.12,pixel);
  if(boxed&&facingUp.y<.4&&min(halfSize.x,halfSize.y)>1.4){
   float low=smoothstep(.4,-1.,p.y/halfSize.y);
   float worn=smoothstep(.76,.785,soft*.8+fine*.2+.07*low);
   float r=(p.y+halfSize.y)/.21,c=p.x/.52+.5*mod(floor(r),2.);
   vec2 e=vec2(min(fract(c),1.-fract(c))*.52,min(fract(r),1.-fract(r))*.21);
   float gap=1.-smoothstep(.01,.024,min(e.x,e.y));
   float tone=fract(sin(dot(vec2(floor(c),floor(r)),vec2(12.9,78.2)))*437.5);
   vec3 brick=mix(vec3(.42,.17,.1),vec3(.62,.29,.17),tone)*(1.-.35*gap);
   diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.5,.22,.14),brick,show),worn);
   shade*=1.-.18*low*low;
  }
 }else if(kind>3.5&&kind<4.5){
  // Curved clay tiles in overlapping rows.
  float r=p.y/.42,c=p.x/.34;
  float row=fract(r),bow=fract(c)-.5;
  float show=1.-smoothstep(.07,.24,pixel);
  float tone=fract(sin(dot(vec2(floor(c),floor(r)),vec2(12.9,78.2)))*437.5);
  shade=mix(.92,(.72+.34*smoothstep(0.,.3,row))*(1.06-.9*bow*bow)*(.86+.24*tone),show);
  push.x+=bow*1.5*show;
 }else if(kind>6.5){
  roughnessFactor=min(roughnessFactor,.45);
  shade=.95+.1*texture2D(artDetail,p*.3).b;
 }else{
  float soft=texture2D(artDetail,land*.13).r,grain=texture2D(artDetail,p*vec2(.21,.5)).b;
  shade=.9+.13*soft+.07*grain;
 }
 if(boxed){
  // Rounded, sun-bleached edges. They fade out before they would shimmer.
  vec2 e=halfSize-abs(p);
  float b=min(.085,.42*min(halfSize.x,halfSize.y));
  vec2 k=1.-smoothstep(vec2(0.),vec2(b),e);
  float show=1.-smoothstep(.6,2.,pixel/b);
  push+=sign(p)*k*show;
  shade*=1.+.16*max(k.x,k.y)*show;
  // Contact shade towards the foot of a wall.
  if(abs(artNormal.y)<.4)shade*=mix(.8,1.,smoothstep(-1.,-.1,p.y/halfSize.y));
  normal=normalize(normal+along*push.x+across*push.y);
 }
 diffuseColor.rgb*=shade;
}
#endif
#ifdef ART_GROUND
{
 artRim=0.;
 // Slopes and nearby turf each cost several reads, so both are skipped wherever
 // they would not show. Explicit gradients keep mipmaps right inside a branch.
 vec3 wx=dFdx(artWorld),wy=dFdy(artWorld);
 float macro=texture2D(artDetail,artWorld.xz*.011).r;
 float mid=texture2D(artDetail,artWorld.xz*.073).r;
 float near=1.-smoothstep(38.,150.,artFar);
 float middle=1.-smoothstep(160.,480.,artFar);
 float fray=texture2D(artDetail,artWorld.xz*.23).r;
 float steep=1.-smoothstep(.69,.79,artNormal.y+.16*(mid-.5)+.09*(fray-.5));
 float paved=0.;
 #ifdef ART_TRACK
 paved=artPaved;
 #endif
 // A made surface, such as brick, keeps its own colour however steep it is.
 #ifdef ART_MADE
 paved=max(paved,artMade);
 #endif
 vec3 base=diffuseColor.rgb;
 // Meadow: broad drifts of warm and cool, then brushy tufts close by.
 vec3 flatTone=base*mix(vec3(.86,.93,1.),vec3(1.12,1.05,.84),macro);
 flatTone*=.86+.28*mid*middle+.14*(1.-middle);
 float bump=0.;
 if(near>0.){
  float tuft=textureGrad(artDetail,artWorld.xz*.62,wx.xz*.62,wy.xz*.62).g;
  flatTone*=mix(1.,.93+.14*tuft,near*(1.-.75*paved));
  bump=tuft*.007*near*(1.-paved);
 }
 bool side=abs(artNormal.x)>abs(artNormal.z);
 // Cliffs: tilted beds, cracks and a paler crust on every ledge.
 if(steep>0.){
  vec2 wall=side?artWorld.zy:artWorld.xy,gx=side?wx.zy:wx.xy,gy=side?wy.zy:wy.xy;
  float warp=(mid-.5)*2.2;
  const vec2 bedScale=vec2(.012,.028),chipScale=vec2(.021,.013),fineScale=vec2(.047,.083);
  float beds=textureGrad(artDetail,vec2(wall.x,wall.y+warp)*bedScale,gx*bedScale,gy*bedScale).b;
  float chips=textureGrad(artDetail,wall*chipScale+warp*.013,gx*chipScale,gy*chipScale).a;
  float fine=textureGrad(artDetail,wall*fineScale+warp*.02,gx*fineScale,gy*fineScale).b;
  vec3 rock=vCliff;
  #ifdef ART_STRATA
  // Pale and dark beds laid through the rock, dipping a little across the land.
  float layer=sin(artWorld.y*.57+warp*.5+.35*sin(dot(artWorld.xz,vec2(.026,-.034))));
  float shown=.35+.65*middle;
  rock*=mix(vec3(1.),vec3(1.36,1.95,1.7),smoothstep(.52,.86,layer)*shown);
  rock*=mix(vec3(1.),vec3(.7,.62,.88),smoothstep(-.5,-.8,layer)*shown);
  #endif
  rock*=(.82+.26*beds)*(.92+.1*chips*middle+.1*fine*middle);
  rock=mix(rock,rock*vec3(1.16,1.04,.9),smoothstep(.55,.8,beds));
  flatTone=mix(flatTone,rock,steep*(1.-paved));
  bump+=(chips*.16+fine*.05+beds*.13)*steep*.5*(1.-smoothstep(70.,260.,artFar));
 }
 diffuseColor.rgb=flatTone;
 vec3 dx=dFdx(artView),dy=dFdy(artView);
 vec3 r1=cross(dy,normal),r2=cross(normal,dx);
 float det=dot(dx,r1);
 // The rock swaps direction where a face turns, which is a join and not a bump.
 float join=min(1.,fwidth(side?1.:0.));
 vec3 grad=sign(det)*(1.-join)*(dFdx(bump)*r1+dFdy(bump)*r2);
 normal=normalize(abs(det)*normal-grad*min(1.,60./artFar));
}
#endif
`

const lightModel = /* glsl */ `
#undef RE_Direct
#undef RE_IndirectDiffuse
#undef RE_IndirectSpecular
// Two soft steps over a gentle slope. Shapes read as painted, not faceted.
float artRamp(float d){
 return .5*smoothstep(-.02,.2,d)+.2*smoothstep(.42,.6,d)+.3*max(d,0.);
}
void RE_Direct_Art(const in IncidentLight light,const in vec3 position,const in vec3 n,const in vec3 v,const in vec3 cc,const in PhysicalMaterial m,inout ReflectedLight r){
 float d=dot(n,light.direction);
 r.directDiffuse+=artRamp(d)*artSun*light.color*RECIPROCAL_PI*mix(m.diffuseColor,m.diffuseContribution,.5);
 float gloss=1.-m.roughness;
 if(gloss>.02){
  float h=max(dot(n,normalize(light.direction+v)),0.);
  float power=mix(12.,240.,gloss*gloss);
  float spot=pow(h,power);
  spot=mix(spot,smoothstep(.35,.6,spot),.6);
  r.directSpecular+=spot*light.color*gloss*mix(vec3(.22),m.diffuseColor*.8+.1,m.metalness)*step(0.,d);
 }
}
void RE_IndirectDiffuse_Art(const in vec3 irradiance,const in vec3 position,const in vec3 n,const in vec3 v,const in vec3 cc,const in PhysicalMaterial m,inout ReflectedLight r){
 r.indirectDiffuse+=irradiance*RECIPROCAL_PI*m.diffuseColor;
 vec3 up=viewMatrix[1].xyz;
 #if NUM_HEMI_LIGHTS > 0
 float edge=pow(1.-saturate(dot(n,v)),3.5)*smoothstep(-.35,.55,dot(n,up));
 r.indirectSpecular+=artRim*edge*hemisphereLights[0].skyColor*(.1+.32*m.diffuseColor);
 #endif
 if(m.metalness>.05){
  float sky=dot(reflect(-v,n),up);
  r.indirectSpecular+=m.metalness*(m.diffuseColor*.75+.1)*(.1+.95*smoothstep(-.12,.12,sky)*(1.-.45*smoothstep(.2,.8,sky)));
 }
}
#define RE_Direct RE_Direct_Art
#define RE_IndirectDiffuse RE_IndirectDiffuse_Art
`

// A soft shoulder keeps bright paint from clipping to flat white or yellow.
const grade = /* glsl */ `
{
 vec3 c=gl_FragColor.rgb;
 // Richer colour, most of all where it was muted.
 float grey=dot(c,vec3(.2126,.7152,.0722)),rich=max(c.r,max(c.g,c.b))-min(c.r,min(c.g,c.b));
 c=max(mix(vec3(grey),c,1.17-.1*smoothstep(.1,.6,rich)),0.);
 vec3 hot=max(c-.72,0.);
 gl_FragColor.rgb=min(c,vec3(.72))+.33*(1.-exp(-hot/.33));
}
`

// Air thickens with distance and glows towards the sun.
const air = /* glsl */ `
#ifdef USE_FOG
 float artAir=vFogDepth,artThick=1.;
 #ifdef STANDARD
 {
  float ends=artWorld.y;
  // Water hides things by how much of it lies in the way, so there is no layer to
  // see: clear at the edge, richer with depth and thicker at a low angle.
  vec4 tarn=artSea[1];
  vec2 bowl=vec2(max(0.,max(tarn.x-artWorld.x,artWorld.x-tarn.y)),artWorld.z-tarn.z);
  float level=dot(bowl,bowl)<tarn.w*tarn.w?artSea[0].y:artSea[0].x;
  float under=level-artWorld.y;
  if(under>0.){
   float path=artFar*under/(under+max(0.,cameraPosition.y-level));
   vec3 clear=exp(-path*artSea[0].z*vec3(1.5,.85,.75));
   artAir*=1.-path/artFar;
   ends=level;
   float low=under+.2*path,sunk=level-cameraPosition.y;
   // From below, it darkens from the light overhead to the deep underfoot.
   if(sunk>0.)low=max(0.,5.+.5*sunk-8.*(artWorld.y-cameraPosition.y)/artFar);
   vec3 tone=mix(artSea[2].rgb,artSea[3].rgb,smoothstep(0.,4.,low));
   tone=mix(tone,artSea[4].rgb,1.-exp(-.2*max(0.,low-3.)));
   gl_FragColor.rgb=mix(tone,gl_FragColor.rgb,clear);
  }
  artThick=airBetween(1.,cameraPosition.y,ends);
 }
 #endif
 #ifdef FOG_EXP2
 #ifdef STANDARD
 if(artFog.w>0.)artAir*=artThick;
 else
 #endif
 artAir*=fogDensity;
 float fogFactor=1.-exp(-artAir*artAir);
 #else
 float fogFactor=smoothstep(fogNear,fogFar,artAir);
 #endif
 #ifdef ART_MATTER
 if(vMatter<-.5)fogFactor=0.;
 #endif
 vec3 airTone=fogColor;
 #if defined(STANDARD)&&NUM_DIR_LIGHTS>0
 float toSun=max(0.,dot(normalize(-vViewPosition),directionalLights[0].direction));
 airTone=mix(airTone,vec3(1.,.9,.74),.55*(1.-artMood.w)*toSun*toSun*toSun);
 // Shadows lose their depth first, as they do through real haze.
 float veil=.5*smoothstep(0.,.35,fogFactor);
 gl_FragColor.rgb=mix(gl_FragColor.rgb,max(gl_FragColor.rgb,airTone*.62),veil);
 #endif
 gl_FragColor.rgb=mix(gl_FragColor.rgb,airTone,fogFactor);
#endif
`

let ready = false
export let detail
export function paintWorld() {
  if (ready) return
  ready = true
  const { ShaderChunk, ShaderLib } = T
  detail = createDetail()
  // Standard materials take their uniforms from the physical entry.
  Object.assign(ShaderLib.physical.uniforms, {
    artDetail: { value: detail },
    artMood: { value: mood },
    artCast: { value: cast },
    artSea: { value: sea },
    artFog: { value: layer },
  })
  ShaderChunk.color_pars_vertex += vertexSetup
  ShaderChunk.begin_vertex += vertexMove
  ShaderChunk.color_pars_fragment += fragmentSetup
  ShaderChunk.normal_fragment_maps += surface
  ShaderChunk.lights_physical_pars_fragment += lightModel
  // Shadows ease away with distance instead of ending at the edge of their map.
  ShaderChunk.shadowmap_pars_fragment = ShaderChunk.shadowmap_pars_fragment.replaceAll(
    'return mix( 1.0, shadow, shadowIntensity );',
    `#ifdef STANDARD
 shadow=mix(shadow,1.,smoothstep(72.,100.,length(vViewPosition)));
 #endif
 return mix(1.,shadow,shadowIntensity);`,
  )
  ShaderChunk.tonemapping_fragment = grade
  ShaderChunk.fog_fragment = air
}

// Scenery painted by matter. Colours sit in the vertices.
export const sceneryMaterial = (options = {}, leaves = true) =>
  new T.MeshStandardMaterial({
    vertexColors: true,
    defines: { STANDARD: '', ART_MATTER: '', ...(leaves && { ART_LEAVES: '' }) },
    ...options,
  })
