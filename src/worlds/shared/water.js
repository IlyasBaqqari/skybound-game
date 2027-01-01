import { inTarn, lakeLevel, tarn } from '../solara-isles/wave-park.js'
import { waterline } from '../highland-park/valley.js'
import * as T from 'three'
import { layer, sea, veilAir, veilUniforms } from '../../core/art.js'
import { climates, display } from '../../core/climate.js'
import { cell, ripples } from '../../core/ripples.js'
import { createBelow } from '../format/below.js'
import { joinCells, tileSurface } from '../../core/tiles.js'

// Water at least this deep is swum in rather than waded through.
export const SWIM_DEPTH = 0.93

// How deep the sea lies beyond the edge of the terrain.
const OPEN_DEPTH = 17

export function createWater({ scene, session, region, surface }) {
  const { flooded, grid, heights, axisIndex, wideGrid, height } = surface

  // Water planes follow the same terrain triangles as collision. Shorelines
  // are clipped by depth, including where the river bends under a bridge.
  const hues = {
    shoal: { value: new T.Color() },
    pool: { value: new T.Color() },
    deep: { value: new T.Color() },
  }
  const waterMaterial = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    uniforms: {
      time: { value: 0 },
      ocean: { value: false },
      mist: { value: 0.005 },
      artFog: { value: layer },
      ...veilUniforms,
      // Whether it takes the usual haze. Otherwise only extra fog hides it.
      hazy: { value: false },
      sky: { value: new T.Color() },
      horizon: { value: new T.Color() },
      sun: { value: new T.Vector3() },
      glow: { value: new T.Color() },
      // How quickly the water hides things, as in art.js.
      murk: { value: 0.3 },
      ripples,
      ...hues,
    },
    vertexShader: `attribute float depth;varying float v;varying vec3 at;
  void main(){v=depth;at=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
    fragmentShader: `varying float v;varying vec3 at;uniform float time;uniform bool ocean,hazy;uniform float mist,murk;
 uniform vec3 sky,horizon,sun,glow,shoal,pool,deep;
 vec2 wave(vec2 q,vec2 way,float size,float pace){return way*cos(dot(q,way)*size+time*pace)*size;}
 ${cell}
 ${veilAir}
 // From below, a bright rippling window straight overhead. Further off it only mirrors the
 // deep. Whatever is above fades with the water in the way, just as the bed does.
 vec4 fromBelow(){
 vec3 ray=at-cameraPosition;
 float d=length(ray);
 ray/=d;
 vec2 p=at.xz+1.6*vec2(sin(at.z*.21+time*.3),sin(at.x*.17-time*.24));
 vec2 slope=.09*(wave(p,vec2(.8,.6),.9,1.1)+wave(p,vec2(-.45,.89),1.4,-1.4))
  +.03*(1.-smoothstep(6.,30.,d))*(wave(p,vec2(.96,-.28),3.1,2.1)+wave(p,vec2(-.7,.71),5.3,2.9));
 float up=dot(ray,normalize(vec3(-slope.x,1.,-slope.y)));
 float window=smoothstep(.56,.76,up);
 vec3 light=linearToOutputTexel(vec4(shoal,1.)).rgb,mid=linearToOutputTexel(vec4(pool,1.)).rgb,dark=linearToOutputTexel(vec4(deep,1.)).rgb;
 float low=max(0.,5.+.5*(at.y-cameraPosition.y)-8.*ray.y);
 vec3 tone=mix(mix(light,mid,smoothstep(0.,4.,low)),dark,1.-exp(-.2*max(0.,low-3.)));
 float rim=smoothstep(.5,.66,up)*(1.-smoothstep(.66,.84,up));
 vec3 film=mix(mix(mid,dark,.35),mix(light,vec3(1.),.45),clamp(.35*window+.75*rim,0.,1.));
 float cover=mix(1.,.34,window),clear=exp(-d*murk*.95);
 float a=1.-(1.-cover)*clear;
 return vec4((film*cover*clear+tone*(1.-clear))/a,a);
 }
 void main(){
 if(cameraPosition.y<at.y){gl_FragColor=fromBelow();return;}
 vec2 p=at.xz;
 vec3 toEye=cameraPosition-at;
 float d=length(toEye);
 vec3 look=toEye/d;
 float near=1.-smoothstep(12.,110.,d);
 // Broad swell, with finer chop that settles down before it can shimmer.
 vec2 bend=p+1.6*vec2(sin(p.y*.21+time*.3),sin(p.x*.17-time*.24))+2.4*cell(p*.19);
 vec2 slope=.05*mix(.25,1.,near)*(wave(bend,vec2(.8,.6),.42,.9)+wave(bend,vec2(-.45,.89),.63,-1.1))*(.35+1.3*cell(p*.06+time*.05));
 slope+=near*.022*(wave(bend,vec2(.96,-.28),1.9,1.7)+wave(bend,vec2(.3,.95),2.7,-2.1)+wave(bend,vec2(-.7,.71),4.1,2.6));
 // Open sea carries long rollers that lean over as they near the beach.
 float crest=0.;
 if(ocean){
  float far=1.-smoothstep(60.,420.,d),set=.55+.9*cell(p*.021-time*.03);
  vec2 q=p+7.*vec2(cell(p*.031),cell(p*.027+9.));
  float a=dot(q,vec2(.86,.51))*.23+time*.62,b=dot(q,vec2(.34,-.94))*.31+time*.71;
  float ha=.5+.5*sin(a),hb=.5+.5*sin(b);
  // Raised to a power, so troughs are broad and crests narrow.
  slope+=far*set*(vec2(.86,.51)*cos(a)*ha*.15+vec2(.34,-.94)*cos(b)*hb*.09);
  crest=far*set*(ha*ha*ha*.7+hb*hb*hb*.4);
 }
 vec3 n=normalize(vec3(-slope.x,1.,-slope.y));
 // v measures depth to the bed in metres, including interpolated shores.
 vec3 color=mix(shoal,pool,smoothstep(.05,2.6,v));
 color=mix(color,deep,smoothstep(2.2,ocean?13.:6.5,v-(ocean?cell(p*.045)*5.+cell(p*.13+7.)*2.:0.)));
 // Light comes through the thin top of a wave.
 color=mix(color,mix(pool,shoal,.55),clamp(crest*.42,0.,.6));
 // Sun on the bed, drawn as a drifting net of bright lines.
 float glint=near*smoothstep(0.,.5,v)*(1.-smoothstep(.6,4.2,v));
 if(glint>0.){
  vec2 net=p*.62+.5*vec2(cell(p*.9+time*.22),cell(p*.9-time*.19+5.));
  glint*=pow(1.-abs(2.*cell(net*1.7+time*.09)-1.),7.);
  color+=glow*shoal*.8*glint;
 }
 float fresnel=.03+.72*pow(1.-abs(dot(n,look)),4.);
 vec3 away=reflect(-look,n);
 color=mix(color,mix(horizon,sky,smoothstep(0.,.55,away.y)),fresnel);
 float spark=pow(max(dot(away,sun),0.),220.);
 color+=glow*smoothstep(.12,.5,spark)*.8;
 // Foam laps at the shore in two broken bands and thins with depth.
 // Deep water has none, except where a crest breaks close by.
 float lace=0.;
 if(v<2.4||near>0.)lace=cell(p*2.1+time*.12)*.6+cell(p*5.3-time*.2)*.4;
 float lap=v+.16*sin(time*.9+p.x*.31+p.y*.27)+.3*(lace-.5);
 float foam=1.-smoothstep(.1,.2,lap);
 foam=max(foam,.55*smoothstep(.36,.42,lap)*(1.-smoothstep(.48,.56,lap)));
 if(ocean){
  // Waves break in the shallows, run up the sand and thin out.
  float roll=fract(v*.42+time*.11+.35*cell(p*.05));
  float surf=smoothstep(.0,.04,roll)*(1.-smoothstep(.05,.34,roll))*(1.-smoothstep(.7,2.3,v));
  foam=max(foam,surf*smoothstep(.28,.62,lace+.25*(1.-roll)));
  // Now and then a crest further out breaks as well.
  foam=max(foam,.5*near*smoothstep(1.02,1.3,crest+.5*(lace-.5))*smoothstep(2.,4.,v));
 }
 color=mix(color,vec3(.93,.96,.92),foam*.9);
 // The water itself hides what is below, so the surface is a thin film. It thickens
 // over deeper water and at a low angle, where there is more to look through.
 float low=1.-abs(look.y);
 float body=(1.-exp(-.32*v/max(.12,1.-low)))*mix(.2,1.,pow(low,2.6));
 float alpha=max(max(body,fresnel),max(foam*.85,.2*glint));
 float air=d*(hazy?airBetween(mist,cameraPosition.y,at.y):airAlong(artVeil,cameraPosition.y,at.y));
 float haze=max(1.-exp(-air*air),hazy?smoothstep(418.,717.,d):0.);
 color=mix(color,horizon,haze);alpha=mix(alpha,1.,haze);
 #ifdef POOL
 float seen=exp(-24.*murk*v/max(.2,1.-low))*(1.-alpha);
 vec3 tone=mix(mix(shoal,pool,smoothstep(0.,4.,v)),deep,1.-exp(-.2*max(0.,v-3.)));
 color=mix(tone,color,alpha/(1.-seen));alpha=1.-seen;
 #endif
 gl_FragColor=vec4(color,alpha);
 #include <colorspace_fragment>
 gl_FragColor.rgb+=veilGlow(-look)*haze;
 }`,
  })
  // art.js tints what lies below the sea, but a pool can sit at any height, so its own
  // surface does the hiding. It only knows the depth right below it, so it hides the bed
  // quickly. Otherwise steep banks show through at the near edge.
  const poolMaterial = waterMaterial.clone()
  poolMaterial.uniforms = waterMaterial.uniforms
  poolMaterial.defines = { POOL: '' }
  const waterMesh = new T.Group()
  waterMesh.geometry = new T.BufferGeometry()
  // Past the edge of the terrain there is no bed, only the deepest colour.
  const { horizon, mist, artFog } = waterMaterial.uniforms
  const abyss = new T.Mesh(
    new T.BufferGeometry(),
    new T.ShaderMaterial({
      uniforms: { deep: hues.deep, horizon, mist, artFog, ...veilUniforms },
      vertexShader: `varying vec3 at;void main(){at=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 at;uniform vec3 deep,horizon;uniform float mist;
 ${veilAir}
 void main(){
 // Only the stretch in the open air is hazy, mixed on screen like everything else.
 vec3 way=vec3(at.x,at.y-${OPEN_DEPTH}.,at.z)-cameraPosition;
 float eye=max(0.,cameraPosition.y-at.y),d=length(way)*eye/(eye+${OPEN_DEPTH}.)*airBetween(mist,cameraPosition.y,at.y);
 vec4 near=linearToOutputTexel(vec4(deep,1.)),far=linearToOutputTexel(vec4(horizon,1.));
 gl_FragColor=mix(near,far,1.-exp(-d*d));
 gl_FragColor.rgb+=veilGlow(way)*(1.-exp(-d*d));
 }`,
    }),
  )
  abyss.position.y = -OPEN_DEPTH
  waterMesh.userData = { material: waterMaterial, order: -1 }
  scene.add(waterMesh, abyss)
  const { time, sky, sun, glow } = waterMaterial.uniforms,
    showBelow = createBelow(scene, { time, sky, horizon, sun, glow, mist, artFog, ...veilUniforms })

  function waterAt(x, z) {
    const body = surface.liquidAt?.(x, z)
    return body?.kind === 'Water' ? body.level : seaLevel(x, z)
  }

  function seaLevel(x, z) {
    if (region.file) return region.file.ground.sea ?? -1000
    if (session.mode > 0 && session.mode < 4) return -0.65
    return session.mode === 16 && inTarn(x, z) ? lakeLevel : waterline
  }

  // How deep the bed lies at a point of the grid, or nothing where it is dry.
  const bedDepth = (k) =>
    flooded[k]
      ? seaLevel(grid.xGrid[k % grid.stride], grid.zGrid[Math.floor(k / grid.stride)]) - heights[k]
      : undefined

  // Colour hardly follows the bed once the water is deep.
  const slip = (depth) => 0.1 + 0.06 * Math.max(0, depth - 5.6)

  // A bed this deep is lost in the water, so only a diver sees it, and dimly.
  function seabed(k) {
    const depth = bedDepth(k)
    return depth > 8 ? depth : undefined
  }

  const openSea = () =>
    region.isles || session.mode > 0 || (!!region.file && region.file.ground.sea !== null)

  // Take on the colours of the world's look. Cheap, so Studio can call it as a colour changes.
  function setLook() {
    const air = session.mode ? climates[2] : region.look,
      { ocean, sky, horizon, sun, glow } = waterMaterial.uniforms
    ocean.value = region.climate === 'isles' || !!session.mode
    waterMaterial.uniforms.hazy.value = ocean.value || !!region.file
    sky.value.set(air.middle)
    horizon.value.set(air.haze ?? air.horizon)
    sun.value.fromArray(air.from).normalize()
    glow.value.set(air.light)
    waterMaterial.uniforms.murk.value = 1 / air.clarity
    ;['shoal', 'pool', 'deep'].forEach((name, i) => hues[name].value.set(air.water[i]))
    // Everything under water fades towards these, worked out in art.js.
    const level = seaLevel(Infinity, 0)
    sea.set([level, session.mode === 16 ? lakeLevel : level, 1 / air.clarity, 0])
    sea.set([tarn.from, tarn.to, tarn.shore, tarn.reach], 4)
    air.water.forEach((hue, i) => display(hue).toArray(sea, 8 + i * 4))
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
    setLook()
    waterMesh.visible = true
    showBelow(region.file?.ground)
    // Studio decides what stays connected after the ground has been edited.
    if (!surface.liquidAt) floodNatural()
    const points = [],
      depth = [],
      index = [],
      shared = new Map(),
      // The sea stops changing colour with depth long before 20 m.
      open = (k) => {
        const deep = bedDepth(k)
        return deep > 0.5 ? Math.min(deep, 20) : undefined
      },
      indices = joinCells(geo.index.array, grid.stride, open, slip),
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
      const height = seaLevel(coords.getX(source), coords.getZ(source))
      for (let j = 0; j < 3; j++) {
        const a = indices[i + j],
          b = indices[i + ((j + 1) % 3)]
        const x = coords.getX(a),
          z = coords.getZ(a)
        if (flooded[a]) poly.push(put(a, x, height, z, height - heights[a]))
        if (flooded[a] !== flooded[b]) {
          const t = (height - heights[a]) / (heights[b] - heights[a])
          poly.push(
            put(
              (Math.min(a, b) + 1) * coords.count + Math.max(a, b),
              T.MathUtils.lerp(x, coords.getX(b), t),
              height,
              T.MathUtils.lerp(z, coords.getZ(b), t),
              0,
            ),
          )
        }
      }
      for (let j = 2; j < poly.length; j++) index.push(poly[0], poly[j - 1], poly[j])
    }
    const wide = []
    if (openSea()) {
      const level = seaLevel(Infinity, 0)
      // Carry open sea past the playable bounds to the hazy horizon.
      function stretch(x, z, u, v) {
        for (const [a, b] of [
          [x, z],
          [x, v],
          [u, z],
          [x, v],
          [u, v],
          [u, z],
        ]) {
          index.push(depth.length)
          points.push(a, level, b)
          depth.push(OPEN_DEPTH)
        }
      }
      const edge = region.wide ? wideGrid.at(-1) : 400
      // The deep runs in under the terrain, whose own edge rises and falls.
      const under = edge - 20
      for (const [x, z, u, v] of [
        [-1400, -1400, 1400, -under],
        [-1400, under, 1400, 1400],
        [-1400, -under, -under, under],
        [under, -under, 1400, under],
      ])
        wide.push(x, level, z, x, level, v, u, level, z, x, level, v, u, level, v, u, level, z)
      stretch(-1400, -1400, 1400, -edge)
      stretch(-1400, edge, 1400, 1400)
      stretch(-1400, -edge, -edge, edge)
      stretch(edge, -edge, 1400, edge)
    }
    abyss.geometry.dispose()
    abyss.geometry = new T.BufferGeometry()
    abyss.geometry.setAttribute('position', new T.Float32BufferAttribute(wide, 3))
    abyss.visible = wide.length > 0
    waterMesh.geometry = new T.BufferGeometry()
    waterMesh.geometry.setAttribute('position', new T.Float32BufferAttribute(points, 3))
    waterMesh.geometry.setAttribute('depth', new T.Float32BufferAttribute(depth, 1))
    waterMesh.geometry.setIndex(index)
    // The sea is cheap to draw but wide, so larger squares save more than they waste.
    const { material, order } = waterMesh.userData
    tileSurface(waterMesh, waterMesh.geometry, material, 300)
    for (const tile of waterMesh.children) tile.renderOrder = order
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
    return wet(x, z) && waterAt(x, z) - height(x, z) >= SWIM_DEPTH
  }
  // Draw one picture. With the eyes in a pool there is no surface in front of them to hide
  // anything, so the world is filled to the pool's level instead of the sea's.
  function drawFrom({ x, y, z }, draw) {
    // It looks for the ground up to 1.3 m above the feet, so take that off for eyes.
    const body = surface.liquidAt?.(x, z, y - 1.3)
    if (body?.kind !== 'Water' || body.natural || y >= body.level) return draw()
    const [level, lake] = sea
    sea[0] = sea[1] = body.level
    draw()
    sea[0] = level
    sea[1] = lake
  }
  return {
    waterMaterial,
    poolMaterial,
    drawFrom,
    waterMesh,
    waterAt,
    seaLevel,
    setLook,
    fillWater,
    seabed,
    slip,
    wet,
    deepWater,
  }
}
