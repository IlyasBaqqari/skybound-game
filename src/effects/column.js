import * as T from 'three'

const shaft = new T.CylinderGeometry(0.5, 0.62, 43, 20, 1, true).translate(0, 21.5, 0)
const time = { value: 0 }

// A soft shaft of light that marks something worth finding. Terrain still hides
// it, but the world's haze does not. Motes and slow ribbons rise inside.
export function column(color) {
  const material = new T.MeshBasicMaterial({
    transparent: true,
    depthWrite: false,
    fog: false,
    color,
    side: T.DoubleSide,
  })
  material.forceSinglePass = true
  material.onBeforeCompile = (shader) => {
    shader.uniforms.columnTime = time
    shader.vertexShader =
      'varying vec2 columnUV;varying float columnEdge;\n' +
      shader.vertexShader
        .replace('#include <uv_vertex>', '#include <uv_vertex>\ncolumnUV=uv;')
        .replace(
          '#include <project_vertex>',
          `#include <project_vertex>
 columnEdge=abs(dot(normalize(normalMatrix*normal),normalize(-mvPosition.xyz)));`,
        )
    shader.fragmentShader =
      'varying vec2 columnUV;varying float columnEdge;uniform float columnTime;\n' +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `#include <color_fragment>
 float h=columnUV.y,t=columnTime;
 float fade=pow(1.-h,1.6);
 // Two sets of ribbons wind round the shaft at different speeds.
 float a=sin(columnUV.x*18.85+h*9.-t*1.1),b=sin(columnUV.x*31.42-h*14.-t*1.7);
 float ribbon=.55+.3*smoothstep(.2,.9,a)+.25*smoothstep(.5,.95,b);
 diffuseColor.a*=fade*ribbon*smoothstep(0.,.75,columnEdge)*.62;`,
      )
  }
  const beam = new T.Mesh(shaft, material)
  beam.renderOrder = 2
  beam.onBeforeRender = () => {
    time.value = (performance.now() / 1000) % 1000
  }
  return beam
}
