---
id: 11
status: in-progress
updated: 2026-12-26
---

# Studio worlds

## Resume here

- **State:** All five parts are built on `perplexity/world-edit`. Main at `1ba892a` is merged.
- **Next:** The test pass. Start with the list below, then run the suites in AGENTS.md.
- **Blockers:** None.
- **Unverified:** Test suites are skipped until the work is complete, at the owner's request.
- **Last checked commit:** None yet.

## Goal and limits

Studio manages whole worlds, and new worlds live in readable files the game loads directly. The three existing worlds stay in the legacy format, play as they do now and are not converted. Keep the brushes. The test world never reaches players. Manage the progression that exists, don't redesign it. Commit locally after each part. Don't push.

## Steps

- [x] 1. Merge main. Dev tools in playtests, Studio loading screen, visible camera controls.
- [x] 2. World files: terrain, objects, materials, pieces, collectibles, portal, routes, places, progression. Studio saves them and the game loads them with no generated code.
- [x] 3. World management: essentials, routes and places in one panel with gaps flagged. World order, unlocks and rewards above it.
- [x] 4. Terrain objects. Two shapes working with walking, sliding, jumping and flying, then the rest.
- [x] 5. Materials that tile. Fill the test world.

## Test pass

- **Land shapes:** seams between blended shapes, Super Run and wall runs on them, flying under islands and arches, and the camera in tight spaces.
- **Shared movement code:** `volumeContact` now also runs in flight and `FollowCamera.obstructed` asks world files about solid land. Compare replays in the original worlds.
- **Saves:** progress in a world file, including after items are moved, reordered or deleted.
- **World order:** unlocks and rewards with a world file listed first, in the middle and last.
- **Speed:** frame times on real hardware, in the test world and in a large world with a sea.
- **Suites that need updating:** Studio tests that expect the old View menu, camera controls or loading screen.

## Decisions

| Date | Decision and reason |
| --- | --- |
| 2026-12-26 | World files are JSON in `src/worlds/files/`, read only through `src/worlds/format/`. One item per line keeps edits small. |
| 2026-12-26 | Files that `progression.json` doesn't list are drafts. Builds leave their data out, which keeps the test world away from players. |
| 2026-12-26 | Progress in a world file is saved by item ID, so moving or reordering items never changes what a player has found. |
| 2026-12-26 | A world file's puzzle can grant one of the three existing powers, or nothing. It has no outfits of its own. |
| 2026-12-26 | Playtesting a world file uses the game's own loader, not a Studio copy of the rules. |
| 2026-12-26 | Studio music stays local, as before, and isn't written to world files. |
| 2026-12-26 | Land shapes are formulas, not meshes, so collision matches what is drawn at any size. They turn level only, and Dig doesn't cut them. |
| 2026-12-26 | Land too steep to climb turns the runner along it, and slides them down when they stand on it. Super Run keeps its own rules. |
| 2026-12-26 | One shader draws every material in metres. Materials change looks, not movement. |
