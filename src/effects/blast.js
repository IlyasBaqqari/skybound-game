import * as T from 'three'
import { createFlame, createLightning, createShell, lit, noiseBlock } from './energy.js'
import { sunWay } from '../core/climate.js'
import { kinds, particlePool } from './particles.js'

const { smoothstep } = T.MathUtils
const UP = new T.Vector3(0, 1, 0)
const SPARKS = 90
const golds = [0xffb300, 0xffd21f, 0xfff0a0]
const FIRES = 8

// A Super Run hitting a wall. Its energy goes off as a ball of golden fire, marched through
// solid noise, that boils outwards from the wall, tears into wisps and burns away.
export function createBlast(scene, height) {
  const uniforms = {
    noise: { value: noiseBlock() },
    centre: { value: new T.Vector3() },
    away: { value: new T.Vector3(0, 0, 1) },
    sun: sunWay,
    ground: { value: 0 },
    time: { value: 0 },
    // How big it is, how far it has burnt away and how hot it still is.
    form: { value: new T.Vector3() },
  }
  const ball = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      ...lit,
      uniforms,
      vertexShader: `uniform vec3 centre,form;
varying vec3 ray;
void main(){
 vec3 mid=(viewMatrix*vec4(centre,1.)).xyz;
 float dist=length(mid),wide=form.x*1.5;
 mid.xy+=position.xy*wide*1.12;
 // Slide along the line of sight, so the wall and floor cut it in the shader and not here.
 mid*=1.-min(.8,wide/max(1.,dist));
 ray=transpose(mat3(viewMatrix))*mid;
 gl_Position=projectionMatrix*vec4(mid,1.);
}`,
      fragmentShader: `uniform highp sampler3D noise;
uniform vec3 centre,away,sun,form;
uniform float ground,time;
varying vec3 ray;
// Above nought is inside the fire. n is high on its billows and low in the folds.
float fire(vec3 p,out float n){
 float r=length(p)/form.x;
 // The billows swell with the ball and roll upwards as they go.
 vec3 q=p*(.5/form.x+.03)-vec3(0.,time*.13,0.)+time*.05;
 float a=texture(noise,q).r;
 float b=1.-abs(2.*texture(noise,q*2.1+a*.25).r-1.);
 float c=1.-abs(2.*texture(noise,q*4.6-b*.12).r-1.);
 n=.46*a+.34*b+.2*c;
 // It burns out from the middle, so what's left is a ragged shell still flying apart.
 return (1.-r)*1.15+(n-.53)*2.1-form.y*(.42+1.7*max(0.,.95-r));
}
void main(){
 vec3 way=normalize(ray),from=cameraPosition-centre;
 float wide=form.x*1.5,b=dot(way,from),root=b*b-dot(from,from)+wide*wide;
 if(root<=0.)discard;
 root=sqrt(root);
 float near=max(.2,-b-root),far=-b+root;
 float stride=(far-near)/22.;
 float t=near+stride*fract(52.9829*fract(dot(gl_FragCoord.xy,vec2(.06711,.00584))));
 vec3 sum=vec3(0.);
 float clear=1.;
 for(int i=0;i<22;i++){
  vec3 p=from+way*t;
  t+=stride;
  // It can't go through the wall it came off, or the floor.
  float open=min(dot(p,away)+.55,p.y+centre.y-ground);
  if(open<0.)continue;
  float n,d=fire(p,n);
  float cover=smoothstep(0.,.1,d)*smoothstep(0.,.3,open)*smoothstep(1.5,1.25,length(p)/form.x);
  if(cover<.01)continue;
  // The side turned to the sun is bright and the folds behind it are deep amber.
  float m,lee=fire(p+sun*form.x*.17,m);
  float shade=clamp(.42+1.9*(d-lee),0.,1.)*smoothstep(.36,.66,n);
  float hot=(d*.62+(n-.5)*1.1+.18)*form.z*1.5+.42*(form.z-.45);
  vec3 glow=mix(vec3(.5,.13,.0),vec3(1.,.5,.0),smoothstep(0.,.3,shade));
  glow=mix(glow,vec3(1.,.76,.04),smoothstep(.25,.85,shade+.22*hot));
  glow=mix(glow,vec3(1.,.92,.3),smoothstep(.35,.75,hot));
  glow=mix(glow,vec3(1.05,1.,.72),smoothstep(.75,1.15,hot));
  float stop_=1.-exp(-cover*stride*mix(5.5,2.2,form.y)*(3./form.x));
  sum+=glow*stop_*clear;
  clear*=1.-stop_;
  if(clear<.02)break;
 }
 float cover=1.-clear;
 if(cover<.004)discard;
 gl_FragColor=vec4(sum/cover,1.);
 #include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*cover,cover*.94);
}`,
    }),
  )
  ball.frustumCulled = false
  // The ghosts left hanging behind the runner are nearer, so they're drawn afterwards.
  ball.renderOrder = 5.4
  ball.visible = false
  scene.add(ball)
  const shell = createShell(scene, 5.6),
    pool = particlePool(scene, SPARKS + 60, 5.6),
    // Light on the ground goes under the fire, or the foot of the wall would cut a line across it.
    floor = particlePool(scene, FIRES + 2, 5.35)
  const bolts = createLightning(scene, 14, { points: 10, order: 5.6 })
  // Fires are left burning wherever bits of the blast came down.
  const fires = Array.from({ length: FIRES }, (_, i) => {
    const flame = createFlame(scene, 5.37)
    flame.dye(0xffc21a, 0xff6a00)
    return { flame, base: new T.Vector3(), big: [1.7, 1.05, 1.35, 0.85, 1.2, 0.8, 1, 0.7][i] }
  })
  // A burn on the ground, with the last of the energy glowing in its cracks.
  const scorch = new T.Mesh(
    new T.PlaneGeometry(2, 2).rotateX(-Math.PI / 2),
    new T.ShaderMaterial({
      ...lit,
      polygonOffset: true,
      polygonOffsetFactor: -4,
      polygonOffsetUnits: -8,
      uniforms: { noise: uniforms.noise, form: { value: new T.Vector2() } },
      vertexShader: `varying vec2 c;
void main(){
 c=position.xz;
 gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
}`,
      fragmentShader: `uniform highp sampler3D noise;
uniform vec2 form;
varying vec2 c;
void main(){
 float d=length(c),n=texture(noise,vec3(c*.55,.3)).r,m=texture(noise,vec3(c*1.7,.7)).r;
 float burn=smoothstep(0.,.4,.86-d+(n-.5)*.9)*form.x;
 float crack=smoothstep(.07,.0,abs(m-.5))*smoothstep(.85,.1,d+.4*(n-.5))*form.y;
 float a=burn*.8;
 if(a<.004)discard;
 gl_FragColor=vec4(mix(vec3(.05,.03,.02),vec3(1.,.72,.08),crack),1.);
 #include <colorspace_fragment>
 gl_FragColor=vec4(gl_FragColor.rgb*a,a*(1.-.5*crack));
}`,
    }),
  )
  scorch.renderOrder = 5.3
  scorch.visible = false
  scorch.scale.setScalar(3.6)
  scene.add(scorch)
  let was = null
  const { value: centre } = uniforms.centre,
    { value: out } = uniforms.away
  const across = new T.Vector3(),
    way = new T.Vector3(),
    at = new T.Vector3(),
    going = new T.Vector3()

  function place(from, to) {
    const a = Math.random() * Math.PI * 2,
      lean = Math.random()
    way
      .copy(out)
      .multiplyScalar(1.1 - lean)
      .addScaledVector(across, lean * Math.cos(a))
      .addScaledVector(UP, lean * Math.sin(a))
      .normalize()
    const { x } = uniforms.form.value
    from.copy(centre).addScaledVector(way, x * 0.45)
    to.copy(centre).addScaledVector(way, x * (1.35 + 0.7 * Math.random()))
    to.y = Math.max(to.y, was.floor + 0.1)
  }

  // `crash` holds how long ago it went off, the way out from the wall and the floor.
  return function draw(dt, pos, crash) {
    const live = !!crash?.burst
    ball.visible = live && crash.time < 1.7
    shell.mesh.visible = bolts.mesh.visible = pool.mesh.visible = floor.mesh.visible = live
    if (!live) {
      if (was) for (const { flame } of fires) flame.mesh.visible = false
      was = null
      scorch.visible = false
      return
    }
    const t = crash.time,
      flash = Math.exp(-t * 11)
    out.copy(crash.out)
    centre.set(pos.x, pos.y + 1, pos.z)
    // It drifts up and away from the wall as it grows.
    centre.addScaledVector(out, 0.5 * (1 - Math.exp(-t * 3))).addScaledVector(UP, 0.9 * t * t)
    uniforms.ground.value = crash.floor
    uniforms.time.value = 1.5 * (1 - Math.exp(-t * 3.4)) + t * 0.55
    uniforms.form.value.set(
      0.7 + 2.7 * (1 - Math.exp(-t * 9)) + 1.5 * t,
      smoothstep(t, 0.12, 1.45),
      0.2 + 0.8 * Math.exp(-t * 4.2),
    )

    if (was !== crash) {
      was = crash
      across.crossVectors(UP, out).normalize()
      fires.forEach(({ base }, i) => {
        const side = (((i * 0.618 + 0.5) % 1) - 0.5) * 6.4,
          from = i ? 0.5 + ((i * 0.38) % 1) * 3.1 : 0.7
        base
          .copy(pos)
          .addScaledVector(across, i ? side : 0)
          .addScaledVector(out, from)
        const ground = height(base.x, base.z)
        base.y = Math.abs(ground - crash.floor) < 1.5 ? ground : crash.floor
      })
    }
    const near = crash.floor > pos.y - 5
    scorch.visible = near
    scorch.position.set(pos.x, crash.floor + 0.04, pos.z).addScaledVector(out, 1.4)
    scorch.material.uniforms.form.value.set(smoothstep(t, 0.05, 0.25), Math.exp(-t * 0.8))
    fires.forEach(({ flame, base, big }, i) => {
      // Each one catches as it lands and then settles.
      const age = t - 0.46 - i * 0.05,
        lit_ = near ? smoothstep(age, 0, 0.16) : 0,
        flare = Math.exp(-Math.max(0, age) * 3)
      flame.burn(dt, {
        base,
        length: big * (1.5 + 1.5 * flare + 0.14 * Math.sin(t * 11 + i * 2)),
        radius: big * (0.5 + 0.3 * flare),
        front: 0.9,
        heat: 0.55 + 0.4 * flare,
        fade: lit_,
        speed: 2.6 + 2 * flare,
      })
    })
    // Raw energy arcs out of the middle until it's spent.
    bolts.strike(dt, 1 - smoothstep(t, 0.3, 0.95), 0xffd21f, place, {
      jag: 0.9,
      width: 0.2,
      gap: 0.04,
    })

    // The shock runs out ahead of the fire.
    const run = Math.min(1, t / 0.3)
    shell.mesh.position.copy(centre)
    shell.mesh.scale.setScalar(1 + 7.5 * (1 - (1 - run) ** 2.6))
    shell.show(0xffcf33, 0.6 * (1 - run) ** 1.6, t)

    pool.begin()
    floor.begin()
    const { x, y, z } = centre
    pool.put(
      kinds.glow,
      x,
      y,
      z,
      5 + 6 * flash,
      0xffc21a,
      Math.min(1, 0.3 * Math.exp(-t * 3) + flash),
    )
    if (near) {
      const ground = crash.floor + 0.09
      floor.put(kinds.pool, x, ground, z, 7.5, 0xffb81f, 0.2 + 0.8 * Math.exp(-t * 2.4), 0, 0, 1)
      fires.forEach(({ base, big }, i) => {
        const lit_ = smoothstep(t, 0.46 + i * 0.05, 0.75 + i * 0.05)
        floor.put(
          kinds.pool,
          base.x,
          base.y + 0.08,
          base.z,
          2.1 * big,
          0xffa21a,
          0.75 * lit_,
          0,
          0,
          1,
        )
        // Motes of energy float up off them.
        for (let j = 0; j < 5; j++) {
          const v = (t * 0.7 + j * 0.2 + i * 0.13) % 1
          pool.put(
            kinds.glint,
            base.x + 0.4 * big * Math.sin(j * 2.4 + v * 4),
            base.y + 0.3 + 2.4 * v,
            base.z + 0.4 * big * Math.cos(j * 2.4 + v * 4),
            0.13 * lit_ * Math.sin(Math.PI * v),
            golds[j % 3],
          )
        }
      })
      if (run < 1)
        floor.put(kinds.wave, x, ground, z, 1 + 8 * run ** 0.6, 0xffd84a, 1 - run, run, 1, 1)
    }
    // Sparks are thrown out from the wall in every direction, slow in the air and drop.
    for (let i = 0; i < SPARKS; i++) {
      const a = i * 2.39996,
        lean = Math.sqrt(((i * 0.618) % 1) * 0.98 + 0.02),
        v = 9 + ((i * 7.31) % 1) * 17,
        life = 0.45 + ((i * 3.77) % 1) * 0.85
      if (t > life) continue
      way
        .copy(out)
        .multiplyScalar(Math.sqrt(1 - lean * lean) + 0.08)
        .addScaledVector(across, lean * Math.cos(a))
        .addScaledVector(UP, lean * Math.sin(a) + 0.25)
      const slow = Math.exp(-t * 2.8)
      at.copy(pos).addScaledVector(way, (v * (1 - slow)) / 2.8)
      at.y += 1 - 6 * t * t
      if (at.y < crash.floor + 0.05) continue
      going.copy(way).multiplyScalar(v * slow)
      going.y -= 12 * t
      going.multiplyScalar(0.034)
      pool.put(
        kinds.streak,
        at.x,
        at.y,
        at.z,
        (0.045 + 0.02 * (i % 4)) * (1 - t / life) ** 0.6,
        golds[i % 3],
        1,
        0,
        a,
        going.x,
        going.y,
        going.z,
      )
    }
    pool.end()
    floor.end()
  }
}
