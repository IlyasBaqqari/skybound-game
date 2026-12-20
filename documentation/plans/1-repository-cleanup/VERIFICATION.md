# Phase 3D verification inventory

[Plan 1](PLAN.md#phase-3d) retains the existing scripts. The [inventory](../../../tests/verify/inventory.mjs) expands the commands in [package.json](../../../package.json), including the Isles suite inside `npm test`. Matching invocations share a result. Each row below uses the original test's isolated browser, save fixture, viewport and assertions. The report lists each invocation and its suite memberships. Each executed check has an `output.log` in its evidence directory, with extra files where indicated.

## Release checks

In the tables, a path such as `gameplay/wings` means `node tests/gameplay/wings.mjs`. Timing variants include their environment and arguments. Run browser scripts directly with Vite available. The four verification commands manage their own local server.

| Command | Inputs, assertions and evidence |
| --- | --- |
| `npm run lint`, `npm run format:check` | Game and root JS configs. Zero warnings and matching Prettier output. |
| `parity/replay` | Fixed 120 Hz inputs, four traces of 240, 240, 240 and 900 rows. Check landing, kick, dash, flight phases, the changed jump at tick 60 and the next-tick buffer write. Compare each JSONL row and desktop flight, portrait map and landscape charge PNGs. |
| `worlds/world-views` | Three paused 960 × 600 spawns. Check camera, counts, unique IDs and the tracked Phase 1 manifest. Compare 300, 300 and 500 ordered ID and position rows and the three PNGs against the same-machine reference. |
| `parity/fabrics` | World, trail and campaign gear. Compare 81 texture hashes in prints.json and assert object identity on repeat requests. |
| `parity/scenes` | Rendered Highland sprint, Rift flight and Brasa climb, followed by two Highland → Rift → Isles → level → Highland cycles. Inspect scenes.json for frame statistics, draws, settled heap, spawns, resources, listeners and loops. |
| `gameplay/physics`, `gameplay/supers` | Movement and contact fixtures, hard landings, controls, charge, dash preview, jump and flight interactions. |
| `gameplay/reverse`, `worlds/drive` | Local runs and roads with the real controller, including the reverse direction. |
| `gameplay/audit-dash` | Check Rift and Isles pad targets, gaps over 16 m and target centres within 30 m. |
| `gameplay/level-pickups`, `gameplay/gates` | Fresh course inventory, touch pickups, return to Playground, checkpoint and gate contact, altitude and registration during charge. |
| `worlds/rift`, `worlds/isles` | Travel thresholds, shared gear, world totals, clearance, terrain, lava and checkpoint respawn. Retain Isles scene images. |
| `worlds/rift-traversal`, `worlds/isle-traversal` | Speed, angle and launch attempts, climbs and flights. Require 359 and 1,286 passes with empty failure lists. |
| `gameplay/water-routes`, `gameplay/super-run` | Collection reach, vertical separation, both race directions, pickups, slopes and wall kicks. |
| `progression/onboarding-test`, `gameplay/academy`, `ui/lesson-layout` | Fresh training, legacy and returning saves, world visits, course locks, lesson review and pause, desktop and touch card sizes. |
| `gameplay/finish-test` | Finish contact, clock, movement after contact, water finish and checkpoint retries. |
| `gameplay/course-test` | Require 24 distinct OK rows after the win and checkpoint assertions. |
| `gameplay/wings` | Require finishes for IDs 27 and 28 and five variants of 11, including airborne retry, chute, keyboard and late deployment. |
| `progression/progression` | Inventory, world puzzles, storage, rewards and UI. Require two Tidal Lift finishes for ID 16 with four checkpoints and 33 rings, including missed refills and retry. The union with the preceding two rows must cover IDs 1–28. |
| `gameplay/chain-touch` | Trial stacks, checkpoint retries and the three-power touch landing. |
| `TIMING=early node tests/gameplay/course-test.mjs 24 25 13 26` and the same command with `TIMING=late` | Separate OK rows for all four courses in each timing mode. |
| `progression/outfits`, `progression/gear`, `progression/reset` | Equipment thresholds, flight pairing, saved looks, mode changes, cancellation, wipe, reset and reload in isolated profiles. |
| `progression/milestones-test`, `progression/reward-check` | Saved slices and slot rewards, orientations, gear, master rewards and repeat completion. |
| `progression/discovery`, `progression/tide` | Six puzzle orders, beacons, celebration, persistence, lava, landmarks and touch powers. |
| `gameplay/camera`, `ui/refinements`, `ui/mobile-hud` | Clearance, banking, zoom, auto-run, storage, spray and level bounds. Require zero failures over 22 viewports × seven mobile states. |
| `npm run build` | Build into the run directory. Compare its SHA-256 with the checkout's dist/index.html before running standalone tests. |
| `bundle/first-run-bundle`, `bundle/campaign-bundle`, `bundle/portal-bundle` | The three test:bundle invocations cover fresh touch, earlier campaign progress and travel from an old ring save. |
| `bundle/offline` | Match hidden source map build bytes, load the file with networking disabled and verify training, reload, movement, travel and rewards. Gate placement checks progression. |
| `node tests/bundle/smoke.mjs http://localhost:3000/dist/index.html` | Use the selected Vite port. Load all 28 scenes, check wipes and modes and return to Playground. Keep the original images. Only the course, wings and progression checks count finishes. |

## How the runner makes decisions

A phase name points to a complete run. The runner writes the pointer only after the reference build, two sets of deterministic captures and the rendered samples pass. It keeps the source for paired measurements. Each run records its commit, Git tree and index, working file hashes, installed dependency and browser fingerprints, machine, settings, command list, timings and evidence hash. A missing or incompatible baseline blocks comparison. Restore the recorded environment or start a separately named phase on a known reference revision.

Quick selection compares all three snapshots. Documentation alone selects lint and formatting. A clean comparison adds deterministic parity. Instrument, radar or map changes also run refinements. World-specific code adds the game suite, refinements, performance and delivery. Gear pattern edits add game, campaign, performance and delivery to parity. Other changes, including unknown additions and shared systems, request the whole inventory. A quick result always remains a development check. A single-check diagnostic does not certify the rest of the inventory.

Execution is fresh by default. Explicit reuse requires the same key, a complete passing report and matching hashes for the report and all its local evidence. Only static checks and deterministic parity are eligible. Missing or damaged cache data triggers execution. Bundle, timing, memory and browser gameplay tests always run fresh. Run the individual scripts if a result disagrees and preserve both logs while investigating.

Run rendered samples without other browser tests. The three routes use 640 × 400, pixel ratio one, ten warm-up frames and three seconds each. Compare draws, spawns, object counts, geometry, textures, platforms, rings, listeners and loops exactly. For median and p95 frame time, settled heap and heap growth between Highland returns, use the higher reference plus the absolute difference between the two samples. The minimum allowance is one 60 Hz interval for time or 128 KiB for heap. A difference greater than both twice that minimum and 15% of the higher value triggers one new reference pair before publication. Both original samples stay on disk. An unstable second pair blocks publication.

A candidate outside those limits triggers a fresh control on the frozen source and a fresh candidate. Compare the pair using the same allowances. A repeated regression in the same metric fails. An unstable control or a new difference without confirmation blocks sign-off. These short measurements describe this machine and browser only.

## Matched replay method

Phase 3C transcript counts were unavailable. The comparison replays the same work on the same game bytes and locked dependencies. Use a disposable checkout for each workflow. Establish a reference, repeat the deterministic captures, exercise a comment-only HUD batch, investigate a red border on the flight view, restore the source, repeat the replay and check the integrated result. Run the original npm suites and standalone commands directly on one side. On the other, use the four new commands with fresh execution and a focused replay after the repair.

Count each verification shell invocation, including grouped commands, as one tool call. Count UTF-8 bytes of stdout and stderr returned by those calls, including npm banners, before display truncation. Exclude installation common to both, fixture edits, development, polling, shutdown and the separate fault-injection audit. Count logs on disk separately. Direct checks write some output only to the terminal. The runner saves each child log even when the summary is short. JSON, source snapshots and binary captures are outside the log totals.

Both workflows ran with the in-process GPU option. The direct run grouped its three rendered samples at the end on the unchanged source. All rendered measurements ran alone. Some ordinary browser tests from the two workflows overlapped. Durations sum command execution time, excluding approval waits. They describe this replay and do not establish a speedup on other machines.

## Measured results

| Measure | Direct commands | Runner |
| --- | ---: | ---: |
| Verification tool calls | 12 | 6 |
| Output bytes returned | 9,934 | 2,665 |
| Local text log bytes | 12,720 | 15,702 |
| Release check invocations | 54 | 45 |
| Whole workflow, seconds | 700.3 | 641.0 |

The runner halved command calls and reduced returned bytes by 73.2%. Both sides covered all 45 distinct checks and detected the same altered flight image. Direct commands grouped server startup, reference and repeat captures, the HUD batch, the failed image and hash comparison, recovery, delivery, suites, parity, coverage extraction and rendered samples. The six runner calls were baseline, focused quick, failing quick, report, focused replay and fresh full. The measured failure uses a formatted marker. An earlier unformatted fixture stopped at Prettier and is excluded from this matched scenario.

All 1,620 tick rows, six PNGs, 1,100 ordered collectibles and 81 texture hashes matched. The 359 Rift and 1,286 Isles traversals, all 28 finish IDs, eight timing cases and 154 mobile states agreed. The runner's fresh release took 475 seconds. Median / p95 times in milliseconds were 216.6 / 216.8 in Highland, 249.9 / 250.1 in Rift and 450.0 / 450.0 in Brasa. The direct measurements were 216.6 / 216.7, 250.0 / 250.0 and 449.9 / 450.1. Both had 77, 290 and 319 draw calls and returned to 166 listeners and one frame loop.

Run `node --test tests/verify/verify.test.mjs` for inventory, selection, coverage and measurement checks. With a compatible active reference, run `node tests/verify/controls.mjs` separately for the five browser controls. It serves disposable source copies and expects each regression to fail in its selected check. Keep the same browser settings as the baseline. See [Turn 16](PROGRESS.md#turn-16--automate-local-verification) for the environment and run IDs.
