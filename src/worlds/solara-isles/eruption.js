import * as T from 'three'
import { brasaX, brasaZ, lavaY } from './terrain.js'
import { kinds, particlePool } from '../../effects/particles.js'
import { noiseBlock } from '../../effects/energy.js'
import { layer, layerAir } from '../../core/art.js'
const { cos, sin, PI, max, min } = Math
const { smoothstep: fade } = T.MathUtils
const lake = 41

// Sample fissures in world space so that they follow the actual folds of the
// cliff. The heat is strongest in the vault and fades on the outer slopes.
export function shadeBrasa(shader, clock) {
  shader.uniforms.heatTime = clock
  shader.vertexShader =
    'varying vec3 vent;\n' +
    shader.vertexShader.replace(
      '#include <begin_vertex>',
      '#include <begin_vertex>\n vent=position-vec3(-276.,0.,-278.);',
    )
  shader.fragmentShader =
    'varying vec3 vent;uniform float heatTime;\n' +
    shader.fragmentShader.replace(
      '#include <emissivemap_fragment>',
      `#include <emissivemap_fragment>
 float radius=length(vent.xz);
 if(radius<125.&&vent.y>14.){
 float outside=smoothstep(45.,50.,radius);
 float a=atan(vent.z,vent.x);
 float h=vent.y;
 float rift=sin(7.*a+.36*sin(.066*h+3.*a)+.16*cos(.21*h+5.*a)+.05*sin(.63*h));
 float mask=mix(1.-smoothstep(54.,177.,h),smoothstep(76.+26.*cos(3.*a),174.,h),outside);
 mask*=1.-smoothstep(193.,201.,h);
 // Fat, slow beads of molten rock run down each crack over a steady deep glow.
 float run=h*.34+heatTime*.9+2.*sin(5.*a);
 float bead=pow(.5+.5*sin(run+.8*sin(run*.43)),3.);
 float wide=mix(.6,1.5,bead);
 float ember=1.-smoothstep(.02*wide,.085*wide,abs(rift));
 float core=1.-smoothstep(.004,.04*wide,abs(rift));
 float crack=1.-smoothstep(.05,.34,abs(rift));
 totalEmissiveRadiance+=mask*(vec3(.6,.035,.002)*crack*(.6+.5*bead)+vec3(1.5,.24,.012)*ember*(.55+.7*bead)+vec3(1.2,.95,.3)*core*bead);
 // The lake lights the rock around it, flickering as the crust breaks.
 float lick=.86+.09*sin(heatTime*2.3+a*3.)+.05*sin(heatTime*5.1-a*5.);
 totalEmissiveRadiance+=(1.-outside)*lick*vec3(.72,.14,.01)*exp(-max(0.,h-14.)*.085);
 }`,
    )
}

// The colour of molten rock, from a dull red skin to a white-hot heart.
export const molten = `vec3 molten(float heat){
 vec3 c=mix(vec3(.2,.006,.002),vec3(.86,.06,.004),smoothstep(0.,.32,heat));
 c=mix(c,vec3(1.,.33,.012),smoothstep(.26,.56,heat));
 c=mix(c,vec3(1.,.72,.1),smoothstep(.52,.8,heat));
 return mix(c,vec3(1.,.95,.62),smoothstep(.8,1.05,heat));
}`

