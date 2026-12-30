const lipSize = 29,
  faceSize = 23
const hexagon = (r) =>
  'M' +
  [0, 1, 2, 3, 4, 5]
    .map((i) => {
      const a = (i * Math.PI) / 3
      return (50 + r * Math.sin(a)).toFixed(1) + ' ' + (50 - r * Math.cos(a)).toFixed(1)
    })
    .join('L') +
  'Z'
export const lip = hexagon(lipSize)
export const face = hexagon(faceSize)
const circle = (r) => `M50 ${50 - r}a${r} ${r} 0 1 1 0 ${2 * r}a${r} ${r} 0 1 1 0 ${-2 * r}Z`
const disc = { lip: circle(lipSize), face: circle(faceSize) }

// The enamel badge for a power: a hexagon in an ivory hoop, with its emblem raised in the
// middle. Its colour comes from --tint. While the puzzle is unfinished, the hoop fills up.
// A wrap in progress is round instead, since the hexagon belongs to badges.
export const badge = (emblem, part = 1) => medal(emblem, part, { lip, face })
export const wrapMedal = (emblem, part) => medal(emblem, part, disc)
function medal(emblem, part, shape) {
  return (
    '<svg class="badgeArt" viewBox="0 0 100 100" aria-hidden="true">' +
    '<circle class="hoopBack" cx="50" cy="50" r="45"/>' +
    `<circle class="hoop" cx="50" cy="50" r="45" pathLength="1" stroke-dasharray="${part} 1" transform="rotate(-90 50 50)"/>` +
    `<path class="under" d="${shape.lip}" transform="translate(0 3.5)"/><path class="lip" d="${shape.lip}"/><path class="face" d="${shape.face}"/>` +
    `</svg><span class="emblem">${emblem}</span>`
  )
}
