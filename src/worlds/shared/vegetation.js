import { streets, islandPaths, atLava } from '../solara-isles/isles.js'
import { byPath } from '../saffron-rift/rift.js'
import { nearRoad } from '../highland-park/valley.js'
import * as T from 'three'
import { sceneryMaterial } from '../../core/art.js'
import { createFlora } from './flora.js'
import { quality } from '../../core/quality.js'

export function createVegetation({
  geometry,
  scene,
  platforms,
  session,
  route,
  surface,
  water,
  region,
  mountain,
  airSchool,
  avatar,
}) {
  const { group, rand } = geometry
  const { height } = surface
  const { wet } = water
  const { highlandDetail } = mountain
  const { runner } = avatar

  const grove = group(scene)
  const plantModel = createFlora(geometry)
  const focus = { value: runner.position }

  // Trees swap between three models and small plants between two. Each pair
  // dissolves across a wide band, one keeping exactly the pixels the other drops.
  const scale = quality.plants
  const bands = {
    tree: [
      [66, 88],
      [190, 235],
      [1e6, 1e6 + 1],
    ],
    small: [
      [62, 80],
      [1e6, 1e6 + 1],
    ],
  }
  for (const list of Object.values(bands))
    for (const band of list) band.forEach((d, i) => (band[i] = d * scale))
  const reaches = { tree: 760, small: 290 * scale }

  // Stipple only vegetation along the line of sight. Solid collision meshes keep their depth.
  function foliage(from, to, reach) {
    const material = sceneryMaterial({ side: T.DoubleSide, roughness: 0.9 })
    const span = { value: new T.Vector4(...from, ...to) }
    material.onBeforeCompile = (shader) => {
      shader.uniforms.runnerFocus = focus
      shader.uniforms.plantSpan = span
      shader.uniforms.plantReach = { value: reach }
      shader.vertexShader =
        'uniform vec4 plantSpan; uniform float plantReach; varying vec3 plantWorld; varying vec2 plantFade;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          [
            '#include <begin_vertex>',
            'float plantFar=distance(instanceMatrix[3].xyz,cameraPosition);',
            'plantFade=vec2(smoothstep(plantSpan.x,plantSpan.y,plantFar),smoothstep(plantSpan.z,plantSpan.w,plantFar));',
            // Grow out of the ground at the limit instead of appearing.
            'transformed*=1.-smoothstep(.72,1.,plantFar/plantReach);',
            'plantWorld=(modelMatrix*instanceMatrix*vec4(transformed,1.)).xyz;',
          ].join('\n'),
        )
      shader.fragmentShader =
        'uniform vec3 runnerFocus; varying vec3 plantWorld; varying vec2 plantFade;\n' +
        shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          [
            '#include <clipping_planes_fragment>',
            'vec3 eyeLine=runnerFocus+vec3(0.,1.,0.)-cameraPosition;',
            'float t=clamp(dot(plantWorld-cameraPosition,eyeLine)/max(dot(eyeLine,eyeLine),.001),0.,1.);',
            'float fade=smoothstep(.62,1.95,length(plantWorld-cameraPosition-eyeLine*t));',
            'float hash=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));',
            'if(hash>mix(.035,1.,fade)||hash>=plantFade.x||hash<plantFade.y)discard;',
          ].join('\n'),
        )
    }
    return material
  }
  const materials = Object.fromEntries(
    Object.entries(bands).map(([kind, list]) => [
      kind,
      list.map((to, i) => foliage(i ? list[i - 1] : [-2, -1], to, reaches[kind])),
    ]),
  )

  // Anything out of view is left out, apart from trees close enough to cast a
  // shadow. Plants inside a band go into both lists, with room for a few steps
  // before the next sort.
  const slack = 6
  let stands = []
  // Nearest first, so plants hidden behind others cost little.
  const order = [],
    squares = []
  const seen = { x: 1e9, y: 0, z: 0, dx: 0, dy: 0, dz: 0, fov: 0 }
  const forward = new T.Vector3()
  function sort(camera, force) {
    camera.getWorldDirection(forward)
    const { x, y, z } = camera.position
    const moved = Math.hypot(x - seen.x, y - seen.y, z - seen.z)
    const turned = forward.x * seen.dx + forward.y * seen.dy + forward.z * seen.dz
    if (!force && moved < 4 && turned > 0.9962 && Math.abs(camera.fov - seen.fov) < 3) return
    Object.assign(seen, { x, y, z, dx: forward.x, dy: forward.y, dz: forward.z, fov: camera.fov })
    const slope = Math.tan((camera.fov * Math.PI) / 360) * Math.hypot(1, camera.aspect) + 0.12
    for (const stand of stands) {
      const { data, count, levels, tree } = stand
      const steps = bands[tree ? 'tree' : 'small'],
        reach = reaches[tree ? 'tree' : 'small']
      const used = levels.map(() => 0)
      const put = (level, o) => {
        const target = levels[level].instanceMatrix.array,
          at = used[level]++ * 16
        for (let n = 0; n < 16; n++) target[at + n] = data[o + n]
      }
      order.length = 0
      for (let k = 0; k < count; k++) {
        const o = k * 16
        squares[k] = (data[o + 12] - x) ** 2 + (data[o + 13] - y) ** 2 + (data[o + 14] - z) ** 2
        if (squares[k] < reach * reach) order.push(k)
      }
      order.sort((a, b) => squares[a] - squares[b])
      for (const k of order) {
        const o = k * 16,
          dx = data[o + 12] - x,
          dy = data[o + 13] - y,
          dz = data[o + 14] - z,
          square = squares[k]
        const along = dx * forward.x + dy * forward.y + dz * forward.z
        const side = Math.sqrt(Math.max(0, square - along * along))
        const visible = along > -9 && side < Math.max(0, along) * slope + 17
        if (!visible) {
          if (tree && square < 12000) put(1, o)
          continue
        }
        const distance = Math.sqrt(square)
        for (let i = 0; i < steps.length; i++)
          if ((!i || distance > steps[i - 1][0] - slack) && distance < steps[i][1] + slack)
            put(i, o)
      }
      levels.forEach((m, i) => {
        const n = used[i]
        m.count = n
        m.visible = n > 0
        m.instanceMatrix.clearUpdateRanges()
        m.instanceMatrix.addUpdateRange(0, n * 16)
        m.instanceMatrix.needsUpdate = true
      })
    }
  }

  function vegetation() {
    for (const m of grove.children) m.dispose()
    grove.clear()
    stands = []
    seen.x = 1e9
    const solids = platforms.slice()
    const near = (x, z, r) =>
      solids.some((p) => Math.abs(p.x - x) < p.w / 2 + r && Math.abs(p.z - z) < p.d / 2 + r)
    function onRoad(x, z) {
      if (session.mode) return route.some((p) => Math.hypot(p.x - x, p.z - z) < 9)
      return nearRoad(x, z)
    }
    const species = Array.from({ length: 10 }, () => [])
    function plant(x, z, h, type) {
      const y = height(x, z)
      if (session.mode && (wet(x, z) || (session.mode > 3 && session.mode !== 16 && y > 60))) return
      if (
        !session.mode &&
        !region.worldIndex &&
        (wet(x, z) || y > 88 || (z < -90 && highlandDetail(x, z).distance < 4))
      )
        return
      species[type].push([x, y - h * 0.05, z, h])
      if (type < 6)
        platforms.push({ x, z, y: y + h * 0.63, w: h * 0.084, d: h * 0.084, kind: 'tree' })
    }
    if (region.isles) {
      for (let i = 0; i < 25200; i++) {
        const x = (rand() - 0.5) * 973,
          z = (rand() - 0.5) * 973,
          y = height(x, z)
        if (y < 6.9 || y > 101 || atLava(x, z) || Math.hypot(x - 392, z - 399) < 12) continue
        const tree = i % 3 === 0
        if (
          near(x, z, tree ? 3 : 1.3) ||
          Math.abs(height(x + 1, z) - y) + Math.abs(height(x, z - 1) - y) > 0.93
        )
          continue
        if (tree) {
          if (
            streets.some((path) =>
              path.some((p) => Math.abs(x - p.x) < 4 && Math.abs(z - p.z) < 4),
            ) ||
            islandPaths.some((path) =>
              path.some((p) => Math.abs(x - p.x) < 3.5 && Math.abs(z - p.z) < 3.5),
            )
          )
            continue
          const orchard = Math.hypot(x - 285, z - 278) < 69
          const t = orchard
            ? 4
            : y < 14 || rand() < 0.32
              ? i % 2
              : rand() < 0.17
                ? 3
                : rand() < 0.5
                  ? 5
                  : 2
          plant(x, z, 6 + rand() * (y > 27 ? 15 : 10), t)
        } else plant(x, z, 0.64 + rand() * 2.35, 6 + (i % 4))
      }
      for (const [x, z] of [
        [381, 400],
        [398, 386],
        [368, 393],
        [400, 407],
        [386, 373],
        [360, 380],
      ])
        plant(x, z, 12 + rand() * 5, 0)
    } else if (region.rift) {
      for (let i = 0; i < 8000; i++) {
        const x = (rand() - 0.5) * 648,
          z = (rand() - 0.5) * 648,
          y = height(x, z)
        const tree = i % 4 === 0
        if (
          y < 5.6 ||
          y > 79 ||
          Math.hypot(x, z) < 112 ||
          Math.hypot(x + 258, z - 256) < 12 ||
          byPath(x, z) ||
          near(x, z, tree ? 3 : 1)
        )
          continue
        if (Math.abs(height(x + 1, z) - y) + Math.abs(height(x, z + 1) - y) > 1.12) continue
        if (tree) {
          if (y < 13 || (x > 180 && z < -176)) plant(x, z, 6 + rand() * 9, rand() < 0.86 ? 0 : 3)
          else if (rand() < 0.47) plant(x, z, 2 + rand() * 3, 2)
        } else {
          const crystal = Math.hypot(x - 76, z - 246) < 87
          plant(
            x,
            z,
            crystal ? 1 + 4 * rand() : 0.48 + rand() * 1.65,
            crystal ? 9 : rand() < 0.4 ? 8 : i % 3 ? 6 : 7,
          )
        }
      }
      for (const [x, z] of [
        [-270, 245],
        [-245, 262],
        [-240, 250],
        [-268, 232],
        [-217, 249],
      ])
        plant(x, z, 9 + rand() * 5, 0)
    } else {
      if (!session.mode) {
        for (const [x, z] of [
          [25, 119],
          [55, 125],
          [89, 116],
        ])
          plant(x, z, 5.6, 2)
        for (let i = 0; i < 90; i++) {
          const a = i * 2.4,
            r = 56 + Math.sin(i * 35) * 6
          const x = 62 + r * Math.cos(a) * 1.14,
            z = 120 + r * Math.sin(a) * 0.87
          if (z > 154 || nearRoad(x, z) || near(x, z, 4) || Math.abs(z - 120) < 9) continue
          plant(x, z, 3.7 + 2.2 * Math.sin(i), i % 3)
        }
      }
      if (!session.mode)
        for (let i = 0; i < 105; i++) {
          const a = i * 2.4,
            x = -220 + Math.cos(a) * (65 + 7 * Math.sin(i)),
            z = 10 + Math.sin(a) * 61
          if (near(x, z, 4) || nearRoad(x, z) || wet(x, z)) continue
          plant(x, z, 5 + 2 * Math.sin(i * 2), i % 4)
        }
      if (!session.mode)
        for (const [x, z, h, t] of [
          [-9, -7, 8, 2],
          [11, -10, 8, 0],
          [-15, -18, 8, 4],
          [15, -22, 7, 3],
          [-14, 6, 7, 0],
          [16, 4, 7, 2],
          [-29, -34, 8, 5],
        ])
          plant(x, z, h, t)
      for (let i = 0; i < (session.mode ? 2000 : 6500); i++) {
        const x = (rand() - 0.5) * (session.mode ? 305 : 646),
          z = (rand() - 0.5) * (session.mode ? 285 : 646)
        const forest = !session.mode && Math.hypot((x + 128) * 1.12, z + 116) < 94
        const desert = session.mode === 2 || (!session.mode && Math.hypot(x + 216, z - 135) < 72)
        const pine = forest || z < -168 || session.mode === 3
        const tree = i % 4 === 0 || (forest && i % 3 === 0)
        if (
          !session.mode &&
          (Math.hypot(x + 255, z + 242) < 24 ||
            Math.hypot(x - 66, z - 180) < 18 ||
            (Math.abs(x - 164) < 36 && Math.abs(z + 80) < 36) ||
            (Math.abs(x + 38) < 34 && Math.abs(z + 246) < 36))
        )
          continue
        if (airSchool() && route.slice(1).some((p) => Math.hypot(x - p.x, z - p.z) < 44)) continue
        if (
          near(x, z, tree ? 3 : 0.42) ||
          onRoad(x, z) ||
          (!session.mode && Math.hypot(x + 21, z + 2) < 6)
        )
          continue
        if (tree) {
          if (
            !session.mode &&
            !forest &&
            (Math.sin(x * 0.057) + Math.cos(z * 0.05) < -0.48 || Math.hypot(x, z) < 36)
          )
            continue
          if (desert) {
            plant(x, z, 1 + rand() * 2, 9)
            continue
          }
          plant(
            x,
            z,
            (pine ? 8 : 5) + rand() * (forest ? 11 : 7),
            pine
              ? Math.floor(rand() * 2)
              : session.mode === 2
                ? 3 + Math.floor(rand() * 2)
                : 2 + Math.floor(rand() * 4),
          )
        } else
          plant(
            x,
            z,
            desert ? 1 + rand() : 0.45 + rand() * 0.9,
            desert ? 9 : 6 + Math.floor(rand() * 3),
          )
      }
      if (session.mode === 16)
        for (let i = 0; i < 900; i++) {
          const x = rand() * 260 - 56,
            z = -320 + rand() * 159
          const y = height(x, z)
          if (
            y < 38 ||
            wet(x, z) ||
            near(x, z, 3) ||
            onRoad(x, z) ||
            (Math.abs(x - 1) < 14 && z > -276)
          )
            continue
          if (Math.abs(y - height(x + 1, z)) + Math.abs(y - height(x, z + 1)) > 1.85) continue
          plant(x, z, 4 + rand() * 7, i % 2)
        }
      // Concentrate tall pines on both sides of the mountain approach.
      if (!session.mode)
        for (let i = 0; i < 580; i++) {
          const t = rand(),
            side = (rand() - 0.5) * 100,
            x = -148 + 110 * t + side,
            z = -98 - 148 * t + side * 0.7
          if (t > 0.79 || near(x, z, 3) || onRoad(x, z)) continue
          plant(x, z, 7 + rand() * 13, i % 2)
        }
    }
    const place = new T.Matrix4(),
      size = new T.Vector3()
    for (let t = 0; t < 10; t++) {
      const count = species[t].length
      if (!count) continue
      const data = new Float32Array(count * 16)
      species[t].forEach(([x, y, z, h], i) =>
        place
          .makeRotationY(rand() * 6.28)
          .scale(size.set(h, h, h))
          .setPosition(x, y, z)
          .toArray(data, i * 16),
      )
      const tree = t < 6,
        models = plantModel(region.worldIndex, t)
      const levels = (tree ? models : [models[0], models[2]]).map((model, i) => {
        const m = new T.InstancedMesh(model, materials[tree ? 'tree' : 'small'][i], count)
        m.instanceMatrix.setUsage(T.DynamicDrawUsage)
        m.count = 0
        m.frustumCulled = false
        m.castShadow = tree
        m.receiveShadow = true
        grove.add(m)
        return m
      })
      stands.push({ data, count, levels, tree })
    }
  }
  return { vegetation, sort }
}
