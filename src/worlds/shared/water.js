import { inTarn, lakeLevel } from '../solara-isles/wave-park.js'
import { waterline } from '../highland-park/valley.js'
import * as T from 'three'

export function createWater({ scene, session, region, surface }) {
  const { flooded, grid, heights, axisIndex, wideGrid, height } = surface

  // Water planes follow the same terrain triangles as collision. Shorelines
  // are clipped by depth, including where the river bends under a bridge.
  const waterMaterial = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: {
      time: { value: 0 },
      ocean: { value: false },
      mist: { value: 0.005 },
      sky: { value: new T.Color().setRGB(0.345, 0.831, 0.855) },
    },
    vertexShader: `attribute float depth;varying float v;varying vec2 p;
  void main(){v=depth;p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying float v; varying vec2 p;uniform float time;uniform bool ocean;uniform float mist;uniform vec3 sky;
 void main(){
 float ripple=sin(p.y*4.+time*2.+sin(p.x*.87+time))+sin(p.x*1.9-time+p.y*3.);
 // v measures depth to the bed in metres, including interpolated shores.
 float depth=smoothstep(.15,5.6,v);
 vec3 color=mix(vec3(.1,.83,.72),vec3(.006,.22,.37),depth);
 color=mix(color,vec3(.002,.088,.22),smoothstep(5.6,13.,v));
 color+=.23*smoothstep(1.77,2.,ripple)+.32*(1.-smoothstep(.05,.45,v+.13*ripple));
 gl_FragColor=vec4(color,mix(.39,.52,depth));
 if(ocean){
 float d=distance(cameraPosition.xz,p);
 float reef=.5+.5*sin(p.x*.034+sin(.1*p.y))*cos(.061*p.y);
 vec3 tropical=mix(vec3(.005,.49,.53),vec3(.006,.119,.272),smoothstep(2.,14.,v-reef*3.));
 float glint=.19*smoothstep(1.78,2.,ripple)*(1.-smoothstep(24.,136.,d));
 color=mix(color,tropical+glint,smoothstep(.1,1.6,v));
 float distanceToEye=length(vec3(cameraPosition.xz-p,cameraPosition.y-5.));
 float haze=max(1.-exp(-pow(distanceToEye*mist,2.)),smoothstep(418.,717.,d));
 gl_FragColor=vec4(mix(color,sky,haze),mix(mix(.36,.58,depth),1.,haze));
 }
 #include <colorspace_fragment>
 }`,
  })
  const waterMesh = new T.Mesh(new T.BufferGeometry(), waterMaterial)
  // The surface stays translucent over a swimmer or a jetty. Tint objects
  // below it in two passes, fading the bed out completely by 5.6 m.
  // All three draws share the clipped shoreline and test against scene depth.
  const waterLayers = [1.45, 3.65].map((level, i) => {
    const material = new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      uniforms: { level: { value: level } },
      vertexShader: waterMaterial.vertexShader,
      fragmentShader: `varying float v;uniform float level;
 void main(){
 float depth=smoothstep(level,5.6,v);
 vec3 color=mix(vec3(.022,.49,.47),vec3(.006,.22,.37),smoothstep(1.45,5.6,v));
 color=mix(color,vec3(.002,.088,.22),smoothstep(5.6,13.,v));
 gl_FragColor=vec4(color,depth*(level<2.?.65:1.));
 #include <colorspace_fragment>
  }`,
    })
    const layer = new T.Mesh(waterMesh.geometry, material)
    layer.position.y = -level
    layer.renderOrder = -2 - i
    return layer
  })
  waterMesh.renderOrder = -1
  scene.add(waterMesh, ...waterLayers)

  function waterAt(x, z) {
    const body = surface.liquidAt?.(x, z)
    return body?.kind === 'Water' ? body.level : seaLevel(x, z)
  }

  function seaLevel(x, z) {
    if (region.file) return region.file.ground.sea ?? -1000
    if (session.mode > 0 && session.mode < 4) return -0.65
    return session.mode === 16 && inTarn(x, z) ? lakeLevel : waterline
  }

  function floodNatural() {
    // Flood only connected triangles from known water sources, never isolated
    // low meadows. Edges use the exact intersections with the terrain mesh.
    flooded.fill(0)
    const stack = []
    function flood(k) {
      if (
        k >= 0 &&
        k < grid.stride * grid.zGrid.length &&
        !flooded[k] &&
        heights[k] < seaLevel(grid.xGrid[k % grid.stride], grid.zGrid[Math.floor(k / grid.stride)])
      ) {
        flooded[k] = 1
        stack.push(k)
      }
    }
    if (region.file || region.rift || region.isles || session.mode) {
      for (let k = 0; k < grid.stride * grid.zGrid.length; k++) flood(k)
    } else
      for (const [x, z] of [[-220, 12]])
        flood(
          Math.round(axisIndex(x, -164, 76)) + grid.stride * Math.round(axisIndex(z, -320, -92)),
        )
    while (stack.length) {
      const k = stack.pop()
      for (const delta of [-1, 1, grid.stride, -grid.stride, grid.stride - 1, 1 - grid.stride])
        flood(k + delta)
    }
  }

  function fillWater(geo) {
    waterMaterial.uniforms.ocean.value =
      region.isles || !!session.mode || (region.climate === 'isles' && !!region.file)
    for (const layer of [waterMesh, ...waterLayers]) layer.visible = true
    // Studio decides what stays connected after the ground has been edited.
    if (!surface.liquidAt) floodNatural()
    const points = [],
      depth = [],
      indices = geo.index.array,
      coords = geo.attributes.position
    for (let i = 0; i < indices.length; i += 3) {
      if (!flooded[indices[i]] && !flooded[indices[i + 1]] && !flooded[indices[i + 2]]) continue
      const poly = []
      const source = flooded[indices[i]]
        ? indices[i]
        : flooded[indices[i + 1]]
          ? indices[i + 1]
          : indices[i + 2]
      const level = seaLevel(coords.getX(source), coords.getZ(source))
      for (let j = 0; j < 3; j++) {
        const a = indices[i + j],
          b = indices[i + ((j + 1) % 3)]
        const x = coords.getX(a),
          z = coords.getZ(a)
        if (flooded[a]) poly.push([x, z, level - heights[a]])
        if (flooded[a] !== flooded[b]) {
          const t = (level - heights[a]) / (heights[b] - heights[a])
          poly.push([
            T.MathUtils.lerp(x, coords.getX(b), t),
            T.MathUtils.lerp(z, coords.getZ(b), t),
            0,
          ])
        }
      }
      for (let j = 2; j < poly.length; j++)
        for (const [x, z, d] of [poly[0], poly[j - 1], poly[j]]) {
          points.push(x, level, z)
          depth.push(d)
        }
    }
    if (region.isles || session.mode || (region.file && region.file.ground.sea !== null)) {
      // Carry open sea past the playable bounds to the hazy horizon.
      function openSea(x, z, u, v) {
        for (const [a, b] of [
          [x, z],
          [x, v],
          [u, z],
          [x, v],
          [u, v],
          [u, z],
        ]) {
          points.push(a, seaLevel(a, b), b)
          depth.push(17)
        }
      }
      const edge = region.wide ? wideGrid.at(-1) : 400
      openSea(-1400, -1400, 1400, -edge)
      openSea(-1400, edge, 1400, 1400)
      openSea(-1400, -edge, -edge, edge)
      openSea(edge, -edge, 1400, edge)
    }
    waterMesh.geometry.dispose()
    waterMesh.geometry = new T.BufferGeometry()
    for (const layer of waterLayers) layer.geometry = waterMesh.geometry
    waterMesh.geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    waterMesh.geometry.setAttribute('depth', new T.Float32BufferAttribute(depth, 1))
  }

  function wet(x, z) {
    if (surface.liquidAt) return surface.liquidAt(x, z)?.kind === 'Water'
    if (height(x, z) >= waterAt(x, z)) return false
    const u = axisIndex(x, -164, 76),
      v = axisIndex(z, -320, -92)
    const i = Math.floor(u),
      j = Math.floor(v),
      k = i + j * grid.stride
    return !!(
      flooded[k + 1] ||
      flooded[k + grid.stride] ||
      flooded[u - i + v - j <= 1 ? k : k + 1 + grid.stride]
    )
  }
  // Use depth at the feet, including the interpolated shoreline.

  function deepWater(x, z) {
    return wet(x, z) && waterAt(x, z) - height(x, z) >= 0.93
  }
  return { waterMaterial, waterMesh, waterLayers, waterAt, seaLevel, fillWater, wet, deepWater }
}
