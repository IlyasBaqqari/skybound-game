import * as T from 'three'
import { dispose, makeAsset } from './assets.js'

// Small pictures of pieces, drawn one at a time as their cards come into view and
// kept for as long as Studio is open. Drawing one takes a few milliseconds, so a long
// list never holds up the click that opened it.
export function createThumbnails(kit) {
  const kept = new Map(),
    waiting = new Map()
  let renderer, scene, camera, running
  function start() {
    renderer = new T.WebGLRenderer({ alpha: true, antialias: true })
    // Reading back a shader's log makes the page wait for it to compile.
    renderer.debug.checkShaderErrors = false
    renderer.setSize(228, 150)
    scene = new T.Scene()
    camera = new T.OrthographicCamera(-1.5, 1.5, 0.987, -0.987, 0.01, 30)
    camera.position.set(4, 3.6, 6)
    camera.lookAt(0, 0, 0)
    const light = new T.DirectionalLight(0xffedd0, 2.8)
    light.position.set(-4, 7, 3)
    scene.add(light, new T.HemisphereLight(0xffffff, 0xb2cffb, 1.7))
  }
  function picture(o) {
    if (!renderer) start()
    const model = makeAsset({ ...o, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0 }, kit),
      bounds = new T.Box3().setFromObject(model),
      group = new T.Group()
    model.position.sub(bounds.getCenter(new T.Vector3()))
    group.add(model)
    group.scale.setScalar(2.15 / bounds.getSize(new T.Vector3()).length())
    scene.add(group)
    renderer.render(scene, camera)
    const url = renderer.domElement.toDataURL('image/webp', 0.85)
    dispose(group)
    return url
  }
  function put(target, url) {
    const img = new Image()
    img.src = url
    img.alt = ''
    target.replaceChildren(img)
  }
  async function run() {
    running = true
    for (const [target, { load, key }] of waiting) {
      waiting.delete(target)
      if (!target.isConnected) continue
      // One that can't be drawn doesn't stop the rest.
      try {
        const o = await load()
        if (!o) continue
        const url = kept.get(key) ?? picture(o)
        if (key) kept.set(key, url)
        put(target, url)
      } catch (error) {
        console.error(error)
      }
      await new Promise(requestAnimationFrame)
    }
    running = false
  }
  const observer = new IntersectionObserver(
    (entries) => {
      for (const { isIntersecting, target } of entries) {
        if (!isIntersecting) continue
        observer.unobserve(target)
        waiting.set(target, target.shot)
      }
      if (!running && waiting.size) run()
    },
    { rootMargin: '160px' },
  )
  // Draw what `load` gives into `target` once it can be seen. Pictures with a
  // key are drawn once and used again.
  return function thumbnail(target, load, key) {
    if (kept.has(key)) return put(target, kept.get(key))
    target.shot = { load, key }
    observer.observe(target)
  }
}
