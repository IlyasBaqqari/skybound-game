---
id: 3
title: Antigravity, Now With Landing Gear
status: in-progress
branch: claude/developer-tools
updated: 2026-12-25
---

# Antigravity, Now With Landing Gear

## Resume here

- **State:** all five stages are done on `claude/developer-tools`, and the full check passed at `7c5bc8b`. `claude/dev-tools-ux` adds an easier menu, compare, copy changes, hidden shapes and camera tools. It passes `npm run test:dev-tools`.
- **Next:** the owner compares the two menus, then decides whether to merge the new one.
- **Blockers:** none.
- **Unverified:** the full check on the edge jump zones, which change only the tools, their styles, tests and docs. At `c81c494`, 45 of 47 checks passed in one run. The offline test timed out on a busy machine, then it and the skipped smoke test passed on their own.
- **Last checked commit:** `c81c494`

## Goal and limits

Antigravity built a brilliant cockpit on `antigravity/developer-tools`: presets, warps, sliders, cheats and a live HUD. It was wired straight into the engine, and it edited the owner's real save with no way back. Keep every dial, tidy the wiring and add landing gear.

Normal play, save formats, the old branch and other worktrees stay as they are. Nothing is pushed without the owner asking.

## Steps

- [x] **1. One control panel.** Move tunable numbers and a few rules into `src/core/mechanics.js` with the same values. Replay must match `main` on every tick.
- [x] **2. Bring the cockpit back.** Port all nine tabs, 18 presets, 27 switches and the HUD into `src/dev/`. `main.js` loads them in one guarded block under `npm run dev:tools`. Test every switch, and check that normal runs and builds contain none of it.
- [x] **3. Landing gear.** Back up the real save before the tools do anything, and restore it in one click. Queue save edits, then **Apply** writes them, refreshes and returns the player to where they were.
- [x] **4. Better warps.** Reuse the game's respawn to clear old movement, list landmarks for every world and start levels at a checkpoint. Check every landing for safety.
- [x] **5. Final inspection.** Run the suites and full check, look at desktop and touch layouts, and update the README and developer guide.

## Decisions

| Date | Decision and reason |
| --- | --- |
| 2026-12-25 | Port the prototype instead of rebuilding it. Most of it is good, and nearly all its conflicts were formatting. |
| 2026-12-25 | Use one guarded import, not swapped files. It is ordinary code and needs no Vite config change. |
| 2026-12-25 | Sliders change `mechanics.js` values. They affect the same things as before, so Super Jump still rises less under heavier gravity. |
| 2026-12-25 | Save edits refresh the page. Each part of the save is read once at startup, so this tests real loading and needs no extra save code in the game. |
| 2026-12-25 | Warps and sliders count as test-save actions too. Playing after a warp can collect things and record times. |
