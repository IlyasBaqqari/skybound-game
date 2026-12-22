import * as T from 'three'

export function createLighting({ scene, renderer }) {
  scene.fog = new T.FogExp2(0xbceafa, 0.0034)
  const sky = new T.Mesh(
    new T.SphereGeometry(820, 32, 24),
    new T.ShaderMaterial({
      uniforms: { desert: { value: false }, island: { value: false } },
      side: T.BackSide,
      vertexShader:
        'varying vec3 dir; varying float h; void main(){dir=position;h=position.y/820.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `uniform bool desert,island; varying vec3 dir; varying float h;void main(){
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
