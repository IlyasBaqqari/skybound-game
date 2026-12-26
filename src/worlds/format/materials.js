import * as T from 'three'
import { patterns, surfaces } from './surfaces.js'

// One shader draws every surface pattern. Each vertex carries a finish: its
// place on the face in metres, then which pattern to draw, with the shine in the
// fraction. A piece without one, such as the ground mesh, uses its own position.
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
 int finishId=int(floor(finishAt.z+.02));
 if(finishId>0)diffuseColor.rgb*=mix(1.,finishShade(finishId,finishAt.xy,finishPx),1.-smoothstep(.12,.55,finishPx));
`
export function finish(material, ground = null) {
  const compile = material.onBeforeCompile,
    key = material.customProgramCacheKey(),
    uniform = { value: ground ? code(surfaces[ground]) : 0 }
  material.customProgramCacheKey = () => key + '-finish'
  material.onBeforeCompile = (shader, renderer) => {
    compile.call(material, shader, renderer)
    shader.uniforms.groundFinish = uniform
    shader.vertexShader =
      'attribute vec3 finish; uniform float groundFinish; varying vec3 finishAt;\n' +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        '#include <begin_vertex>\n finishAt=finish.z>.5?finish:vec3(position.xz,groundFinish);',
      )
    shader.fragmentShader =
      'varying vec3 finishAt;\n' +
      pattern +
      shader.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\n' + shade)
        .replace(
          '#include <roughnessmap_fragment>',
          '#include <roughnessmap_fragment>\n roughnessFactor*=1.-.8*fract(finishAt.z+.02);',
        )
  }
  return material
}
export const code = (surface) => patterns.indexOf(surface.pattern) + surface.shine * 0.9

const A = new T.Vector3(),
  B = new T.Vector3(),
  C = new T.Vector3(),
  N = new T.Vector3(),
  tone = new T.Color()
export const STEEP = 0.72
// Lay a face's points out flat, from the side it mostly faces. Boards run along
// the longer way on top, and level on the sides.
export function flatten(normal, { x, y, z }, boards, across) {
  if (normal.y > STEEP || normal.y < -STEEP) return boards && across ? [z, x] : [x, z]
  const along = Math.abs(normal.x) > Math.abs(normal.z) ? z : x
  return boards ? [y, along] : [along, y]
}
// Give a platform its material. Without one it keeps its own colours.
export function coat(geometry, { w, d, material }, tinted) {
  const { position, color } = geometry.attributes,
    laid = new Float32Array(position.count * 3),
    top = surfaces[material]
  geometry.setAttribute('finish', new T.BufferAttribute(laid, 3))
  if (!top) return
  const side = surfaces[top.sides] ?? top
  // Keep the light and dark parts of the original, so its shape still reads.
  const bright = (i) => color.getX(i) * 0.3 + color.getY(i) * 0.6 + color.getZ(i) * 0.1
  let usual = 0
  for (let i = 0; i < position.count; i++) usual += bright(i) / position.count
  for (let i = 0; i < position.count; i += 3) {
    A.fromBufferAttribute(position, i)
    B.fromBufferAttribute(position, i + 1)
    C.fromBufferAttribute(position, i + 2)
    N.copy(B).sub(A).cross(C.clone().sub(A)).normalize()
    const kind = N.y > STEEP ? top : side,
      share = tinted ? 1 : T.MathUtils.clamp(bright(i) / (usual || 1), 0.72, 1.18)
    for (const [k, v] of [A, B, C].entries()) {
      // Measured from one corner, so pulling the far face adds to the pattern.
      v.x += w / 2
      v.z += d / 2
      const [u, t] = flatten(N, v, kind.pattern === 'planks', w > d)
      laid.set([u, t, code(kind)], (i + k) * 3)
      if (tinted && kind === top) continue
      tone.set(kind.color).multiplyScalar(share)
      color.setXYZ(i + k, tone.r, tone.g, tone.b)
    }
  }
}
