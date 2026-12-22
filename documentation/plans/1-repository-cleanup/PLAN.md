---
model: "GPT-6.3 Astra"
effort: "Light"
metadata_source: "User-supplied model and effort labels"
created_at: "2026-12-16T23:24:54Z"
updated_at: "2026-12-20T14:41:52Z"
id: 1
status: completed
---

# Organise Skybound for the next world

## Summary

**Plan 1 is complete through Phase 4C.** The cleanup established portable regression checks, separated game systems by responsibility and added [local verification](../../../README.md#local-verification), a [developer guide](../../DEVELOPMENT.md) and a [local first-run check](../../DEVELOPMENT.md#run-the-local-smoke-check). [Phase 4B](#phase-4b--risk-based-verification-and-agent-efficiency) passed 48 local checks. [Phase 4C](#phase-4c--agent-workflow-efficiency) streamlined agent instructions and added handover checks. The historical review below is superseded. No implementation phases remain.

## Mandatory execution rule

**Implement one phase per user approval, in order. Stop after each phase.**

1. Read the latest handoff first. Resume an incomplete phase before moving on. A general request to implement the plan does not authorise Phase 3D.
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

### Phase 3B

**Reduce `src/main.js` to startup, wiring, resize and frame scheduling.** Target fewer than 500 physical lines including comments and imports, down from 3,512 at `c511d2b`. Preserve the game even if the target takes longer. If a safe split falls short, report the remaining responsibilities and leave the phase incomplete pending review. Do not compress code or move the monolith into another file.

One explicit approval covers all batches below. Keep gameplay, controls, timing, visuals, difficulty, saves and offline behaviour unchanged, including known quirks. Preserve the 120 Hz simulation, physics constants, calculation and collision order, seeds and random call order. Exclude gameplay fixes, rendering changes and unrelated performance tuning.

#### Mandatory safeguards

- [x] **1. Freeze the reference before changing game code.** Record the starting commit, standalone hash, browser and machine. Confirm the game matches Phase 3 (`c511d2b`) or explain any intervening changes. Reuse the [existing baseline](BASELINE.md), Playwright helpers and isolated saves. Establish the reference set in items 2–4 during batch 1. Keep baseline and candidate results separate under ignored `test-artifacts/`. Use small repeatable scripts in `tests/` where coverage is missing.
- [x] **2. Replay critical movement.** Use four short fixed-input scenarios covering sprint and jump landing, wall kick, charged dash, and wingsuit to glider landing. Use identical starting states and inputs by tick without steering corrections. Compare position, velocity, contact, power and flight state each tick. Expect exact matches for deterministic values and events. Prove a changed input is detected. Use existing tests for swimming, ramps, retries, touch and other mechanics. Add a targeted trace if a changed branch lacks coverage or diverges.
- [x] **3. Compare representative visuals.** Use `npm run test:views` for all three world spawns. Add three full-screen comparisons including the HUD, one each for a desktop flight level, portrait touch with the map expanded and landscape touch during a charge. Fix viewport, pixel ratio, fonts, pose and animation time. Inspect mismatches and accept only capture noise reproducible on the unchanged game.
- [x] **4. Check performance and leaks.** Sample a Highland town sprint, Rift flight and Isles volcano climb. Use the same machine, browser, settings, route, warm-up and duration with real time and rendering enabled. Record median and p95 frame times, draw calls at matched frames and settled JS heap. Compare two reference runs with the final candidate. Repeat the world and level switch cycle below twice, checking for retained resources, duplicate listeners or multiple animation loops. Investigate unexpected growth, new per-frame allocations or slowdowns beyond reference variation with paired reruns of the affected scene. Profile only if needed. A sustained regression or inconclusive comparison blocks sign-off.
- [x] **5. Extract incrementally.** Move one responsibility at a time. Run the focused checks below between batches. Preserve the 41 entry probes and their assertions. Migrate their reads and writes alongside each owner using page-only helpers. Prove a write affects the next tick. Never weaken expectations, refresh references to hide failures or ship test hooks.
- [x] **6. Protect saves and recovery.** Use existing fresh and returning fixtures, including legacy records. Verify saved IDs and keys, progression, puzzles, equipment, rewards, portal access, retries, mode-specific inventory, reload and reset. Use isolated profiles only.
- [x] **7. Keep local rollback points.** Commit each verified batch with its tests and regenerated standalone HTML. Record the commit, remaining line count and results. Stop on divergence, identify the first failing tick or change, then fix or reverse only the affected batch. Preserve unrelated edits and history. Retest against the original reference before proceeding.

#### Execution order and focused checks

| Batch | Work | Check before continuing |
| --- | --- | --- |
| 1. Reference | Complete the baseline portions of safeguards 1–4 and inventory affected probe access. | Verify repeatability and the changed-input control before moving game code. |
| 2. Construction | Move Highland landmarks and routes into `src/worlds/highland-park/` and course families into `src/levels/`. Keep live attempt timing and gate rules separate. Preserve pickup ownership, water park launches and level 26’s single start collider. | Run fixed views after generator moves, affected traversal and map checks, and affected course IDs with `node tests/gameplay/course-test.mjs` or the relevant flight and water tests. |
| 3. Scene lifecycle | Separate renderer setup, terrain, water, vegetation and platform construction. Preserve initial seed 11 and build reset 233. Build the field before Playground routes and after level layout. Keep live collision and swimming in place. | Switch Highland → Rift → Isles → level → Highland twice. Check spawn, object counts and cleanup. All four replays must match before moving controls or physics. |
| 4. Controls and session | Bind inputs once. Separate menus, onboarding, mode changes, transitions, rewards and visual effects. | Run affected input, HUD, onboarding and save tests. Check blur, pause during charge, retry and relevant screenshots. |
| 5. Simulation | Move collision, locomotion, powers, flight, water and recovery into focused modules. Preserve platform identity and portal, movement, hazard and gate ordering. | Run affected replays and existing physics, powers, flight or water tests after each move. |
| 6. Integration | Confirm one authoritative player state, one input registration path and one game loop. Pass specific dependencies. Avoid reverse imports into the entry point and a global state bag. Update README and AGENTS paths. | Run the final checks below. |

Keep logs local and report concise results. Reuse passing evidence for an unchanged revision. Expand only the affected scenarios when a check fails, coverage is missing or a measurement is noisy. Avoid building a general recorder, exhaustive screenshot matrix or benchmark framework.

#### Phase 3B release decision

- [x] Run the complete suite once on the integrated result with a locked install and Vite on port 3000. Run `npm test` (includes Isles), `npm run test:campaign`, `npm run test:chains`, `npm run test:refinements` and `npm run test:views`. Require 359 Rift and 1,286 Isles traversal passes, 1,100 matching collectible IDs and positions, 154 mobile HUD states, 24 course cases and eight timing cases.
- [x] Account for finishes across all 28 levels using the existing tests. Supplement the 24 course cases with flight levels 11, 27 and 28 and Tidal Lift (16). Check any missing finish directly. Scene loading alone cannot establish playability.
- [x] Run `npm run build` then `npm run test:bundle`. Open the exact standalone file offline, complete onboarding, reload a returning save and verify travel, rewards and controls. Repeat the four replays, representative visuals and three performance comparisons on the final result. Reuse matching checks already run on that revision.
- [x] Report `wc -l src/main.js`, remaining owners, reference and final revisions, safeguard evidence and discrepancies. Verify a landmark, course or movement rule can be edited without changing the entry point. Any regression, unexplained difference or missing required check blocks completion. After corrections rerun affected checks. Repeat the full suite only if the impact cannot be isolated.

**Phase 3B checkpoint complete. Stop for review.**

### Phase 3C

**Approved amendment — simplify system wiring and world construction.** Judge the result by how many decisions a function makes and how many dependencies a caller must understand. Line counts are historical context only. The earlier Phase 3B size target does not carry forward.

#### Complexity targets

Measured at `61a0e9b`. Recheck the starting revision before implementation. These are review thresholds, not new repository-wide lint failures.

| Measure | Starting point | Target |
| --- | --- | --- |
| Coupling in `src/main.js` | The entry passes 49 properties to `createWorldBuilder`, 37 to `createLocomotion` and 29 each to `createRender` and `createInstruments`. | Bring each of these four calls down to at most 15 direct dependencies. Count positional inputs and named properties, expanding spreads. Count a cohesive subsystem interface once. Document its responsibilities and consumers. |
| Branching | No entry function exceeds 10. ESLint scores `buildRift` at 140 and `buildIsles` at 80. | Keep entry functions at or below 10. Aim for at most 20 per world coordinator and 10 per new helper. Report the highest scores across all extracted functions so moving branches into a single helper is visible. |
| Dependency direction | Some callbacks defer access to systems created later. | No new import cycles or reverse imports into the entry point. Identify remaining deferred callbacks and explain why each is needed. |

Use the default ESLint cyclomatic complexity rule for comparable readings. Run `npx eslint src --rule 'complexity: [warn, 10]'` before and after each stage. For exact scores below the threshold, repeat on affected files with the threshold set to zero. Inspect call sites separately. Review exceptions with the owner when meeting a threshold would obscure ordering, fragment a coherent algorithm or hide dependencies in a generic object. Record the rationale here before sign-off.

#### Stage 0 — Clear the lint warnings

After approval, freeze the Phase 3B parity references before editing. At `d227728`, `npm run lint` reports 0 errors and 12 `no-unused-vars` warnings. Recheck the list at the starting revision. ESLint sees the source before Playwright injects its probes, so an unused binding can still have a test consumer.

| Count | Location and bindings | Action |
| ---: | --- | --- |
| 3 | `src/main.js` — `practiceKey`, `setTouchSprint`, `dashDots` | Keep the results of `createPractice()`, `createControls()` and `createAim()` available to the page. Read the three properties from those same instances in [the injection helper](../../../tests/helpers/browser.mjs). Preserve live references and assertions. Never recreate the systems or ship test globals. |
| 4 | `src/core/curves.js` — `abs`, `src/levels/foothills.js` — `collectible`, `src/player/locomotion.js` — `nx` and `nz` | Remove only the unused destructured names. Keep the wall tangent and contact calculations intact. |
| 2 | `src/levels/campaign.js` — `i`, `src/worlds/saffron-rift/rift.js` — `r` in `rawTerrain` | Iterate the sets directly in the same order. Remove only the unused distance calculation in `rawTerrain`. |
| 2 | `src/worlds/solara-isles/isles.js` — `shore`, `falls` | Remove the assignments alone. Both `timed()` calls register routes and must run in their original order. Keep the consumed `ash` result. |
| 1 | `src/worlds/shared/vegetation.js` — `tree` | Verify there are no callers or probe references before removing the helper. Check seeded vegetation against the fixed views. |

- [x] Preserve coverage for record keys, sprint inputs and dash previews. Run `node tests/gameplay/water-routes.mjs`, `node tests/gameplay/physics.mjs` and `node tests/gameplay/supers.mjs`. Compare movement replays, fixed views, traversal, collectible IDs and campaign progression with the frozen reference.
- [x] Resolve warnings without suppressions, weaker rules or narrower file coverage. Once `npm run lint -- --max-warnings 0` passes, add `--max-warnings 0` to the `lint` script in `package.json`, update the README and verify `npm run lint`. Keep the optional complexity measurements separate from this check.
- [x] Commit the verified cleanup separately before changing startup wiring. Record the before and after warning counts and test results.

#### Implementation stages

- [x] **1. Simplify startup.** Move defaults and internal setup to the owning systems. Pass focused interfaces for rendering, player movement, world construction and HUD updates. Keep startup order, resize and frame scheduling visible in the entry. Preserve one authoritative player state, one input registration path and one game loop. Avoid global state bags, service locators and a replacement monolith.
- [x] **2. Organise Rift and Isles.** Work on one world at a time. Follow Highland Park’s separation of terrain, landmarks, routes and construction where it fits. Keep world-specific rules local. Preserve seeds, random call order, platform identity, pickup ownership, map markers and route records. Verify a landmark or route can change without editing startup or another world.
- [x] **3. Review remaining hotspots and format.** Inspect outfits, flight gear, wardrobe, tide, wave park and locomotion. Prioritise unrelated decisions that change independently. For example, review whether `fabric` (148) selects independent designs and whether `movePlayer` (259) contains separable rules. A high score alone does not justify splitting ordered physics or cohesive artwork. Record what stayed together and why. Keep mechanical Prettier changes in a separate commit from structural changes. Use the existing style configuration without exceptions to influence metrics.

#### Implementation review

The four entry calls pass explicit references. Counts expand object properties and positional arguments. None of the four calls uses a spread.

| Entry call | Before | After | Responsibilities |
| --- | ---: | ---: | --- |
| `createWorldBuilder` | 49 | 15 | Scene cleanup and climate belong to `worldScene`. The layout builds routes, the landscape populates terrain and navigation owns portal pads and the atlas. |
| `createLocomotion` | 37 | 15 | Input owns keys and stick state. Practice owns local runs and trials. The pickup system checks items and rings. Special moves can consume a tick before ground movement. |
| `createRender` | 29 | 15 | Display owns scene, renderer and camera. View updates shadows, speed effects, camera and lighting. Rendering retains the ordering of the HUD, wipes, celebration and lens restoration. |
| `createInstruments` | 29 | 14 | Radar owns area selection and the map canvas. Flight readings use the same terrain and collision surfaces as movement. |

Actor shares player, position, powers and avatar with movement and display. Progress owns route and race state, gate counts and the session reference for movement, world construction and display. Terrain owns the region reference, height grid, mountain, water, park and floor identities for construction, movement and display. Feedback shares the live effects and notification function. The entry still owns startup order, resize and fixed-step scheduling.

Deferred reads remain where an earlier system needs a later one. The sky follows the runner created after it. Tide resets controls when a puzzle pauses play. Practice reads deck tests from gates. Session starts builds and opens menus that depend on session state. Pickup processing reads incline, ends surf and collects run charge through surf, which itself collects rings. Surf delegates power holds and hover ticks to charging, which starts and ends surf. These callbacks run after startup. The capacity callback reads the current ability limit as rewards change.

| Cyclomatic complexity | Before | After |
| --- | ---: | ---: |
| Highest entry function, `frame` | 7 | 7 |
| Shared world `build` | 54 | 5 |
| `buildRift` / `buildIsles` | 140 / 80 | 1 / 2 |
| Rift `pad` / Isles `deck` | 40 / 33 | 9 / 7 |
| `render` / `hud` | 35 / 14 | 10 / 9 |
| `fabric` | 148 | 5 |
| Outfit `makeRunner` | 40 | 4 |
| Wardrobe `collect` | 22 | 12 |
| Puzzle `refresh` | 26 | 8 |
| Wave park `build` / `ramp` | 68 / 18 | 13 / 9 |
| `movePlayer` | 259 | 95 |

New helpers peak at 10, including special movement dispatch, Sunspire, Rift crossings, Brasa supports, jump fitting and wave launches. The world coordinators only schedule construction. Unchanged terrain and model functions moved with their worlds. Their highest scores are `islandFloor` 40, `islandColor` 26, `riftPlant` 21, `rawTerrain` 15 and `plantIsles` 13. Keeping the existing terrain equations and species artwork intact preserves sampling order and appearance.

Flight patterns have independent painters by collection. Outfit assembly shares a single rig and keeps material changes together. Wardrobe collection retains the save and portal notification sequence. Tide separates puzzle drawing, hints and celebration while retaining its continuous picture and animation. Wave construction separates slaloms and the Tidal Lift ascent from ramp contact physics. Steering, walls and jumps have dedicated modules. The remaining movement function coordinates input, ground and wall priority, ordered integration, water contact and recovery. Its score remains high. These existing functions were reviewed separately from the new helper targets.

#### Verification and handoff

- [x] Carry forward [all seven Phase 3B safeguards](#mandatory-safeguards) and the [release checks](#phase-3b-release-decision), replacing line-based acceptance with the complexity review above. Freeze a fresh reference separately from prior captures. No gameplay fixes, visual changes, new worlds or performance tuning.
- [x] Verify each extraction with affected movement replays, input and save checks. After generator changes compare fixed views, ordered collectible IDs and positions, traversal, map and respawn behaviour. Preserve probe assertions. Stop at the first unexplained divergence and isolate the change before continuing.
- [x] Run the full integration suite, rendered performance and leak comparisons, build, bundle and offline checks. Run `npm run lint` and `npm run format:check` after the formatting pass. Compare the standalone build immediately before and after formatting and investigate any byte difference.
- [x] Report before and after dependency counts, complexity scores, exceptions, verification results and rollback commits. Update the handoff and stop. Phase 4 requires separate approval.

**Phase 3C complete locally at `b07a067`.** See the [verification and rollback record](PROGRESS.md#turn-14--simplify-wiring-and-construction). Stop for owner review.

### Phase 3D

**Automated verification and agent efficiency**

Let one local command run the appropriate checks and explain any failure. Keep the agent focused on code and review. Measure savings against [Phase 3C](PROGRESS.md#turn-14--simplify-wiring-and-construction), which required repeated server, capture, comparison and log handling.

#### Scope and constraints

Use Node.js and the existing [npm scripts](../../../package.json), Playwright helpers and isolated profiles. Retain individual test commands and assertions. Preserve the [seven safeguards](#mandatory-safeguards) and [release checks](#phase-3b-release-decision). Keep logs, captures and caches under ignored `test-artifacts/`. No gameplay or visual changes, shipped test hooks, framework migration, paid services or new dependencies required.

The owner approved Phase 3D separately. The [inventory and matched replay](VERIFICATION.md) record the direct commands, release coverage, thresholds and results. The runner reduced verification calls from 12 to six and returned 73.2% fewer bytes. See [Turn 16](PROGRESS.md#turn-16--automate-local-verification) for local evidence and recovery checks.

#### Proposed work

##### 1. Inventory checks and establish the comparison

- [x] Map every existing release check to its command, inputs, scenarios, assertions and evidence. Include environment variants such as early and late timing. Deduplicate identical invocations only when their setup and coverage match.
- [x] Record a representative Phase 3C workflow before replacing it. Count verification-related agent tool calls and bytes of output returned to the model separately from local subprocesses, log size and elapsed time. Include setup, one focused batch, a failure investigation and final verification. Use a matched replay of the old workflow if the original transcript metrics are unavailable. Label estimates and report the comparison method.

##### 2. Provide four commands

| Command | Behaviour |
| --- | --- |
| `npm run baseline` | Freeze one reference per phase before changes. Record revision, actual input hashes, build hash, runtime, browser, machine and settings. Verify repeatability and capture two rendered samples. |
| `npm run verify:quick` | Select checks for all changes since the baseline. Show the affected systems, why checks ran and what remains unchecked. |
| `npm run verify:full` | Cover the complete release inventory on the integrated candidate, including build, bundle, offline and rendered comparisons. |
| `npm run verify:report` | Read the last or a specified run without launching tests. Identify its revision, baseline, scope and freshness. Support JSON output. |

- [x] Reuse the [browser launcher](../../../tests/helpers/browser.mjs). Start Vite when needed, wait for readiness, propagate `SKYBOUND_PORT` and release owned processes on success, error or interruption. Reuse a server only after verifying the checkout. Leave unrelated servers and user saves alone.
- [x] Parameterise output locations for [replays](../../../tests/parity/replay.mjs), [scenes](../../../tests/parity/scenes.mjs), [fabrics](../../../tests/parity/fabrics.mjs) and [world views](../../../tests/worlds/world-views.mjs). Give references and candidates separate directories. Publish a reference only after all captures succeed. Never overwrite or automatically refresh it after a failure.

##### 3. Select tests conservatively and reuse evidence safely

- [x] Include committed, staged, unstaged and untracked inputs, deletions and both sides of renames. Map affected consumers as well as edited files. Use the [repository check matrix](../../../AGENTS.md) as a minimum. Unknown impact, shared infrastructure changes or uncertain dependency mapping select full coverage. A missing or incompatible reference blocks parity claims.
- [x] Start with fresh execution. Enable reuse only for complete deterministic passes with matching input, test, helper, configuration, lockfile, runtime, browser, environment, fixture and baseline hashes. Verify stored evidence is intact. Include build bytes for bundle checks. Re-run on any uncertainty. Never reuse failures, interrupted runs or timing and memory samples.
- [x] Keep the full inventory visible. A quick pass cannot certify a release. Full verification must account for every required check, including those skipped during development. Allow a forced fresh run to audit reuse.

##### 4. Compare results and limit output

- [x] Compare movement per tick, fixed images byte for byte, ordered collectible IDs and positions, traversal, map and respawns. Verify fresh, legacy and returning saves, finishes and offline play of the exact tracked standalone. Preserve first-divergence evidence and stop dependent work on unexplained differences.
- [x] Run performance checks alone. Match routes, warm-up, browser and rendering settings. Compare median and p95 frame times, draw calls, settled heap, resources, listeners and frame loops. Establish tolerances from repeated unchanged runs before evaluating changes. Automatically repeat noisy cases against the frozen source in a paired run. Persistent regressions fail. Inconclusive evidence blocks sign-off.
- [x] Write a versioned JSON result and print a short summary with scope, status, counts, duration and artifact paths. Distinguish passed, reused, skipped, failed, blocked and inconclusive checks. Exit nonzero for failed or incomplete required coverage. Reports must flag stale results. Keep verbose logs local.
- [x] Report the first affected system, scenario, tick or item, expected and actual values, diagnostic path and focused rerun command. Avoid dumping traces or screenshots into routine output.

##### 5. Prove the runner before adopting it

- [x] In disposable fixtures, delay a jump by one tick, change a rendered marker, alter a saved unlock and inject a measurable sustained slowdown. Verify each fails in the intended check with useful diagnostics. Exercise retained listeners, stale cache entries, unknown paths, interrupted captures and occupied ports. Confirm unchanged builds pass repeatedly. Never mutate the working game, personal saves or frozen evidence for these tests.
- [x] Compare fresh full results against direct execution on identical inputs. Check that quick selection catches each affected regression and cached results agree with fresh runs. Measure tool calls and visible output using the workflow from step 1.
- [x] Once proven, document the four commands in the README and update AGENTS.md. Capture one baseline per phase, read relevant sections once, run targeted checks between logical batches, keep verified rollback commits and run full verification on the integrated result. Inspect detailed logs only when needed. Prefer existing tooling to temporary scripts. Recheck affected cases after fixes and repeat full verification when impact is uncertain.

#### Risks and open questions

The main risk is a false pass from incomplete selection or stale evidence. Keep direct test commands available for diagnosis and rollback. If the runner disagrees with them, disable reuse, preserve both reports and resolve the discrepancy before adoption. Browser and machine variation can invalidate visual or performance comparisons. Report that limitation explicitly.

#### Acceptance checks

- [x] Every previous assertion and scenario remains covered. Phase 3C recorded 1,620 replay ticks, six images, 1,645 traversals, 1,100 collectibles, 28 finishes, eight timing cases, 154 mobile HUD states and 81 gear textures. Derive results from evidence, including finish IDs rather than scene loads.
- [x] All controlled regressions are detected, unchanged builds pass repeatedly and no skipped, stale or inconclusive result is presented as a full pass.
- [x] A configured checkout completes routine verification unattended. No paid services, gameplay changes, visual changes or additional shipped instrumentation. Verify identical standalone bytes for the unchanged game.
- [x] All four commands are documented and tested. Reports are concise and machine-readable. Both verification tool calls and model-visible output decrease on the matched workflow. Publish before and after counts, coverage and duration.

**Stop here.** Report coverage and savings, update the handoff and wait for Phase 4 approval.

### Phase 4 — Stabilisation

#### Architecture and developer guide

- [x] **Phase 3 and 3B — subsystem ownership.** Write one guide under `documentation/` and link it from [Continuing locally](../../../README.md#continuing-locally) and [AGENTS.md](../../../AGENTS.md). Trace startup, input, the 120 Hz simulation and rendering through the current modules. Identify who owns player state, world construction, courses, progression, effects and the HUD.
- [x] **Phase 3C — dependency boundaries.** Show how startup connects systems, where they share live state and why some callbacks defer access until setup finishes. Use a real example to explain how to change an owning module without introducing a cycle or importing the entry point.
- [x] **Extension points.** Walk through registering a world using an existing world as the example. Cover build order, seeded generation, collision, travel, map markers, collectible IDs and save compatibility. Add shorter examples for changing a course and a movement rule. Pair each example with the affected files and focused tests.
- [x] **Phase 3D — verification workflow.** Show when to use `npm run baseline`, `npm run verify:quick`, `npm run verify:full` and `npm run verify:report`. Walk through a failed check, its evidence and a focused rerun. Explain when results are stale or incomplete. Link to [local setup](../../../README.md#local-verification) and the [check inventory](VERIFICATION.md) for details.

#### Repository guidance and CI

- [x] Retire obsolete mirror instructions and point contributors to the current Git workflow.
- [x] Start CI with a clean install, build and first-run smoke check.

#### Acceptance checks

- [x] Starting from the README, follow the guide to trace a frame, identify the owner of a movement rule and locate every registration step for an existing world without consulting the plan history.
- [x] Verify the guide's links, file paths and commands against a clean checkout. Run the focused checks for the world, course and movement examples and confirm the guide explains how to read their results.
- [x] Validate the workflow schema and run the clean install, standalone build and first-run smoke check locally. See [Turn 18](PROGRESS.md#turn-18--document-development-and-add-first-run-ci).

**Stop here. Verify this phase, update the handoff and report back.**

### Phase 4B — Risk-based verification and agent efficiency

**Completed locally.** See the [verification instructions](../../../AGENTS.md#build-and-verify) and [matched comparisons](VERIFICATION.md#phase-4b-matched-comparisons). The four isolated scenarios met their time targets. Shared physics retained the complete release inventory.

#### Goal and starting evidence

Reduce routine verification time, compute and agent usage while preserving the [Phase 3D release inventory](VERIFICATION.md). Phase 3D halved tool calls and cut visible output by 73.2%, but command time fell only about 8%. [Phase 4](PROGRESS.md#turn-18--document-development-and-add-first-run-ci) changed documentation, CI and a smoke test. The game bytes stayed identical. A noisy comparison stopped one full run after 133 seconds. The successful fresh run took another 444 seconds.

Keep gameplay, visuals, saves, dependencies and shipped HTML unchanged. Work in small verified local commits. Keep existing commands and direct checks available throughout. Use isolated profiles and disposable checkouts under ignored `test-artifacts/` for benchmarks and deliberate failures.

#### 1. Establish the comparison and select checks

- [x] Before editing, record the starting revision, standalone hash, environment and comparison method. Capture one full reference with `npm run baseline -- --phase plan1-phase4b` using an unused name. Keep the same browser settings throughout. Preserve the original runner in a disposable checkout.
- [x] Read [run.mjs](../../../tests/verify/run.mjs), [inventory.mjs](../../../tests/verify/inventory.mjs) and [state.mjs](../../../tests/verify/state.mjs). Start with selection tests in [verify.test.mjs](../../../tests/verify/verify.test.mjs). Reproduce Phase 4 using the diff from `7593ac2` to `ffc558d`. Require both documentation and infrastructure checks.
- [x] Define the comparison base before work starts, independently of browser capture. Include committed changes since that base, the index, working tree, untracked inputs, deletions and both sides of renames. Never infer an empty change from a clean working tree alone. Report the base. If scope cannot be established, escalate or block with recovery instructions.

| Tier | Change | Minimum development checks |
| --- | --- | --- |
| 0 | Markdown, plans, handovers | Links, anchors, paths, command references and whitespace. No browser setup or launch. |
| 1 | CI, tooling, tests | Affected tooling and assertions, clean install, build, runtime input and standalone comparison, relevant smoke tests. For Phase 4 include workflow schema validation and a local WebGL first launch. |
| 2 | HUD, CSS, icons, cosmetic assets | Lint, build, affected visual comparisons, UI and touch tests. Include texture checks for gear. |
| 3 | Isolated courses, landmarks or world mechanics | Relevant gameplay and progression checks, deterministic parity, affected traversal, checkpoints and recovery. Check ordered IDs and maps for world changes. |
| 4 | Physics, simulation, collision, shared rendering, dependencies, substantial refactors or unknown scope | Fresh full verification including performance, offline delivery and all release assertions. |

- [x] Select by affected consumers. Combine all applicable requirements and deduplicate invocations. Escalate ambiguous inputs to Tier 4. Include build and standalone checks for shipped changes. Require performance comparisons wherever rendering cost, frame scheduling, memory or simulation work can change, even in lower tiers.
- [x] Treat changes to selection, coverage extraction, shared probes, fixtures and assertions as risks to verification itself. Prove expected checks still execute with independent controls from the trusted revision. A removed assertion or suite must fail validation even if the modified runner reports green. Escalate when coverage cannot be independently established.

#### 2. Capture only the references needed

- [x] Separate change detection from browser and dependency fingerprinting. Tier 0 must work without Chromium or installed game dependencies. Skip gameplay references for infrastructure only after confirming runtime inputs are unchanged. Retain the relevant smoke checks.
- [x] Capture only affected deterministic references for isolated work. Keep full references for shared systems and substantial refactors. If scope grows, capture missing evidence from the frozen starting source in the matching environment or block. Never use the edited candidate as its own reference. Keep existing references immutable.
- [x] Prove the Phase 4 case now runs Tier 0 and 1 checks without gameplay or timing runs. Compare the selected checks with direct execution before adding reuse.

#### 3. Resume safely and isolate noisy measurements

- [x] Extend [execution](../../../tests/verify/execute.mjs) and [evidence validation](../../../tests/verify/evidence.mjs) with per-check fingerprints. Cover transitive inputs, test code and helpers, command arguments, relevant environment, dependencies, browser, reference and evidence hashes. Record completed checks atomically with provenance.
- [x] Resume only complete, matching passes. Rerun affected, missing, corrupt, interrupted or uncertain checks. Preserve first failures. Test interruptions, unrelated edits, changed fixtures and damaged evidence. Compare resumed coverage and results with fresh runs.
- [x] Retry inconclusive measurements independently. Keep [paired comparisons](../../../tests/verify/scenes.mjs) against frozen source and run rendered samples alone. Investigate frame quantisation and short samples. Validate any tolerance change with unchanged controls and injected slowdowns. Persistent regressions fail. Unresolved noise blocks required coverage.
- [x] Keep `npm run verify:full -- --fresh` independent of reuse. Require fresh timing-sensitive release evidence. Never certify partial, stale, diagnostic or inconclusive results.

#### 4. Prove savings and regression detection

- [x] Repeat the [matched method](VERIFICATION.md#matched-replay-method) on identical inputs and environments. Compare the current required workflow against the proposed default from baseline through completion. Include failures and retries. Separate common setup, browser time, wall time, tool calls and model-visible bytes. Record actual token or context usage when available. Label proxies and missing data explicitly.

| Matched scenario | Proposed reduction in verification time |
| --- | --- |
| Documentation only | At least 95% |
| CI only | At least 85% |
| Isolated HUD change | At least 60% |
| Individual course change | At least 40% |
| Shared physics change | Preserve full coverage |

- [x] Treat these as measurement targets. Publish before and after counts, selected and omitted checks, variance and missed targets. Never drop assertions to meet a target.
- [x] Run `node --test tests/verify/verify.test.mjs` and extend [controls.mjs](../../../tests/verify/controls.mjs) to exercise automatic selection. Detect the delayed jump, changed image, lost saved reward, retained listener and sustained slowdown. Test mixed changes, misleading filenames, unknown paths, weakened assertions and stale evidence. Demonstrate detection without forcing the expected tier.

#### 5. Adopt the workflow only after validation

- [x] Keep `npm run baseline` for planned references, `npm run verify:quick` between batches, `npm run verify:report` for diagnosis and `npm run verify:full -- --fresh` for release certification. Add `npm run verify` as the default development completion check if it needs distinct semantics. Share selection logic and document the difference from quick verification.
- [x] Print a concise summary with scope, tier, selection reasons, omitted checks, reused evidence, remaining coverage and first diagnostic. Distinguish development success from release certification in terminal and JSON output. Keep verbose logs local. Avoid repeated polling and redundant inspections.
- [x] After proving parity, update [AGENTS.md](../../../AGENTS.md), [README](../../../README.md#local-verification), the [developer guide](../../DEVELOPMENT.md) and [inventory](VERIFICATION.md). Reserve mandatory fresh full verification for shared systems, substantial refactors, uncertain scope and releases.

#### Acceptance checks

- [x] Documentation needs no browser. The Phase 4 fixture checks the workflow schema and first launch locally without gameplay baselines, traversal or performance runs.
- [x] Automatic selection detects every controlled regression. Resumed verification matches fresh execution and rejects stale evidence.
- [x] Report measured savings in time, calls and visible output separately. Record remaining gaps and rollback commits.
- [x] Run fresh full verification on the integrated runner. Match the original release inventory and coverage totals, including 28 finish IDs. Confirm identical standalone bytes and no gameplay, visual or save changes.

**Stop after Phase 4B.** Append results and handover, report limitations and await further approval.

### Phase 4C — Agent workflow efficiency

**Completed locally.** Reduce context and administrative work per successful task. Preserve Phase 4B selection, release gates, Git safeguards, historical records and game inputs.

- [x] Route agents from [AGENTS.md](../../../AGENTS.md) to relevant sections. Keep effort advisory and verification independent of task size.
- [x] Replace per-turn paperwork and repeated proposals with [milestones and incremental reviews](../README.md). Keep approvals, evidence, decisions and blockers available on resume.
- [x] Compare representative reading paths and check the documentation with the existing runner. See [Turn 22](PROGRESS.md#turn-22--complete-phase-4c).

#### Handover freshness

On resume, run the scoped [handover check](../README.md#resume) once. Flag relevant committed and local changes, treat unverifiable history as unknown and keep unrelated edits out of the summary. This refinement leaves effort selection and verification coverage unchanged. The measurements below describe the original Phase 4C commits.

#### Reading comparison

Measured UTF-8 bytes at `91cd2a3` and `1dd709c`. The entry guide fell from 6,653 to 3,342 bytes (936 to 427 words). The planning guide and both templates together fell from 6,989 to 2,999 bytes. A three-turn planned task with one milestone and no other durable findings would require one log entry instead of three. A routine standalone fix already needed none.

The following walkthroughs model a cold start. The comparison assumes loading AGENTS, README and DEVELOPMENT in full at the starting revision (57,774 bytes). Earlier agents could already read selectively. Count each named section including its heading up to the next heading, with blank lines. All paths include AGENTS and README Local verification. Game paths add README opening, Code style and Browser tests plus DEVELOPMENT Verify a change through the direct checks and manual guidance.

| Walkthrough | Additional sections | Bytes | Reduction vs full read |
| --- | --- | ---: | ---: |
| Correct verification prose | None | 6,539 | 88.7% |
| Jump timing bug | Movement, Change a jump | 12,028 | 79.2% |
| HUD control layout | Controls, Subsystem checks | 12,495 | 78.4% |
| Add a training course | First run, Subsystem checks, Change a course | 12,992 | 77.5% |

For a separate historical resume at `91cd2a3`, count Turn 21 from its opening delimiter plus the whole plan (58,174 bytes) or just the mandatory rule, scope and Phase 4B including its subsections (12,687 bytes total). Both retain the stop instruction, baseline, checks and unrelated working edit. Retrieve earlier decisions when applicable.

These are measured text sizes for simulated choices. Code, tests, tool wrappers, follow-up diagnostics and caching vary. Grouped reads can use one tool call in either workflow. Actual calls, tokens, retries and completion rates were not measured. Use existing task reports when available to check for rework or missing context before adding further machinery.

## Risks and open questions

Moving a seeded generator can change random call order. Compare spawn coordinates and collectible locations after each generator move against the frozen reference. If a test loses access to state, stop and restore the fixture before continuing. Keep formatting separate from functional changes so each diff remains reviewable.

## Completed checks for Phases 1–3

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
| 2026-12-17T22:48:29Z | Project owner | Keep all seven safeguards with targeted verification. | The current Phase 3B section replaces earlier test scope and frequency. |
| 2026-12-18T00:54:18Z | Project owner | Approved the full local Phase 3B implementation. | Keep all safeguards, preserve unrelated edits, stop before Phase 4 and do not push. |
| 2026-12-18T01:05:45Z | Project owner | Request a Phase 3C amendment using complexity targets. | Formatting changes physical size without changing control flow. Implementation remains pending. |
| 2026-12-18T01:21:45Z | Project owner | Document lint cleanup before Phase 3C startup work. | Protect injected probes and route registration before enforcing zero warnings. |
| 2026-12-20T01:52:50Z | Project owner | Execute Phase 3C on the current Codex branch. | Work locally from `bf2e020` and stop before Phase 4. |
| 2026-12-20T02:05:04Z | Project owner | Propose four local verification commands and a shorter agent workflow. | Reduce repetitive model work while retaining gameplay safeguards. |
| 2026-12-20T03:13:07Z | Project owner | Move Phase 3D into Plan 1 and retire the separate proposal. | Keep local verification ahead of Phase 4 CI. |
| 2026-12-20T03:54:57Z | Project owner | Execute Phase 3D on the current branch. | Keep the direct checks, use fresh execution by default and stop before Phase 4. |
| 2026-12-20T03:57:29Z | Project owner | Expand the Phase 4 guide to cover Phase 3 through 3D. | Give contributors one place to find system owners, extension points and verification workflows. |
| 2026-12-20T04:02:55Z | Project owner | Execute Phase 4 locally without pushing. | Verify the workflow locally and defer hosted confirmation. |
| 2026-12-20T04:25:40Z | Project owner | Draft Phase 4B within Plan 1. | Keep implementation pending and record a reproducible handover. |
| 2026-12-20T12:48:47Z | Project owner | Remove hosted WebGL confirmation from Plan 1. | Local verification completes Phase 4. This replaces the earlier deferral. |
| 2026-12-20T14:15:19Z | Project owner | Execute Phase 4B. | Adopt the measured local workflow and stop after Phase 4B. |
| 2026-12-20T14:32:42Z | Project owner | Implement Phase 4C locally. | Simplify guidance and planning while keeping verification unchanged. |
| 2026-12-20T14:37:58Z | Project owner | Add a Phase 4C freshness check on resume. | Use Git in the handover without extra background work or effort configuration. |
| 2026-12-20T14:41:52Z | Project owner | Close Plan 1 and submit it for review against `main`. | Keep the separate Plan 4 proposal outside the pull request diff. |

## Reviews

| UTC | Reviewer | Finding | Response or follow-up |
| --- | --- | --- | --- |
| 2026-12-17T22:37:51Z | Codex | [Review 1](#review-1--reduce-mainjs-to-startup-and-coordination) identifies substantial world, course and player logic in the entry point. | Superseded by the [final Phase 3B instructions](#phase-3b). |
| 2026-12-20T02:05:04Z | Codex | Existing checks provide the needed coverage. Selection, cache validity and noisy measurements require explicit safeguards. | Adopt conservative fallback, paired reruns and a measured comparison before changing agent guidance. |
| 2026-12-20T14:32:42Z | Codex | Repeated reading and per-turn records grow with plan history. | Adopt selective reading, milestone handovers and advisory effort levels. |

## Progress and handoff

See the [current handover](PROGRESS.md#current-handover) for the final review status.

[Turn 20](PROGRESS.md#turn-20--complete-phase-4) closes Phase 4 using the local results from [Turn 18](PROGRESS.md#turn-18--document-development-and-add-first-run-ci). [Turn 21](PROGRESS.md#turn-21--complete-phase-4b) records Phase 4B, rollback points and verification limits.

[Turn 11](PROGRESS.md#turn-11--extract-the-game-systems) records the verified local build at `e966ea7`. Phase 3B is complete. [Turn 12](PROGRESS.md#turn-12--propose-phase-3c) adds the proposed Phase 3C review. [Turn 13](PROGRESS.md#turn-13--document-lint-cleanup) adds the lint cleanup. [Turn 14](PROGRESS.md#turn-14--simplify-wiring-and-construction) records Phase 3C. [Turn 15](PROGRESS.md#turn-15--integrate-phase-3d) incorporates the Phase 3D proposal. [Turn 16](PROGRESS.md#turn-16--automate-local-verification) records the verified runner and comparison.

<details>
<summary>Historical Review 1 — superseded in full. Retained for context only.</summary>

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

</details>
