---
id: 11
status: in-progress
updated: 2026-12-26
---

# Studio worlds

## Resume here

- **State:** Part 1 in progress on `perplexity/world-edit`. Main at `1ba892a` is merged.
- **Next:** Finish part 1, then the world file format.
- **Blockers:** None.
- **Unverified:** Test suites are skipped until the work is complete, at the owner's request.
- **Last checked commit:** None yet.

## Goal and limits

Studio manages whole worlds, and new worlds live in readable files the game loads directly. The three existing worlds stay in the legacy format, play as they do now and are not converted. Keep the brushes. The test world never reaches players. Manage the progression that exists, don't redesign it. Commit locally after each part. Don't push.

## Steps

- [ ] 1. Merge main. Dev tools in playtests, Studio loading screen, visible camera controls.
- [ ] 2. World files: terrain, objects, materials, pieces, collectibles, portal, routes, places, progression. Studio saves them and the game loads them with no generated code.
- [ ] 3. World management: essentials, routes and places in one panel with gaps flagged. World order, unlocks and rewards above it.
- [ ] 4. Terrain objects. Two shapes working with walking, sliding, jumping and flying, then the rest.
- [ ] 5. Materials that tile. Fill the test world.

## Decisions

| Date | Decision and reason |
| --- | --- |
