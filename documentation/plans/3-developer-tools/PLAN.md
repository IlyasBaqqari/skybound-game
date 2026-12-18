---
model: "GPT-6.3 Astra"
effort: "Medium"
metadata_source: "User-supplied model and effort labels"
created_at: "2026-12-18T18:25:56Z"
updated_at: "2026-12-18T18:25:56Z"
id: 3
status: draft
---

# Developer tools for Skybound

## Summary

Give contributors and Playwright the same way to set up a specific gameplay situation, inspect it and repeat it. For example, load Solara Isles with 449 slices and two power slots, collect the next slice through normal play and verify that the third slot unlocks. The tools should make the setup fast while leaving the reward logic under test.

## Scope and constraints

Keep this proposal on `antigravity/developer-tools`. The [prototype at 41da24d](https://github.com/IlyasBaqqari/skybound-game/commit/41da24d4b850d374c0c206433eaad7c9b21d0bb3) is a working reference. Park it after documenting the plan. Plan 1 remains independent and needs no changes, hooks or additional checks for these tools.

When the finished Plan 1 work is available on `main` and implementation is approved, create a fresh `codex/developer-tools` branch from the updated `main`. This timing avoids reworking startup and save integration during cleanup. Bring the plan and its history into that branch as documentation, checking the plan ID first. Consult the prototype and adapt useful parts to the interfaces then available. Leave the prototype branch intact. No merge, rebase, cherry-pick or forward-port of its implementation is required.

### Prototype findings

- [Presets](../../../src/dev/presets.js) cover 18 situations from first launch to full completion. The [menu](../../../src/dev/tools.js) and [state helpers](../../../src/dev/state.js) cover collectibles, powers, puzzles, courses, onboarding, cosmetics, warps and raw saves.
- [Startup](../../../src/main.js) checks `import.meta.env.DEV`, so ordinary Vite development loads the tools. The [package scripts](../../../package.json) lack a dedicated tools command. Edits persist to the current origin's local storage.
- The [browser test](../../../tests/ui/dev-tools.mjs) passed in the prototype review, including responsive layouts, preset reloads and absence of the production dialog. The built HTML still contained wardrobe and onboarding setters. A DOM check alone misses those helpers.

## Proposed work

### Phase 1 — Isolate the menu and protect saves

- [ ] Inventory the prototype's actions and presets against current save keys, level IDs, collectible IDs and reward thresholds. Record any intentional differences. Keep startup wiring small and let the owning game systems apply changes.
- [ ] Add `npm run dev:tools` using an explicit Vite tools mode and a development-only import. Require both conditions. Keep styles, diagnostic hooks and tool-only mutations inside that boundary. Ordinary development, production and offline play retain their usual controls and startup.
- [ ] Use a separate local origin by default and isolated browser profiles in tests. Before the first write, preserve the original Skybound keys, including which were absent. Keep that backup through reloads, preset changes and wipes. Stop the edit if backup fails. Offer restore and reload, validate raw imports before writing and confirm destructive actions. Leave unrelated storage untouched.
- [ ] Adapt the pause menu and preset workflows. Document launch, persistence, recovery and test commands in README.md and agent usage in AGENTS.md on the implementation branch.

### Phase 2 — Share one API between the menu and Playwright

- [ ] Extract the same validated actions for both consumers. Expose `window.skyboundDev` only after tools initialization. Return plain snapshots without mutable game references. Report invalid input without partial changes and signal when world transitions or reloads have settled.
- [ ] Start with preset discovery and loading, player and progression inspection, power selection, landmark warps and save restoration. Proposed calls include `listPresets()`, `loadPreset(id)` and `getPlayerState()`. Use stable IDs independent of display names.
- [ ] Allow named local presets and versioned snapshots. Document which fields survive a reload and reject incompatible snapshots safely. Keep personal saves and captures out of Git.
- [ ] Add Playwright helpers under `tests/helpers/` for tools sessions. Compare the same scenario through menu and API. Keep ordinary regression tests runnable with tools disabled and exercise the final gameplay action through player input.

### Phase 3 — Investigate movement and collisions

- [ ] Show position, velocity, grounded state, slope, contact normals and active movement abilities. Toggle collision surfaces and hitboxes. Support validated coordinate teleportation with a safe return point.
- [ ] Add slow motion, simulation freeze and single-tick stepping. Verify that stepping advances one simulation tick and resuming introduces no accumulated time jump.
- [ ] Prototype input recording and replay from a known snapshot. Compare movement and landing outcomes on a short route, report the first divergence and document limits on reproducibility.

### Phase 4 — Evaluate optional MCP access

- [ ] Identify a concrete workflow that direct Playwright access cannot handle well, such as tool discovery by another client. If none emerges, stop after the browser API.
- [ ] If justified and approved, trial a local Model Context Protocol (MCP) adapter that targets an explicitly selected tools session and delegates to the existing API. Limit it to named operations, retain save safeguards and reject ordinary game sessions. Measure setup cost and reliability against the same Playwright scenario.

## Risks and open questions

- Presets can drift as worlds change. Verify actual IDs and the next reward through play before accepting a preset. Decide which prototype scenarios still merit maintenance at implementation time.
- A save snapshot may omit transient flight, camera or timer state. Define the replay starting state before promising reproducibility.
- If tools affect normal startup or save restoration fails, stop rollout, disable the tools entry point and preserve the backup for recovery. Verify normal play again before re-enabling edits.

## Acceptance checks

- [ ] Compare ordinary dev, tools dev and the standalone build. Only tools dev exposes the trigger, dialog and API. Check module requests, generated HTML and bundled modules for tool-only code and styles. Include a production build with tools mode requested to test the development guard.
- [ ] In fresh and returning profiles, edit, reload, wipe and restore. Compare original keys and values, including absence and unrelated data. Exercise malformed imports and failed backup writes.
- [ ] Through both menu and API, prepare 199 Highland rings and separately 449 Solara slices with all puzzles solved. Collect the next item normally. Verify the portal reveal and third slot respectively, then reload to verify persistence.
- [ ] Check desktop and touch portrait and landscape layouts, pause and resume, input focus, respawn and world changes. Verify named snapshot round trips and invalid command handling.
- [ ] Run lint, the dedicated tools tests and affected gameplay suites. Run `npm run build` then `npm run test:bundle` with standard Vite running and smoke-test the standalone HTML offline. Record results by phase. Optional MCP work has no bearing on browser API acceptance.

## Decisions

| UTC | Decided by | Decision | Reason and trade-offs |
| --- | --- | --- | --- |
| 2026-12-18T18:25:56Z | Project owner | Park the prototype and start fresh from the finished cleanup later. | Keeps Plan 1 independent and allows integration to follow the resulting architecture. |
| 2026-12-18T18:25:56Z | Project owner | Prioritise isolation and a shared browser API. Defer MCP evaluation. | The menu and Playwright can share actions without a server. |

## Reviews

| UTC | Reviewer | Finding | Response or follow-up |
| --- | --- | --- | --- |

## Progress and handoff

Draft only. Leave the prototype parked. On approval, confirm the intended base and plan ID, then compare the prototype inventory with the current game before implementing Phase 1. See [progress and handover](PROGRESS.md).
