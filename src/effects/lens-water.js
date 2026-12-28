import * as T from 'three'

const { damp, smoothstep } = T.MathUtils
const calm = matchMedia('(prefers-reduced-motion: reduce)')
// Seconds for the view to clear once the eyes are out of the water, and for the rush of air
// from a dive to thin out.
const CLEAR = 2.8
const FOAM = 0.6
// Seconds for droplets to gather when the runner wades in.
const GATHER = 1.2
// A Super Run over water throws up spray, which lands sooner and is blown off faster.
const SPRAY = 0.45

// Water over the view in first person. It has no colour of its own: it bends and softens the
// picture already drawn behind it, as a wet lens does. A dive washes over everything for a
// moment, then drains off the edges. Droplets stay for the whole swim and dry on land. The picture is only copied while it's needed.
export function createLensWater({ scene, camera, player, powerState, terrain }) {
  const { water, seaFloor } = terrain
  const uniforms = {
    view: { value: null },
    aspect: { value: 1 },
    time: { value: 0 },
    // How far the sheet of water has drawn back from the middle.
    bare: { value: 9 },
    // What's left of the running water, from 1 to 0.
    wet: { value: 0 },
    // Droplets from swimming or spray, from 0 to 1.
    drops: { value: 0 },
    // How much of it is spray, and how many lives the droplets have been through.
    rush: { value: 0 },
    lives: { value: 0 },
    under: { value: 0 },
    foam: { value: 0 },
    sway: { value: 1 },
  }
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms,
      vertexShader: 'varying vec2 c;void main(){c=position.xy;gl_Position=vec4(c,0.,1.);}',
      fragmentShader: `uniform sampler2D view;
uniform float aspect,time,bare,wet,drops,rush,lives,under,foam,sway;
varying vec2 c;
vec2 scale;
float hash(vec2 p){vec3 q=fract(p.xyx*.1031);q+=dot(q,q.yzx+33.33);return fract((q.x+q.y)*q.z);}
vec2 toss(vec2 p){return vec2(hash(p),hash(p+57.3));}
// Smooth to its second derivative, so the light bent by its slopes has no creases.
float noise(vec2 p){
 vec2 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);
 return mix(mix(hash(i),hash(i+vec2(1,0)),u.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),u.x),u.y);
}
float cloud(vec2 p){return .57*noise(p)+.29*noise(p*2.03+7.1)+.14*noise(p*4.1+3.7);}
float edgeOf(vec2 p){vec2 q=abs(p/scale);return pow(pow(q.x,3.)+pow(q.y,3.),.3333);}
// A sheet running down the lens, in long uneven streaks.
float sheet(vec2 p){
 float bend=noise(p*1.3+vec2(0.,time*.25));
 return cloud(vec2(p.x*2.6+bend*1.1,p.y*.8+time*.85+bend*.5));
}
float cover(vec2 p,float s){return smoothstep(-.16,.24,edgeOf(p)+(s-.5)*.75-bare);}
// Small uneven beads left behind, mostly near the edges.
float beads(vec2 p){
 float sum=0.;
 for(int i=0;i<2;i++){
  float size=i==0?5.:11.;
  vec2 g=p*size+float(i)*17.3;
  // A few columns creep downwards.
  float column=hash(vec2(floor(g.x),float(i)+5.));
  g.y+=time*.5*smoothstep(.72,1.,column);
  vec2 cell=floor(g),t=toss(cell);
  float keep=step(.62,hash(cell+21.7))*smoothstep(.45,1.05,edgeOf((cell+.5-float(i)*17.3)/size)+.3*t.x);
  if(keep<=0.)continue;
  float r=mix(.05,.32,pow(hash(cell+9.1),3.2))*smoothstep(0.,.5,max(wet,drops));
  vec2 o=fract(g)-.5-(t-.5)*.38;
  o+=(vec2(noise(g*2.3),noise(g*2.3+40.))-.5)*r*.35;
  o.y*=o.y>0.?.78:1.;
  float k=max(0.,1.-dot(o,o)/max(r*r,1e-5));
  sum=max(sum,keep*k*k*(3.-2.*k)*r/size*3.4);
 }
 return sum;
}
// Small drops that land nearer the middle, sit a moment and shrink away. The very centre stays clear.
float specks(vec2 p){
 vec2 g=p*6.5+3.7,cell=floor(g);
 float life=lives+hash(cell+3.3),t=fract(life);
 vec2 seed=cell+floor(life)*7.7;
 float keep=step(.74-.3*rush,hash(seed+21.7))*smoothstep(.16,.34,edgeOf((cell+.5-3.7)/6.5));
 if(keep<=0.)return 0.;
 vec2 o=fract(g)-.5-(toss(seed)-.5)*.6;
 o.y+=.12*t*t*(1.-rush);
 // The wind pushes spray out towards the edges.
 o-=normalize(p)*.35*t*t*rush;
 float r=mix(.07,.17+.09*rush,hash(seed+9.1))*smoothstep(0.,.05,t)*(1.-smoothstep(.55,1.,t))*drops;
 o+=(vec2(noise(g*2.3),noise(g*2.3+40.))-.5)*r*.35;
 o.y*=o.y>0.?.8:1.;
 float k=max(0.,1.-dot(o,o)/max(r*r,1e-5));
 return keep*k*k*(3.-2.*k)*r/6.5*3.4;
}
float depth(vec2 p){
 float b=beads(p)*.5;
 if(drops>.003)b=max(b,specks(p)*.5);
 if(wet<.003)return b;
 float s=sheet(p);
 return cover(p,s)*(.14+.3*s)*smoothstep(0.,.35,wet)+b;
}
vec3 behind(vec2 uv,float blur){
 vec3 sum=vec3(0.);
 for(int i=0;i<10;i++){
  float a=float(i)*2.39996,r=sqrt((float(i)+.5)/10.)*blur;
  vec3 s=texture2D(view,clamp(uv+vec2(cos(a),sin(a))*r/scale,.001,.999)).rgb;
  sum+=s*s;
 }
 return sum/10.;
}
void main(){
 scale=vec2(max(aspect,1.),max(1./aspect,1.));
 vec2 p=c*scale,uv=c*.5+.5,bend=vec2(0.);
 float edge=edgeOf(p),film=0.,shine=0.,blur=0.;
 float h=max(wet,drops)>.003?depth(p):0.;
 if(h>.004){
  const float e=.004;
  vec2 slope=vec2(depth(p+vec2(e,0.))-h,depth(p+vec2(0.,e))-h)/e;
  film=smoothstep(.004,.05,h);
  bend-=slope*.06*film;
  blur+=.006*smoothstep(.05,.3,h);
  vec3 n=normalize(vec3(-slope*1.1,1.));
  // The sky catches the slopes that face it, softly.
  shine=film*(.3*pow(max(0.,dot(n,normalize(vec3(-.25,.75,.62)))),18.)-.06*smoothstep(.3,1.8,length(slope)));
 }
 if(under>.003||foam>.003){
  vec2 q=p*1.4+vec2(time*.12,-time*.2);
  vec2 roll=vec2(noise(q)+.4*noise(q*2.3),noise(q+31.)+.4*noise(q*2.3+13.))-.7;
  bend+=roll*(.03*under+.1*foam)*sway;
  blur+=.005*under+.03*foam;
 }
 float a=max(film,max(under,min(1.,foam*3.)));
 if(a<.003)discard;
 vec3 colour=behind(uv+bend/scale*.5,blur);
 colour*=1.+shine;
 colour+=max(0.,shine)*vec3(.5,.6,.65);
 // The world is already lost in the water with distance. This only closes in the edges.
 vec3 deep=mix(vec3(.004,.05,.08),vec3(.03,.2,.25),smoothstep(-1.1,1.1,c.y));
 colour=mix(colour,mix(colour*vec3(.8,.96,1.),deep,.06+.3*smoothstep(.4,1.4,edge)),under);
 if(foam>.003){
  // Air dragged down with the runner, streaming back up past them.
  vec2 q=p*vec2(1.7,1.1)-vec2(0.,time*2.2);
  float n=cloud(q+1.3*cloud(q*.7+4.));
  float body=smoothstep(.95-.7*foam,1.4-.6*foam,n+.14*edge);
  colour=mix(colour,vec3(.55,.78,.82)*(.75+.35*n),body*.62*min(1.,foam*1.6));
 }
 gl_FragColor=vec4(sqrt(max(colour,0.)),a);
}`,
    }),
  )
  mesh.frustumCulled = false
  // After the world, before the light round the edges.
  mesh.renderOrder = 99
  mesh.visible = false
  scene.add(mesh)

  const size = new T.Vector2()
  let copy = null
  mesh.onBeforeRender = (renderer) => {
    renderer.getDrawingBufferSize(size)
    if (copy?.image.width !== size.x || copy.image.height !== size.y) {
      copy?.dispose()
      copy = new T.FramebufferTexture(size.x, size.y)
      copy.minFilter = copy.magFilter = T.LinearFilter
      uniforms.view.value = copy
    }
    renderer.copyFramebufferToTexture(copy)
  }

  let swam = null,
    age = CLEAR
  return (dt, on) => {
    if (!on) {
      mesh.visible = false
      uniforms.under.value = uniforms.foam.value = uniforms.drops.value = 0
      uniforms.rush.value = 0
      swam = null
      age = CLEAR
      return
    }
    const { under, foam, wet, bare, drops, rush, lives } = uniforms
    foam.value = Math.max(0, foam.value - dt / FOAM)
    if (swam === false && player.swimming) {
      // Wading in doesn't splash.
      const force = smoothstep(-player.vy, 2, 9)
      foam.value = force
      if (force > 0.2) age = 0
    }
    swam = player.swimming
    const { x, y, z } = camera.position,
      surface = water.wet(x, z) ? water.waterAt(x, z) : -Infinity
    const sunk = player.crash?.burning ? 0 : smoothstep(surface - y, 0, 0.25)
    under.value = damp(under.value, sunk, 22, dt)
    // Water only runs after a jump in, and waits for the eyes to come back up.
    age = sunk > 0.5 && age < CLEAR ? 0 : Math.min(CLEAR, age + dt)
    const spray = powerState.surfTime > 0 && player.ground === seaFloor
    const gather = spray ? dt / SPRAY : swam ? dt / GATHER : -dt / CLEAR
    drops.value = T.MathUtils.clamp(drops.value + gather, 0, 1)
    rush.value = damp(rush.value, spray ? 1 : 0, 5, dt)
    lives.value = (lives.value + dt * (0.25 + 0.95 * rush.value)) % 160
    wet.value = 1 - age / CLEAR
    // It leaves the middle quickly, then lingers round the edges.
    bare.value = -0.6 + 1.42 * smoothstep(age, 0.1, 0.8) + 0.75 * smoothstep(age, 0.8, CLEAR)
    uniforms.time.value = (uniforms.time.value + dt) % 640
    uniforms.sway.value = calm.matches ? 0.25 : 1
    uniforms.aspect.value = camera.aspect
    mesh.visible =
      wet.value > 0.003 || drops.value > 0.003 || under.value > 0.003 || foam.value > 0.003
  }
}
