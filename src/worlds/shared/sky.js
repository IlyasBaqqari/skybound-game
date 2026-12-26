import * as T from 'three'
import { makeBalloon } from './balloon.js'

export function createSky({ geometry, scene, getFocus }) {
  const { group, rand, mesh, white, rock, orange, batch } = geometry

  const scenery = group(scene)
  for (let i = 0; i < 85; i++) {
    let a = rand() * 6.28,
      r = 550 + rand() * 90,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r - 30,
      h = 85 + rand() * 110
    if (Math.abs(x) < 26 && z < 32) continue
    mesh(scenery, new T.ConeGeometry(68 + rand() * 35, h, 7), 0x48759d, x, -52 + h / 2, z)
    if (h > 145)
      mesh(scenery, new T.ConeGeometry(16, h * 0.18, 7), white, x, -52 + h * 0.91 + 0.2, z)
  }
  const clouds = group(scene)
  for (let i = 0; i < 108; i++) {
    const a = rand() * 6.28,
      r = 130 + rand() * 360,
      x = Math.sin(a) * r,
      z = Math.cos(a) * r - 32,
      y = 115 + rand() * 24
    if (Math.hypot(x + 38, z + 246) < 105 || (x > -60 && x < 195 && z < -40 && z > -260)) continue
    for (let j = -2; j <= 2; j++)
      rock(
        clouds,
        0xffffff,
        x + j * 15,
        y,
        z + rand() * 8,
        20,
        9 + rand() * 12 - Math.abs(j) * 3,
        20,
      )
  }

  // Highland Park's own balloons. Other worlds can place them as props.
  const balloons = group(scene)
  function balloon(x, y, z, s, c) {
    const g = group(balloons, x, y, z)
    g.scale.setScalar(s)
    makeBalloon(geometry, g, c)
  }
  balloon(-25, 14, -52, 1.6, orange)
  balloon(23, 15, -65, 2, 0xff4e42)
  balloon(12, 12, 46, 1.5, orange)
  balloon(-190, 87, -172, 4, orange)
  balloon(132, 69, -123, 4, 0xf53b42)
  balloon(172, 90, 184, 5, orange)
  batch(scenery)
  batch(balloons)

  // Clouds thin out near the camera and the runner, so they never hide either.
  function cloudBatch(g) {
    batch(g)
    nearFade(g.children[0].material)
  }
  function nearFade(material) {
    material.onBeforeCompile = (shader) => {
      shader.uniforms.focus = { value: getFocus() }
      shader.vertexShader =
        'varying vec3 cloudPos;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n\n vec4 puff=vec4(position,1.);\n#ifdef USE_INSTANCING\n puff=instanceMatrix*puff;\n#endif\n cloudPos=(modelMatrix*puff).xyz;',
        )
      shader.fragmentShader =
        'varying vec3 cloudPos;uniform vec3 focus;\n' +
        shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          `#include <clipping_planes_fragment>
 float nearest=min(distance(cameraPosition,cloudPos),distance(focus,cloudPos));
 float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
   if(noise>smoothstep(2.,21.,nearest))discard;`,
        )
    }
  }
  cloudBatch(clouds)
  // Keep the island cloud bank clear of the caldera and its launch line.
  const tradeClouds = group(scene)
  for (let i = 0; i < 80; i++) {
    const x = Math.sin(i * 3.75) * 465,
      z = Math.cos(i * 0.751) * 480
    if (
      Math.hypot(x + 276, z + 278) < 177 ||
      (Math.abs(z + 266) < 69 && x < 0) ||
      (Math.abs(z - 321) < 52 && x < 0)
    )
      continue
    for (let j = -2; j <= 2; j++)
      rock(
        tradeClouds,
        0xfffaff,
        x + j * 12,
        127 + 21 * Math.sin(i * 9),
        z + 5 * Math.cos(j),
        16,
        12 - 3 * Math.abs(j),
        14,
      )
  }
  cloudBatch(tradeClouds)
  return { scenery, balloons, clouds, cloudBatch, nearFade, tradeClouds }
}
