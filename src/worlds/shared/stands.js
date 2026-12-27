import * as T from 'three'
import { sceneryMaterial } from '../../core/art.js'
import { quality } from '../../core/quality.js'
import { createFlora } from './flora.js'

// Draws every tree and small plant. A stand is all the plants of one species.
// Each frame shows only those in view, with simpler models further away.
export function createStands({ geometry, scene, runner }) {
  const { group } = geometry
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
  const list = []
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
    for (const stand of list) {
      const { data, colors, count, levels, tree, girth } = stand
      const steps = bands[tree ? 'tree' : 'small'],
        reach = reaches[tree ? 'tree' : 'small']
      const used = levels.map(() => 0)
      const put = (level, o) => {
        const { instanceMatrix, instanceColor } = levels[level],
          at = used[level]++
        for (let n = 0; n < 16; n++) instanceMatrix.array[at * 16 + n] = data[o + n]
        if (colors)
          for (let n = 0; n < 3; n++) instanceColor.array[at * 3 + n] = colors[(o / 16) * 3 + n]
      }
      order.length = 0
      for (let k = 0; k < count; k++) {
        const o = k * 16,
          dx = data[o + 12] - x,
          dy = data[o + 13] - y,
          dz = data[o + 14] - z,
          square = dx * dx + dy * dy + dz * dz
        if (square >= reach * reach) continue
        const along = dx * forward.x + dy * forward.y + dz * forward.z
        const side = Math.sqrt(Math.max(0, square - along * along))
        const visible = along > -girth / 2 && side < Math.max(0, along) * slope + girth
        if (!visible) {
          if (tree && square < 12000) put(1, o)
          continue
        }
        squares[k] = square
        order.push(k)
      }
      order.sort((a, b) => squares[a] - squares[b])
      for (const k of order) {
        const distance = Math.sqrt(squares[k])
        for (let i = 0; i < steps.length; i++)
          if ((!i || distance > steps[i - 1][0] - slack) && distance < steps[i][1] + slack)
            put(i, k * 16)
      }
      levels.forEach((m, i) => {
        const n = used[i]
        m.count = n
        m.visible = n > 0
        for (const list of [m.instanceMatrix, m.instanceColor]) {
          if (!list) continue
          list.clearUpdateRanges()
          list.addUpdateRange(0, n * list.itemSize)
          list.needsUpdate = true
        }
      })
    }
  }

  // Sort again before the next frame, after a plant has moved.
  function touch() {
    seen.x = 1e9
  }

  function clear() {
    for (const m of grove.children) m.dispose()
    grove.clear()
    list.length = 0
    touch()
  }

  // `data` holds one matrix after another. Change it in place, then call touch.
  // Give a species, or three models of your own from the fullest to the simplest.
  function add({ world, species, models, tree = species < 6, data, colors, count, girth = 17 }) {
    models ??= plantModel(world, species)
    const levels = (tree ? models : [models[0], models[2]]).map((model, i) => {
      const m = new T.InstancedMesh(model, materials[tree ? 'tree' : 'small'][i], count)
      m.instanceMatrix.setUsage(T.DynamicDrawUsage)
      if (colors) {
        m.instanceColor = new T.InstancedBufferAttribute(new Float32Array(count * 3), 3)
        m.instanceColor.setUsage(T.DynamicDrawUsage)
      }
      m.count = 0
      m.frustumCulled = false
      m.castShadow = tree
      m.receiveShadow = true
      grove.add(m)
      return m
    })
    const stand = { species, shape: models[2], data, colors, count, levels, tree, girth }
    list.push(stand)
    touch()
    return stand
  }
  function remove(stand) {
    if (!list.includes(stand)) return
    for (const m of stand.levels) {
      m.removeFromParent()
      m.dispose()
    }
    list.splice(list.indexOf(stand), 1)
    touch()
  }
  return { list, grove, focus, plantModel, sort, touch, add, remove, clear }
}
