import { foothillHeight } from '../../levels/foothills.js'
import { hasLagoon, tidalHeight } from '../solara-isles/wave-park.js'
import { islandFloor, islandColor, shadeBrasa } from '../solara-isles/isles.js'
import { basin, sandColor } from '../saffron-rift/rift.js'
import { approachTerrain } from '../highland-park/speedways.js'
import { bankDistance, lakeRadius, relief, valleyFloor } from '../highland-park/valley.js'
import * as T from 'three'
import { joinCells, tileSurface } from '../../core/tiles.js'

export function createLandscape({
  session,
  platforms,
  airSchool,
  scene,
  surface,
  region,
  geometry,
  collections,
  mountain,
  canyonBed,
  water,
  paving,
}) {
  const { grid, heights } = surface
  const { rand } = geometry
  const { regions } = collections
  const { peakX, peakZ, alpineHeight } = mountain
  const { fillWater, seabed, slip, waterMaterial } = water

  const terrain = new T.Group()
  scene.add(terrain)
  let ground
  // Each flight links two ridgelines. Use the same mesh for feet and flight clearance.

  function ridgeFloor(x, z) {
    const ripple =
      Math.sin(x * 0.18 + z * 0.12) * 3 +
      Math.cos(z * 0.225) * 2 +
      Math.sin(x * 0.54 - z * 0.38) * 1.5
    // The high paths run above forested spurs, with a tidal inlet winding
    // between them. Keep cliffs clear of both the pads and the final glide.
    const u = x + session.mode * 57,
      v = z - session.mode * 23
    const inlet = Math.abs(x + 23 * Math.sin(z * 0.034 + session.mode) - 42)
    const noise = Math.sin(u * 0.037) * Math.cos(v * 0.05) + 0.53 * Math.sin(v * 0.087 + u * 0.014)
    const slope = 2.5 + 0.42 * Math.cos(x * 0.086 + z * 0.071)
    let top = 10 + 3 * noise - 16 * (1 - T.MathUtils.smoothstep(inlet, 6, 28)),
      limit = Infinity,
      nearest = Infinity
    for (const p of platforms) {
      if (p.kind === 'start') continue
      const dx = Math.max(0, Math.abs(x - p.x) - p.w * 0.5)
      const dz = Math.max(0, Math.abs(z - p.z) - p.d * 0.5)
      const d = Math.sqrt(dx * dx + dz * dz)
      limit = Math.min(limit, p.y - 12 + Math.max(0, d - 14) * 2)
      nearest = Math.min(nearest, d)
      top = Math.max(top, p.y - 13 - d * slope + ripple)
    }
    const peak =
      airSchool() || session.mode === 15
        ? 19
        : session.mode === 4 || session.mode === 5
          ? 104
          : session.mode === 14
            ? 46
            : 72
    const fold =
      (0.54 + 0.31 * noise + 0.13 * Math.cos(v * 0.022 + u * 0.041)) * peak + ripple * 0.46
    const bluff =
      T.MathUtils.smoothstep(nearest + noise * 2, 17, 68) * T.MathUtils.smoothstep(inlet, 5, 34)
    return Math.min(limit, Math.max(top, top + (fold - top) * bluff))
  }

  function landscape() {
    ground?.material.dispose()
    const geo = new T.PlaneGeometry(800, 800, grid.stride - 1, grid.zGrid.length - 1).rotateX(
      -Math.PI / 2,
    )
    const coords = geo.attributes.position,
      colors = []
    for (let i = 0; i < coords.count; i++) {
      const x = grid.xGrid[i % grid.stride],
        z = grid.zGrid[Math.floor(i / grid.stride)]
      coords.setX(i, x)
      coords.setZ(i, z)
      const span = region.isles ? 1080 : 800
      geo.attributes.uv.setXY(i, 0.5 + x / span, 0.5 - z / span)
      if (region.isles) {
        const y = islandFloor(x, z)
        heights[i] = y
        coords.setY(i, y)
        islandColor(x, y, z).toArray(colors, i * 3)
        continue
      }
      if (region.rift) {
        const y = basin(x, z)
        heights[i] = y
        coords.setY(i, y)
        sandColor(x, y, z)
          .multiplyScalar(0.94 + rand() * 0.095)
          .toArray(colors, i * 3)
        continue
      }
      let y
      if (session.mode)
        y = hasLagoon(session.mode)
          ? -7 + 2 * Math.cos(x * 0.043) * Math.sin(z * 0.072)
          : session.mode > 3
            ? ridgeFloor(x, z)
            : foothillHeight(session.mode, x, z)
      else {
        y = 5 + 4 * Math.sin(x * 0.046) * Math.cos(z * 0.032) + 3 * Math.cos(z * 0.075 + x * 0.02)
        y += relief(x, z)
        for (const [, cx, cz, h, r] of regions) {
          const d = Math.hypot(cx - x, cz - z)
          const w = 1 - T.MathUtils.smoothstep(d, r, r + 90)
          y = T.MathUtils.lerp(y, h, w)
        }
        for (const [, cx, cz, h, r] of regions) if (Math.hypot(cx - x, cz - z) < r) y = h
        y = valleyFloor(x, z, Math.max(6.6, y))
        if (Math.hypot(x - peakX, z - peakZ) < 166) y = alpineHeight(x, z, y)
        if (Math.hypot(x, z) > 33) y = approachTerrain(x, z, y)
      }
      if (hasLagoon(session.mode))
        for (const [u, v, r, h] of [
          [-78, 82, 37, 40],
          [-255, -88, 58, 61],
          [184, 123, 52, 35],
          [129, -226, 48, 39],
          [-245, 221, 39, 28],
        ]) {
          const q = Math.hypot(x - u, z - v) / r
          if (q < 1) y = Math.max(y, h * (1 - q) + Math.sin(x * 0.42) * 2 - 4)
        }
      if (session.mode === 5) y = canyonBed(x, z, y)
      if (session.mode === 28)
        y = -8 + Math.min(1, Math.max(0, (Math.hypot(x - 181, z - 26) - 48) / 32)) * (y + 8)
      if (session.mode === 16) y = tidalHeight(x, z, y)
      if (session.mode) {
        // Fold the perimeter into an offshore shelf. A wavy coast replaces the
        // straight mesh edges, with open sea beyond the last terrain triangle.
        const edge = Math.max(Math.abs(x), Math.abs(z)) + 0.19 * Math.min(Math.abs(x), Math.abs(z))
        y = T.MathUtils.lerp(
          y,
          -14,
          T.MathUtils.smoothstep(edge + 8 * Math.sin(0.051 * x + 0.039 * z), 329, 393),
        )
      }
      heights[i] = y
      coords.setY(i, y)
      const c = new T.Color(0x9cb650).lerp(new T.Color(0x568f4c), Math.min(1, y / 48))
      if (y > 46) c.lerp(new T.Color(0x7f8a5c), T.MathUtils.smoothstep(y, 46, 70))
      if (y > 65) c.lerp(new T.Color(0x8f8794), T.MathUtils.smoothstep(y, 65, 98))
      if (y > 96)
        c.lerp(
          new T.Color(0xf3f9ff),
          T.MathUtils.smoothstep(y + 5 * Math.sin(x * 0.31 + z * 0.16), 98, 138),
        )
      if (!session.mode && Math.hypot(x + 128, z + 115) < 90) c.lerp(new T.Color(0x3c7a48), 0.46)
      if (!session.mode && Math.hypot(x + 216, z - 135) < 65) c.set(0xe0b57a)
      if (session.mode > 3 && y < 8)
        c.lerp(new T.Color(0xe8d19a), 1 - T.MathUtils.smoothstep(y, 5, 8))
      if (
        !session.mode &&
        (Math.hypot((x - 62) * 0.82, z - 120) < 54 ||
          lakeRadius(x, z) < 1.16 ||
          bankDistance(x, z) < 3)
      )
        c.lerp(new T.Color(0xe8d19a), 1 - T.MathUtils.smoothstep(y, 5, 7.6))
      if (session.mode === 2)
        c.set(0xd69b5e).lerp(new T.Color(0xb65a37), T.MathUtils.smoothstep(y, 6, 24))
      if (session.mode === 3)
        c.set(0xa3bccb).lerp(new T.Color(0xf2f7ff), T.MathUtils.smoothstep(y, 1, 16))
      c.multiplyScalar(0.94 + rand() * 0.1).toArray(colors, i * 3)
    }
    fillWater(geo)
    geo.computeVertexNormals()
    for (let i = 0; i < coords.count; i++) {
      const ny = geo.attributes.normal.getY(i)
      if (region.isles) {
        if (ny < 0.78)
          islandColor(coords.getX(i), coords.getY(i), coords.getZ(i), ny).toArray(colors, i * 3)
        continue
      }
      if (region.rift) {
        if (ny < 0.77)
          sandColor(coords.getX(i), coords.getY(i), coords.getZ(i), ny).toArray(colors, i * 3)
        continue
      }
      if (ny < 0.69) {
        const c = new T.Color(0x6f6678).lerp(new T.Color(0xa0917f), ny)
        if (session.mode === 2) c.set(0xa54a2a)
        if (
          !session.mode &&
          Math.abs(coords.getX(i) + 216) < 50 &&
          Math.abs(coords.getZ(i) - 135) < 90
        )
          c.set(0xb15d3a)
        c.multiplyScalar(0.94 + 0.08 * Math.sin(coords.getY(i) * 0.85)).toArray(colors, i * 3)
      }
    }
    geo.setAttribute('color', new T.Float32BufferAttribute(colors, 3))
    const material = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 1,
      defines: { STANDARD: '', ART_GROUND: '', ART_TRACK: '' },
    })
    ground = { colors: geo.attributes.color, material }
    geo.setIndex(joinCells(geo.index.array, grid.stride, seabed, slip))
    tileSurface(terrain, geo, material)
    for (const tile of terrain.children) {
      tile.receiveShadow = true
      // Drawn after the scenery, so ground hidden behind it costs nothing.
      tile.renderOrder = 1
    }
  }

  // Colour of the ground at a point, for anything that grows from it.
  function tint(x, z, out) {
    const i = Math.round(surface.axisIndex(x, -164, 76)) || 0,
      j = Math.round(surface.axisIndex(z, -320, -92)) || 0
    return out.fromBufferAttribute(ground.colors, i + grid.stride * j)
  }

  function field() {
    landscape()
    const lavaRock = region.isles
    ground.material.customProgramCacheKey = () => (lavaRock ? 'solara' : 'highlands')
    ground.material.onBeforeCompile = (shader) => {
      shader.uniforms.paths = { value: paving }
      shader.vertexShader =
        'varying vec2 trailUV;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\n trailUV=uv;',
        )
      shader.fragmentShader =
        'uniform sampler2D paths; varying vec2 trailUV;\n' +
        shader.fragmentShader.replace(
          '#include <color_fragment>',
          `#include <color_fragment>
 // Trodden edges wander, and the surface breaks into gravel up close.
 vec2 fray=vec2(texture2D(artDetail,trailUV*61.).r,texture2D(artDetail,trailUV.yx*61.+.5).r)-.5;
 vec4 track=texture2D(paths,trailUV+fray*.0011);
 float grit=texture2D(artDetail,trailUV*173.).r;
 float artPaved=smoothstep(.28,.72,track.a+.35*(grit-.5));
 diffuseColor.rgb=mix(diffuseColor.rgb,track.rgb/max(track.a,.4)*(.84+.3*grit),artPaved);`,
        )
      if (lavaRock) shadeBrasa(shader, waterMaterial.uniforms.time)
    }
  }
  return { field, tint }
}