// Molten rock with a drifting crust. Give a radius for a round lake that turns and
// swells, or none for a pool of any shape.
export function lavaMaterial(scene, radius) {
  return new T.ShaderMaterial({
    uniforms: {
      t: { value: 0 },
      mist: { value: 0 },
      artFog: { value: layer },
      haze: { value: scene.fog.color },
      noise: { value: noiseBlock() },
    },
    defines: radius ? { LAKE: radius.toFixed(1) } : {},
    vertexShader: `uniform float t;varying vec3 at;varying vec2 v;
 void main(){
 v=position.xz;
 vec3 p=position;
 #ifdef LAKE
 float calm=1.-smoothstep(LAKE-7.,LAKE,length(v));
 p.y+=calm*(.3*sin(p.x*.16+t*.55)+.24*sin(p.z*.21-t*.43))-.1;
 #endif
 at=(modelMatrix*vec4(p,1.)).xyz;
 gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);}`,
    fragmentShader: `uniform float t,mist;uniform vec3 haze;uniform highp sampler3D noise;
varying vec2 v;varying vec3 at;
${molten}
${layerAir}
vec2 hash(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
void main(){
 vec2 q=v;
 float rim=0.;
 #ifdef LAKE
 // The whole lake turns slowly, faster in the middle, and folds as it goes.
 float r=length(v),turn=t*.035*(1.2-r/LAKE);
 q=mat2(cos(turn),sin(turn),-sin(turn),cos(turn))*v;
 rim=.3*smoothstep(LAKE-9.,LAKE,r);
 #endif
 vec3 fold=vec3(q*.021,t*.018);
 vec2 bend=vec2(texture(noise,fold).r,texture(noise,fold+.37).r)-.5;
 q=q*.155+bend*1.5+vec2(0.,t*.03);
 // Plates of cooled crust, with the gaps between them found from the nearest two.
 vec2 cell=floor(q),f=q-cell;
 float one=9.,two=9.;vec2 mine=vec2(0.);
 for(int y=-1;y<2;y++)for(int x=-1;x<2;x++){
  vec2 g=vec2(x,y),h=hash(cell+g);
  vec2 o=g+.5+.38*sin(t*.16+6.283*h)-f;
  float d=dot(o,o);
  if(d<one){two=one;one=d;mine=h;}else if(d<two)two=d;
 }
 float gap=sqrt(two)-sqrt(one);
 float rough=texture(noise,vec3(v*.16+bend*2.,t*.03)).r;
 float fine=texture(noise,vec3(v*.55,.3+t*.02)).r;
 // Hot patches swell up from below and melt the crust away.
 float well=texture(noise,vec3(v*.013+3.1,t*.035)).r;
 float open=.07+.42*smoothstep(.5,.85,well)+rim+.12*(rough-.5);
 float crust=smoothstep(open,open+.075,gap+.1*(fine-.5));
 float stream=texture(noise,vec3(q*.55+bend*3.,t*.09)).r;
 float heat=.84-smoothstep(0.,open+.12,gap)*.4+.62*(stream-.5)+.1*well;
 vec3 color=molten(heat);
 // Crust is thick: a hot lip where it meets the melt, and folds that catch the glow.
 float lip=1.-smoothstep(open,open+.24,gap);
 float ridge=smoothstep(.48,.7,rough*.6+fine*.4);
 vec3 plate=mix(vec3(.03,.012,.014),vec3(.085,.042,.042),ridge)*(.7+.6*mine.x);
 float vein=1.-smoothstep(0.,.05,abs(rough-.5+.2*(fine-.5)));
 plate+=vec3(.85,.1,.004)*(lip*lip*.75+vein*(.1+.5*smoothstep(.35,.7,well)));
 color=mix(color,plate,crust);
 float eye=length(cameraPosition-at);
 gl_FragColor=vec4(mix(haze,color,exp(-pow(eye*airBetween(mist,cameraPosition.y,at.y),2.))),1.);
 #include <colorspace_fragment>
}`,
  })
}

