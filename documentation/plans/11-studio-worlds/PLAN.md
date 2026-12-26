---
id: 11
status: in-progress
updated: 2026-12-26
---

# Studio worlds

## Resume here

- **State:** Parts 1 and 2 are done on `perplexity/world-edit`. Main at `1ba892a` is merged.
- **Next:** The world management panel in Studio.
- **Blockers:** None.
- **Unverified:** Test suites are skipped until the work is complete, at the owner's request.
- **Last checked commit:** None yet.

## Goal and limits

Studio manages whole worlds, and new worlds live in readable files the game loads directly. The three existing worlds stay in the legacy format, play as they do now and are not converted. Keep the brushes. The test world never reaches players. Manage the progression that exists, don't redesign it. Commit locally after each part. Don't push.

## Steps

- [x] 1. Merge main. Dev tools in playtests, Studio loading screen, visible camera controls.
- [x] 2. World files: terrain, objects, materials, pieces, collectibles, portal, routes, places, progression. Studio saves them and the game loads them with no generated code.
- [ ] 3. World management: essentials, routes and places in one panel with gaps flagged. World order, unlocks and rewards above it.
- [ ] 4. Terrain objects. Two shapes working with walking, sliding, jumping and flying, then the rest.
- [ ] 5. Materials that tile. Fill the test world.

## Decisions

| Date | Decision and reason |
| --- | --- |
| 2026-12-26 | World files are JSON in `src/worlds/files/`, read only through `src/worlds/format/`. One item per line keeps edits small. |
| 2026-12-26 | Files that `progression.json` doesn't list are drafts. Builds leave their data out, which keeps the test world away from players. |
| 2026-12-26 | Progress in a world file is saved by item ID, so moving or reordering items never changes what a player has found. |
| 2026-12-26 | A world file's puzzle can grant one of the three existing powers, or nothing. It has no outfits of its own. |
| 2026-12-26 | Playtesting a world file uses the game's own loader, not a Studio copy of the rules. |
| 2026-12-26 | Studio music stays local, as before, and isn't written to world files. |
