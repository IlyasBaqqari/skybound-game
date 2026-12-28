import * as T from 'three'
import { sunWay } from '../core/climate.js'
import { firstPersonLens, lensFade, lit } from './energy.js'

// Every loose bit of dust, water, light and fire is one camera-facing square
// whose shape is drawn in the shader. A pool draws all of its kinds in one call.
export const kinds = {
  puff: 0,
  glint: 1,
  drop: 2,
  streak: 3,
  // A thin wave of light running outwards. Rings are foam; waves are energy.
  wave: 4,
  ring: 5,
  flame: 6,
  // Light thrown on the ground.
  pool: 7,
  glow: 8,
  // Ripples running out over water.
  ripple: 9,
  // A spark and a wave that keep their colour in full sun, where light would wash out.
  spark: 10,
  pulse: 11,
  // The wake of a Super Run: broken foam lying on the surface, and fine spray in the air.
  froth: 12,
  spray: 13,
}

const vertexShader = `${lensFade}
attribute vec4 spot,look,form;
attribute vec3 way;
varying vec2 c;
varying vec4 ink;
varying vec2 age;
flat varying int kind;
uniform vec3 sunWay;
varying vec3 sun;
varying float span;
void main(){
 span=spot.w;
 sun=mat3(viewMatrix)*sunWay;
 c=position.xy;
 ink=look;
 age=form.yz;
 kind=int(form.x+.5);
 vec3 at=spot.xyz;
 float size=spot.w;
 if(kind==4||kind==5||kind==7||kind==9||kind==11||kind==12){
  // These lie on the surface, stretched along a heading.
  float s=sin(way.y),k=cos(way.y);
  vec2 q=c*size*vec2(1.,way.x);
  at+=vec3(q.x*k+q.y*s,q.y*way.z,q.y*k-q.x*s);
 }
 vec4 p=modelViewMatrix*vec4(at,1.);
 ink.a*=clearOfLens(length(p.xyz));
 // Light on the ground is brought a little nearer, so a slope doesn't cut it in half.
 if(kind==7)p.xyz*=1.-min(.3,.14*size/length(p.xyz));
 if(kind==2||kind==3||kind==6||kind==10||kind==13){
  vec2 d=(modelViewMatrix*vec4(way,0.)).xy;
  float l=length(d);
  vec2 up=l>1e-4?d/l:vec2(0.,1.);
  p.xy+=up*c.y*(l+size)+vec2(up.y,-up.x)*c.x*size;
 }else if(kind!=4&&kind!=5&&kind!=7&&kind!=9&&kind!=11&&kind!=12){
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
varying vec3 sun;
varying float span;
// Thin threads round open bubbles.
float lace(vec2 p){return 1.-abs(2.*noise(p+.7*noise(p*1.7+9.))-1.);}
void main(){
 float d=length(c),wear=age.x,a=0.,add=0.;
 vec3 tint=ink.rgb;
 vec2 o=vec2(age.y*7.3+40.,age.y*3.1+20.);
 if(kind==0){
  // A round, lumpy cloud lit by the sun that thins out as it ages.
  float n=.6*noise(c*1.9+o)+.4*noise(c*4.3+o);
  float n2=.6*noise(c*1.9+o+.16)+.4*noise(c*4.3+o+.3);
  float body=.76+.6*(n-.5)-d-wear*(.5+.5*(1.-n));
  a=smoothstep(0.,.24,body)*smoothstep(1.,.8,d);
  float s=sin(age.y),k=cos(age.y);
  vec3 up=normalize(vec3(mat2(k,s,-s,k)*c+(n-n2)*2.6,sqrt(max(.05,1.-d*d))));
  float lit=dot(up,normalize(sun))*.5+.5;
  tint*=mix(vec3(.5,.54,.7),vec3(1.12,1.08,1.),smoothstep(.2,.85,lit));
 }else if(kind==1){
  // A spark: a hot point with a soft glow and a faint cross of light.
  float flare=max(exp(-abs(c.x)*26.)*exp(-abs(c.y)*4.5),exp(-abs(c.y)*26.)*exp(-abs(c.x)*4.5));
  float hot=exp(-d*d*42.);
  a=min(1.,hot+flare*.85+.5*pow(max(0.,1.-d),3.))*smoothstep(1.,.75,d);
  tint=mix(tint,vec3(1.),min(1.,hot*1.2+flare*.7));
  add=.65;
 }else if(kind==2){
  // Clear water: a bright skin, a dark middle and a point of sunlight.
  float w=.92*sqrt(max(0.,1.-c.y*c.y))*mix(.12,1.,smoothstep(-1.,.55,c.y))-abs(c.x);
  a=smoothstep(0.,.12,w)*mix(1.,.6,smoothstep(.1,.45,w));
  tint=mix(vec3(1.),tint*vec3(.5,.82,.95),smoothstep(.02,.34,w));
  tint=mix(tint,vec3(1.),smoothstep(.34,.12,length((c-vec2(-.22,.34))*vec2(1.,.8))));
 }else if(kind==3){
  // A shooting spark, brightest at its head.
  float along=smoothstep(-1.,.7,c.y)*smoothstep(1.,.8,c.y);
  float hot=exp(-c.x*c.x*46.)*along;
  a=min(1.,hot+.45*pow(max(0.,1.-abs(c.x)),2.6)*along);
  tint=mix(tint,vec3(1.),hot*along);
  add=.6;
 }else if(kind==10){
  // Rounded at the head, drawn out to a point behind.
  float y=c.y*.5+.5,w=abs(c.x)/max(.02,.62*sqrt(y)*sqrt(max(0.,1.-y*y*y)));
  a=smoothstep(1.,.62,w)+.3*max(0.,1.-length(c));
  tint=mix(tint,vec3(.93,1.,.9),smoothstep(.6,.1,w)*y*.8);
  add=.15;
 }else if(kind==4||kind==11){
  float n=noise(vec2(atan(c.y,c.x)*3.,wear*3.)+o);
  float back=max(0.,.94-d);
  float line=exp(-pow((d-.94)*26.,2.));
  a=line+.55*exp(-back*mix(5.,11.,n))*step(d,.94);
  a*=smoothstep(1.,.985,d)*(.75+.5*n)*(1.-wear*wear);
  tint=mix(tint,vec3(1.),line*(kind==4?.8:.35));
  add=kind==4?.6:.1;
 }else if(kind==5){
  float n=.6*noise(c*3.2+o)+.4*noise(c*7.+o);
  float w=mix(.2,.035,wear);
  float band=1.-abs(d-.86+.05*(n-.5))/w;
  a=smoothstep(0.,.4,band+(n-.5)*1.1-wear*.65)*smoothstep(1.,.97,d);
  tint=mix(tint*vec3(.8,.93,.98),vec3(1.),smoothstep(.2,.9,band));
 }else if(kind==6){
  // A lick of flame that splits as it rises, from deep edge to white heart.
  float y=c.y*.5+.5;
  float n=.6*noise(vec2(c.x*2.,c.y*1.6-wear*3.5)+o)+.4*noise(vec2(c.x*4.6,c.y*3.2-wear*6.)+o);
  float w=.78*sqrt(y)*pow(1.-y,.75)*1.6-abs(c.x+.7*(n-.5)*y)+1.15*(n-.5)*(.25+y);
  w=min(w,3.*(1.-y))-wear*.4;
  a=smoothstep(0.,.22,w)*smoothstep(1.,.86,abs(c.x))*smoothstep(0.,.1,y);
  float heat=w+.22*(1.-y);
  tint=mix(tint*vec3(1.,.3,.08),tint,smoothstep(.12,.34,heat));
  tint=mix(tint,vec3(1.1,1.,.62),smoothstep(.36,.6,heat));
  tint=mix(tint,vec3(1.3),smoothstep(.6,.85,heat));
  add=.4;
 }else if(kind==9){
  // Rounded crests close together, brighter where they face the sun, with a little foam
  // left broken on the first.
  float n=noise(c*2.6+o),f=.55*noise(c*9.+o)+.45*noise(c*21.+o);
  float q=(.9-d+.05*(n-.5))*mix(15.,30.,wear);
  float crest=sin(q*2.2)*exp(-max(0.,q)*.42)*smoothstep(-.6,.6,q);
  float side=.55+.45*dot(c/max(d,.01),normalize(vec2(.6,-.8)));
  float foam=smoothstep(.5,.75,f)*exp(-pow((q-.7)*.9,2.))*(1.-wear)*.8;
  float up=max(0.,crest);
  a=max(foam,up*(.12+.42*side*side)*(.5+n)+max(0.,-crest)*.22)*smoothstep(1.,.96,d)*(1.-wear);
  tint=mix(tint*.35,vec3(.9,.97,1.),smoothstep(-.1,.25,crest+foam));
 }else if(kind==12){
  // Measured in metres, so the foam tears apart as it spreads instead of growing.
  vec2 q=c*span*1.6+o;
  float web=.5*lace(q*1.5)+.32*lace(q*3.7+5.)+.18*lace(q*9.+2.);
  float band=exp(-pow((d-.8)*(d>.8?9.:3.2),2.))*(.55+.75*noise(q*.8+20.));
  float thin=.46+.4*wear;
  a=smoothstep(thin,thin+.3,web*(.35+band))*band*smoothstep(1.,.93,d)*(1.-wear);
  tint*=mix(.8,1.,web);
 }else if(kind==13){
  // Dozens of droplets too small and quick to make out, in a breath of mist.
  float near=max(0.,1.-d);
  for(int i=0;i<2;i++){
   vec2 g=c*(i==0?4.5:8.)+o*float(i+1),cell=floor(g);
   float r=mix(.06,.3,pow(hash(cell+3.),3.));
   vec2 at=fract(g)-.5-(vec2(hash(cell),hash(cell+31.))-.5)*.5;
   a+=smoothstep(r,r*.2,length(at))*step(.55,hash(cell+71.))*(i==0?.75:.5);
  }
  a=(min(1.,a)*smoothstep(0.,.45,near)+.2*near*near*(.4+noise(c*2.4+o)))*(1.-wear);
  add=.25;
 }else if(kind==7){
  a=pow(max(0.,1.-d),1.6);
  add=.75;
 }else{
  a=pow(max(0.,1.-d),2.);
  tint=mix(tint,vec3(1.),.5*a*a);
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
    uniforms: { sunWay, lens: firstPersonLens },
    ...lit,
    side: T.DoubleSide,
    forceSinglePass: true,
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
    // For a ring, wx is its stretch, wy its heading and wz how steeply it rises that way.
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
