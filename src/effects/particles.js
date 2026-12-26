import * as T from 'three'

// Every loose bit of dust, water, light and fire is one camera-facing square
// whose shape is drawn in the shader. A pool draws all of its kinds in one call.
export const kinds = {
  puff: 0,
  glint: 1,
  drop: 2,
  streak: 3,
  leaf: 4,
  ring: 5,
  flame: 6,
  dot: 7,
  glow: 8,
}

const vertexShader = `attribute vec4 spot,look,form;
attribute vec3 way;
varying vec2 c;
varying vec4 ink;
varying vec2 age;
flat varying int kind;
void main(){
 c=position.xy;
 ink=look;
 age=form.yz;
 kind=int(form.x+.5);
 vec3 at=spot.xyz;
 float size=spot.w;
 if(kind==5){
  // Rings lie on the surface, stretched along a heading.
  float s=sin(way.y),k=cos(way.y);
  vec2 q=c*size*vec2(1.,way.x);
  at+=vec3(q.x*k+q.y*s,0.,q.y*k-q.x*s);
 }
 vec4 p=modelViewMatrix*vec4(at,1.);
 if(kind==2||kind==3||kind==6){
  vec2 d=(modelViewMatrix*vec4(way,0.)).xy;
  float l=length(d);
  vec2 up=l>1e-4?d/l:vec2(0.,1.);
  p.xy+=up*c.y*(l+size)+vec2(up.y,-up.x)*c.x*size;
 }else if(kind!=5){
  float s=sin(form.z),k=cos(form.z);
  p.xy+=mat2(k,s,-s,k)*c*size;
 }
 gl_Position=projectionMatrix*p;
}`

const fragmentShader = `varying vec2 c;
varying vec4 ink;
varying vec2 age;
flat varying int kind;
float hash(vec2 p){p=fract(p*vec2(.1031,.103));p+=dot(p,p.yx+33.33);return fract((p.x+p.y)*p.x);}
float noise(vec2 p){
 vec2 i=floor(p),u=fract(p);u=u*u*(3.-2.*u);
 return mix(mix(hash(i),hash(i+vec2(1.,0.)),u.x),mix(hash(i+vec2(0.,1.)),hash(i+1.),u.x),u.y);
}
void main(){
 float d=length(c),wear=age.x,a=0.,add=0.;
 vec3 tint=ink.rgb;
 vec2 o=vec2(age.y*7.3+40.,age.y*3.1+20.);
 if(kind==0){
  // A lumpy puff lit from above that is eaten away as it ages.
  float n=.65*noise(c*2.1+o)+.35*noise(c*4.6+o);
  float body=.72+.62*(n-.5)-d-wear*(.55+.5*(1.-n));
  a=smoothstep(0.,.07,body)*smoothstep(1.,.9,d);
  float s=sin(age.y),k=cos(age.y);
  float lit=mat2(k,s,-s,k)[0].y*c.x+k*c.y+.9*(n-.5);
  tint=mix(tint*vec3(.68,.7,.8),tint,smoothstep(-.2,-.08,lit));
  tint=mix(tint,min(tint*1.2+.1,vec3(1.)),smoothstep(.3,.4,lit));
 }else if(kind==1){
  float s=pow(abs(c.x),.58)+pow(abs(c.y),.58);
  a=smoothstep(1.,.86,s);
  tint=mix(tint,vec3(1.),smoothstep(.72,.5,s));
  add=.4;
 }else if(kind==2){
  float w=.92*sqrt(max(0.,1.-c.y*c.y))*mix(.12,1.,smoothstep(-1.,.55,c.y))-abs(c.x);
  a=smoothstep(0.,.14,w);
  tint=mix(tint*vec3(.55,.8,.9),tint,smoothstep(.12,.3,w));
  tint=mix(tint,vec3(1.),smoothstep(.34,.22,length((c-vec2(-.24,.34))*vec2(1.,.8))));
 }else if(kind==3){
  float w=pow(max(0.,1.-abs(c.y)),.7)*smoothstep(-1.,.5,c.y)-abs(c.x);
  a=smoothstep(0.,.2,w);
  tint=mix(tint,vec3(1.),smoothstep(.3,.62,w));
  add=.4;
 }else if(kind==4){
  // One petal, turning edge on as it tumbles.
  float side=c.x/max(.16,abs(cos(wear)));
  float w=.56*(1.-c.y*c.y)*(1.+.3*c.y)-abs(side);
  a=smoothstep(0.,.1,w);
  tint*=side>0.?1.:.8;
  tint*=1.-.25*smoothstep(.06,.02,abs(side))*step(-.8,c.y);
 }else if(kind==5){
  float n=.6*noise(c*3.2+o)+.4*noise(c*7.+o);
  float w=mix(.2,.035,wear);
  float band=1.-abs(d-.86+.05*(n-.5))/w;
  a=smoothstep(0.,.3,band+(n-.5)*1.1-wear*.65)*smoothstep(1.,.97,d);
 }else if(kind==6){
  // A lick of flame: a ragged tongue that splits as it rises and burns out.
  float y=c.y*.5+.5;
  float n=.6*noise(vec2(c.x*2.,c.y*1.6-wear*3.5)+o)+.4*noise(vec2(c.x*4.6,c.y*3.2-wear*6.)+o);
  float w=.78*sqrt(y)*pow(1.-y,.75)*1.6-abs(c.x+.7*(n-.5)*y)+1.15*(n-.5)*(.25+y);
  w=min(w,3.*(1.-y))-wear*.4;
  a=smoothstep(0.,.07,w)*smoothstep(1.,.86,abs(c.x))*smoothstep(0.,.1,y);
  float heat=w+.22*(1.-y);
  tint=mix(tint*vec3(.95,.42,.25),tint,smoothstep(.2,.27,heat));
  tint=mix(tint,min(tint*vec3(1.05,1.5,1.6),vec3(1.,.93,.5)),smoothstep(.46,.54,heat));
  tint=mix(tint,vec3(1.,.97,.8),smoothstep(.72,.8,heat));
  add=.12;
 }else if(kind==7){
  a=smoothstep(1.,.86,d);
  tint*=mix(.66,1.,smoothstep(-.42,-.3,c.y-.35*c.x-d*.3));
  tint=mix(tint,vec3(1.),.85*smoothstep(.3,.18,length(c-vec2(-.3,.36))));
 }else{
  a=pow(max(0.,1.-d),1.7);
  add=.7;
 }
 a*=ink.a;
 if(a<.004)discard;
 gl_FragColor=vec4(tint,1.);
 #include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.-add));
}`

