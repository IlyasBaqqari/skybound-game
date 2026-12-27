import * as T from 'three'
import { mechanics } from './mechanics.js'

export function createRenderer() {
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(56, 1, mechanics.camera.near.tight, 940)
  const renderer = new T.WebGLRenderer({ antialias: true })
  renderer.domElement.id = 'game'
  document.body.append(renderer.domElement)
  return { scene, camera, renderer }
}
