import * as T from 'three'
import { matter } from '../../core/art.js'
import { effectCode, effects, patterns, surfaces } from './surfaces.js'

// One shader draws every surface pattern. Each vertex carries a finish: its
// place on the face in metres, then which effect and pattern to draw. Effects
// count in hundreds, patterns in ones, and the shine is the fraction. A piece
// without one, such as the ground, uses its own position.
const is = (name) => 'id==' + patterns.indexOf(name)
const pattern = `
float fHash(vec2 p){p=fract(p*vec2(.1031,.1137));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x*7.31);}
float fNoise(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);
 return mix(mix(fHash(i),fHash(i+vec2(1.,0.)),f.x),mix(fHash(i+vec2(0.,1.)),fHash(i+1.),f.x),f.y);}
// Distance to the nearest point, the gap to the next one, and its own number.
vec3 fCells(vec2 p,float jitter){vec2 i=floor(p);float a=9.,b=9.,n=0.;
 for(int y=-1;y<=1;y++)for(int x=-1;x<=1;x++){vec2 c=i+vec2(float(x),float(y));float h=fHash(c);
  float r=length(c+.5+jitter*(vec2(h,fHash(c+17.))-.5)-p);
  if(r<a){b=a;a=r;n=h;}else if(r<b)b=r;}
 return vec3(a,b-a,n);}
// Dark lines round a box, given the place inside it and its size in metres.
float fEdge(vec2 f,vec2 size,float w,float px){vec2 d=min(f,1.-f)*size;return 1.-smoothstep(w,w+max(px,.012),min(d.x,d.y));}
float finishShade(int id,vec2 p,float px){
 float broad=.96+.08*fNoise(p*.21);
 if(${is('blades')}){
  vec2 q=vec2(p.x*2.6+.7*fNoise(p*.6),p.y*1.3),c=floor(q),f=fract(q);
  float h=fHash(c),tuft=step(.66,h)*smoothstep(.34,.12,abs(f.x-.5+(f.y-.5)*(h-.8)*1.6))*smoothstep(0.,.25,f.y)*smoothstep(1.,.6,f.y);
  return broad*(1.+tuft*(h>.83?.13:-.1));}
 if(${is('ripples')}){
  float wave=sin(p.y*4.2+2.4*fNoise(p*.32)+1.2*sin(p.x*.5));
  return broad*(.985+.05*smoothstep(-.2,1.,wave));}
 if(${is('layers')}){
  float y=p.y*1.15+.55*fNoise(vec2(p.x*.16,p.y*.2)),n=fHash(vec2(floor(y),3.));
  return broad*(.88+.2*n)*(1.-.16*smoothstep(.09,.0,fract(y)));}
 if(${is('cracks')}){
  vec3 c=fCells(p*.42+.35*fNoise(p*.9),.85);
  return broad*(.94+.11*c.z)*(1.-.2*(1.-smoothstep(.025,.025+max(px,.03),c.y)));}
 if(${is('specks')}){
  vec3 c=fCells(p*1.7,.9);
  return broad*(1.+(c.z-.5)*.24*(1.-smoothstep(.1+.14*c.z,.16+.16*c.z,c.x)));}
 if(${is('pebbles')}){
  vec3 c=fCells(p*2.3,.75);
  return (.85+.26*c.z)*(1.-.26*(1.-smoothstep(.04,.16,c.y)));}
 if(${is('cobbles')}){
  vec3 c=fCells(p*vec2(1.15,1.35),.42);
  return (.9+.17*c.z)*(1.-.3*(1.-smoothstep(.05,.14,c.y)));}
 if(${is('bricks')}){
  vec2 s=vec2(.95,.4),q=p/s;q.x+=.5*mod(floor(q.y),2.);
  return mix(.88+.22*fHash(floor(q)),1.32,.55*fEdge(fract(q),s,.022,px));}
 if(${is('tiles')}){
  vec2 q=p/1.25;float n=mod(floor(q.x)+floor(q.y),2.);
  return (.93+.09*n+.04*fHash(floor(q)))*(1.-.24*fEdge(fract(q),vec2(1.25),.028,px));}
 if(${is('planks')}){
  float board=floor(p.x/.55),h=fHash(vec2(board,5.));vec2 s=vec2(.55,3.6),q=vec2(p.x/.55,p.y/3.6+h);
  float grain=fNoise(vec2(p.x*11.,p.y*.7+h*40.));
  return (.86+.2*fHash(floor(q)))*(.95+.1*grain)*(1.-.36*fEdge(fract(q),s,.018,px));}
 if(${is('panels')}){
  vec2 q=p/2.5,f=fract(q)*2.5;float hole=1.-smoothstep(.05,.08,length(min(f,2.5-f)-.42));
  return broad*(.97+.05*fHash(floor(q)))*(1.-.18*fEdge(fract(q),vec2(2.5),.022,px))*(1.-.2*hole);}
 if(${is('plates')}){
  vec2 q=p/1.6,f=fract(q)*1.6;float rivet=1.-smoothstep(.04,.065,length(min(f,1.6-f)-.17));
  vec2 t=fract(vec2(p.x+p.y,p.x-p.y)*1.9)-.5;float tread=(1.-smoothstep(.05,.1,abs(t.x)))*step(abs(t.y),.3);
  return (.95+.08*fHash(floor(q)))*(1.-.32*fEdge(fract(q),vec2(1.6),.02,px))*(1.+.2*rivet+.09*tread);}
 if(${is('facets')}){
  vec3 c=fCells(p*.8,.95);
  return .84+.36*c.z+.16*(1.-smoothstep(.02,.06,c.y));}
 return 1.;}
`
// Patterns are finer than a pixel in the distance, so they fade out before then.
const shade = `
 float finishPx=max(length(dFdx(finishAt.xy)),length(dFdy(finishAt.xy)));
 int finishId=int(floor(mod(finishAt.z+.02,100.)));
 int finishFx=int(floor((finishAt.z+.02)/100.));
 float artMade=finishId>0?1.:0.;
 if(finishId>0)diffuseColor.rgb*=mix(1.,finishShade(finishId,finishAt.xy,finishPx),1.-smoothstep(.12,.55,finishPx));
`
// There is no scene for shiny things to reflect, so give them a plain sky and
// ground. Runs after the lights, which still do most of the work.
const fx = (name) => 'finishFx==' + Object.keys(effects).indexOf(name)
const roughness = `
 roughnessFactor*=1.-.8*fract(finishAt.z+.02);
 if(${fx('matte')})roughnessFactor=1.;
 if(${fx('satin')})roughnessFactor=.5;
 if(${fx('gloss')}||${fx('glass')})roughnessFactor=.12;
 if(${fx('metallic')}||${fx('pearl')})roughnessFactor=.28;
`
const effect = `
 if(finishFx>1){
  vec3 eye=normalize(vViewPosition),face=normalize(normal);
  vec3 to=inverseTransformDirection(reflect(-eye,face),viewMatrix);
  float rim=pow(1.-clamp(dot(face,eye),0.,1.),3.);
  vec3 sky=mix(vec3(.2,.22,.25),vec3(.85,.93,1.),smoothstep(-.12,.12,to.y));
  sky=mix(sky,vec3(.2,.5,.95),smoothstep(.15,.9,to.y));
  if(${fx('satin')})outgoingLight+=sky*(.03+.16*rim);
  if(${fx('gloss')})outgoingLight+=sky*(.1+.6*rim);
  if(${fx('metallic')})outgoingLight=outgoingLight*.42+diffuseColor.rgb*sky*.95+sky*.35*rim;
  if(${fx('glow')})outgoingLight=diffuseColor.rgb*1.12+outgoingLight*.22;
  if(${fx('pearl')}){
   vec3 hue=.5+.5*cos(6.283*(rim*1.1+to.y*.35+vec3(0.,.33,.67)));
   outgoingLight=outgoingLight*.68+hue*.3+sky*.35*rim;}
  if(${fx('sparkle')}){
   vec2 q=floor(finishAt.xy*17.);float n=fHash(q);
   float flash=smoothstep(.93,1.,sin(n*40.+dot(eye,vec3(9.,13.,7.))*2.)*.5+.5)*step(.72,fHash(q+31.));
   float near=1.-smoothstep(.03,.12,finishPx);
   outgoingLight+=vec3(.75)*flash*near+sky*.12*rim;}
  if(${fx('glass')}){
   outgoingLight=outgoingLight*.5+diffuseColor.rgb*.22+sky*(.12+.7*rim);
   diffuseColor.a*=clamp(.34+.6*rim,0.,1.);}
 }
`
// A piece without the attribute, such as the ground or a plant, takes one
// surface and effect for the whole of it.
export function finish(material, whole = {}) {
  if (material.defines?.ART_GROUND !== undefined) material.defines.ART_MADE = ''
  const compile = material.onBeforeCompile,
    key = material.customProgramCacheKey(),
    surface = surfaces[whole.surface],
    uniform = { value: surface ? groundCode(surface, whole.effect) : effectCode(whole.effect) }
  material.customProgramCacheKey = () => key + '-finish'
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer)
    shader.uniforms.groundFinish = uniform
    shader.vertexShader =
      'attribute vec3 finish; uniform float groundFinish; varying vec3 finishAt;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n finishAt=finish.z==0.?vec3(position.xz,groundFinish):vec3(finish.xy,max(finish.z,0.));',
      )
    shader.fragmentShader =
      'varying vec3 finishAt;\n' +
      pattern +
      shader.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + shade)
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\n' + roughness,
        )
        .replace('#include <opaque_fragment>', effect + '#include <opaque_fragment>')
  }
  return material
}
// Glass is the one effect that lets you see what is behind it.
export function clear(material, on) {
  material.transparent = on
  return material
}
// The game's own shading already draws timber, stone and turf on a flat face,
// and some of them on any face.
const drawn = ({ covers }, boxed) => covers === 'always' || (covers === 'faces' && boxed)
export const code = (surface, effect, boxed) =>
  effectCode(effect) +
  (drawn(surface, boxed) ? 0 : patterns.indexOf(surface.pattern)) +
  surface.shine * 0.9