let material
const square = new T.PlaneGeometry(2, 2)

export function particlePool(parent, limit, order = 2) {
  material ??= new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    forceSinglePass: true,
    // Colours arrive already multiplied, so glows and solid shapes share a draw.
    blending: T.CustomBlending,
    blendSrc: T.OneFactor,
    blendDst: T.OneMinusSrcAlphaFactor,
  })
  const shape = new T.InstancedBufferGeometry()
  shape.setIndex(square.index)
  shape.setAttribute('position', square.attributes.position)
  const list = (name, size) => {
    const values = new T.InstancedBufferAttribute(new Float32Array(limit * size), size)
    values.setUsage(T.DynamicDrawUsage)
    shape.setAttribute(name, values)
    return values
  }
  const spot = list('spot', 4),
    look = list('look', 4),
    form = list('form', 3),
    way = list('way', 3)
  const all = [spot, look, form, way]
  const mesh = new T.Mesh(shape, material)
  mesh.frustumCulled = false
  mesh.visible = false
  mesh.renderOrder = order
  parent.add(mesh)
  const colour = new T.Color()
  let n = 0
  return {
    mesh,
    get count() {
      return n
    },
    begin() {
      n = 0
    },
    // `wear` runs from 0 to 1 as a particle ages. `turn` rotates it and picks its
    // own noise. Drops, streaks and flames stretch along (wx, wy, wz) in metres.
    // For a ring, wx is its stretch and wy its heading.
    put(kind, x, y, z, size, tint, alpha = 1, wear = 0, turn = 0, wx = 0, wy = 0, wz = 0) {
      if (n >= limit || size <= 0 || alpha <= 0) return
      spot.setXYZW(n, x, y, z, size)
      if (tint.isColor) colour.copy(tint)
      else colour.set(tint)
      look.setXYZW(n, colour.r, colour.g, colour.b, alpha)
      form.setXYZ(n, kind, wear, turn)
      way.setXYZ(n++, wx, wy, wz)
    },
    end() {
      mesh.visible = n > 0
      shape.instanceCount = n
      if (!n) return
      for (const values of all) {
        values.clearUpdateRanges()
        values.addUpdateRange(0, n * values.itemSize)
        values.needsUpdate = true
      }
    },
  }
}
