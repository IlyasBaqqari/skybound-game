import { foothillHeight } from '../../levels/foothills.js'
import { finish } from '../format/materials.js'
import { groundOf } from '../format/surfaces.js'
import { hasLagoon, tidalHeight } from '../solara-isles/wave-park.js'
import { islandFloor, islandColor, shadeBrasa } from '../solara-isles/isles.js'
import { basin, sandColor } from '../saffron-rift/rift.js'
import { approachTerrain } from '../highland-park/speedways.js'
import { bankDistance, lakeRadius, relief, valleyFloor } from '../highland-park/valley.js'
import * as T from 'three'
import { createGround } from './ground.js'
import { spanOf } from './grid.js'

// Ground colours, made once because a world asks for them at every point.
const tones = {
    meadow: 0x9cb650,
    hillside: 0x568f4c,
    heath: 0x7f8a5c,
    scree: 0x8f8794,
    snow: 0xf3f9ff,
    wood: 0x3c7a48,
    quarry: 0xe0b57a,
    sand: 0xe8d19a,
    clay: 0xd69b5e,
    redClay: 0xb65a37,
    ice: 0xa3bccb,
    paleIce: 0xf2f7ff,
    cliff: 0x92857d,
    clayCliff: 0xa54a2a,
    quarryCliff: 0xb15d3a,
  },
  land = Object.fromEntries(Object.entries(tones).map(([name, hex]) => [name, new T.Color(hex)])),
  { smoothstep } = T.MathUtils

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
  fileWorlds,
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
    let top = 10 + 3 * noise - 16 * (1 - smoothstep(inlet, 6, 28)),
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
    const bluff = smoothstep(nearest + noise * 2, 17, 68) * smoothstep(inlet, 5, 34)
    return Math.min(limit, Math.max(top, top + (fold - top) * bluff))
  }

  const c = new T.Color()
  function cliffColor(x, z) {
    if (session.mode) return session.mode === 2 ? land.clayCliff : land.cliff
    const quarry = Math.hypot((x + 216) / 50, (z - 135) / 90)
    return c.copy(land.cliff).lerp(land.quarryCliff, 1 - smoothstep(quarry, 0.9, 1.2))
  }

  // Every point once took a roll of the shared dice, and the scenery is laid out by the rest.
  const spare = rand

  function landscape() {
    ground?.material.dispose()
    const geo = new T.PlaneGeometry(800, 800, grid.stride - 1, grid.zGrid.length - 1).rotateX(
      -Math.PI / 2,
    )
    const coords = geo.attributes.position,
      colors = new Float32Array(coords.count * 3),
      cliffs = new Float32Array(coords.count * 3)
    for (let i = 0; i < coords.count; i++) {
      const x = grid.xGrid[i % grid.stride],
        z = grid.zGrid[Math.floor(i / grid.stride)]
      coords.setX(i, x)
      coords.setZ(i, z)
      const span = spanOf(region)
      geo.attributes.uv.setXY(i, 0.5 + x / span, 0.5 - z / span)
      if (region.file) {
        const y = fileWorlds().height(x, z)
        heights[i] = y
        coords.setY(i, y)
        fileWorlds()
          .color(x, y, z)
          .toArray(colors, i * 3)
        fileWorlds()
          .cliff(x, y, z)
          .toArray(cliffs, i * 3)
        continue
      }
      if (region.isles) {
        const y = islandFloor(x, z)
        heights[i] = y
        coords.setY(i, y)
        islandColor(x, y, z).toArray(colors, i * 3)
        islandColor(x, y, z, true).toArray(cliffs, i * 3)
        continue
      }
      if (region.rift) {
        const y = basin(x, z)
        heights[i] = y
        coords.setY(i, y)
        sandColor(x, y, z).toArray(colors, i * 3)
        sandColor(x, y, z, true).toArray(cliffs, i * 3)
        spare()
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
          const w = 1 - smoothstep(d, r, r + 90)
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
          smoothstep(edge + 8 * Math.sin(0.051 * x + 0.039 * z), 329, 393),
        )
      }
      heights[i] = y
      coords.setY(i, y)
      c.copy(land.meadow).lerp(land.hillside, Math.min(1, y / 48))
      if (y > 46) c.lerp(land.heath, smoothstep(y, 46, 70))
      if (y > 65) c.lerp(land.scree, smoothstep(y, 65, 98))
      if (y > 96) c.lerp(land.snow, smoothstep(y + 5 * Math.sin(x * 0.31 + z * 0.16), 98, 138))
      if (!session.mode) {
        const wood = Math.hypot(x + 128, z + 115),
          quarry = Math.hypot(x + 216, z - 135)
        c.lerp(land.wood, 0.46 * (1 - smoothstep(wood, 80, 100)))
        c.lerp(land.quarry, 1 - smoothstep(quarry, 57, 73))
      }
      if (session.mode > 3 && y < 8) c.lerp(land.sand, 1 - smoothstep(y, 5, 8))
      if (
        !session.mode &&
        (Math.hypot((x - 62) * 0.82, z - 120) < 54 ||
          lakeRadius(x, z) < 1.16 ||
          bankDistance(x, z) < 3)
      )
        c.lerp(land.sand, 1 - smoothstep(y, 5, 7.6))
      if (session.mode === 2) c.copy(land.clay).lerp(land.redClay, smoothstep(y, 6, 24))
      if (session.mode === 3) c.copy(land.ice).lerp(land.paleIce, smoothstep(y, 1, 16))
      c.toArray(colors, i * 3)
      cliffColor(x, z).toArray(cliffs, i * 3)
      spare()
    }
    fillWater(geo)
    geo.computeVertexNormals()
    geo.setAttribute('color', new T.BufferAttribute(colors, 3))
    geo.setAttribute('cliff', new T.BufferAttribute(cliffs, 3))
    const material = new T.MeshStandardMaterial({
      vertexColors: true,
      roughness: 1,
      defines: {
        STANDARD: '',
        ART_GROUND: '',
        ART_TRACK: '',
        ...(region.climate === 'rift' && !session.mode && { ART_STRATA: '' }),
      },
    })
    material.userData.shared = true
    ground = createGround(terrain, { geometry: geo, material, grid, heights })
    // A world file is sculpted and dug before it settles, and Studio never stops.
    if (region.file || region.studio) ground.editable()
    else ground.settle(seabed, slip)
  }

  // Colour of the ground at a point, for anything that grows from it.
  function tint(x, z, out) {
    if (surface.toneAt?.(x, z, out)) return out
    const i = Math.round(surface.axisIndex(x, -164, 76)) || 0,
      j = Math.round(surface.axisIndex(z, -320, -92)) || 0
    return out.fromBufferAttribute(ground.geometry.attributes.color, i + grid.stride * j)
  }

  function field() {
    landscape()
    const lavaRock = region.isles && !region.file
    ground.material.customProgramCacheKey = () =>
      lavaRock ? 'solara' : region.climate === 'rift' ? 'rift' : 'highlands'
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
    if (region.file)
      finish(ground.material, {
        surface: groundOf(region.file),
        effect: region.file.ground.effect,
      })
  }
  // `ground` is only there once the first world has been laid out.
  return {
    field,
    tint,
    get ground() {
      return ground
    },
  }
}
