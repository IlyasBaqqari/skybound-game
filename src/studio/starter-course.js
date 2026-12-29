// A short course to change, rather than starting from nothing.
export function starterCourse(file) {
  const decks = [
    [0, 14, -12, 9, 9, 'Launch deck'],
    [0, 15, -26, 6, 6],
    [9, 16.5, -36, 6, 6],
    [20, 18, -40, 9, 9, 'Checkpoint deck'],
    [31, 19, -36, 5, 5],
    [40, 19.5, -28, 5, 5],
    [50, 21, -24, 11, 11, 'Finish deck'],
  ]
  file.platforms = decks.map(([x, y, z, w, d, name], i) => ({
    id: 'deck-' + (i + 1),
    style: 'deck',
    name,
    at: [x, y, z],
    size: [w, 1.4, d],
  }))
  file.routes[0].steps = decks.map((_, i) => ({
    object: 'deck-' + (i + 1),
    checkpoint: i === 3 || undefined,
    gate: i === decks.length - 1 ? 'chequered' : undefined,
  }))
  return file
}