// The ground has its own turf, sand and rock, so only made surfaces add a pattern.
export const groundCode = (surface, effect) =>
  effectCode(effect) +
  (surface.natural ? 0 : patterns.indexOf(surface.pattern)) +
  surface.shine * 0.9
// Nothing at all stands for whatever the ground has, so a plain finish needs a mark.
export const landCode = (surface, effect) => groundCode(surface, effect) || -1
// The ground only draws its own surfaces from above, and has bare rock below.
export const underCode = (surface) => patterns.indexOf(surface.pattern) + surface.shine * 0.9
// White stands for no colour of its own, as it leaves every material as it is.
export const PLAIN = '#ffffff'
export const own = (color) => (color && color !== PLAIN ? color : null)

const A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3(),
  N = new T.Vector3(),
  edge = new T.Vector3(),
  tone = new T.Color(),
  C2 = new T.Color()
export const STEEP = 0.72
// Lay a face's points out flat, from the side it mostly faces. Boards run along
// the longer way on top, and level on the sides.
export function flatten(normal, { x, y, z }, boards, across) {
  if (normal.y > STEEP || normal.y < -STEEP) return boards && across ? [z, x] : [x, z]
  const along = Math.abs(normal.x) > Math.abs(normal.z) ? z : x
  return boards ? [y, along] : [along, y]
}
// How light a point is, so a new colour can keep the light and dark parts of the old one.
const brightness = (color, i) => color.getX(i) * 0.3 + color.getY(i) * 0.6 + color.getZ(i) * 0.1
const shareOf = (bright, usual) => T.MathUtils.clamp(bright / (usual || 1), 0.72, 1.18)

