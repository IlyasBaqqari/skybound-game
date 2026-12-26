import * as T from 'three'
import { quality } from './quality.js'
import { detail } from './art.js'
import { climates, display } from './climate.js'
import { sunWay, waterHue } from '../effects/particles.js'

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
    time: { value: 0 },
    noise: { value: detail },
  }
  const sky = new T.Mesh(
    new T.SphereGeometry(820, 48, 32),
    new T.ShaderMaterial({
      uniforms,
      side: T.BackSide,
      depthWrite: false,
      vertexShader:
        'varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);gl_Position.z=gl_Position.w;}',
      fragmentShader: `uniform vec3 zenith,middle,horizon,cloud,shade,toLight,disc;uniform float dusk,time;uniform sampler2D noise;varying vec3 dir;
 void main(){
 vec3 d=normalize(dir);
 float h=d.y;
 vec3 sky=mix(horizon,middle,smoothstep(-.01,.2,h));
 sky=mix(sky,zenith,smoothstep(.1,.72,h));
 // Warm air on the lit side, matching the haze over the land.
 float warm=max(0.,dot(d,toLight));
 sky=mix(sky,vec3(1.,.9,.74),.55*warm*warm*warm*(1.-smoothstep(.0,.45,h)));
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
 sky=mix(sky,glow,.55*exp(-r*mix(9.,4.6,dusk)));
 float size=mix(.034,.088,dusk);
 sky=mix(sky,mix(vec3(1.,.99,.93),vec3(1.,.93,.72),dusk),1.-smoothstep(size,size+.006,r));
 if(dusk>.5){
  float moon=distance(d,normalize(vec3(-.91,.39,.57)));
  float crater=texture2D(noise,d.zy*.9).r;
  sky=mix(sky,mix(vec3(.96,.7,.62),vec3(1.,.84,.72),crater),.72*(1.-smoothstep(.15,.156,moon)));
  sky+=vec3(.3,.18,.16)*(1.-smoothstep(.002,.006,abs(moon-.185)));
 }
 gl_FragColor=vec4(sky,1.);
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

  function setClimate(index) {
    const c = climates[index]
    for (const name of ['zenith', 'middle', 'horizon']) display(c[name], uniforms[name].value)
    display(c.cloud[0], uniforms.cloud.value)
    display(c.cloud[1], uniforms.shade.value)
    uniforms.toLight.value.set(...c.from).normalize()
    uniforms.disc.value.set(...c.disc).normalize()
    uniforms.dusk.value = index === 1 ? 1 : 0
    scene.fog.color.set(c.horizon)
    sun.userData.from.set(...c.from)
    sunWay.value.copy(sun.userData.from).normalize()
    waterHue.value.set(c.water[0]).lerp(sun.color.set(c.water[1]), 0.5)
    sun.color.set(c.light)
    sun.intensity = c.power
    fill.color.set(c.above)
    fill.groundColor.set(c.below)
    fill.intensity = c.fill
  }
  setClimate(0)
  return { sky, sun, setClimate, drift: (time) => (uniforms.time.value = time) }
}
