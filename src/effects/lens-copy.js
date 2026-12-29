import * as T from 'three'

// Hands a lens effect the picture drawn so far, just before the effect itself is drawn.
export function copyView(mesh, uniform) {
  const size = new T.Vector2()
  let copy = null
  mesh.onBeforeRender = (renderer) => {
    renderer.getDrawingBufferSize(size)
    if (copy?.image.width !== size.x || copy.image.height !== size.y) {
      copy?.dispose()
      copy = new T.FramebufferTexture(size.x, size.y)
      copy.minFilter = copy.magFilter = T.LinearFilter
      uniform.value = copy
    }
    renderer.copyFramebufferToTexture(copy)
  }
}
