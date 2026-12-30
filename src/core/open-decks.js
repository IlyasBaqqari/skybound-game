// Decks drawn on posts, with room to go underneath. Movement, the camera and crashes all ask
// here for the underside of one, so they agree on where it is.
const OPEN = new Set(['bridge', 'log'])
// From the top of one to the bottom of the beams under it.
const THICKNESS = 0.73

// The height of a level piece's underside, or nothing if it's solid down to the ground.
export const undersideOf = (p) => p.bottom ?? (OPEN.has(p.kind) ? p.y - THICKNESS : undefined)
