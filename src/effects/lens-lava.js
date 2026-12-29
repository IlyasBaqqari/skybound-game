import * as T from 'three'
import { molten } from '../worlds/solara-isles/eruption.js'
import { noiseBlock } from './energy.js'

const { smoothstep } = T.MathUtils

// Lava closing over the view in first person. It splashes up round the edges, thickest from
// below, and has run together by the time the eyes go under. Then the glow dies down.
export function createLensLava({ scene, camera, player }) {
  const uniforms = {
    noise: { value: noiseBlock() },
    aspect: { value: 1 },
    age: { value: 0 },
    // How far from the middle the melt has got to.
    open: { value: 9 },
    dim: { value: 0 },
  }
  const mesh = new T.Mesh(
    new T.PlaneGeometry(2, 2),
    new T.ShaderMaterial({
      transparent: true,
      depthTest: false,
      depthWrite: false,
      uniforms,
      vertexShader: 'varying vec2 c;void main(){c=position.xy;gl_Position=vec4(c,0.,1.);}',
      fragmentShader: `uniform highp sampler3D noise;
uniform float aspect,age,open,dim;
varying vec2 c;
${molten}
float cloud(vec2 p,float z){return texture(noise,vec3(p,z)).r;}
void main(){
 vec2 scale=vec2(max(aspect,1.),max(1./aspect,1.)),p=c*scale,q=abs(c);
 float edge=pow(pow(q.x,3.)+pow(q.y,3.),.3333);
 // Thick and slow, sagging as it runs.
 vec2 run=vec2(0.,age*.05);
 float fat=cloud(p*.13+run,.1+age*.035),fine=cloud(p*.42+run*1.6,.6+age*.06);
 float over=edge-.3*c.y+1.5*(fat-.5)+.32*(fine-.5)-open;
 float cover=smoothstep(0.,.035,over);
 // Dark skin over the melt, split by bright seams that drift and fold.
 vec2 bend=vec2(cloud(p*.2+run,age*.05),cloud(p*.2+4.3,.4+age*.05))-.5;
 float skin=cloud(p*.24+bend*.7+run,.25+age*.05);
 float grain=cloud(p*.95+bend*1.5+run*2.,.8+age*.07);
 float off=abs(skin-.5+.22*(fine-.5)+.1*(grain-.5));
 float lip=exp(-max(0.,over)*7.);
 float heat=.1+.62*exp(-off*17.)+.3*(grain-.5)+.5*lip;
 vec3 color=molten(heat*mix(1.,.62,dim));
 float plate=smoothstep(.07,.17,off)*(1.-lip);
 color=mix(color,vec3(.075,.016,.012)*(.4+1.5*grain)+vec3(.3,.03,.002)*smoothstep(.45,.7,fine),.86*plate);
 color*=mix(1.,.45,dim);
 // Its light reaches ahead of it.
 float glow=.6*exp(min(0.,over)*3.6);
 color=mix(vec3(1.,.2,.015),color,cover);
 gl_FragColor=vec4(color,max(cover,glow));
 #include <colorspace_fragment>
}`,
    }),
  )
  mesh.frustumCulled = false
  // Over everything the lens draws.
  mesh.renderOrder = 101
  mesh.visible = false
  scene.add(mesh)

  let shut = 0
  return (on) => {
    const { crash } = player
    mesh.visible = !!(on && crash?.burning)
    if (!mesh.visible) {
      shut = 0
      return
    }
    const { time, floor } = crash,
      above = camera.position.y - floor
    // Whatever way they fall, no part of the picture gets below the surface before it's covered.
    shut = Math.max(shut, 1 - smoothstep(above, 0.24, 1.3), smoothstep(time, 0.2, 0.8))
    uniforms.age.value = time
    uniforms.aspect.value = camera.aspect
    uniforms.open.value = 1.5 - 0.35 * smoothstep(time, 0, 0.1) - 2.4 * shut
    uniforms.dim.value = smoothstep(time, 0.7, 1.9)
  }
}