// Give each part of a piece its own material. `parts` says which part a point belongs to,
// and which parts keep a colour that was chosen for them.
export function coatParts(
  source,
  { w, d, materials, color: chosen, sideColor, effect },
  { keysOf, dyed },
) {
  // A surface is laid out one face at a time, so its faces can't share points.
  const geometry = source.index ? source.toNonIndexed() : source,
    { attributes } = geometry,
    { position, color, facing, matter: kinds } = attributes,
    { count } = position,
    keyAt = keysOf(attributes),
    wash = own(chosen),
    walls = own(sideColor) ?? wash,
    plain = effectCode(effect),
    laid = new Float32Array(count * 3),
    usual = {}
  geometry.setAttribute('finish', new T.BufferAttribute(laid, 3))
  for (let i = 0; i < count; i++) {
    const sum = (usual[keyAt(i)] ??= [0, 0])
    sum[0] += brightness(color, i)
    sum[1]++
  }
  for (let i = 0; i < count; i += 3) {
    const key = keyAt(i),
      surface = surfaces[materials[key]]
    A.fromBufferAttribute(position, i)
    B.fromBufferAttribute(position, i + 1)
    C.fromBufferAttribute(position, i + 2)
    N.copy(B).sub(A).cross(edge.copy(C).sub(A)).normalize()
    const paint = N.y > STEEP ? wash : walls,
      // Leaves keep their place in the plant there instead.
      boxed = kinds.getX(i) !== matter.leaf && facing.getZ(i) > 0,
      share = shareOf(brightness(color, i), usual[key][0] / usual[key][1])
    let k = i
    for (const v of [A, B, C]) {
      laid[k * 3 + 2] = plain
      if (surface) {
        const at = flatten(
          N,
          { x: v.x + w / 2, y: v.y, z: v.z + d / 2 },
          surface.pattern === 'planks',
          w > d,
        )
        laid[k * 3] = at[0]
        laid[k * 3 + 1] = at[1]
        laid[k * 3 + 2] = code(surface, effect, boxed)
        kinds.setX(k, matter[surface.matter])
        if (!boxed) facing.setXYZW(k, 0, 0, 0, 0)
      }
      if (surface && !dyed?.has(key)) tone.set(surface.color).multiplyScalar(share)
      else tone.fromBufferAttribute(color, k)
      if (paint) tone.multiply(C2.set(paint))
      color.setXYZ(k, tone.r, tone.g, tone.b)
      k++
    }
  }
  return geometry
}
// Give a piece one material, colours and an effect. Without a material it keeps
// its own colours, washed with any you choose. Hands back the model to use.
export function coat(source, { w, d, material, sides, color: chosen, sideColor, effect }, tinted) {
  const top = surfaces[material],
    side = top && (surfaces[sides] ?? surfaces[top.sides] ?? top),
    wash = tinted ? null : own(chosen),
    walls = own(sideColor),
    plain = effectCode(effect)
  if (!top && !wash && !walls && !plain) return source
  // A surface is laid out one face at a time, so its faces can't share points.
  const geometry = top && source.index ? source.toNonIndexed() : source,
    { position, normal, color, facing, matter: kinds } = geometry.attributes,
    { count } = position,
    laid = new Float32Array(count * 3)
  geometry.setAttribute('finish', new T.BufferAttribute(laid, 3))
  if (!top) {
    for (let i = 0; i < count; i++) {
      laid[i * 3 + 2] = plain
      const paint = normal.getY(i) > STEEP ? wash : (walls ?? wash)
      if (!paint) continue
      tone.set(paint)
      if (!tinted) tone.multiply(C2.fromBufferAttribute(color, i))
      color.setXYZ(i, tone.r, tone.g, tone.b)
    }
    return geometry
  }
  let usual = 0
  for (let i = 0; i < count; i++) usual += brightness(color, i) / count
  for (let i = 0; i < count; i += 3) {
    A.fromBufferAttribute(position, i)
    B.fromBufferAttribute(position, i + 1)
    C.fromBufferAttribute(position, i + 2)
    N.copy(B).sub(A).cross(edge.copy(C).sub(A)).normalize()
    const upper = N.y > STEEP,
      kind = upper ? top : side,
      boxed = facing.getZ(i) > 0,
      share = tinted ? 1 : shareOf(brightness(color, i), usual),
      paint = upper ? wash : (walls ?? (side === top ? wash : null)),
      kept = tinted && (upper || (kind === top && !walls))
    let k = i
    for (const v of [A, B, C]) {
      // Measured from one corner, so pulling the far face adds to the pattern.
      v.x += w / 2
      v.z += d / 2
      const [u, t] = flatten(N, v, kind.pattern === 'planks', w > d)
      laid[k * 3] = u
      laid[k * 3 + 1] = t
      laid[k * 3 + 2] = code(kind, effect, boxed)
      kinds.setX(k, matter[kind.matter])
      if (kinds.getX(k) !== matter.leaf && !boxed) facing.setXYZW(k, 0, 0, 0, 0)
      if (!kept) {
        tone.set(paint ?? kind.color).multiplyScalar(share)
        color.setXYZ(k, tone.r, tone.g, tone.b)
      }
      k++
    }
  }
  return geometry
}
