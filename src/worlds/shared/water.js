import { inTarn, lakeLevel } from '../solara-isles/wave-park.js'
import { waterline } from '../highland-park/valley.js'
import * as T from 'three'
import { climates } from '../../core/climate.js'
import { tileSurface } from '../../core/tiles.js'

// Water at least this deep is swum in rather than waded through.
export const SWIM_DEPTH = 0.93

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
      sky: { value: new T.Color() },
      horizon: { value: new T.Color() },
      sun: { value: new T.Vector3() },
      glow: { value: new T.Color() },
    },
    vertexShader: `attribute float depth;varying float v;varying vec2 p;
  void main(){v=depth;p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying float v; varying vec2 p;uniform float time;uniform bool ocean;uniform float mist;
 uniform vec3 sky,horizon,sun,glow;
 vec2 wave(vec2 q,vec2 way,float size,float pace){return way*cos(dot(q,way)*size+time*pace)*size;}
 float cell(vec2 q){vec2 i=floor(q),f=fract(q);f=f*f*(3.-2.*f);
 vec4 h=fract(sin(vec4(dot(i,vec2(127.1,311.7)),dot(i+vec2(1.,0.),vec2(127.1,311.7)),dot(i+vec2(0.,1.),vec2(127.1,311.7)),dot(i+1.,vec2(127.1,311.7))))*43758.5);
 return mix(mix(h.x,h.y,f.x),mix(h.z,h.w,f.x),f.y);}
 void main(){
 vec3 toEye=vec3(cameraPosition.x-p.x,cameraPosition.y-5.,cameraPosition.z-p.y);
 float d=length(toEye);
 vec3 look=toEye/d;
 float near=1.-smoothstep(12.,110.,d);
 // Broad swell, with finer chop that settles down before it can shimmer.
 vec2 bend=p+1.6*vec2(sin(p.y*.21+time*.3),sin(p.x*.17-time*.24))+2.4*cell(p*.19);
 vec2 slope=.05*mix(.25,1.,near)*(wave(bend,vec2(.8,.6),.42,.9)+wave(bend,vec2(-.45,.89),.63,-1.1))*(.35+1.3*cell(p*.06+time*.05));
 slope+=near*.022*(wave(bend,vec2(.96,-.28),1.9,1.7)+wave(bend,vec2(.3,.95),2.7,-2.1)+wave(bend,vec2(-.7,.71),4.1,2.6));
 vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
 // v measures depth to the bed in metres, including interpolated shores.
 float depth=smoothstep(.1,5.6,v);
 vec3 color=mix(vec3(.16,.62,.56),vec3(.012,.2,.3),depth);
 color=mix(color,vec3(.006,.085,.19),smoothstep(5.,14.,v));
 if(ocean){
 float reef=cell(p*.045)*.65+cell(p*.13+7.)*.35;
 vec3 tropical=mix(vec3(.03,.46,.48),vec3(.008,.15,.29),smoothstep(1.,13.,v-reef*5.));
 color=mix(color,tropical,smoothstep(.1,1.6,v));
 }
 float fresnel=.03+.72*pow(1.-max(dot(n,look),0.),4.);
 vec3 away=reflect(-look,n);
 color=mix(color,mix(horizon,sky,smoothstep(0.,.55,away.y)),fresnel);
 float spark=pow(max(dot(away,sun),0.),220.);
 color+=glow*smoothstep(.12,.5,spark)*.8;
 // Foam laps at the shore in two broken bands and thins with depth.
 float lace=cell(p*2.1+time*.12)*.6+cell(p*5.3-time*.2)*.4;
 float lap=v+.16*sin(time*.9+p.x*.31+p.y*.27)+.3*(lace-.5);
 float foam=1.-smoothstep(.1,.2,lap);
 foam=max(foam,.55*smoothstep(.36,.42,lap)*(1.-smoothstep(.48,.56,lap)));
 color=mix(color,vec3(.93,.96,.92),foam*.9);
 float body=mix(ocean?.42:.4,ocean?.62:.56,depth);
 float alpha=max(max(body,fresnel),foam*.85);
 if(ocean){
 float haze=max(1.-exp(-pow(d*mist,2.)),smoothstep(418.,717.,d));
 color=mix(color,horizon,haze);alpha=mix(alpha,1.,haze);
 }
 gl_FragColor=vec4(color,alpha);
 #include <colorspace_fragment>
 }`,
  })
  const waterMesh = new T.Group()
  waterMesh.geometry = new T.BufferGeometry()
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
 vec3 color=mix(vec3(.05,.42,.41),vec3(.01,.2,.3),smoothstep(1.45,5.6,v));
 color=mix(color,vec3(.002,.088,.22),smoothstep(5.6,13.,v));
 gl_FragColor=vec4(color,depth*(level<2.?.65:1.));
 #include <colorspace_fragment>
  }`,
    })
    const layer = new T.Group()
    layer.userData = { material, order: -2 - i }
    layer.position.y = -level
    return layer
  })
  waterMesh.userData = { material: waterMaterial, order: -1 }
  scene.add(waterMesh, ...waterLayers)

  function waterAt(x, z) {
    if (session.mode > 0 && session.mode < 4) return -0.65
    return session.mode === 16 && inTarn(x, z) ? lakeLevel : waterline
  }

  function fillWater(geo) {
    const air = climates[session.mode ? 2 : region.worldIndex],
      { ocean, sky, horizon, sun, glow } = waterMaterial.uniforms
    ocean.value = region.isles || !!session.mode
    sky.value.set(air.middle)
    horizon.value.set(air.horizon)
    sun.value.fromArray(air.from).normalize()
    glow.value.set(air.light)
    for (const layer of [waterMesh, ...waterLayers]) layer.visible = true
    // Flood only connected triangles from known water sources, never isolated
    // low meadows. Edges use the exact intersections with the terrain mesh.
    flooded.fill(0)
    const stack = []
    function flood(k) {
      if (
        k >= 0 &&
        k < grid.stride * grid.zGrid.length &&
        !flooded[k] &&
        heights[k] < waterAt(grid.xGrid[k % grid.stride], grid.zGrid[Math.floor(k / grid.stride)])
      ) {
        flooded[k] = 1
        stack.push(k)
      }
    }
    if (region.rift || region.isles || session.mode) {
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
    const points = [],
      depth = [],
      index = [],
      shared = new Map(),
      indices = geo.index.array,
      coords = geo.attributes.position
    // Neighbouring triangles share a point where they meet at one level.
    function put(key, x, y, z, d) {
      let k = shared.get(key)
      if (k === undefined || points[k * 3 + 1] !== y) {
        shared.set(key, (k = depth.length))
        points.push(x, y, z)
        depth.push(d)
      }
      return k
    }
    for (let i = 0; i < indices.length; i += 3) {
      if (!flooded[indices[i]] && !flooded[indices[i + 1]] && !flooded[indices[i + 2]]) continue
      const poly = []
      const source = flooded[indices[i]]
        ? indices[i]
        : flooded[indices[i + 1]]
          ? indices[i + 1]
          : indices[i + 2]
      const level = waterAt(coords.getX(source), coords.getZ(source))
      for (let j = 0; j < 3; j++) {
        const a = indices[i + j],
          b = indices[i + ((j + 1) % 3)]
        const x = coords.getX(a),
          z = coords.getZ(a)
        if (flooded[a]) poly.push(put(a, x, level, z, level - heights[a]))
        if (flooded[a] !== flooded[b]) {
          const t = (level - heights[a]) / (heights[b] - heights[a])
          poly.push(
            put(
              (Math.min(a, b) + 1) * coords.count + Math.max(a, b),
              T.MathUtils.lerp(x, coords.getX(b), t),
              level,
              T.MathUtils.lerp(z, coords.getZ(b), t),
              0,
            ),
          )
        }
      }
      for (let j = 2; j < poly.length; j++) index.push(poly[0], poly[j - 1], poly[j])
    }
    if (region.isles || session.mode) {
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
          index.push(depth.length)
          points.push(a, waterAt(a, b), b)
          depth.push(17)
        }
      }
      const edge = region.isles ? wideGrid.at(-1) : 400
      openSea(-1400, -1400, 1400, -edge)
      openSea(-1400, edge, 1400, 1400)
      openSea(-1400, -edge, -edge, edge)
      openSea(edge, -edge, 1400, edge)
    }
    waterMesh.geometry = new T.BufferGeometry()
    waterMesh.geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    waterMesh.geometry.setAttribute('depth', new T.Float32BufferAttribute(depth, 1))
    waterMesh.geometry.setIndex(index)
    for (const layer of [waterMesh, ...waterLayers]) {
      const { material, order } = layer.userData
      tileSurface(layer, waterMesh.geometry, material)
      for (const tile of layer.children) tile.renderOrder = order
    }
  }

  function wet(x, z) {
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
    return wet(x, z) && waterAt(x, z) - height(x, z) >= SWIM_DEPTH
  }
  return { waterMaterial, waterMesh, waterAt, fillWater, wet, deepWater }
}
