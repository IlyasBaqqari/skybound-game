import * as T from 'three'

export function createRenderer() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(56, 1, 0.17, 940)
  const renderer = new T.WebGLRenderer({ antialias: true })
  renderer.domElement.id = 'game'
  document.body.append(renderer.domElement)
  return { scene, camera, renderer }
}
