---
model: "GPT-6.3 Astra"
effort: "Light"
metadata_source: "User-supplied model and effort labels"
created_at: "2026-12-16T23:24:54Z"
updated_at: "2026-12-17T22:42:31Z"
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

### Phase 3B — Reduce main.js to startup and coordination (proposed)

**Preserving the game takes priority over the 500-line target.** Apply all seven safeguards below to the [Review 1 extraction sequence](#review-1--reduce-mainjs-to-startup-and-coordination). These requirements take precedence over its timing and minimum checks. Capture the reference in batch 1, before moving any code. Batch 4 must verify the earlier moves against it before input or physics can move.

This phase changes code organisation only. Preserve existing gameplay, visuals, controls, timing, difficulty, progression and offline behaviour, including known quirks. Exclude unrelated fixes, tuning and performance changes. Keep physics constants, calculation order, collision order, random calls, seeds and the 120 Hz simulation unchanged. Do not trade quality for speed.

#### Mandatory safeguards

- [ ] **1. Freeze a reference.** Record the pre-refactor Git revision, standalone HTML hash, locked dependencies, browser, OS, hardware, graphics driver, viewport, pixel ratio and refresh rate. Confirm the starting game matches Phase 3 (`c511d2b`) or reconcile differences before continuing. Capture gameplay traces, screenshots, synthetic saves and performance samples for the scenarios below. Keep reproducible checks in `tests/` and raw captures under ignored `test-artifacts/`. Never overwrite the reference with candidate results.
- [ ] **2. Replay identical inputs.** Use isolated profiles, fixed seeds and a controlled clock. Replay the same keyboard, pointer and touch events at the same ticks without corrective steering. Cover all movement cases in Review 1, power chains, boundary turns, portal travel, pause, blur and retries. Compare position, velocity, orientation, collision contacts, grounded state, inventory, timers, gate order, finishes and respawns every tick. Require identical events and outcomes. Require exact numeric matches wherever baseline runs repeat exactly. Document any unavoidable measurement noise before testing the candidate. Prove the check detects a changed input and report the first divergent tick.
- [ ] **3. Compare full screens.** Capture each of the three worlds and all 28 levels on desktop, portrait touch and landscape touch at matching spawn states and animation times. Include the WebGL canvas and HTML HUD. Also compare representative moving, charging, flight, map, menu, tour and finish states. Match fonts, camera, lighting, fog, effects, prompts, layout and touch targets. Diff images automatically and inspect every difference. Require identical pixels for repeatable captures. Accept only documented capture noise reproduced on the unchanged build. A warning from `test:views` alone cannot clear a difference.
- [ ] **4. Benchmark performance and detect leaks.** Follow the measurement protocol below. Require no degradation beyond established baseline variation, no new avoidable per-frame allocations, no duplicate listeners or animation loops and no new resource leaks.
- [ ] **5. Extract incrementally.** Change one responsibility at a time. Run the relevant Review 1 checks, replays, image comparisons and benchmarks after each move. Preserve all 41 probe scripts and their assertion coverage when migrating access. Verify the probes can still fail. Never skip failing cases, weaken assertions, widen tolerances or change expected outcomes to obtain a pass. Keep probes and instrumentation out of the shipped game.
- [ ] **6. Verify saves and recovery.** Test fresh, legacy, partially progressed and completed profiles using isolated copies. Load the same data in both builds, perform identical actions, save, reload and compare keys, values and visible results. Verify level and collectible IDs, records in both directions, puzzles, gear, unlocks, rewards, portal access and onboarding. Check checkpoint retries, crash recovery and inventory boundaries between modes. Confirm reset and cancellation match the reference. Never touch player saves.
- [ ] **7. Keep rollback points.** Record a known-good starting commit. Make a focused Git commit after each verified extraction, including its tests and regenerated standalone HTML. Log the revision and checks. On any regression, stop further extraction, isolate the first failing change and fix it or reverse only that batch. Preserve other edits and published history. Rerun failed and affected checks against the original reference before continuing.

#### Measurement protocol

Use the same machine, browser, rendering settings, power conditions and scripted routes for both builds. Measure the actual standalone game with rendering enabled and real elapsed time. Keep frozen clocks and screenshot readbacks out of timing runs. Warm up each scene consistently. Measure cold loads separately.

| Scenario | Required measurements |
| --- | --- |
| Cold launch, level restart and world travel | Time to first playable frame and time from transition request to restored control |
| Paused menu, Highland town sprint, Rift flight, Isles volcano climb and a busy timed course | Median, p95 and p99 frame time, missed frame deadlines, CPU time, draw calls, triangles and allocations over equal intervals |
| Repeated world, level, menu and retry cycles | Retained JS heap, detached DOM nodes, listeners, active loops, scene objects, geometries, textures and shader programs at the same settled state |

Run at least five unchanged trials per scenario to establish and record normal variation for each metric before evaluating the candidate. Then alternate baseline and candidate for at least five paired trials. Report results per scenario and device. Compare like-for-like frames for draw counts. Investigate any consistent slowdown or worse tail latency. Repeat noisy measurements under controlled conditions. Inconclusive data cannot count as a pass.

For leak checks, warm caches first, then repeat Highland → Rift → Isles → level → Highland at least ten times with pause, menu, respawn and retry actions. Sample after each return using the same settling and garbage collection procedure. Confirm counts return to their stable range and no new retained objects accumulate across cycles. Inspect allocation profiles for new work in frame and simulation loops.

#### Phase 3B release decision

- [ ] Run the complete [Review 1 acceptance checks](#review-1--reduce-mainjs-to-startup-and-coordination) on the integrated result. Require **1,645 traversal passes** (359 Rift and 1,286 Isles), **1,100 matching collectible IDs and positions**, 154 mobile HUD states, 24 course cases and eight timing cases. Play or replay **all 28 levels through the finish**, including courses outside the 24-case harness. Loading a scene alone is insufficient.
- [ ] Verify the exact rebuilt `dist/index.html` with networking disabled. Complete onboarding, reload a returning save, travel between worlds and verify rewards and controls. Confirm no external dependencies or test hooks.
- [ ] Record baseline and candidate revisions, actual line count, remaining entry responsibilities, evidence for every safeguard, benchmark ranges and any discrepancies in the handoff. **Any regression, unexplained difference or missing required evidence blocks completion.** Keep Phase 3B incomplete until resolved. The checked items in the original acceptance section cover Phases 1–3 only.

**Await explicit Phase 3B implementation approval. Stop before Phase 4.**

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
| 2026-12-17T22:42:31Z | Project owner | Require all seven safeguards for Phase 3B. | Preserve the existing game even if the line target takes longer. |

## Reviews

| UTC | Reviewer | Finding | Response or follow-up |
| --- | --- | --- | --- |
| 2026-12-17T22:37:51Z | Codex | [Review 1](#review-1--reduce-mainjs-to-startup-and-coordination) identifies substantial world, course and player logic in the entry point. | Phase 3B proposed for owner approval. |

## Progress and handoff

Phases 1–3 are complete. See the [baseline](BASELINE.md) and [Turn 6 handover](PROGRESS.md#turn-6--extract-the-hud-map-camera-and-shared-flight-trials). The rebuilt standalone file passed the offline checks. All three fixed views and 1,100 collectible records matched the baseline. Physics remains in the entry module pending replay coverage. The next proposed step is Phase 3B. See the [Turn 8 handover](PROGRESS.md#turn-8--require-phase-3b-safeguards). Implementation is paused pending explicit approval. Phase 4 retains its original scope and requires separate approval.

---
model: "GPT-6.3 Astra"
effort: "Extra High"
metadata_source: "User-supplied model and effort labels"
created_at: "2026-12-17T22:37:51Z"
updated_at: "2026-12-17T22:37:51Z"
id: 1
status: in-review
---

# Review 1 — Reduce main.js to startup and coordination

## Summary

Insert Phase 3B before stabilisation. A contributor should be able to edit a Highland landmark, a course or a movement rule without opening the entry point. Keep startup, module wiring and the order of each frame visible together. Target **fewer than 500 physical lines** including imports and comments, measured with `wc -l src/main.js`. That requires removing at least 3,013 of today's 3,512 lines. Treat the target as a design check. Compressing code or relocating the whole file to a game manager would defeat the purpose.

## Findings

Phase 3 removed 338 lines and established useful HUD, map and camera boundaries. At `c511d2b`, the following ranges account for the rest. They identify where to look. Several combine construction with live gameplay.

| Lines in [main.js](../../../src/main.js) | Count | Main responsibilities |
| --- | ---: | --- |
| 1–1458 | 1,458 | Imports, scene setup, terrain, water, swimming, platforms, practice runs and Highland Park |
| 1459–1940 | 482 | Course construction, gate detection and race progress |
| 1941–2052 | 112 | Mode switching, teardown and scene construction |
| 2053–2505 | 453 | Player state, surface queries, powers, flight, crashes and respawns |
| 2506–2793 | 288 | Input, pause menus, tours and onboarding |
| 2794–3323 | 530 | Collision, movement, simulation order and collection |
| 3324–3512 | 189 | Aim preview, HUD integration, wind effects and frame loop |

The first two ranges account for 55% of the file. Moving their construction code offers the largest early reduction. Physics alone cannot meet the target. The main risk is shared mutable state. For example, `playground()` changes the area that owns subsequent pickups, and `ground` can point at a specific object in the active platform list.

The [browser helper](../../../tests/helpers/browser.mjs) appends probes to the entry module in 41 scripts. Some assign yaw or stick values directly. A copied state snapshot would silently break those writes. The [course harness](../../../tests/gameplay/course-test.mjs) also adjusts steering as it runs, so matching finishes alone can hide a change in movement.

## Proposed plan

Use the following batches under one Phase 3B approval. Keep each diff limited to one responsibility. Record the line count and remaining owners after each batch. Intermediate counts are estimates for spotting scope drift.

- [ ] **1. Protect the test boundary.** Record the starting revision and run the existing fixed views. Inventory probe reads and writes for the first move. Migrate affected probes alongside each owner through page-only helpers in `tests/helpers/`. Prove a write changes the next tick and a deliberately wrong expectation fails. Keep test access out of the shipped build.
- [ ] **2. Move construction first.** Start with Highland Park landmarks, village, summit and local routes under `src/worlds/highland-park/`. Pass the seeded generator and named creation functions explicitly. Separate practice route definitions from attempt timing. Move course layout families and dispatch into `src/levels/` alongside foothills and trials. Keep gate detection and finish rules separate. Preserve numeric IDs, the water park's launch decks and level 26's single starting collider. Aim for roughly **2,700 lines** after these moves.
- [ ] **3. Give scene construction a lifecycle.** Separate renderer and lighting setup in `src/core/` from terrain meshes, water, roads, vegetation and platform construction. Keep world-specific choices local. Share a builder only for demonstrated reuse. One scene owner clears old resources, builds in the current order and returns the active spawn, surfaces, routes and collectibles. Preserve seed 11 at startup and the reset to 233 in `build()`. Playground builds its field before routes, levels after layout. Keep collision sampling and swimming unchanged until replay coverage exists. Aim for **about 1,900 lines**.
- [ ] **4. Prove movement parity.** Capture reference traces from the unchanged Phase 3 revision before moving any input or simulation code. First compare the current construction batches against that reference. Use isolated saves, identical initial conditions and a controlled clock. Record actions by 1/120-second tick, then replay them without steering corrections. Cover sprint and landing, vault and wall kick, charged dash, flight and chute, swimming and ramp exit, crash and checkpoint retry. Compare position and velocity each tick, plus contact identity, power state, gates and respawn tick. Require exact discrete events. Establish any numeric tolerance from repeated unchanged runs and document it before comparing changes. Perturb one input to prove the check detects divergence. If traces disagree, report the first divergent tick and stop before extracting physics.
- [ ] **5. Separate controls and session flow.** Bind keyboard, pointer and touch once. Preserve event timing, cancellation on blur and pause, and input reset on retry. Keep menus in `src/ui/` and let one session owner coordinate onboarding, mode changes, portals, wipes and rewards. Separate level progress from Playground records and inventory. Move wind and dash visuals to `src/effects/`. Aim for **1,200–1,400 lines**.
- [ ] **6. Move simulation by behaviour.** Give the player one authoritative state in `src/player/`. Move surface queries and collision first, then locomotion, powers, flight, water and recovery in individually replayable steps. Preserve platform identity, collider order and the sequence of portal, movement, hazard and gate checks. Keep the existing fixed-step accumulator and one render loop. Pass specific dependencies to each module. Avoid imports back into `main.js`, duplicate state and a mutable global object passed everywhere.
- [ ] **7. Audit the result.** Leave startup, wiring, resize and frame scheduling in the entry point. Check the three contributor tasks in the summary and update README and AGENTS paths. If the entry still exceeds the target, list the remaining functions, their dependencies and a safe next cut for review. Leave Phase 3B incomplete until the target is met or explicitly revised.

## Acceptance checks

Run focused checks between batches. Reuse the [baseline](BASELINE.md) and reserve the complete suite for the integrated result. Repeat affected checks after any correction.

| Change | Evidence required before continuing |
| --- | --- |
| World or seeded construction | `npm run test:views` after each generator move, ordered collectible and spawn comparison, affected traversal tests and map markers. Investigate changed pixels. |
| Courses and scene lifecycle | Run affected IDs with `node tests/gameplay/course-test.mjs`, plus gates or wings as applicable. Switch Highland → Rift → Isles → level → Highland twice. Check for stale platforms, duplicated listeners, pickups or scene objects. |
| Controls, session and simulation | Run affected replays and focused physics, powers, onboarding or mobile checks. Verify respawn and pause during a charge. Compare the first differing tick before changing any expectation. |

- [ ] **Structure.** Report before and after counts, the largest new modules and their owners. Verify fewer than 500 entry lines, no reverse imports into the entry, one input registration path and one game loop. Confirm that all affected probes still execute.
- [ ] **Behaviour.** From a clean install with Vite on port 3000, run `npm test` (includes Isles), `npm run test:campaign`, `npm run test:chains`, `npm run test:refinements` and `npm run test:views`. Match all 24 course cases, eight timing cases, 359 Rift and 1,286 Isles traversals, 154 mobile states, three views and 1,100 collectible records. Inspect desktop and both touch orientations.
- [ ] **Delivery.** Run `npm run build` followed by `npm run test:bundle`. Open the exact standalone file offline, complete onboarding, load a returning save and check all 28 levels. Verify controls, travel and rewards. Commit the regenerated HTML with its source. Update the handoff and stop for Phase 4 approval.
