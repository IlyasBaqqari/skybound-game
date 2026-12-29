import * as T from 'three'
import { randomFrom } from './art.js'

// Soft random patches for water and cloud, one value to a cell and smooth in between.
// They come from a small picture, which costs far less than working them out for every pixel.
const side = 256
function picture() {
  const random = randomFrom(29),
    data = Uint16Array.from({ length: side * side }, () => T.DataUtils.toHalfFloat(random()))
  const texture = new T.DataTexture(data, side, side, T.RedFormat, T.HalfFloatType)
  texture.wrapS = texture.wrapT = T.RepeatWrapping
  texture.magFilter = texture.minFilter = T.LinearFilter
  texture.needsUpdate = true
  return texture
}

// Every material that uses `cell` needs `ripples` among its uniforms.
export const ripples = { value: picture() }
export const cell = `uniform sampler2D ripples;
 float cell(vec2 q){vec2 i=floor(q),f=q-i;f=f*f*(3.-2.*f);return textureLod(ripples,(i+f+.5)/${side}.,0.).r;}`
