import * as T from 'three'

export function createLighting({ scene, renderer }) {
  scene.fog = new T.FogExp2(0xbceafa, 0.0034)
  const sky = new T.Mesh(
    new T.SphereGeometry(820, 32, 24),
    new T.ShaderMaterial({
      uniforms: {
        desert: { value: false },
        island: { value: false },
        custom: { value: false },
        top: { value: new T.Color() },
        horizon: { value: new T.Color() },
        stars: { value: 0 },
        disc: { value: 0 },
      },
      side: T.BackSide,
      vertexShader:
        'varying vec3 dir; varying float h; void main(){dir=position;h=position.y/820.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform bool desert,island,custom;uniform vec3 top,horizon;uniform float stars;uniform int disc; varying vec3 dir; varying float h;void main(){
 vec3 sky=mix(vec3(.72,.94,1.),vec3(.022,.34,.89),smoothstep(-.18,.25,h));
 if(island){
 sky=mix(vec3(.345,.831,.855),sky,smoothstep(.0,.32,h));
 }
 if(desert){
 sky=mix(vec3(1.,.59,.32),vec3(.085,.19,.62),smoothstep(-.04,.54,h));
 float r=distance(normalize(dir),normalize(vec3(.39,.31,-.93)));
 sky+=vec3(1.,.52,.1)*.35*exp(-7.*r);
 if(r<.091)sky=vec3(1.,.91,.49);
 float moon=distance(normalize(dir),normalize(vec3(-.91,.39,.57)));
 if(moon<.155)sky=mix(sky,vec3(1.,.53,.34),.68);
 if(abs(moon-.18)<.004)sky+=vec3(.7,.41,.34);
 }
 if(custom){
 vec3 look=normalize(dir);
 sky=mix(horizon,top,smoothstep(-.03,.5,h));
 float r=distance(look,normalize(vec3(.39,.31,-.93)));
 if(disc==1){sky+=vec3(1.,.62,.25)*.4*exp(-6.*r);if(r<.075)sky=vec3(1.,.93,.7);}
 if(disc==2){sky+=vec3(.5,.62,.9)*.12*exp(-5.*r);if(r<.085)sky=mix(vec3(.86,.9,1.),vec3(.62,.68,.82),step(distance(look,normalize(vec3(.36,.335,-.93))),.022));}
 if(stars>0.&&h>.02&&(disc==0||r>.1)){
 vec3 q=look*95.,cell=floor(q);
 float n=fract(sin(dot(cell,vec3(12.99,78.23,37.72)))*43758.55);
 float spot=1.-smoothstep(.05,.24,length(fract(q)-.5));
 sky+=vec3(.9,.95,1.)*spot*step(1.-.055*stars,n)*(.45+.55*fract(n*91.))*smoothstep(.02,.22,h);}
 }
 gl_FragColor=vec4(sky,1.);
 #include <colorspace_fragment>
 }`,
    }),
  )
  scene.add(sky, new T.HemisphereLight(0xfffaff, 0xb7d6ff, 1.85))
  const sun = new T.DirectionalLight(0xfff3d9, 2.1)
  sun.position.set(-32, 55, 18)
  scene.add(sun, sun.target)
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = T.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  sun.castShadow = true
  Object.assign(sun.shadow.camera, { left: -80, right: 80, top: 80, bottom: -80, far: 180 })
  sun.shadow.mapSize.set(2048, 2048)
  sun.shadow.normalBias = 0.038
  sun.shadow.bias = -0.00035
  return { sky, sun }
}
