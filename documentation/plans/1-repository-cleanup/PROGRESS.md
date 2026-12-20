## Current handover

[Plan 1](PLAN.md#summary) is complete. [Turn 24](#turn-24--close-plan-1) records the final checks. Review `codex/plan-1-cleanup` against `main` on GitHub. Preserve the frozen `plan1-phase4b` reference and the unrelated local ignore-file edit. No further implementation is pending.

[Check on resume](../README.md#resume) from the repository root.

```sh
(
  verified='71bbbad1f149e2ed840ce7a6acb867e78cbd64b5'
  set -- AGENTS.md README.md documentation/DEVELOPMENT.md package.json tests/verify \
    ':(glob)documentation/plans/*.md' documentation/plans/1-repository-cleanup/PLAN.md
  [ "$#" -gt 0 ] && [ -n "$verified" ] || { echo Unknown; exit 2; }
  git merge-base --is-ancestor "$verified" HEAD || { echo Unknown; exit 2; }
  changes=$(git diff --name-status --no-renames "$verified" HEAD -- "$@" &&
    git status --short --untracked-files=all -- "$@") || { echo Unknown; exit 2; }
  if [ -n "$changes" ]; then printf 'Review\n%s\n' "$changes"; else echo Unchanged; fi
)
```

---
plan_id: 1
turn: 1
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "Light"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-16T23:33:45Z"
revision: "412e74f"
phase: "planning"
status: "draft"
---

## Turn 1 — Start the progress log

### Progress

The [plan](PLAN.md) predates this log. Added this file and documented per-turn logging in the shared plans guide, templates and AGENTS.md. All changes remain local and uncommitted.

### Verification

Checked the entry fields against the template, plan ID and relative links. Game tests were unnecessary for documentation changes.

### Handover

The restructure is a draft. No implementation phase has started. Await authorisation for Phase 1, then inventory test dependencies and establish the regression baseline. Stop after that phase for review.

---
plan_id: 1
turn: 2
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "Light"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-16T23:36:07Z"
revision: "412e74f"
phase: "planning"
status: "draft"
---

## Turn 2 — Prepare the local planning commit

### Progress

Marked the [restructure plan](PLAN.md) ready and included the shared planning guidance and templates. The separate battery draft stays outside this commit.

### Verification

Checked local links, phase stops and staged whitespace. Documentation only. No gameplay tests required.

### Handover

Phase 1 is ready to start when requested. Inventory the test dependencies and establish baselines before moving files. Stop for review at the end of Phase 1. This commit is local to the cloud checkout.

---
plan_id: 1
turn: 3
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "Light"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-16T23:42:13Z"
revision: "0ef2c55"
phase: "planning"
status: "draft"
---

## Turn 3 — Publish the planning documents

### Progress

Prepared both plans for publication together. Implementation remains separate.

### Verification

Checked the planned files and upstream branch. Documentation only, so gameplay tests do not apply.

### Handover

Preserve the previous handover. Capture game design and engineering context before implementation.

---
plan_id: 1
turn: 4
agent: "Codex"
model: "Astra-6.3"
effort: "High"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-17T19:27:02Z"
revision: "89c8d9a"
phase: "1"
status: "completed"
---

## Turn 4 — Establish the regression baseline and portable fixtures

### Progress

Completed Phase 1 against a clean main matching origin at `89c8d9a`. Recorded the [baseline and injection inventory](BASELINE.md). Moved the gate test first and confirmed its assertions with a failing in-memory control. Centralised Chromium launch, localhost port, entry-module injection and common saves. Added repeatable three-world captures. Corrected test assumptions about dialog events, the reset destination and clearance over curved ramps. Game code, saved progress formats, seeded generation and the standalone HTML are unchanged.

### Verification

Ran a locked install and two builds. Both matched the tracked HTML byte for byte. All 47 original browser scripts use the shared launcher, and all 40 original entry probes use the page-scoped helper. The default port and port 3100 both worked. Verified the 24 course outcomes, eight timed chain cases, 359 Rift and 1,286 Isles traversal cases, 154 mobile states and all 1,100 collectible IDs and positions.

Passed `npm test` including Isles and the campaign, chains, refinements, bundle and views scripts. The standalone smoke check opened every level from disk. Three fixed-clock reference PNGs matched repeated captures byte for byte. Captures remain local under `test-artifacts/`. Only macOS arm64 was exercised.

### Handover

No Phase 1 blockers. Stop here and wait for explicit Phase 2 approval under the [plan](PLAN.md). The next authorised phase would move files by responsibility in small batches and compare against this baseline. Keep the injection helper aligned with the entry path. The plan-wide offline onboarding playthrough remains outstanding. No changes published to GitHub.

---
plan_id: 1
turn: 5
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "Medium"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-17T19:49:43Z"
revision: "663d8e7"
phase: "2"
status: "completed"
---

## Turn 5 — Reorganise files by responsibility

### Progress

Confirmed the Phase 1 branch matches origin at `663d8e7`.
Moved tests and fixtures into responsibility folders, then moved styles and icons, the entry and worlds, and remaining game modules. Moved the historical handoff and snapshot notes under `documentation/`. Updated paths in npm scripts, module imports, CSS, the entry page, the test helper, lesson fixture, baseline link and root guidance. Captures now use ignored `test-artifacts/`. Left the existing untracked IDE directory alone.

### Verification

- Checked imports, links and npm paths. All 83 renames matched the originals after normalising path changes. Ran `npm ci` in the checkout and repeated the locked install offline in a clean export of the staged files. Builds matched the [Phase 1 SHA-256](BASELINE.md), including the clean export. No tracked HTML change was needed.
- Repeated `npm run test:views` after each batch. All three PNGs, cameras, spawn points and ordered coordinates and IDs for 1,100 collectibles matched.
- Ran Vite on localhost port 3000 with Node 26.13.1 and Chromium 160.0.8195.19 on macOS arm64. Campaign, refinements and bundle checks passed, including 24 course outcomes, 154 mobile states and returning profiles.
- Opened the standalone file from disk and loaded all 28 levels. A temporary offline Playwright debugger check on the unchanged file simulated the first three gate sequences with rendering suppressed, completed the Highland tour and Playground cards and verified reload. This was automated, with no production test hooks.
- `npm test` including Isles passed with 359 Rift and 1,286 Isles traversal cases. `npm run test:chains` passed all eight timed cases and touch retries. Reviewed the staged changes and checked whitespace.

### Handover

Phase 2 is complete on `codex/phase-1-regression-baseline`. No blockers. Local commit only. Wait for explicit approval before starting [Phase 3](PLAN.md).

---
plan_id: 1
turn: 6
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "Extra High"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-17T21:55:05Z"
revision: "b145ea2"
phase: "3"
status: "completed"
---

## Turn 6 — Extract the HUD, map, camera and shared flight trials

### Progress

Fetched origin and confirmed the branch was two commits ahead with no upstream changes. Left the existing .gitignore edit unstaged. Extracted HUD formatting and prompts, map drawing and the follow camera in sequence. Both the HUD and simulation use the same flight limits. The entry module still owns input, physics, frame order and rendering. Moved the timed flight builder used by Saffron Rift and Solara Isles into shared world code. Kept routes and record prefixes in each world. Updated the README, browser fixtures and standalone HTML. Added camera and map regression checks.

### Verification

- Tested on macOS arm64 with Node 26.13.1, Chromium 160.0.8195.19 and Vite on port 3000. A clean staged export with `npm ci --offline` reproduced the 1,128,642-byte build exactly. Checked README links, npm paths and the staged diff.
- Ran `npm run test:views` before editing and after each extraction. Three PNGs, spawn points, camera settings and 1,100 collectible IDs and positions matched [Phase 1](BASELINE.md). A temporary probe matched 66 original HUD, camera and map samples across desktop and both touch orientations. Inspected the layouts. Blue Plunge already repeats the wingsuit hint on desktop and retains that behaviour.
- Passed `npm test` including Isles, plus campaign, chains, refinements and bundle. Matched 24 course outcomes, eight timed chains, 359 Rift and 1,286 Isles traversals. All 154 mobile states passed. The new camera test initially checked uphill banking during a charged jump. Releasing the charge before testing the slope corrected the fixture.
- Loaded all 28 levels from disk and returned to Basecamp. A temporary offline debugger probe simulated the first three gate sequences with rendering enabled. The reduced-resolution run timed out waiting for a lesson. At native resolution the full sequence passed through the Highland tour, Playground cards and reload. No test hooks shipped.

### Handover

Phase 3 is complete on `codex/phase-1-regression-baseline`. Local changes only. No blockers. Wait for explicit approval before starting [Phase 4](PLAN.md).

---
plan_id: 1
turn: 7
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "Extra High"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-17T22:37:51Z"
revision: "c511d2b"
phase: "planning"
status: "in-review"
---

## Turn 7 — Propose Phase 3B

### Progress

Added [Review 1](PLAN.md#review-1--reduce-mainjs-to-startup-and-coordination) and a proposed Phase 3B before stabilisation. Preserved the original phases and decisions. Proposed fewer than 500 entry lines, construction first, a replay prerequisite for physics and focused checks between batches.

### Verification

Fetched origin and confirmed three local commits ahead with no incoming changes. Checked the 3,512-line inventory, 41 entry probes, build order, simulation timing and test commands against the checkout. Documentation only. No game tests or rebuild required. Left the existing .gitignore edit alone.

### Handover

Await explicit approval of Phase 3B. If approved, start with the baseline and probe dependencies. Phase 4 remains separate.

---
plan_id: 1
turn: 8
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "Extra High"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-17T22:42:31Z"
revision: "4b7dfcd"
phase: "planning"
status: "paused"
---

## Turn 8 — Require Phase 3B safeguards

### Progress

Made all seven safeguards mandatory in [Plan 1](PLAN.md#mandatory-safeguards). Added a measurement protocol, rollback rules and evidence requirements. The reference must precede extraction. Game parity takes priority over the size target.

### Verification

Fetched origin and checked the current branch, test commands and existing acceptance counts. Documentation only. No game code changed or benchmarks run. The existing .gitignore edit remains separate.

### Handover

Await explicit implementation approval. Start by freezing the unchanged reference and establishing measurement variation. Phase 4 remains separate.

---
plan_id: 1
turn: 9
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "Extra High"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-17T22:44:13Z"
revision: "59319b5"
phase: "planning"
status: "paused"
---

## Turn 9 — Check local handover readiness

### Progress

The owner wants local work only. Do not push. Use the current checkout on `codex/phase-1-regression-baseline`. Preserve the unrelated .gitignore edit. Read [Phase 3B safeguards](PLAN.md#mandatory-safeguards) before the extraction sequence in Review 1.

### Verification

Compared commit 59319b5 with c511d2b. Source, tests, package.json and dist match. The standalone SHA-256 is `2b52adf2c63590996189043af3dcf6b43ed6b5accbecbcc206e18a152e0a5d83`. BASELINE.md describes the older Phase 1 build. Confirmed 41 entry probes. Inspected tracked tests without running gameplay or benchmarks.

### Handover

Await explicit Phase 3B approval. Then establish the reference before changing game code. Existing tests provide starting points. Add reproducible tick replays, full-screen comparisons and timing, allocation and leak measurements. Document the finish check for each level across the separate suites. The offline smoke test loads scenes. The previous offline onboarding debugger probe is ignored and depends on build-specific names. Make verification repeatable without relying on that local file. Record commands, results and checkpoint commits as each batch passes.

---
plan_id: 1
turn: 10
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "Extra High"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-17T22:48:29Z"
revision: "f65e12e"
phase: "planning"
status: "paused"
---

## Turn 10 — Streamline Phase 3B verification

### Progress

Consolidated the final execution order, seven safeguards and acceptance criteria in [Phase 3B](PLAN.md#phase-3b). It supersedes Review 1 and earlier verification instructions. Use targeted movement replays, representative visuals and three performance scenes. Run focused checks between batches and the full suite at integration.

### Verification

Checked the existing test commands, coverage for levels outside the 24-case harness and the local branch. Documentation only. No game tests or benchmarks run.

### Handover

Await explicit Phase 3B implementation approval. Then begin batch 1 on the local checkout. Preserve the unrelated .gitignore edit. Do not push. Stop before Phase 4.

---
plan_id: 1
turn: 11
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "High"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-18T00:32:17Z"
revision: "5e6f999"
phase: "3B"
status: "completed"
---

## Turn 11 — Extract the game systems

### Progress

Resumed after the reference checkout and world captures. Explicit approval covers all six local batches only. Fetched origin at the start. No upstream changes. Preserved the unrelated .gitignore edit. Each code checkpoint includes its standalone build. No push.

| Batch | Local commit | main.js lines | Focused checks |
| --- | --- | ---: | --- |
| 1. Reference | `8b36991` | 3,512 | Locked install, unchanged build, repeatability and negative control below |
| 2. Construction | `4912258` | 2,688 | Fixed views, Highland physics and map, 24 course cases, wings, water routes, four replays, bundle |
| 3. Scene lifecycle | `17a2548` | 1,853 | Fixed views, replays, HUD captures, three scenes, two switch cycles, bundle. Both Highland returns had 2,035 objects and 166 listeners |
| 4. Controls and session | `1becb26` | 1,435 | Touch chains, supers including pause and blur, replays and HUD, onboarding, refinements, mobile HUD, reset, physics, bundle |
| 5. Simulation | `7b94ffd` | 337 | Replays after collision and recovery, powers and flight, then locomotion and tick coordination. Checked physics, gates, supers, wings, Super Run, water routes and bundle |
| 6. Integration | `e966ea7` | 341 | Grouped factory dependencies, moved test imports to page-only helpers, updated README and AGENTS, added repeatable offline check |

The controls batch stopped at a touch probe whose parameter shadowed the new power binding. Renamed the binding to `powerState` and reran the focused checks with unchanged expectations. The offline fixture needed to open Pause before Levels and yield during long rendered tours. The source map is generated under ignored test-artifacts and must reproduce the exact standalone HTML. No shipped hooks.

### Verification

The starting game files matched Phase 3 at `c511d2b`. Locked offline install, Apple M4 macOS arm64, Node 26.13.1, Chromium 160.0.8195.19. Reference standalone SHA-256 `2b52adf2c63590996189043af3dcf6b43ed6b5accbecbcc206e18a152e0a5d83`.

Batch 1, 3,512 lines. All 41 original injectMain probes inventoried for live reads and writes. Ran npm run test:views and node tests/parity/replay.mjs with reference and repeat labels. All three world views, 1,100 IDs and positions, 1,620 ticks and three full-screen PNGs matched. Delaying jump one tick diverged at tick 60. Ran node tests/parity/scenes.mjs with ref1 and ref2. Median / p95 frame times in ms were 233/250 and 217/233 for town, 267/267 and 250/267 for Rift, 467/533 and 450/450 for Brasa. Draw calls 77, 290 and 319. Settled heaps 11.88, 13.89 and 16.56 MB. Both cycles returned to 2,035 objects, 142 geometries, six textures, 166 listeners and one frame callback, with about 0.26 MB heap increase between returns. Local evidence under test-artifacts/3b/.

Integrated checks use the locked offline install and Vite on port 3000. The entry point owns initial state and dependencies, resize, the frame clock, fixed-step scheduling and render dispatch. The three example changes are isolated in `src/worlds/highland-park/landmarks.js` (Sunken Court), `src/levels/flight-school.js` (flight paths) and `src/player/locomotion.js` (movement). There are no imports back into main. Source inspection found a single input binding call and one frame chain. All 41 prior probes plus two new probes resolve through the page helper. A direct jump-buffer write changed the next tick. Compared allocation expressions in 30 simulation and display functions with the reference. No additional constructor, literal or callback allocations there.

- `npm test` passed including 359 Rift traversals, 1,286 Isles traversals, puzzles, inventory, gear, fresh and returning profiles, retry, reload and reset. The 24 course outcomes matched the saved Phase 3 log.
- Finish coverage by saved ID: `tests/gameplay/course-test.mjs` covers 1–10, 12–15 and 17–26. `tests/gameplay/wings.mjs` finishes 11, 27 and 28. `tests/progression/progression.mjs` finishes 16 with four checkpoints, also checked by `tests/gameplay/super-run.mjs`.
- `npm run test:views` matched the three reference world PNGs, spawns, cameras and 1,100 IDs and positions. `node tests/parity/replay.mjs final` matched all four traces and the inspected Cloud Circuit desktop, portrait map and landscape dash PNGs byte for byte.
- `node tests/bundle/offline.mjs` opened the exact standalone file offline. It placed the runner at the training gates, advanced the simulation through the results, ran the Highland tour and both cards, reloaded and verified Footwork rewards. The isolated returning save with 200 ring IDs enabled keyboard travel to Rift and the Dune Scout reward. Full course traversal is covered separately above.
- `npm run test:campaign`, `npm run test:chains` and `npm run test:refinements` passed. All eight timing cases matched the Phase 3 log. All 154 mobile HUD states passed.
- `npm run build` and `npm run test:bundle` passed, including fresh touch, legacy campaign and portal saves. The 1,157,046-byte build has SHA-256 `dd6591ecc70e2c078b980a7f6e2644ae47c769346a9e3979ac70c8efbc1ab7c3`. The offline test's source map build reproduced those bytes.
- `node tests/parity/scenes.mjs final` used the same machine and rendered 640 × 400 scenes, ten warm-up frames and three real seconds per sample. Final median / p95 frame times in ms were 217/217, 250/267 and 467/483. Draw counts were unchanged. Settled heaps were 11.90, 13.92 and 16.58 MB. The scene counts, spawns, colliders, geometries, textures, listener and callback counts matched the reference at all ten switches. The two Highland returns differed by 0.29 MB, prompting a longer paired check. These short headless measurements are relative comparisons only.
- Repeated the rendered comparison for five cycles each on the frozen `8b36991` checkout on port 3100 and the candidate on port 3000, sequentially with the same browser and instrumentation. Used `node tests/parity/scenes.mjs paired-final 5` and the matching reference probe with the same loop count. Median times were identical at 216.6, 250 and 450 ms, with p95 differences within 0.1 ms. All 25 sets of scene and resource counts matched. Highland heap rose from 14.72 to 15.22 MB in the reference and 14.72 to 15.18 MB in the candidate. The small initial difference did not accumulate. No sustained slowdown or additional retention detected.
- Checked documentation links, staged diffs, tracked standalone hash and local branch. The integrated game commit is `e966ea7`. Only the handoff follows it.

### Handover

[Phase 3B](PLAN.md#phase-3b) complete locally. Await separate approval before Phase 4. Do not push. Keep the unrelated .gitignore edit untouched. Local measurements and screenshots remain in ignored test-artifacts/3b/.

---
plan_id: 1
turn: 12
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "High"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-18T01:05:45Z"
revision: "61a0e9b"
phase: "3C planning"
status: "in-review"
---

## Turn 12 — Propose Phase 3C

### Progress

Added the owner-requested [Phase 3C amendment](PLAN.md#phase-3c) before Phase 4. Proposed three stages and measurable targets for dependency count, branching and dependency direction. Preserved the historical Phase 3B record. The numerical thresholds are proposals for review.

### Verification

Fetched origin and checked the branch. Measured entry call properties from the JavaScript syntax tree and ran ESLint complexity analysis without writing files. Checked documentation links, scripts and staged whitespace. No game changes or gameplay tests.

### Handover

Await explicit Phase 3C approval. If approved, remeasure the current checkout and establish parity references before stage 1. Phase 4 remains separate. Preserve the unrelated .gitignore edit.

---
plan_id: 1
turn: 13
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "High"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-18T01:21:45Z"
revision: "d227728"
phase: "3C planning"
status: "in-review"
---

## Turn 13 — Document lint cleanup

### Progress

Added [Stage 0](PLAN.md#stage-0--clear-the-lint-warnings) to the Phase 3C proposal. Documented the 12 warnings, the three injected test consumers, route registration side effects and the proposed zero-warning check. No code or configuration changes.

### Verification

Fetched origin and confirmed the branch was current. Reproduced 0 errors and 12 warnings with `npm run lint`. The strict check rejected those warnings as expected. Checked probe usage, route registration, file paths and the staged diff. Gameplay tests were unnecessary for documentation only.

### Handover

Wait for explicit Phase 3C approval. Then capture a fresh baseline and start with Stage 0. Preserve the unrelated .gitignore edit.

---
plan_id: 1
turn: 14
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "High"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-20T01:35:32Z"
revision: "bf2e020"
phase: "3C"
status: completed
---

## Turn 14 — Simplify wiring and construction

### Progress

The owner approved [Phase 3C](PLAN.md#phase-3c) on the current Codex branch. Starting revision `bf2e020` included two upstream Plan 4 documentation commits. No game changes since `e966ea7`. The pre-existing .gitignore edit remains outside the commits.

| Local rollback point | Change and focused evidence |
| --- | --- |
| `df6ab0e` | Lint went from 12 warnings to zero. Moved three probe reads to the existing instances, retained both timed registrations, removed an uncalled tree helper and enforced zero warnings. Water, physics, supers, replays, views, both traversals, progression and bundle passed. |
| `5699ad2` | Movement state and special moves. A physics probe lost the waterline binding. Imported it from the existing valley module in the page helper. Physics, supers, wings, water, touch chains, replays, progression and bundle passed. |
| `63c1a86` | Camera, lighting, radar and flight instruments. Replays, views, physics, refinements including 154 mobile states and bundle passed. |
| `cb72808` | World lifecycle, layout and navigation. Replays, views, physics, traversal, onboarding, progression and bundle passed. |
| `0fb2fbc` | Rift sites and shortcuts. Fixed views, 359 traversals, Sunspire clearance, travel, reset, replays, progression and bundle passed. |
| `57b988e` | Isles terrain, climbs, lanes and route construction. Fixed views, 1,286 traversals, lava respawn, travel, rewards, water routes, replays, progression and bundle passed. |
| `8a5cb78` | Outfit groups, patterns and reward presentation. All 81 fabric pixel hashes matched. Gear, outfits, Tide, rewards, progression, replays, views and bundle passed. |
| `ef7bdf1` | Movement rules and water legs. Replays, views, physics, supers, water, Super Run, both traversals, 24 courses, progression and bundle passed. |
| `bffd9fc` | Updated lesson and offline fixtures, preserving assertions. |
| `b07a067` | Separate Prettier pass. The tracked standalone was already identical to the rebuilt file. |

See the [implementation review](PLAN.md#implementation-review) for direct dependencies, complexity, deferred callbacks and decisions about intact algorithms. The entry has one player, one input registration and one frame chain. A landmark such as Starwatch can be edited in `src/worlds/saffron-rift/starwatch.js` independently of startup and the other worlds. Sea crossings live in `src/worlds/solara-isles/sea-lanes.js`.

### Verification

Used `npm ci --offline`, Node 26.13.1, macOS arm64, Chromium 160.0.8195.19 and Vite on port 3000. Fresh references and logs live under ignored `test-artifacts/3c/`. Ran the existing parity scripts with a separate output root. Starting standalone SHA-256 `dd6591ecc70e2c078b980a7f6e2644ae47c769346a9e3979ac70c8efbc1ab7c3`. The reference repeat matched exactly. Delaying jump by one tick diverged at tick 60. The jump buffer write reached the next tick.

Compared the standalone immediately before and after formatting. Both builds have SHA-256 `0902c01093f02f844f4da249d056338d611999c189c6389410f8d06cb473d2fd`. The parsed trees of all 118 formatted files matched after normalising literal spelling, property key quoting and source offsets. ESLint complexity was measured independently of lint. No cycles or imports back into the entry were found in 117 game modules.

Integration initially exposed two fixture assumptions. The lesson fixture expected an unspaced names declaration. It now accepts formatted source and retains all nine layout checks. The offline source map identified destructured keys instead of live values. The driver now resolves actor and progress, then reads their fields in the page. No test globals ship in the game.

The integrated game at `b07a067` passed the following checks.

- `npm run lint`, `npm run format:check`, `npm run build`, `npm run test:bundle` and `node tests/bundle/offline.mjs`. The 1,167,302-byte standalone matched the source map build. Tested fresh touch, old campaign and portal saves. With networking disabled, the fixture placed the runner on training gates and exercised onboarding, the Highland tour, reload, Footwork rewards, movement, Rift travel and Dune Scout.
- `npm test` including Isles, `npm run test:campaign`, `npm run test:chains` and `npm run test:refinements`. The 24 course results and eight timing cases matched prior logs. Wings covers IDs 11, 27 and 28. Progression finishes ID 16 with four checkpoints. Together these cover all 28 finishes. All 154 mobile states passed. Checked saves, inventory, rewards, puzzle orders, resets, retries, portals, map, lava respawn and 359 Rift and 1,286 Isles traversals without failure.
- `npm run test:views` and all four movement replays matched the fresh reference. All 1,620 ticks, 1,100 ordered collectible IDs and positions, spawns, cameras and six PNGs matched exactly. Inspected all three spawns plus desktop flight, portrait map and landscape touch charge. Preserved all 43 injection sites and verified next-tick writes. The gear comparison matched all 81 textures and confirmed cache reuse.
- Rendered scenes at 640 × 400, ten warm-up frames and three seconds per sample, with other tests idle. In Highland sprint, Rift flight and Brasa climb order, two baseline runs measured median / p95 milliseconds of 216.6/216.7, 250/250, 450/450 and 216.6/216.7, 249.9/266.6, 450/450. The candidate measured 216.6/216.7, 250/250.1 and 450/450.1. Draw calls stayed at 77, 290 and 319. Candidate settled heaps were 11.90, 13.87 and 16.65 MB versus 11.90, 13.91 and 16.57–16.58 MB.
- Repeated sequentially against the frozen `bf2e020` sources served on port 3100 and the candidate on port 3000. Paired p95 times were 216.8, 250.1, 450.1 versus 216.8, 250.0, 450.0. The 0.1 ms Brasa difference did not persist. All ten switch snapshots per run matched for spawn, platforms, objects, rings, geometries, textures, listeners and loop count. Highland returned to 2,035 objects, 142 geometries, six textures, 166 listeners and one callback. Heap growth between returns was 0.272 MB versus 0.254–0.292 MB initially. No sustained slowdown or extra retention detected in these short headless comparisons. They do not predict device frame rates.

### Handover

[Phase 3C](PLAN.md#phase-3c) complete locally. The formatted entry has 849 lines. The acceptance measures are dependency counts and branching. Only documentation follows the verified game revision. No push. Leave the unrelated .gitignore edit intact and wait for separate approval for Phase 4.

---
plan_id: 1
turn: 15
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "High"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-20T03:13:07Z"
revision: "a7f9b2c"
phase: "3D planning"
status: "paused"
---

## Turn 15 — Integrate Phase 3D

### Progress

At the owner's request, moved [Phase 3D](PLAN.md#phase-3d) and its review into Plan 1 before stabilisation. Retired the separate Plan 5 files. Its two planning entries at `a7f9b2c` covered the Phase 3C comparison, test inventory, safeguards and documentation checks.

### Verification

Checked the phase order, links and staged documentation. No gameplay changes or runtime tests.

### Handover

Phase 3C remains complete locally. Await Phase 3D approval, then inventory release checks and record the comparison workflow. Phase 4 requires its own approval.

---
plan_id: 1
turn: 16
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "High"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-20T03:15:34Z"
revision: "bf08b38"
phase: "3D"
status: "completed"
---

## Turn 16 — Automate local verification

### Progress

The owner approved [Phase 3D](PLAN.md#phase-3d). Fetched origin and found no incoming commits. Preserved the unrelated .gitignore edit and existing Vite server on port 3000.

Added the four commands, local reports, per-run artifacts, conservative selection, optional evidence reuse and finish reporting at `59d4733`. The [inventory](VERIFICATION.md) maps the underlying tests and comparison method. No game, save, dependency or standalone changes.

### Verification

Starting standalone SHA-256 `0902c01093f02f844f4da249d056338d611999c189c6389410f8d06cb473d2fd`. The checkout, both disposable builds and the offline source map build matched. The direct suites passed with the default browser. Later the same browser stalled while creating even an empty WebGL canvas on macOS. An opt-in in-process GPU restored SwiftShader. Repeated both workflows under that setting on Node 26.13.1, Chromium 160.0.8195.19 and macOS arm64 using the locked install. The first two Rift p95 samples differed by 49.8 ms. That capture failed without publishing a reference. The next capture passed.

The disposable checkout under `test-artifacts/3d/candidate/` ran `npm ci --offline`. Its baseline `1797737661966-7e902a77` and fresh full run `1797737836816-aa6808fc` used `SKYBOUND_IN_PROCESS_GPU=1`. All 45 checks passed in 475 s, including offline travel and all 28 finishes. Compared the movement traces, six images, ordered collectibles, gear hashes, course and timing rows, traversal results, mobile states and scene loads with direct output. No differences.

A missing baseline blocked verification. An explicitly occupied port failed without taking it over. The default picked port 3001. Ctrl-C during capture released the owned server without publishing a reference. Five reused checks matched a fresh pass byte for byte. Damaged cache metadata and a damaged candidate image each forced fresh checks. JSON reports distinguished a stale result from a fresh one.

The verified browser setting, timeout diagnosis, unstable reference handling and disposable controls are in `54339ec`. The fresh run recorded parent revision `59d4733` with the updated launcher and runner files present. Confirmed those files match the committed bytes. The separate controls detected the delayed jump at tick 60, the changed flight image, the lost Solar Crown on reload, 167 listeners instead of 166 and a paired Highland median of 566.7 ms against a 216.6 ms control. The first unformatted image fixture failed formatting. Formatted it in the disposable checkout and verified the expected PNG failure and successful recovery. Four Node tests, lint, formatting and staged whitespace checks passed.

The [matched comparison](VERIFICATION.md#measured-results) used 12 direct verification calls and 9,934 returned bytes versus six calls and 2,665 bytes through the runner. Local call records are in ignored `test-artifacts/3d/workflow.json`. Commands took 700.3 and 641.0 seconds respectively. Some non-performance work overlapped. Use the output and call counts for the efficiency comparison.

### Handover

[Phase 3D](PLAN.md#phase-3d) is complete locally. The README and AGENTS explain reference capture, targeted checks, fresh verification and reports. To inspect the full result in the disposable checkout, run `SKYBOUND_IN_PROCESS_GPU=1 npm run verify:report -- --run 1797737836816-aa6808fc` from `test-artifacts/3d/candidate/`. No push. Leave the existing .gitignore edit intact. Wait for explicit Phase 4 approval.

---
plan_id: 1
turn: 17
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "High"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-20T03:57:29Z"
revision: "d307d56"
phase: "4 planning"
status: "paused"
---

## Turn 17 — Expand the Phase 4 documentation plan

### Progress

At the owner's request, added a consolidated developer guide to [Phase 4](PLAN.md#phase-4--stabilisation). The checklist covers Phase 3 through 3D, with contributor walkthroughs and acceptance checks. Kept the existing mirror cleanup and CI tasks.

### Verification

Fetched origin and found no incoming commits. Checked the plan links, verification commands and staged diff. No runtime tests for a plan-only change.

### Handover

Wait for explicit Phase 4 implementation approval before writing the guide or changing CI. Preserve the unrelated .gitignore edit.

---
plan_id: 1
turn: 18
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "High"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-20T04:02:55Z"
revision: "7593ac2"
phase: "4"
status: "paused"
---

## Turn 18 — Document development and add first-run CI

### Progress

The owner approved [Phase 4](PLAN.md#phase-4--stabilisation) for local commits only. Fetched origin and found no incoming commits. Left the unrelated `.gitignore` edit alone.

The [guide](../../DEVELOPMENT.md), README, AGENTS and historical handoff changed in `f780079`. The [workflow](../../../.github/workflows/standalone.yml), WebGL assertion and reproduction steps followed in `ffc558d`. No game or standalone bytes changed.

### Verification

The sandbox blocked the first Vite bind. The retry with local server access and `SKYBOUND_IN_PROCESS_GPU=1` froze baseline `plan1-phase4` in run `1797739256766-32915f97`.

The clean checkout passed link, anchor and command checks, three views, Rift travel and all 359 traversals, Wall Garden (OK 14 16 1 19), onboarding and physics. Quick static checks, focused replay, lint, four verification unit tests and workflow schema validation passed.

On macOS arm64 with Node 26.13.1, default Chromium timed out on first load. With the in-process GPU set for the smoke step, the clean clone of `ffc558d` passed the workflow commands using cached Playwright binaries. Chromium 160.0.8195.19 reported WebGL 2 via SwiftShader. A disposable copy without WebGL failed at the new assertion. Build SHA-256 stayed `0902c01093f02f844f4da249d056338d611999c189c6389410f8d06cb473d2fd`.

Full run `1797739700752-9bf617a5` was inconclusive. Brasa p95 did not repeat and the Highland control exceeded its limit by 0.03 ms. Focused scenes passed in `1797739843902-302f3378`. Fresh full run `1797739883176-3e36bbea` passed all 45 checks in 443.6 s on the original reference, including offline, 28 finishes, 1,620 ticks, six images, 1,100 collectibles, 81 textures, 1,645 traversals, eight timing cases and 154 mobile states. Confirmed with verify:report before this documentation commit changed the Git fingerprint.

### Handover

No push. Phase 4 awaits only hosted confirmation. After separately authorised publication, check the Ubuntu job for clean installation, build, WebGL version, renderer and first-run success. Record the result before expanding browser coverage. Preserve the unrelated `.gitignore` edit.

---
plan_id: 1
turn: 19
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "High"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-20T04:25:40Z"
revision: "e8f72cb"
phase: "4B planning"
status: "draft"
---

## Turn 19 — Draft risk-based verification

### Progress

Added the owner's [Phase 4B proposal](PLAN.md#phase-4b--risk-based-verification-and-agent-efficiency) to Plan 1. Prioritised tier selection and baseline costs, followed by safe resumption, performance isolation and a measured comparison. No implementation or changes to current verification rules.

### Verification

Fetched origin, with no incoming commits. Checked documentation links, command references and staged whitespace. No runtime tests for a planning-only change.

### Handover

Phase 4 still awaits hosted WebGL confirmation as recorded in [Turn 18](#turn-18--document-development-and-add-first-run-ci). Wait for that check or an explicit owner decision to defer it, and obtain separate approval for 4B. Then start batch 1 with the existing runner and the Phase 4 comparison case. Keep the unrelated `.gitignore` edit intact. No push.

---
plan_id: 1
turn: 20
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "Medium"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-20T12:49:10Z"
revision: "e1620be"
phase: "4"
status: "completed"
---

## Turn 20 — Complete Phase 4

### Progress

The owner removed hosted WebGL confirmation from [Plan 1](PLAN.md). The local checks recorded in Turn 18 satisfy Phase 4. This supersedes the hosted check in the Turn 18 and 19 handovers. The workflow and tests remain unchanged.

### Verification

Fetched origin with no incoming commits. Checked changed links, anchors and staged whitespace. No commands changed or runtime tests were needed for this documentation edit.

### Handover

Wait for separate approval before starting [Phase 4B](PLAN.md#phase-4b--risk-based-verification-and-agent-efficiency). Preserve the unrelated `.gitignore` edit. No push.

---
plan_id: 1
turn: 21
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "High"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-20T14:15:19Z"
revision: "6a5f443"
phase: "4B"
status: "completed"
---

## Turn 21 — Complete Phase 4B

### Progress

Fetched origin with no incoming commits. Preserved the existing `.gitignore` edit. Before editing, cloned the original runner under ignored test artifacts and froze `plan1-phase4b` in run `1797771065628-2b5feda8`. Local rollback points are `acb1416` for scope and selection, `4b6b9a3` for Git references and trusted checks, `c8c7d03` for resumption and controls, and `2e28081` for adoption. No dependencies or game inputs changed.

### Verification

Eight verification unit tests, lint, focused quick checks, documentation links, commands and whitespace passed. Replayed the Phase 4 diff from `7593ac2` to `ffc558d`. Without a local installation the documentation check caught a missing link and passed once the target existed. The combined fixture selected docs, schema, clean install, build and first launch. Direct commands agreed. Removed checks, weakened assertions and corrupt evidence were rejected.

[Matched comparisons](VERIFICATION.md#phase-4b-matched-comparisons) measured 99.9%, 98.8%, 70.2% and 55.6% less wall time for documentation, CI, HUD and course changes. Shared physics retained all 45 checks. Each cold comparison used one pair. Five browser controls passed in `check-zKjUqY`. The first interruption experiment expected a cached reference across different environments. Direct Node correctly recaptured it. Repeating under npm, run `1797775468112-06ae1af1` rejected damaged lint evidence and stopped during scenes. Run `1797775471170-3b38626a` resumed with eight reused passes and matched the fresh metrics.

Fresh full run `1797775562783-5daea038` at `2e28081` passed all 48 checks in 521.6 seconds. Rift p95 exceeded the initial limit by 0.03 ms and passed paired comparison. The report confirmed 28 finish IDs, 1,620 ticks, six images, 1,100 collectibles, 81 textures, 24 courses, 1,645 traversals, eight timing cases and 154 mobile states. Standalone SHA-256 remained `0902c01093f02f844f4da249d056338d611999c189c6389410f8d06cb473d2fd`.

### Handover

[Phase 4B](PLAN.md#phase-4b--risk-based-verification-and-agent-efficiency) is complete locally. This documentation handover changes the Git fingerprint after verification. Keep the frozen baseline. Explicit Git comparisons include the existing uncommitted ignore-file change, which triggers conservative Tier 4 selection. No push. Stop here and wait for further instructions.

---
plan_id: 1
turn: 22
agent: "Codex"
model: "GPT-6"
logged_at: "2026-12-20T14:32:42Z"
revision: "91cd2a3"
phase: "4C"
status: "completed"
---

## Turn 22 — Complete Phase 4C

### Progress

Fetched origin with no incoming commits. Consolidated subsystem guidance, retained Phase 4B commands and simplified plan templates and reviews in `1dd709c`. Added this handover and [reading comparison](PLAN.md#reading-comparison). Prior entries remain intact.

### Verification

Compared the intended Markdown patch byte for byte with a clean local checkout based on `91cd2a3`. Ran `npm run verify -- --base 91cd2a342c15a796ae1be13056da3e13d99a6a09` there. Tier 0 passed documentation and omitted 45 checks. Staged whitespace passed. No runtime, build or runner changes. Reading estimates exclude actual agent usage.

### Handover

The existing ignore-file edit remains outside these commits and can expand verification in the main checkout. No unresolved Phase 4C work. Stop here.

---

## Turn 23 — Check handover freshness

Codex · 2026-12-20T14:38:51Z · Phase 4C · completed locally

Starting at `65c4cd0`, added a scoped Git check in `a596738` and applied it above. No changes to effort settings or the verification runner. The check depends on accurate paths. Older plans use manual review until their next milestone.

Twelve temporary Git cases passed in both sh and zsh. Clean and unrelated changes stayed quiet. Relevant commits, staged, unstaged, untracked and offsetting index and working edits prompted review. Absent metadata, a bad hash and unrelated history returned unknown. The live check ignored the handover itself and the existing ignore-file edit.

The exact Markdown diff passed Tier 0 in an isolated checkout with `npm run verify -- --base 65c4cd0960acb9f655655e060d07998e33ec9e1b`. The runner omitted 45 checks. Staged whitespace passed. No further phase authorised.

---

## Turn 24 — Close Plan 1

Codex · 2026-12-20T14:42:26Z · completed

Started at `efede26`. The handover check returned unchanged. Closed the plan in `71bbbad`. The review branch targets `main` and excludes the two Plan 4 proposal files from the diff. The original branch retains them.

Confirmed that all non-Markdown files match `2e28081`, the certified 48-check run recorded in [Turn 21](#turn-21--complete-phase-4b). The standalone SHA-256 still matches. Verified the closure documents separately with Tier 0 against `efede26` in an isolated checkout. No fresh runtime run for documentation. Review and merge are separate from plan completion.
