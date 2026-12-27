import { cut } from './designs/all.js'

// Cuts outfits away from the page, so nothing waits for them. See cutting.js.
onmessage = ({ data }) => {
  for (const index of data) {
    const { attributes, index: faces, userData } = cut(index),
      arrays = {}
    for (const [name, { array, itemSize }] of Object.entries(attributes))
      arrays[name] = [array, itemSize]
    postMessage({ index, arrays, faces: faces.array, notes: userData }, [
      faces.array.buffer,
      ...Object.values(arrays).map(([array]) => array.buffer),
    ])
  }
}
