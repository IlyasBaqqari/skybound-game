const handheld = matchMedia('(pointer:coarse)').matches

// How much detail to draw. These are the best-looking values, kept together so that a
// graphics setting has one place to turn them down. Anything read every frame can change
// during play. The rest is read when a world or the renderer is made.
export const quality = {
  // Most screen pixels drawn for each pixel of the page.
  sharpness: 1.6,
  // Width of the shadow map.
  shadows: 3072,
  // Stretches the distances at which plants swap to simpler shapes.
  plants: handheld ? 0.65 : 1,
  // How thickly grass grows and how far it reaches: 'full' or 'light'.
  grass: handheld ? 'light' : 'full',
  // Smallest thing worth drawing, as a radius in screen pixels.
  speck: 2,
}
