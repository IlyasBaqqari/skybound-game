import * as T from 'three'

// Apply to the base terrain and its local 3D patches; no extra terrain draw.
export function brushMask() {
  const point = { value: new T.Vector3() },
    radius = { value: 0 },
    sphere = { value: false },
    tint = { value: new T.Color() }
  function install(material) {
    const compile = material.onBeforeCompile,
      key = material.customProgramCacheKey()
    material.customProgramCacheKey = () => key + '-studio'
    material.onBeforeCompile = (shader) => {
      compile(shader)
      Object.assign(shader.uniforms, {
        brushPoint: point,
        brushRadius: radius,
        brush3D: sphere,
        brushTint: tint,
      })
      shader.vertexShader =
        'varying vec3 soil;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nsoil=(modelMatrix*vec4(position,1.)).xyz;',
        )
      shader.fragmentShader =
        'varying vec3 soil; uniform vec3 brushPoint,brushTint; uniform float brushRadius; uniform bool brush3D;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
       if(brushRadius>0.){
         vec3 v=soil-brushPoint;
         float r=(brush3D?length(v):length(v.xz))/brushRadius;
         if(r<1.) outgoingLight=mix(outgoingLight,brushTint,r>.965?.9:.34);
       }
       #include <opaque_fragment>`,
        )
    }
    material.needsUpdate = true
  }
  return {
    install,
    hide() {
      radius.value = 0
    },
    show(p, r, ball, color) {
      point.value.copy(p)
      radius.value = r
      sphere.value = ball
      tint.value.set(color)
    },
  }
}