export function islandEffects(scene) {
  const root = new T.Group()
  root.position.set(brasaX, lavaY, brasaZ)
  scene.add(root)
  // A slow, heavy swell rolls under the crust.
  const swell = (x, z, t) => 0.3 * sin(x * 0.16 + t * 0.55) + 0.24 * sin(z * 0.21 - t * 0.43)
  const lava = new T.Mesh(
    new T.RingGeometry(0.01, lake, 64, 20).rotateX(-PI / 2),
    lavaMaterial(scene, lake),
  )
  const { uniforms } = lava.material
  root.add(lava)

  // Bubbles push up through the melt, stretch thin and burst.
  const bubbles = new T.InstancedMesh(
    new T.SphereGeometry(1, 20, 9, 0, PI * 2, 0, PI / 2),
    new T.ShaderMaterial({
      uniforms,
      vertexShader: `varying vec3 n,v,at;void main(){
 vec4 p=modelMatrix*instanceMatrix*vec4(position,1.);
 at=p.xyz;n=normalize(mat3(instanceMatrix)*normal);v=cameraPosition-at;
 gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader: `uniform float t,mist;uniform vec3 haze;uniform highp sampler3D noise;varying vec3 n,v,at;
${molten}
void main(){
 float face=max(0.,dot(normalize(n),normalize(v)));
 float skin=texture(noise,at*.32+vec3(0.,-t*.12,0.)).r;
 vec3 color=molten(.46+.5*skin+.22*(1.-face)-.22*n.y);
 color=mix(color,vec3(.06,.018,.016),smoothstep(.55,.66,skin)*smoothstep(.1,.6,n.y)*.8);
 gl_FragColor=vec4(mix(haze,color,exp(-pow(length(v)*mist,2.))),1.);
 #include <colorspace_fragment>
}`,
    }),
    12,
  )
  bubbles.frustumCulled = false
  root.add(bubbles)
  const embers = particlePool(root, 260),
    smoke = particlePool(root, 34, 1)
  const m = new T.Matrix4(),
    tone = new T.Color(),
    ash = new T.Color(0x6d5862),
    hot = new T.Color(0xff7a2c)
  const chance = (n) => {
    const v = sin(n * 127.1) * 43758.5453
    return v - Math.floor(v)
  }
  return (enabled, t) => {
    root.visible = enabled
    if (!enabled) return
    uniforms.t.value = t
    uniforms.mist.value = scene.fog.density
    embers.begin()
    for (let i = 0; i < 12; i++) {
      const life = 2.6 + 1.8 * chance(i),
        turn = t / life + chance(i + 40),
        n = Math.floor(turn),
        u = turn - n,
        a = chance(i * 7 + n * 3.1) * PI * 2,
        r = 35 * Math.sqrt(chance(i * 5 + n * 1.7)),
        size = 0.6 + 1.5 * chance(i * 3 + n),
        x = r * cos(a),
        z = r * sin(a),
        y = swell(x, z, t) - 0.12,
        grow = fade(u, 0, 0.72) * Number(u < 0.78),
        burst = (u - 0.78) / 0.22
      m.makeScale(size * grow, size * grow * (0.45 + 0.5 * u), size * grow).setPosition(x, y, z)
      bubbles.setMatrixAt(i, m)
      if (burst < 0) continue
      const age = burst * life * 0.22
      embers.put(kinds.pool, x, y + 0.2, z, size * 2.4, 0xffa030, 0.8 * (1 - burst), 0, 0, 1)
      // Gobs of melt fly up from the rim and drop back.
      for (let k = 0; k < 7; k++) {
        const b = (k / 7) * PI * 2 + a,
          out = size * (0.7 + age * 2.2 * (0.6 + chance(k + i))),
          up = 5.5 * (0.6 + 0.7 * chance(k * 3 + i)) - 9 * age,
          h = y + (up + 9 * age * 0.5) * age
        if (h < y) continue
        embers.put(
          kinds.streak,
          x + out * cos(b),
          h,
          z + out * sin(b),
          0.26 * size ** 0.5,
          0xff6a14,
          1,
          burst,
          k,
          0.05 * cos(b),
          up * 0.05,
          0.05 * sin(b),
        )
      }
    }
    // Embers ride the heat upwards, wandering and winking out.
    for (let j = 0; j < 130; j++) {
      const u = (chance(j) + t * (0.07 + 0.07 * chance(j + 9))) % 1,
        a = j * 2.4 + 0.5 * sin(t * 0.3 + j),
        r = 37 * Math.sqrt(chance(j + 70)) * (1 - 0.35 * u)
      embers.put(
        kinds.glint,
        r * cos(a) + 1.6 * sin(t * 0.9 + j + u * 7),
        0.4 + 44 * u ** 1.3,
        r * sin(a) + 1.6 * cos(t * 0.7 + j * 2),
        (0.3 + 0.42 * chance(j + 31)) * (1 - 0.5 * u),
        u < 0.4 ? 0xffb14a : 0xff7326,
        min(1, u * 14) * (1 - u) * (0.65 + 0.35 * sin(t * 9 + j * 5)),
        0,
        j,
      )
    }
    embers.end()
    // Smoke leaves the summit lit from underneath, then cools to ash as it spreads.
    smoke.begin()
    for (let i = 33; i >= 0; i--) {
      const u = (i / 34 + t * 0.022) % 1,
        r = 7 + 25 * u ** 0.8
      tone
        .copy(hot)
        .lerp(ash, fade(u, 0, 0.3))
        .lerp(scene.fog.color, 0.12 + 0.55 * u)
      smoke.put(
        kinds.puff,
        -8 - 84 * u ** 1.7 + (3 + 9 * u) * sin(i * 2.4 + u * 3),
        174 + 112 * u,
        (3 + 9 * u) * cos(i * 2.4 + u * 2),
        r,
        tone,
        0.8 * fade(u, 0, 0.08) * (1 - fade(u, 0.62, 1)),
        max(0, u * 0.5 - 0.1),
        i * 1.7 + u,
      )
    }
    smoke.end()
    bubbles.instanceMatrix.needsUpdate = true
  }
}
