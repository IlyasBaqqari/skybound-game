import * as T from 'three'
import { sunWay } from './particles.js'
import { noiseBlock } from './energy.js'

const COUNT = 7
const AROUND = 56
const UP = 12

// One unit sheet of water, bent into every crown and bow wave by the shader. `u` runs
// around it and `v` from the surface to its torn top edge.
const sheet = () => {
  const spots = [],
    index = []
  for (let j = 0; j <= UP; j++) for (let i = 0; i <= AROUND; i++) spots.push(i / AROUND, j / UP, 0)
  for (let j = 0; j < UP; j++)
    for (let i = 0; i < AROUND; i++) {
      const a = j * (AROUND + 1) + i,
        b = a + AROUND + 1
      index.push(a, b, a + 1, b, b + 1, a + 1)
    }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(spots, 3))
  geometry.setIndex(index)
  return geometry
}

const vertexShader = `uniform highp sampler3D noise;
uniform vec4 form;
uniform vec3 way;
uniform float seed;
varying vec3 at,eye;
varying vec2 uv_;
varying float tall;
void main(){
 // form: age, radius, height and how far the sheet wraps round.
 float t=form.x,a=(position.x-.5)*form.w,v=position.y;
 float turn=(dot(way,way)>0.?atan(way.x,way.z):0.)+a;
 vec2 out_=vec2(sin(turn),cos(turn));
 // Water leaves in uneven jets, so the lip rises into fingers.
 float broad=texture(noise,vec3(out_*.34,seed)).r,
  fine=texture(noise,vec3(out_*1.3,seed+.37)).r;
 float jet=.42+1.1*smoothstep(.25,.75,broad)*(.45+fine);
 float ends=form.w>6.2?1.:cos(clamp(a/form.w*3.1416,-1.57,1.57));
 tall=jet*ends;
 // Every drop in the sheet follows its own arc. The lip was thrown hardest.
 float throw_=v*tall,fly=t*(2.05-t*1.05/max(.35,.55+.45*tall));
 float high=form.z*throw_*max(0.,fly)*1.02;
 float wide=form.y*(.42+.62*sqrt(t)+v*v*(.2+.75*t)*(.6+.5*fine));
 // The lip curls over as it falls.
 high-=form.z*.35*pow(v,3.)*t*t*tall;
 vec3 p=vec3(out_.x*wide,max(-.05,high),out_.y*wide)+vec3(way.x,0.,way.z)*form.y*t*.9;
 at=(modelMatrix*vec4(p,1.)).xyz;
 uv_=vec2(a,v);
 vec4 q=viewMatrix*vec4(at,1.);
 eye=-q.xyz;
 gl_Position=projectionMatrix*q;
}`

const fragmentShader = `uniform highp sampler3D noise;
uniform vec4 form;
uniform vec3 sunWay,deep;
uniform float seed;
varying vec3 at,eye;
varying vec2 uv_;
varying float tall;
void main(){
 float t=form.x,v=uv_.y;
 // Strands are drawn out along the direction the water was thrown.
 float strand=texture(noise,vec3(uv_.x*.62*form.y+seed,v*.34-t*.3,seed)).r;
 float grain=texture(noise,vec3(uv_.x*1.7*form.y,v*1.1-t*.7,seed+.5)).r;
 float body=.62*strand+.38*grain;
 // The sheet thins from the top, opens into holes and is gone.
 float thick=body+.4-v*(.42+.6*t)-t*t*.7;
 float a=smoothstep(.12,.3,thick);
 if(a<.01)discard;
 vec3 n=normalize(cross(dFdx(at),dFdy(at)));
 vec3 look=normalize(cameraPosition-at);
 if(dot(n,look)<0.)n=-n;
 n=normalize(n+vec3(strand-.5,grain-.5,body-.5)*1.5);
 float edge=1.-smoothstep(.16,.42,thick);
 float rim=pow(1.-abs(dot(n,look)),3.);
 float sun=max(0.,dot(n,sunWay))*.5+.5;
 // Clear water in the body, white where it's breaking up.
 float white=clamp(edge*.75+smoothstep(.5,.75,grain)*.6+(1.-smoothstep(0.,.3,v))*.5+v*.35,0.,1.);
 vec3 tint=mix(deep*(.75+.5*sun),vec3(.86,.94,.97)*(.72+.34*sun),white);
 tint=mix(tint,vec3(.72,.9,1.),rim*.5);
 float glint=pow(max(0.,dot(reflect(-look,n),sunWay)),60.);
 tint+=glint*1.1;
 a*=mix(.34,.86,max(white,rim))+glint;
 // It melts into the surface rather than standing on it.
 a*=(1.-smoothstep(.72,1.,t))*smoothstep(0.,.14,v);
 gl_FragColor=vec4(tint,min(a,1.));
 #include <colorspace_fragment>
}`

// Sheets of water thrown up by whatever hits the surface.
export function createSheets(parent) {
  const geometry = sheet(),
    deep = { value: new T.Color(0x2c93a0) }
  const all = Array.from({ length: COUNT }, () => {
    const uniforms = {
      noise: { value: noiseBlock() },
      form: { value: new T.Vector4() },
      way: { value: new T.Vector3() },
      seed: { value: 0 },
      sunWay,
      deep,
    }
    const mesh = new T.Mesh(
      geometry,
      new T.ShaderMaterial({
        uniforms,
        vertexShader,
        fragmentShader,
        transparent: true,
        depthWrite: false,
        side: T.DoubleSide,
        forceSinglePass: true,
      }),
    )
    mesh.frustumCulled = mesh.visible = false
    mesh.renderOrder = 1
    parent.add(mesh)
    return { mesh, uniforms, age: 1, life: 1 }
  })
  let next = 0
  return {
    // `wrap` is how much of a circle it covers, centred on (wx, wz).
    raise(x, y, z, radius, height, life, wrap = Math.PI * 2, wx = 0, wz = 0) {
      const one = all[next++ % COUNT]
      Object.assign(one, { age: 0, life })
      one.mesh.position.set(x, y, z)
      one.uniforms.form.value.set(0, radius, height, wrap)
      one.uniforms.way.value.set(wx, 0, wz)
      one.uniforms.seed.value = Math.random()
    },
    step(dt) {
      for (const one of all) {
        one.age = Math.min(1, one.age + dt / one.life)
        one.mesh.visible = one.age < 1
        one.uniforms.form.value.x = one.age
      }
    },
    tint(colour) {
      deep.value.set(colour)
    },
    clear() {
      for (const one of all) {
        one.age = 1
        one.mesh.visible = false
      }
    },
  }
}
