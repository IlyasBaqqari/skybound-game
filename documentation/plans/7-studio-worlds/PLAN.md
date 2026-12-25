---
id: 7
status: completed
updated: 2026-12-25
---

# Editable native worlds

## Resume here

- **State:** Implemented and tested on the world-edit worktree. See README for usage.
- **Next:** Playtest complex landmarks before grouping secondary decorations and special collision volumes.
- **Blockers:** None.
- **Unverified:** Individual scripted geometry, every collision boundary, other browsers and the audible transition on the owner's track.
- **Last checked commit:** 35dc8c5 plus the editable-world change set.

## Goal and limits

Edit existing scenery in Studio, keeping original generated worlds and progression stable in the shipped game. Distinguish worlds and courses, improve navigation, terrain and playtesting, and fix music loop scheduling.

## Steps

- [x] Capture generated geometry and source identity before batching. Exercised edits and restores on each world in Chromium.
- [x] Add world rules, native assets, terrain, navigation and playback controls. Verified 300/300/500 totals, course collection, brush, water, burning crash, hover and decoded audio.
- [x] Passed Studio, check, game (includes isles), views, refinements and docs. Reviewed editor, level and HUD captures.

## Decisions

| Date | Decision and reason |
| --- | --- |
| 2026-12-25 | Persist only changed source objects so drafts do not serialize the entire world. |
