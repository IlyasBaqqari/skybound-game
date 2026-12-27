const hexagon = (r) =>
  'M' +
  [0, 1, 2, 3, 4, 5]
    .map((i) => {
      const a = (i * Math.PI) / 3
      return (50 + r * Math.sin(a)).toFixed(1) + ' ' + (50 - r * Math.cos(a)).toFixed(1)
    })
    .join('L') +
  'Z'
export const lip = hexagon(29)
export const face = hexagon(23)

// The enamel badge for a power: a hexagon in an ivory hoop, with its emblem raised in the
// middle. Its colour comes from --tint. While the puzzle is unfinished, the hoop fills up.
export function badge(emblem, part = 1) {
  return (
    '<svg class="badgeArt" viewBox="0 0 100 100" aria-hidden="true">' +
    '<circle class="hoopBack" cx="50" cy="50" r="45"/>' +
    `<circle class="hoop" cx="50" cy="50" r="45" pathLength="1" stroke-dasharray="${part} 1" transform="rotate(-90 50 50)"/>` +
    `<path class="under" d="${lip}" transform="translate(0 3.5)"/><path class="lip" d="${lip}"/><path class="face" d="${face}"/>` +
    `</svg><span class="emblem">${emblem}</span>`
  )
}
