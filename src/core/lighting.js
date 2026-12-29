import * as T from 'three'
import { quality } from './quality.js'
import { detail, mood, veilAir, veilTone, veilUniforms } from './art.js'
import { climates, display, sunWay, waterHue } from './climate.js'

export function createLighting({ scene, renderer }) {
  scene.fog = new T.FogExp2(0xd6ecec, 0.0034)
  const uniforms = {
    zenith: { value: new T.Vector3() },
    middle: { value: new T.Vector3() },
    horizon: { value: new T.Vector3() },
    cloud: { value: new T.Vector3() },
    shade: { value: new T.Vector3() },
    toLight: { value: new T.Vector3() },
    disc: { value: new T.Vector3() },
    dusk: { value: 0 },
    // How strongly the sun and moon show, and how thick the stars are.
    sunlit: { value: 1 },
    moonlit: { value: 0 },
    stars: { value: 0 },
    moonAt: { value: new T.Vector3() },
    moonTone: { value: [new T.Vector3(), new T.Vector3()] },
    warmth: { value: 1 },
    time: { value: 0 },
    noise: { value: detail },
    ...veilUniforms,
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(820, 48, 32),
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}',
      fragmentShader: `uniform vec3 zenith,middle,horizon,cloud,shade,toLight,disc;uniform vec3 moonAt,moonTone[2];uniform float dusk,time,sunlit,moonlit,stars,warmth;uniform sampler2D noise;varying vec3 dir;
 ${veilAir}
 // A disc with an edge one pixel wide, however large it's drawn.
 float disk(float r,float size){float w=fwidth(r);return 1.-smoothstep(size-w,size+w,r);}
 // The moon's seas and craters, as centre and size across its face.
 const vec3 marks[7]=vec3[7](vec3(-.3,.34,.36),vec3(.02,.46,.22),vec3(.34,-.3,.27),vec3(.5,.24,.12),vec3(-.44,-.36,.15),vec3(-.06,-.62,.1),vec3(.14,.02,.1));
 vec3 paintMoon(vec3 sky,vec3 d){
  const float size=.15;
  vec3 at=moonAt,across=normalize(vec3(-at.z,0.,at.x)),up=cross(across,at);
  vec2 q=vec2(dot(d,across),dot(d,up))/size;
  float r=distance(d,at),w=fwidth(q.x)+fwidth(q.y);
  if(r>.3)return sky;
  float dark=0.;
  for(int i=0;i<7;i++){
   vec2 o=q-marks[i].xy;
   dark=max(dark,(1.-.5*marks[i].z)*(1.-smoothstep(marks[i].z-w,marks[i].z+w,length(o*vec2(1.,1.12)))));
  }
  vec3 face=mix(moonTone[0],moonTone[1],.62*dark);
  // The far side falls into the colour of the sky.
  float turned=dot(vec3(q,sqrt(max(0.,1.-dot(q,q)))),normalize(vec3(.62,-.3,.6)));
  face=mix(sky,face,.3+.6*smoothstep(-.12,.5,turned));
  sky=mix(sky,face,disk(r,size));
  return sky+moonTone[0]*vec3(.34,.233,.23)*(1.-smoothstep(.0014-.5*fwidth(r),.0014+fwidth(r),abs(r-.187)));
 }
 void main(){
 vec3 d=normalize(dir);
 float h=d.y;
 vec3 sky=mix(horizon,middle,smoothstep(-.01,.2,h));
 sky=mix(sky,zenith,smoothstep(.1,.72,h));
 // Warm air on the lit side, matching the haze over the land.
 float warm=max(0.,dot(d,toLight));
 sky=mix(sky,vec3(1.,.9,.74),.55*warmth*warm*warm*warm*(1.-smoothstep(.0,.45,h)));
 if(stars>0.&&h>.02){
  // One star to a cell of a cube round the eye, away from the cell's own edges.
  vec3 q=d*90.,cell=floor(q);
  float n=fract(sin(dot(cell,vec3(12.99,78.23,37.72)))*43758.55);
  float spot=1.-smoothstep(.04,.24,length(fract(q)-.5));
  float twinkle=.75+.25*sin(time*(1.+3.*fract(n*57.))+n*400.);
  sky+=vec3(.86,.92,1.)*spot*step(1.-.06*stars,n)*(.4+.6*fract(n*91.))*twinkle*smoothstep(.02,.22,h);
 }
 // High, brushed cloud. Two drifting layers, stretched along the wind.
 if(h>.015){
  vec2 p=d.xz/(h+.16);
  vec2 a=vec2(p.x*.92+p.y*.39,p.y*.92-p.x*.39);
  float broad=texture2D(noise,a*vec2(.034,.07)+time*.0019).r;
  float fine=texture2D(noise,a*vec2(.09,.24)+broad*.09+time*.0031).r;
  float veil=smoothstep(.5,.86,broad*.72+fine*.36)*smoothstep(.02,.24,h);
  float lit=smoothstep(.45,.75,fine);
  sky=mix(sky,mix(mix(sky,shade,.35),cloud,lit),veil*mix(.62,.8,dusk));
 }
 float r=distance(d,normalize(disc));
 vec3 glow=mix(vec3(1.,.95,.8),vec3(1.,.72,.42),dusk);
 sky=mix(sky,glow,.55*sunlit*exp(-r*mix(9.,4.6,dusk)));
 float size=mix(.034,.088,dusk);
 // Two crisp steps of light round a disc that warms towards its edge.
 sky=mix(sky,glow,sunlit*(.16*disk(r,size*1.72)+.24*disk(r,size*1.3)));
 float inside=min(1.,r/size);
 vec3 core=mix(vec3(1.,.995,.95),vec3(1.,.97,.83),dusk),edge=mix(vec3(1.,.95,.74),vec3(1.,.82,.5),dusk);
 sky=mix(sky,mix(core,edge,inside*inside*inside),sunlit*disk(r,size));
 if(moonlit>.5)sky=paintMoon(sky,d);
 // Fog reaches as high as it needs to clear, so there is less of it overhead.
 float reach=max(120.,artVeil.z+artVeil.w+60.-cameraPosition.y);
 gl_FragColor=vec4(inVeil(sky,d*min(900.,reach/max(.001,abs(h)))),1.);
 }`,
    }),
  )
  // Drawn last at the far limit, so only the sky that shows is painted.
  sky.renderOrder = 10
  const fill = new T.HemisphereLight(0xffffff, 0xffffff, 1.4)
  const sun = new T.DirectionalLight(0xffffff, 3)
  sun.userData.from = new T.Vector3(-46, 60, 36)
  sun.position.copy(sun.userData.from)
  scene.add(sky, fill, sun, sun.target)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -128, right: 128, top: 128, bottom: -128, far: 330 })
  sun.shadow.mapSize.set(quality.shadows, quality.shadows)
  sun.shadow.normalBias = 0.07
  sun.shadow.bias = -0.0004
  sun.shadow.radius = 2.2

  // Take on a look: one of the climates, or a world file's own version of one.
  function setClimate(look) {
    const tone = (name, hex) => display(hex, uniforms[name].value)
    for (const name of ['zenith', 'middle', 'horizon']) tone(name, look[name])
    tone('cloud', look.cloud[0])
    tone('shade', look.cloud[1])
    const { sun: sunny = true, moon = false, stars = 0, dusk = 0, night = 0 } = look
    uniforms.toLight.value.set(...look.from).normalize()
    uniforms.disc.value.set(...look.disc).normalize()
    uniforms.dusk.value = dusk
    uniforms.sunlit.value = +sunny
    uniforms.moonlit.value = +moon
    uniforms.stars.value = stars
    // Saffron Rift's moon sits opposite its sun. A moon on its own takes the sun's place.
    if (sunny) uniforms.moonAt.value.set(-0.7937, 0.3402, 0.5044)
    else uniforms.moonAt.value.copy(uniforms.disc.value)
    const [face, seas] = night ? [0xeef3ff, 0x9fb0d2] : [0xffdbbd, 0xf2b3a1]
    display(face, uniforms.moonTone.value[0])
    display(seas, uniforms.moonTone.value[1])
    // Haze only glows towards a sun that is up.
    uniforms.warmth.value = 1 - night
    mood[3] = night
    scene.fog.color.set(look.haze ?? look.horizon)
    veilTone.value.set(...display(look.haze ?? look.horizon), 1 - night)
    sun.userData.from.set(...look.from)
    sunWay.value.copy(sun.userData.from).normalize()
    waterHue.value.set(look.water[0]).lerp(sun.color.set(look.water[1]), 0.5)
    sun.color.set(look.light)
    sun.intensity = look.power
    fill.color.set(look.above)
    fill.groundColor.set(look.below)
    fill.intensity = look.fill
  }
  setClimate(climates[0])
  return { sky, sun, fill, setClimate, drift: (time) => (uniforms.time.value = time) }
}
