import * as T from 'three'
import { edgeNumbers, tipNames, tipShader } from '../worlds/format/brush.js'
import { acrossOf } from '../worlds/format/mould.js'

// Apply to the base terrain and its local 3D patches; no extra terrain draw.
export function brushMask() {
  const point = { value: new T.Vector3() },
    radius = { value: 0 },
    sphere = { value: false },
    tip = { value: 0 },
    // Turn, as a cosine and sine, then stretch and height.
    fit = { value: new T.Vector4(1, 0, 1, 1) },
    tint = { value: new T.Color() },
    // A brush that goes straight along the view, and the two ways across it.
    sight = { value: false },
    across = [{ value: new T.Vector3() }, { value: new T.Vector3() }],
    // How uneven the edge is, and where its bumps are measured from.
    edge = { value: new T.Vector4(0, 0, 1, 1) },
    seed = { value: 0 },
    from = { value: new T.Vector3() }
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
        brushSight: sight,
        brushU: across[0],
        brushV: across[1],
        brushEdge: edge,
        brushSeed: seed,
        brushFrom: from,
      })
      shader.vertexShader =
        'varying vec3 soil;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nsoil=(modelMatrix*vec4(position,1.)).xyz;',
        )
      shader.fragmentShader =
        'varying vec3 soil; uniform vec3 brushPoint,brushTint; uniform float brushRadius; uniform bool brush3D,brushSight; uniform vec3 brushU,brushV,brushFrom; uniform vec4 brushEdge; uniform int brushTip,brushSeed; uniform vec4 brushFit;\n' +
        tipShader +
        '\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
       if(brushRadius>0.){
         vec3 v=soil-brushPoint;
         vec2 a=brushSight?vec2(dot(v,brushU),dot(v,brushV)):v.xz;
         vec2 q=vec2(a.x*brushFit.x-a.y*brushFit.y,(a.x*brushFit.y+a.y*brushFit.x)/brushFit.z)/brushRadius;
         float r=tipRadius(q),h=abs(v.y)/(brushRadius*brushFit.w);
         if(brushSight) r=max(r,length(v)/(brushRadius*3.));
         else if(brush3D) r=brushTip==0?length(vec2(r,h)):max(r,h);
         if(brushEdge.x>0.){ vec3 e=soil-brushFrom; if(!brush3D) e.y=0.; r+=edgeStray(e,brushEdge,brushSeed); }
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
      sight.value = !!op.sight
      if (op.sight) {
        const [ux, uy, vx, vy, vz] = acrossOf(...op.sight)
        across[0].value.set(ux, uy, 0)
        across[1].value.set(vx, vy, vz)
      }
      edge.value.set(...edgeNumbers({ ...op, radius: r }))
      seed.value = op.seed ?? 0
      from.value.copy(op.from ?? p)
    },
  }
}
