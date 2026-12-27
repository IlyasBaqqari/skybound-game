// Some of the game's modules ask about the screen as they load. Import this first to use
// them in Node.
globalThis.matchMedia ??= () => ({ matches: false })
