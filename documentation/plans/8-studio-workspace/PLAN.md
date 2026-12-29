---
id: 8
status: completed
updated: 2026-12-25
---

# Studio workspace and landscape tools

## Resume here

- **State:** Completed on the Studio worktree. See README for controls and verification.
- **Next:** Check terrain dragging with the owner's real scenes and display scaling before tuning GPU budgets.
- **Blockers:** None.
- **Unverified:** Hardware frame rates, older user-authored files and non-Chromium browsers.
- **Last checked commit:** 0898d0f plus the workspace change set.

## Goal and limits

Improve the editor without changing the playable campaign. Use native rendering and physics, stable IDs and existing saved drafts. Make both camera travel styles and orbit accessible. Measure the 10× target, not just visual smoothness.

## Steps

- [x] CPU benchmark: baseline 59.218 / 51.2043 ms versus 0.0198 / 0.0403 ms median for one pick plus one incremental 12 m stamp (Highland/Rift and Isles). No FPS claim.
- [x] Verified connected and separate hollows, overflow limits, water query, lava crash, terrain picking and extrusion on both grids.
- [x] Inspected workspace, library, terrain and playtest screenshots. Checked 28 course entries, three worlds, save/reload/import, undo and drag handles.
- [x] Passed check, game including Isles, views, refinements, Studio and geometry.

## Decisions

| Date | Decision and reason |
| --- | --- |
| 2026-12-25 | Use a height-field fill, not a fluid simulation. The game's collision grid is the shared ground truth. |
