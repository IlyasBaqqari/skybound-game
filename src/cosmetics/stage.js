// Small pictures are drawn in the corner of the wardrobe's one canvas and copied out.
// Resizing the canvas for each would make the page wait for the graphics card every time.
export function createStage(gl) {
  const canvas = gl.domElement
  // The large preview. `lift` leaves that many rows empty at the bottom.
  function fill(scene, camera, width, height, lift = 0) {
    const tall = height + lift
    if (canvas.width !== width || canvas.height !== tall) gl.setSize(width, tall, false)
    gl.setViewport(0, lift, width, height)
    gl.render(scene, camera)
    gl.setViewport(0, 0, width, tall)
  }
  function picture(scene, camera, target) {
    const { width, height } = target
    if (canvas.width < width || canvas.height < height)
      gl.setSize(Math.max(canvas.width, width), Math.max(canvas.height, height), false)
    gl.setViewport(0, 0, width, height)
    gl.setScissor(0, 0, width, height)
    gl.setScissorTest(true)
    gl.render(scene, camera)
    gl.setScissorTest(false)
    gl.setViewport(0, 0, canvas.width, canvas.height)
    const ctx = target.getContext('2d')
    ctx.clearRect(0, 0, width, height)
    ctx.drawImage(canvas, 0, canvas.height - height, width, height, 0, 0, width, height)
  }
  return { fill, picture }
}
