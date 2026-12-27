---
id: 11
status: in-progress
updated: 2026-12-27
---

# Studio worlds

## Resume here

- **State:** All parts, including the fourth round, are built on `perplexity/world-edit`. Main at `3ec48ad`, with the new graphics, is merged. Nothing is pushed.
- **Next:** The test pass. Start with the list below, then run the suites in AGENTS.md.
- **Blockers:** None.
- **Unverified:** Test suites are skipped until the work is complete, at the owner's request.
- **Last checked commit:** None yet. Each part was opened in Studio and the game before its commit.

## Goal and limits

Studio manages whole worlds, and new worlds live in readable files the game loads directly. The three existing worlds stay in the legacy format, play as they do now and are not converted. Keep the brushes. The test world never reaches players. Manage the progression that exists, don't redesign it. Commit locally after each part. Don't push.

## Steps

- [x] 1. Merge main. Dev tools in playtests, Studio loading screen, visible camera controls.
- [x] 2. World files: terrain, objects, materials, pieces, collectibles, portal, routes, places, progression. Studio saves them and the game loads them with no generated code.
- [x] 3. World management: essentials, routes and places in one panel with gaps flagged. World order, unlocks and rewards above it.
- [x] 4. Terrain objects. Two shapes working with walking, sliding, jumping and flying, then the rest.
- [x] 5. Materials that tile. Fill the test world.

Second round:

- [x] 6. Shapes redraw while extruding. Balloons belong to Highland Park and are ordinary props. World, Scene and Music regrouped.
- [x] 7. Level start and out of bounds boxes.
- [x] 8. More land shape controls, seeds, and brushes and Dig on shapes.
- [x] 9. Colours and effects for pieces, land and ground.
- [x] 10. Sky, clouds and edge scenery.
- [x] 11. Scatter, groups and the main menu.

Third round:

- [x] 12. Level respawn loop fixed. Out of bounds is only its own tool.
- [x] 13. Levels are files with every world tool. One course editor, gate styles, and sea or land around the edge.
- [x] 14. Brush shapes, targets and sizes. Numbers scroll and drag.
- [x] 15. Blank pieces, shape settings, presets, and collision that follows an outline. Land shapes and materials in the original scenes.

Fourth round:

- [x] 16. Merge the graphics overhaul, and draw Studio, new worlds and their pieces with it.
- [x] 17. Studio in the game's style: menu, tools, inspector, map, windows and loading screen.
- [x] 18. Old and new formats kept apart. Browser drafts start again and are only for legacy scenes.
- [x] 19. The editor split into `src/studio/editor/`, and less redrawn after a brush stroke.

## Test pass

- **Land shapes:** seams between blended shapes, Super Run and wall runs on them, flying under islands and arches, and the camera in tight spaces.
- **Shared movement code:** `volumeContact` now also runs in flight and `FollowCamera.obstructed` asks world files about solid land. Compare replays in the original worlds.
- **Saves:** progress in a world file, including after items are moved, reordered or deleted.
- **World order:** unlocks and rewards with a world file listed first, in the middle and last.
- **Speed:** frame times on real hardware, in the test world and in a large world with a sea.
- **Dug and brushed shapes:** walking, running and flying through tunnels in a shape, and on brushed tops and edges.
- **Groups:** move, turn, spread, undo, save and reopen, in worlds, original worlds and levels.
- **Sky:** the three original worlds must look unchanged, before and after opening a world with its own sky.
- **Levels:** falls, bounds, checkpoints, finish time and retry, in level files and in the 28 originals. An original level tested from an odd spot must not respawn for ever.
- **Steps:** gates of every kind, invisible steps on pieces and land, and steps on pieces with several colliders. Routes in the original worlds must look as before.
- **Shaped pieces:** collision on turned stars, rings, arches, stairs and roofs, wall runs beside them, and moving, resizing and repeating them.
- **Presets:** save, update, rename, delete and restore, an edited or broken `presets.json`, and two Studio tabs saving at once.
- **Numbers:** scroll, label drag and typing, each with one undo step, and scrolling a panel past a number.
- **Brushes:** each shape and target on ground and shapes, at the smallest and largest sizes.
- **Light in world files:** `light` now multiplies the game's own light, so files made before the graphics merge need new numbers.
- **Brush strokes:** holes and land shapes beside a stroke, after painting, undo and redo.
- **Suites that need updating:** `tests/studio.mjs` and `tests/studio-authoring.mjs` expect an older Studio. They wait for a `status` line and open on Highland, where Studio now opens on the menu. They also use `newScene`, `viewMenu`, `quota`, `style` and select boxes in the New world window. Creating a world now writes a file, so they need somewhere else to write and must clean up.

## Decisions

| Date | Decision and reason |
| --- | --- |
| 2026-12-26 | World files are JSON in `src/worlds/files/`, read only through `src/worlds/format/`. One item per line keeps edits small. |
| 2026-12-26 | Files that `progression.json` doesn't list are drafts. Builds leave their data out, which keeps the test world away from players. |
| 2026-12-26 | Progress in a world file is saved by item ID, so moving or reordering items never changes what a player has found. |
| 2026-12-26 | A world file's puzzle can grant one of the three existing powers, or nothing. It has no outfits of its own. |
| 2026-12-26 | Playtesting a world file uses the game's own loader, not a Studio copy of the rules. |
| 2026-12-26 | Studio music stays local, as before, and isn't written to world files. |
| 2026-12-26 | Land shapes are formulas, not meshes, so collision matches what is drawn at any size. They turn level only. |
| 2026-12-26 | Land too steep to climb turns the runner along it, and slides them down when they stand on it. Super Run keeps its own rules. |
| 2026-12-26 | Brush strokes on a shape are stored on it as shares of its size, so they follow it. Dig belongs to the world, so its hole stays when a shape moves. |
| 2026-12-26 | A group is only an ID on each piece. There is no separate list to fall out of step. |
| 2026-12-26 | Props are instanced in Studio as in the game. The piece being edited gets its own model. |
| 2026-12-26 | New levels use the world file format with a type of their own. The original 28 are still built in code, and their edits stay in Studio drafts. |
| 2026-12-26 | Presets are copied into pieces, not linked, so a changed preset never moves the ground under a finished course. |
| 2026-12-26 | The game's own models can be bent and recoloured. Only blank pieces can change how they are built, as the originals are drawn by hand-written code. |
| 2026-12-26 | Shaped collision is made of straight strips, because the runner only collides with upright boxes and circles. |
| 2026-12-26 | Highland still loads behind the main menu, as the developer tools read its rings at the start. |
| 2026-12-26 | One shader draws every material in metres. Materials change looks, not movement. |
| 2026-12-27 | Browser drafts from before the redesign are cleared, not upgraded. Only legacy scenes use them, and world files are untouched. |
| 2026-12-27 | The parts of the editor share one `studio` object, as they all work on the same draft and selection. |
