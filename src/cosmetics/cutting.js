import * as T from 'three'
import Cutter from './cutter.js?worker&inline'
import { isCut, keep, outfits } from './outfits.js'

// Cut every outfit in the background, so the wardrobe opens with them all ready. Anything
// worn before its turn is cut on the spot, so it never matters if this can't run.
export function cutAhead() {
  const wanted = outfits.map((_, i) => i).filter((i) => !isCut(i))
  try {
    const cutter = new Cutter()
    let left = wanted.length
    const done = () => cutter.terminate()
    cutter.onerror = done
    cutter.onmessage = ({ data: { index, arrays, faces, notes } }) => {
      const g = new T.BufferGeometry()
      for (const [name, [array, size]] of Object.entries(arrays))
        g.setAttribute(name, new T.BufferAttribute(array, size))
      g.setIndex(new T.BufferAttribute(faces, 1))
      g.computeBoundingSphere()
      Object.assign(g.userData, notes)
      keep(index, g)
      if (!--left) done()
    }
    cutter.postMessage(wanted)
  } catch {}
}
