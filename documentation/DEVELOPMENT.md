# Developing Skybound

[Trace a frame](#trace-a-frame) · [Register a world](#register-a-world) · [Change a course](#change-a-course) · [Change a jump](#change-a-jump) · [Verify a change](#verify-a-change)

## Subsystem checks

Use [AGENTS.md](../AGENTS.md) for startup and shipping. Follow the row for the affected behaviour.

| Area | Where to look and what to preserve |
| --- | --- |
| HUD and controls | Start with [instruments](../src/ui/instruments.js), [bindings](../src/core/input.js) and the matching stylesheet. Check [player controls](../README.md#controls). |
| Worlds | Check the destination under `src/worlds/` and [shared build](../src/worlds/shared/build.js) together. Check collision, traversal at speed, map markers and collectible totals. See [world registration](#register-a-world). |
| Levels | Trace layout, gates, campaign, trials and lessons in [the course example](#change-a-course). Keep saved level IDs stable when reordering. Test fresh and returning profiles. |
| Powers and unlocks | Check [abilities](../src/player/abilities.js), [wardrobe](../src/ui/wardrobe.js) and [rewards](../src/progression/rewards.js). Separate level inventory from Playground progression. Preserve collectible IDs and save keys or migrate them. Use isolated profiles for resets. |

## Trace a frame

Start at the module script in [index.html](../index.html). In [main.js](../src/main.js), read the factory calls from the top and then find `startGame()` and `frame(now)` at the bottom.

1. **Construct once.** The entry creates the renderer, sizes its canvas and camera, then connects scene objects, player, controls, session, movement, courses and display. It binds input once. After the world builder exists, [session.js](../src/progression/session.js) chooses training, a pending result or Playground from saved progress. `build(level)` constructs that scene. Zero means Playground. A positive value is a saved course ID.
2. **Follow an input.** [input.js](../src/core/input.js) connects keyboard and pointer events to actions and the live keys and stick in [controls.js](../src/core/controls.js). Space and the touch jump arrow both call [pressJump](../src/player/charging.js). A manual charge can be cancelled here. An eligible jump sets `player.buffer` to 0.19 seconds for movement to consume.
3. **Advance time.** The single animation loop caps elapsed time at 0.1 seconds. A pending transition paints the wipe before rebuilding and clears the accumulator on completion. Tours advance separately. During normal play each accumulated 1/120 second runs one `step`, stopping if play pauses. A display frame can contain zero or several ticks.
4. **Run a tick.** [simulation.js](../src/core/simulation.js) checks portal cinematics and boundaries first. If the tick continues, it handles victory and the Playground portal, then calls [movePlayer](../src/player/locomotion.js). Movement handles crash recovery, runs, pickups and abilities before [special moves](../src/player/special-moves.js) can consume the movement update. Ordinary movement steers, resolves vaults, walls and jumps, integrates the stride and checks contacts. Back in `step`, spray and lava precede flight trials and course or practice gate checks. A crash or wipe suppresses those checks.
5. **Draw once.** [render.js](../src/core/render.js) animates timers and collectibles during play. Rendering still runs while paused. [view.js](../src/core/view.js) updates shadows, the follow camera and lighting. Rendering places world effects, calls the HUD, draws celebration and wipe overlays, renders the scene and restores the lens. Only `frame` schedules the next frame.

### Follow the live references

| Owner | What its consumers share |
| --- | --- |
| [Player state](../src/player/state.js) and [avatar](../src/cosmetics/avatar.js) | `actor.player` holds velocity, contacts and timers. `actor.pos` **is** `avatar.runner.position`. Movement, recovery and display see the same vector. Keep the active power state and [inventory](../src/player/abilities.js) on this actor. |
| [Terrain](../src/worlds/shared/terrain.js) and [collision](../src/player/collision.js) | The region, sampled surface, water and floor objects feed construction, movement and display. Keep platform identity intact. The portal tests `player.ground === navigation.portalPad`. |
| [Course progress](../src/levels/progress.js) and [gates](../src/levels/gates.js) | Layout fills the live route. Gates update the race, checkpoint and finish state. [Campaign](../src/levels/campaign.js) owns records and unlock order. [Practice](../src/worlds/shared/practice.js) tracks separate Playground attempts. |
| [Session](../src/progression/session.js), [menu](../src/ui/menu.js) and [wardrobe](../src/ui/wardrobe.js) | Session coordinates onboarding, travel and rebuilds. The menu requests mode changes. The wardrobe restores collections and equipment. [Tide](../src/progression/tide.js) tracks jigsaws. |
| [Feedback](../src/effects/feedback.js), [aim](../src/effects/aim.js) and [instruments](../src/ui/instruments.js) | Gameplay writes feedback and effect timers. Aim draws the prediction from [dash physics](../src/player/dash.js). Instruments combine live readings with [HUD prompts](../src/ui/hud.js) and [radar](../src/ui/radar.js). |

**Why pass a callback?** Practice is constructed before gates. Its `nearDeck: (value) => nearDeck(value)` callback waits until an attempt needs the gate helper. Calling it during construction would read an uninitialised binding. To change shared deck proximity, edit `nearDeck` in [gates.js](../src/levels/gates.js) and check its practice callers. For a practice-only rule, change the caller. Keep imports pointed away from the entry.

The sky similarly waits for the runner, Tide for input reset, and session for the builder and menu. Pickups call into surf, which collects rings through pickups. Surf requests holds and hover updates from charging, which can start or end surf. Pass these operations explicitly. Read changing values such as ability capacity at use time. [Browser probes](../tests/helpers/browser.mjs) access the same instances on an intercepted test page only.

## Register a world

Follow **Saffron Rift**, world index **1**, from its travel card to the first saved Amber Gate coin. Registration spans several owners. When extending the list, preserve existing indices and check every place that assumes three destinations.

1. **Declare the destination.** Match `worlds[1]` with `portals[1]` in [portal.js](../src/worlds/shared/portal.js). The preceding world's goal opens this card at 200 rings. Rift's own goal opens the Isles at 200 coins. Check card IDs, the reveal and outer ring, the [travel and wardrobe markup](../index.html) and [portal styles](../styles/portal.css). The travel callback in [session.js](../src/progression/session.js) sets `selectedWorld`, calls `build(0)`, places the runner on the new pad and sets the safe surface and facing. Add a [tour](../src/worlds/shared/tour.js) and account for legacy visits in [campaign.js](../src/levels/campaign.js).
2. **Select and clear.** In [build.js](../src/worlds/shared/build.js), follow `selectWorld`, `resetRoutes` and `build`. The region created in [main.js](../src/main.js) distinguishes the selected Playground from the active index, which resets to zero in levels. Rift uses the 320 m limit and local [grid](../src/worlds/shared/grid.js). Check the trial selector, body class and [climate](../src/worlds/shared/world-scene.js). Clear old geometry, arrays, attempts and counters in place. [Geometry](../src/core/geometry.js) starts at seed 11 and resets to 233 per build. Pass `rand` through and preserve call order, including decorations.
3. **Build the ground and routes in order.** Playground builds the [field](../src/worlds/shared/landscape.js) before routes so builders can sample height. Levels build routes, water routes and markings before the field. Rift supplies `basin`, `sandColor`, paths and `riftSites` in [terrain.js](../src/worlds/saffron-rift/terrain.js). Check [water](../src/worlds/shared/water.js), [paving](../src/worlds/shared/paving.js) and [vegetation](../src/worlds/shared/vegetation.js) against the same terrain.
4. **Register playable surfaces.** [Shared layout](../src/worlds/shared/layout.js) passes the live platforms, height sampler, practice, abilities and coin callback into [buildRift](../src/worlds/saffron-rift/rift.js). Follow `amberGate(site(0))` into [settlements](../src/worlds/saffron-rift/settlements.js). [createRiftSite](../src/worlds/saffron-rift/construction.js) binds the site number and creates pads. A visible mesh alone provides no collision. Preserve collider dimensions, insertion order and references used by [recovery](../src/player/recovery.js). Rift collision scans platforms directly. Only the Isles use the cell index. Wire [flight routes](../src/worlds/saffron-rift/flights.js) through `trials.forWorld` in the entry and keep the `skybound-rift-run-` record prefix, names and reverse suffix stable.
5. **Place the portal and map.** [Navigation](../src/worlds/shared/navigation.js) adds the portal collider and makes it Rift's start. The [landscape pass](../src/worlds/shared/landscape-pass.js) adds roads and plants, updates the collision index, then loads [discoveries](../src/progression/discoveries.js) and puzzles. `refreshAtlas` supplies paths, summit platforms, runs, pad and labels to [map.js](../src/ui/map.js). The last two fields of the Amber Gate site row position its label. Check the area radius and Caravan trails fallback in [radar.js](../src/ui/radar.js), the map palette, title and live markers.
6. **Restore progress before spawning.** [Collections](../src/worlds/shared/collections.js) derives coin areas from site rows. The layout callback sets `region.area` before [collectible](../src/worlds/shared/platforms.js) attaches it to the mesh. After batching, `closet.restore` assigns IDs, hides saved pickups and restores the score. The builder places the portal display, updates the race, spawns and resumes. [takeRing](../src/progression/collectibles.js) updates counts, reveals the next destination and saves Playground pickups. Level rings reset per attempt.

**Save compatibility.** Amber Gate owns 14 coins, `0:0` through `0:13`, within the Rift's 300. Rift and Isles IDs use area index and placement order within that area. Highland uses coordinates rounded to two decimals. Preserve both schemes or migrate old IDs before filtering saves, as [wardrobe.js](../src/ui/wardrobe.js) does for sea lanes. Keep the `rings`, `coins` and `slices` fields under `skybound-highland-outfits-v1`. Check read, write, restore, reset and old profiles together.

For another destination, review wardrobe groups, currency selection, outfit offsets and the existing level rewards option at index 3. Check [rewards](../src/progression/rewards.js), [outfits](../src/cosmetics/outfits.js), [gear patterns](../src/cosmetics/flight-gear.js), [wardrobe styles](../styles/wardrobe.css), puzzle keys, power unlocks and reset. Keep timed course inventory independent of world unlocks.

**Check the route.** With [Vite running](../README.md#browser-tests), run these from the root.

```sh
npm run test:views
node tests/worlds/rift.mjs
node tests/worlds/rift-traversal.mjs
```

Expect 300, 300 and 500 unique collectibles, travel and reset assertions, and 359 passes with an empty failure list. Inspect PNG warnings in `test-artifacts/views/`. The direct view test compares spawn, camera and ordered collectible data. Full verification also compares pixels against the local baseline. In play, check the portal and labels on M, cross the changed route at speed and press R to check recovery.

## Change a course

Wall Garden is third in Footwork but has **ID 14**. Keep that ID in [campaign.js](../src/levels/campaign.js), where `series` controls display order and `levelKey` selects the saved time. To move the first wall, follow `course(14)` to `lesson(false)` and `wallLane` in [levels/layout.js](../src/levels/layout.js). The first transfer is step 4. Scope the edit to the ground lesson because First Flight shares this generator. Preserve route order, the checkpoint at 8 and finish at 16.

[Markers](../src/levels/markers.js) draw gates. [Gates](../src/levels/gates.js) decide when they count. Check [lessons](../src/levels/lessons.js) if the technique changes. For a Master Trial, follow the earlier branch into [trials.js](../src/levels/trials.js).

With Vite running, run `node tests/gameplay/course-test.mjs 14`. A line beginning `OK 14 16 1` means the runner won on the 16-step route with one checkpoint. The last value is rounded seconds. Run `node tests/progression/onboarding-test.mjs` for training, locks, saved progress and tours. Check the exit status of both commands. A scene loading successfully says nothing about reaching its finish.

## Change a jump

For the timing of a chained ground jump, follow the buffered input to `groundJump` in [jumps.js](../src/player/jumps.js). The current rule requires speed above 6.6 m/s and alignment above 0.65. Contact must be shorter than 180 ms, or 320 ms above 11 m/s. Change the window there. Check the separate chain reset in [locomotion.js](../src/player/locomotion.js) and contact reset on [landing](../src/player/landing.js). Preserve vault priority and the distinction between a chain and a banked Playground reward.

With Vite running, use `node tests/gameplay/physics.mjs`. It prints measurements on success and throws on a failed assertion such as `momentum chain`. Add boundary cases there when tuning the rule. For a behaviour-preserving edit, also compare the fixed inputs below. A course test can correct its steering mid-run.

## Verify a change

Use [local verification](../README.md#local-verification) for commands, environment, reuse and release rules. See [selection and evidence](plans/1-repository-cleanup/VERIFICATION.md#how-the-runner-makes-decisions) for the exact rules. Read `npm run verify:report` before opening individual logs. Investigate unexpected differences, fix and recheck affected cases. Repeat full verification if impact remains uncertain. If direct and automated checks disagree, disable reuse and keep both reports.

Git comparisons include unrelated working changes. Inspect unexpected scope. For independent documentation work, you can verify the exact intended diff in a clean local checkout at the starting commit. Confirm the diff matches and report the isolation. Keep all inputs needed by the change. If work grows to Tier 4, use the original named baseline or capture one from the starting revision before reapplying edits. Never freeze the candidate as its own reference.

For diagnosis, use [direct browser tests](../README.md#browser-tests) separately from the runner. Check existing evidence before repeating a suite. Add a regression case for fixes where practical.

| Change | Direct checks |
| --- | --- |
| Movement, worlds or shared systems | `npm test` |
| Levels, onboarding or finishes | `npm run test:campaign` |
| Power chains and timing | `npm run test:chains` |
| Collectibles, puzzles or progression | `npm run test:isles` |
| HUD, controls or flight | `npm run test:refinements` |
| Three fixed world views | `npm run test:views` |

For visual changes inspect desktop and touch layouts in portrait and landscape. For gameplay changes play the affected route and check respawns.

### Diagnose a delayed jump

1. Suppose the report names `replay` and `jump tick 60`. Read the expected and actual field values and the printed evidence path. Preserve both runs. The [replay fixture](../tests/parity/replay.mjs) presses jump on tick 60 and deliberately delays it to 61 in its control.
2. Under `test-artifacts/verify/runs/RUN_ID/`, open `result.json` and `evidence/replay/output.log`. Compare line 61 of `evidence/replay/candidate/jump.jsonl` with the same line of `evidence/replay/reference/jump.jsonl` under the **baseline** run ID. Ticks and field indices start at zero. The first four fields are position, vx, vy and vz. Trace the first difference back through the jump buffer and ground contact.
3. Fix the cause and use the printed rerun, or `npm run verify:quick -- --only replay --fresh` for the active phase. Expect 1,620 ticks and three images. This diagnostic skips the other checks. Repeat full verification before sign-off. Keep the original baseline even when a comparison fails.

A report marked **STALE** describes different inputs, environment, evidence or reference. Even staging files or committing can change the recorded Git state. Recheck the intended checkout. A failed, blocked or inconclusive check, missing required coverage, a quick pass or a diagnostic cannot certify a release. If direct and automated results disagree, keep both logs and rerun fresh without reuse.

### Reproduce the CI smoke check

The [standalone workflow](../.github/workflows/standalone.yml) runs on pushes and pull requests with Node 26 on Ubuntu. The [first-run test](../tests/bundle/first-run-bundle.mjs) serves the built HTML through Playwright and blocks other requests. No Vite server is needed. In a clean checkout run the following commands. On a machine with browser libraries already installed, omit `-- --with-deps`.

```sh
npm ci
npm run build
npm run test:install -- --with-deps
SKYBOUND_IN_PROCESS_GPU=1 node tests/bundle/first-run-bundle.mjs
```

Look for the Chromium version, WebGL 2 version and renderer, then the fresh touch profile success message. This checks welcome cards, hidden controls, reload and lesson review. Keep traversal, returning saves, offline and performance checks in local full verification.

### Commit the result

Review `git diff`, stage intended paths explicitly and inspect `git diff --cached` and `git diff --cached --check`. For game changes include the regenerated [standalone HTML](../dist/index.html) with its sources. Keep captures, browser binaries and saves local. Follow [AGENTS.md](../AGENTS.md#ship-changes) for commits and publishing.
