import * as T from 'three'
import { tipNames, tipShader } from '../worlds/format/brush.js'

// Apply to the base terrain and its local 3D patches; no extra terrain draw.
export function brushMask() {
  const point = { value: new T.Vector3() },
    radius = { value: 0 },
    sphere = { value: false },
    tip = { value: 0 },
    // Turn, as a cosine and sine, then stretch and height.
    fit = { value: new T.Vector4(1, 0, 1, 1) },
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
        brushTip: tip,
        brushFit: fit,
        brushTint: tint,
      })
      shader.vertexShader =
        'varying vec3 soil;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nsoil=(modelMatrix*vec4(position,1.)).xyz;',
        )
      shader.fragmentShader =
        'varying vec3 soil; uniform vec3 brushPoint,brushTint; uniform float brushRadius; uniform bool brush3D; uniform int brushTip; uniform vec4 brushFit;\n' +
        tipShader +
        '\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
       if(brushRadius>0.){
         vec3 v=soil-brushPoint;
         vec2 q=vec2(v.x*brushFit.x-v.z*brushFit.y,(v.x*brushFit.y+v.z*brushFit.x)/brushFit.z)/brushRadius;
         float r=tipRadius(q),h=abs(v.y)/(brushRadius*brushFit.w);
         if(brush3D) r=brushTip==0?length(vec2(r,h)):max(r,h);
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
    show(p, r, ball, color, op = {}) {
      const a = T.MathUtils.degToRad(op.turn ?? 0)
      tip.value = Math.max(0, tipNames.indexOf(ball && op.tip === 'ring' ? 'round' : op.tip))
      fit.value.set(Math.cos(a), Math.sin(a), op.stretch ?? 1, op.tall ?? 1)
      point.value.copy(p)
      radius.value = r
      sphere.value = ball
      tint.value.set(color)
    },
  }
}
