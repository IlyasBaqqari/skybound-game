import * as T from 'three'

// What a world can have around and under it instead of land or sea. Land sinks into it, so
// peaks can rise out of clouds, or there can be nothing but sky below the platforms.
export const depths = { clouds: 'Clouds', sky: 'Open sky', void: 'Dark void' }
const kinds = Object.keys(depths)

const shared = `
 uniform float time,kind,level;uniform vec2 middle;
 float puff(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
  vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1.,0.),vec2(127.1,311.7)),dot(i+vec2(0.,1.),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5);
  return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
 // Rounded heaps of cloud, from 0 to about 1.
 float heap(vec2 p){p+=time*vec2(.9,.35);
  float a=1.-abs(2.*puff(p*.018)-1.),b=1.-abs(2.*puff(p*.043+7.)-1.);
  return a*.62+b*b*.38;}
`
// Rings that spread out from the camera, so there is detail nearby and reach far away.
function rings() {
  const around = 96,
    out = 64,
    points = [],
    index = []
  for (let j = 0; j <= out; j++)
    for (let i = 0; i <= around; i++) {
      const r = 1500 * (j / out) ** 2.2,
        a = (i / around) * Math.PI * 2
      points.push(r * Math.cos(a), 0, r * Math.sin(a))
      if (j === out || i === around) continue
      const k = j * (around + 1) + i,
        n = k + around + 1
      index.push(k, k + 1, n, n, k + 1, n + 1)
    }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(points, 3))
  g.setIndex(index)
  return g
}

// `air` lends the colours of the sky, the time and how thick the haze is.
export function createBelow(scene, air) {
  const uniforms = {
    ...air,
    kind: { value: 0 },
    level: { value: 0 },
    middle: { value: new T.Vector2() },
  }
  const paint = (soft) =>
    new T.ShaderMaterial({
      uniforms,
      transparent: soft,
      depthWrite: !soft,
      side: T.DoubleSide,
      vertexShader:
        shared +
        `varying vec3 at;varying float up;varying float tier;
 void main(){
  at=position+vec3(middle.x,level,middle.y);tier=0.;
  ${soft ? 'tier=float(gl_InstanceID+1);' : ''}
  up=0.;
  if(kind<.5){up=heap(at.xz);at.y+=up*8.-6.+tier*.55;}
  else at.y+=tier*2.6;
  gl_Position=projectionMatrix*viewMatrix*vec4(at,1.);
 }`,
      fragmentShader:
        shared +
        `varying vec3 at;varying float up;varying float tier;
 uniform vec3 sky,horizon,sun,glow;uniform float mist;
 void main(){
  vec3 way=at-cameraPosition;float d=length(way);
  float down=clamp(-way.y/d,0.,1.);
  vec3 color;float alpha=1.;
  if(kind<.5){
   float e=3.,x=heap(at.xz+vec2(e,0.))-up,z=heap(at.xz+vec2(0.,e))-up;
   vec3 n=normalize(vec3(-x*7.,1.2,-z*7.));
   float light=clamp(dot(n,normalize(sun))*.5+.5,0.,1.);
   float wisp=puff(at.xz*.21+time*.12)*.6+puff(at.xz*.6-time*.1)*.4;
   vec3 shade=mix(horizon,sky,.45)*.82,bright=mix(vec3(1.),glow,.25);
   color=mix(shade,bright,smoothstep(.15,.95,light*.6+up*.62+(wisp-.5)*.16));
   alpha=smoothstep(.2+.17*tier,.75+.1*tier,up*.7+wisp*.5)*.62;
  }else if(kind<1.5){
   color=mix(horizon,sky,.75*smoothstep(.12,1.,down));
   alpha=.34;
  }else{
   color=mix(vec3(.012,.016,.035),vec3(.03,.04,.085),puff(at.xz*.012+time*.02)*(1.-down*.6));
   alpha=.34;
  }
  // The far edge melts into the sky, whatever is below.
  float haze=max(1.-exp(-pow(d*mist,2.)),smoothstep(kind>1.5?300.:500.,1250.,d));
  if(kind>1.5)haze=max(smoothstep(260.,1150.,d),0.);
  color=mix(color,horizon,haze);
  gl_FragColor=vec4(color,${soft ? 'alpha' : '1.'});
  #include <colorspace_fragment>
 }`,
    })
  const shape = rings(),
    floor = new T.Mesh(shape, paint(false)),
    veil = new T.InstancedMesh(shape, paint(true), 4)
  floor.frustumCulled = veil.frustumCulled = false
  floor.renderOrder = -2
  veil.renderOrder = 3
  floor.onBeforeRender = (renderer, _, camera) => {
    const { x, z } = camera.getWorldPosition(spot)
    uniforms.middle.value.set(Math.round(x / 6) * 6, Math.round(z / 6) * 6)
  }
  const spot = new T.Vector3()
  floor.visible = veil.visible = false
  scene.add(floor, veil)
  return function show(ground) {
    const below = ground?.below
    floor.visible = veil.visible = !!below
    if (!below) return
    uniforms.kind.value = kinds.indexOf(below.kind)
    uniforms.level.value = below.at
  }
}
