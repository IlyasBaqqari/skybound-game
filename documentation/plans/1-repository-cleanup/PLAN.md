---
model: "GPT-6.3 Astra"
effort: "Light"
metadata_source: "User-supplied model and effort labels"
created_at: "2026-12-16T23:24:54Z"
updated_at: "2026-12-17T21:55:05Z"
id: 1
status: paused
---

# Organise Skybound for the next world

## Summary

Make it easy to find a world, change one mechanic and run the right checks. Start with the tests because 40 test scripts reference `main.js`. Moving game code first could break their access to internal state and leave us unable to tell whether gameplay changed.

## Mandatory execution rule

**Implement one phase per user approval, in order. Stop after each phase.**

1. Read the latest handoff first. A general request to implement the plan authorises Phase 1 only. Resume an incomplete phase before moving on.
2. Keep edits within the active phase. Do not start, prepare or delegate later phases in parallel.
3. Run relevant checks. If blocked, mark the phase incomplete and report the blocker. Never skip ahead.
4. Record the phase number, changes, checks, open issues and next proposed step in the handoff. Report back and end the turn.
5. Wait for explicit user approval before starting the next phase, even when checks pass or another agent takes over.

## Scope and constraints

Preserve save keys, level and collectible IDs, seeded world generation, controls and the standalone offline build. Keep the public repository’s history and snapshot tags intact. Limit changes to repository structure, module boundaries, testing and documentation.

## Proposed work

| Destination | Contents |
| --- | --- |
| Repository root | Entry HTML, npm and Vite configuration, README, AGENTS and Git configuration |
| src/core, src/player, src/effects | Rendering and camera, movement and abilities, visual effects |
| src/worlds | highland-park, saffron-rift, solara-isles and shared world helpers |
| src/levels, src/progression, src/cosmetics, src/ui | Courses and lessons, unlocks, gear, HUD and menus |
| assets/icons and styles | SVGs and stylesheets, preserving CSS load order |
| tests | gameplay, worlds, progression, ui, bundle and helpers |
| documentation and dist | Plans, architecture and historical notes in documentation, tracked standalone HTML in dist |

### Phase 1 — Regression safety nets

- [x] **Baseline.** Record the source revision, Node and Chromium versions, build size, test results and fixed camera views in all three worlds.
- [x] **Make tests portable.** Centralise browser launch, port and save fixtures. Preserve per-test viewport, touch and timing options. Inventory scripts that inject code through Playwright routes. Move one representative test first and verify its assertions still execute. Keep test hooks out of production builds.

**Stop here. Verify this phase, update the handoff and report back.**

### Phase 2 — Filesystem reorganisation

- [x] **Move files by responsibility.** Use Git moves in small batches. Update npm scripts, imports, HTML, CSS URLs, test paths and agent guidance in each batch. Check module initialisation order and standalone asset embedding. Keep the entry filename stable while moving it to `src/main.js`.

**Stop here. Verify this phase, update the handoff and report back.**

### Phase 3 — Architectural refactoring

- [x] **Extract behaviour incrementally.** Start with HUD formatting and map drawing, then camera calculations. Pass state explicitly and keep one owner for input, simulation and rendering. Leave physics in place until replay checks cover it. Extract shared world builders only after two worlds demonstrate the same need.

**Stop here. Verify this phase, update the handoff and report back.**

### Phase 4 — Stabilisation

- [ ] **Document and automate.** Add a short guide to registering a world and running focused tests. Retire obsolete mirror instructions. Start CI with a clean install, build and first-run smoke check. Expand browser coverage after confirming WebGL support on the runner.


**Stop here. Verify this phase, update the handoff and report back.**

## Risks and open questions

Moving a seeded generator can change random call order. Compare spawn coordinates and collectible locations before and after each move. If a test loses access to state, revert that batch and fix the fixture first. Defer repository-wide formatting to avoid hiding functional changes in large diffs.

## Acceptance checks

- [x] From a clean checkout, run `npm ci`, `npm run build` and Vite on port 3000. Run `npm test` and the campaign, chains, refinements and bundle suites. Compare failures against the baseline.
- [x] Open the standalone build offline, finish onboarding and load an existing save. Verify world travel, rewards, movement and HUD layouts on desktop and both mobile orientations.
- [x] Compare fixed views, route outcomes and collectible IDs. Investigate any changes before accepting a move. Verify the root instructions and npm commands resolve to the new paths.

## Decisions

| UTC | Decided by | Decision | Reason and trade-offs |
| --- | --- | --- | --- |
| 2026-12-16T23:24:54Z | Project owner | Keep plans in numbered directories under documentation/plans | Stable links preserve the review history during the move. |
| 2026-12-16T23:30:08Z | Project owner | Keep this plan focused on repository restructuring. | The restructure can be completed and verified independently. |
| 2026-12-16T23:31:24Z | Project owner | Execute one phase at a time. | Review each phase before proceeding. |

## Reviews

| UTC | Reviewer | Finding | Response or follow-up |
| --- | --- | --- | --- |

## Progress and handoff

Phases 1–3 are complete. See the [baseline](BASELINE.md) and [Turn 6 handover](PROGRESS.md#turn-6--extract-the-hud-map-camera-and-shared-flight-trials). The rebuilt standalone file passed the offline checks. All three fixed views and 1,100 collectible records matched the baseline. Physics remains in the entry module pending replay coverage. Stop here pending explicit Phase 4 approval.
