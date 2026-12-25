import * as T from 'three'

// Apply to the base terrain and its local 3D patches; no extra terrain draw.
export function brushMask() {
  const point = { value: new T.Vector3() },
    radius = { value: 0 },
    sphere = { value: false },
    tint = { value: new T.Color() }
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
        brushTint: tint,
      })
      shader.vertexShader =
        'varying vec3 soil;\n' +
        shader.vertexShader.replace(
          '#include <begin_vertex>',
          '#include <begin_vertex>\nsoil=position;',
        )
      shader.fragmentShader =
        'varying vec3 soil; uniform vec3 brushPoint,brushTint; uniform float brushRadius; uniform bool brush3D;\n' +
        shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `
       if(brushRadius>0.){
         vec3 v=soil-brushPoint;
         float r=(brush3D?length(v):length(v.xz))/brushRadius;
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
    show(p, r, ball, color) {
      point.value.copy(p)
      radius.value = r
      sphere.value = ball
      tint.value.set(color)
    },
  }
}

export function areas($, draft, arm, change, focus, redraw, mask) {
  let active = -1,
    moving = false
  const current = () => draft().pois[active]
  function sync() {
    const list = draft().pois
    $('poiList').replaceChildren(...list.map((p, i) => new Option(p.name, String(i))))
    if (active >= list.length) active = -1
    $('poiList').selectedIndex = active
    const p = current()
    for (const key of ['poiMove', 'poiRemove', 'poiFocus']) $(key).disabled = !p
    if (p) {
      $('poiName').value = p.name
      $('poiRadius').value = p.radius
      $('poiColor').value = p.color
    }
    $('poiInfo').textContent = p
      ? p.count +
        (p.count === 1 ? ' collectible' : ' collectibles') +
        ' · Newest overlapping area wins.'
      : 'Place an area to colour collectibles within its radius.'
  }
  function values() {
    return {
      name: $('poiName').value.trim() || 'Area ' + (draft().pois.length + 1),
      radius: T.MathUtils.clamp(+$('poiRadius').value, 2, 150),
      color: $('poiColor').value,
    }
  }
  function highlight() {
    const p = current()
    if (p) mask.show(p, p.radius, false, p.color)
    else mask.hide()
  }
  $('poiList').onchange = () => {
    active = $('poiList').selectedIndex
    sync()
    highlight()
  }
  $('poiFocus').onclick = () => {
    focus(current(), current().radius * 1.6)
    highlight()
  }
  $('poiAdd').onclick = () => {
    moving = false
    active = -1
    sync()
    arm('Area')
  }
  $('poiMove').onclick = () => {
    moving = true
    arm('Area')
  }
  $('poiRemove').onclick = () => {
    change()
    draft().pois.splice(active, 1)
    active = -1
    redraw()
  }
  for (const id of ['poiRadius', 'poiColor', 'poiName'])
    $(id).onchange = () => {
      if (!current()) return
      change()
      Object.assign(current(), values())
      redraw()
      highlight()
    }
  return {
    sync,
    reset() {
      active = -1
    },
    place(point) {
      if (!point || (!moving && draft().pois.length >= 100)) return
      change()
      if (!moving) active = draft().pois.length
      draft().pois[active] = { ...values(), x: point.x, y: point.y, z: point.z }
      redraw()
      highlight()
    },
  }
}
