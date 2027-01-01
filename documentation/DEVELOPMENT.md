# Developing Skybound

[Code map](#code-map) · [Trace a frame](#trace-a-frame) · [Register a world](#register-a-world) · [Change a course](#change-a-course) · [Change a jump](#change-a-jump) · [Developer tools](#developer-tools) · [Running checks](#running-checks)

## Code map

Startup and wiring are in [main.js](../src/main.js), loaded by [index.html](../index.html). Styles are in [styles](../styles/) and icons in [assets/icons](../assets/icons/).

| Area | Where to look |
| --- | --- |
| Loading screen and its tips | [Markup and tips](../index.html), [styles](../styles/loading.css) and [start-up](../src/ui/loading.js) |
| Speeds, jumps, gravity, power, Flow and camera numbers | [Mechanics](../src/core/mechanics.js) |
| Input, pause, onboarding and travel | [Bindings](../src/core/input.js), [control state](../src/core/controls.js), [menu](../src/ui/menu.js) and [session](../src/progression/session.js) |
| Running, jumping, landing and retries | [Locomotion](../src/player/locomotion.js), [steering](../src/player/steering.js), [jumps](../src/player/jumps.js), [walls](../src/player/walls.js), [steep hills](../src/player/sliding.js), [collision](../src/player/collision.js), [angled shapes](../src/core/angled-shapes.js), [walls and slopes in land](../src/player/open-land.js), [landing](../src/player/landing.js), [recovery](../src/player/recovery.js) and the [ragdoll](../src/player/ragdoll.js) |
| How animation should look and feel, and how to code it | [Animation playbook](ANIMATION.md) |
| Flight, swimming and Super Run | [Flight](../src/player/flight.js), [swimming](../src/player/swimming.js) and [surf](../src/player/surf.js) |
| World construction and local runs | [Build order](../src/worlds/shared/build.js), [route layout](../src/worlds/shared/layout.js), [practice gates](../src/worlds/shared/practice.js) and [Highland landmarks](../src/worlds/highland-park/landmarks.js) |
| Light, materials and detail levels | [Climate](../src/core/climate.js), [art](../src/core/art.js), [quality](../src/core/quality.js) and [frame pacing](../src/core/pace.js) |
| World terrain and routes | [Highland Park](../src/worlds/highland-park/), [Saffron Rift](../src/worlds/saffron-rift/) and [Solara Isles](../src/worlds/solara-isles/) |
| Portals, first visits and timed flight trials | [Shared world modules](../src/worlds/shared/) |
| HUD prompts, gauges and navigation | [Instruments](../src/ui/instruments.js), [radar](../src/ui/radar.js), [HUD](../src/ui/hud.js), [Flow bar](../src/ui/flow-bar.js), [Flow counts](../src/ui/flow-text.js), [idle fade](../src/ui/idle.js) and [map](../src/ui/map.js) |
| Interface colours, corners and shared frames | [Theme](../styles/theme.css) |
| Levels board and its pictures | [Board](../src/ui/levels-board.js), [styles](../styles/menu.css) and [pictures](../assets/levels/) |
| Technique and welcome cards | [Lessons](../src/levels/lessons.js), [styles](../styles/progression.css) and [pictures from play](../assets/lessons/) |
| Course order, opening valleys and trials | [Levels](../src/levels/), [slots, badges and gear for each level](../src/levels/players.json), [layout selection](../src/levels/layout.js) and [live gate rules](../src/levels/gates.js) |
| Follow camera, boundaries, screen wipes and curved walls | [Core](../src/core/) |
| Flow powers and pickups | [Player abilities](../src/player/abilities.js), [charging](../src/player/charging.js), [dash](../src/player/dash.js) and [collectibles](../src/progression/collectibles.js) |
| Jigsaws, clues, Flow Charges and rewards | [Progression](../src/progression/) |
| Wardrobe, runner models and flight gear | [Wardrobe](../src/ui/wardrobe.js), [its preview](../src/ui/studio.js), [cosmetics](../src/cosmetics/) and [gear patterns](../src/cosmetics/patterns/) |
| Dash ghost, charging, water spray and finish celebration | [Effects](../src/effects/) |
| Sound effects | [Player](../src/effects/sound.js), [movement](../src/effects/movement-sounds.js), [menus](../src/ui/ui-sounds.js) and [volume](../src/effects/volume.js), which music uses too. Everything else calls `play` where it happens. The [list of sounds and their levels](../tools/sounds/common.py), the recipes for the [body](../tools/sounds/body.py), [powers and objects](../tools/sounds/machine.py) and [jumps and Flow](../tools/sounds/spring.py), and the [generator](../tools/sounds/build.py) make the files in `assets/sounds/`. What each place sounds like is in [ambience.js](../src/effects/ambience.js), its [list of places](../src/worlds/ambience.json) and its [recipes](../tools/sounds/ambience.py) |
| Music | [Player](../src/effects/music.js), and [which track goes where and how loud](../src/worlds/music.json). To add a track, run [music.py](../tools/sounds/music.py) on a WAV that loops. It makes every track equally loud and joins up its ends, for `assets/music/`. Give it a title in `tracks`, and Studio can choose it for any world or level |
| World files: loading, [land pieces](../src/worlds/format/land-pieces.js), [their formulas](../src/worlds/format/landform.js) and [their grid](../src/worlds/format/mould.js), materials and progression | [Format guide](../src/worlds/format/README.md), [registry](../src/worlds/registry.js) and [world order](../src/worlds/progression.json) |
| Local world editor | [Studio](../src/studio/). [index.js](../src/studio/index.js) sets up one shared `studio` object, and each file in [editor](../src/studio/editor/) adds one job to it, such as [history](../src/studio/editor/history.js), [brushes](../src/studio/editor/brushes.js), [strokes](../src/studio/editor/strokes.js) or [drawing the view](../src/studio/editor/view.js). [layout.js](../src/studio/layout.js) and [css](../src/studio/css/) hold the interface. [landscape](../src/studio/landscape/) is the landscape page and [level-sets.js](../src/studio/level-sets.js) manages the menu's level sets. See also [platform and prop styles](../src/worlds/format/styles.js), [liquids](../src/worlds/format/liquids.js) and [areas](../src/studio/areas.js) |
| Studio's changes to original pieces | [World edits](#world-edits) |
| Presets, warps, save editing and sliders for testing | [Developer tools](#developer-tools) |

**What to preserve**

- **Worlds:** check collision, traversal at speed, map markers and collectible totals together. See [world registration](#register-a-world).
- **Levels:** keep saved level IDs stable when reordering. Test fresh and returning profiles.
- **Powers and unlocks:** keep level inventory separate from Playground progression. If collectible IDs or save keys change, raise `SAVE_VERSION` in [save.js](../src/core/save.js) instead of migrating. Use isolated profiles for resets.
- **Player state:** it is shared by reference. See [live references](#follow-the-live-references).
- **Studio and the game:** code only Studio needs goes in [studio](../src/studio/), which builds leave out. Names, lists and limits both of them use stay with the game, mostly in [format.js](../src/worlds/format/format.js), and Studio reads them from there.

## Trace a frame

Start at the module script in [index.html](../index.html). In [main.js](../src/main.js), read the factory calls from the top and then find `startGame()` and `frame(now)` at the bottom.

1. **Construct once.** The entry waits for the [loading screen](../src/ui/loading.js) to paint. Once the first frame is drawn it shows a Play button, and the game holds still until a key, click or tap. Then the travel wipe takes the screen away. Studio has no button and opens by itself. It creates the renderer, sizes its canvas and camera, then connects scene objects, player, controls, session, movement, courses and display. It binds input once. After the world builder exists, [session.js](../src/progression/session.js) chooses training, a pending result or Playground from saved progress. `build(level)` constructs that scene. Zero means Playground. A positive value is a saved course ID.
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
| [Feedback](../src/effects/feedback.js), [aim](../src/effects/aim.js) and [instruments](../src/ui/instruments.js) | Gameplay writes feedback and effect timers. `feedback` is for moves and `notice` for plain messages, and [popup](../src/ui/popup.js) shows both. Aim draws the prediction from [dash physics](../src/player/dash.js). Instruments combine live readings with [HUD prompts](../src/ui/hud.js) and [radar](../src/ui/radar.js). |

**Why pass a callback?** Practice is constructed before gates. Its `nearDeck: (value) => nearDeck(value)` callback waits until an attempt needs the gate helper. Calling it during construction would read an uninitialised binding. To change shared deck proximity, edit `nearDeck` in [gates.js](../src/levels/gates.js) and check its practice callers. For a practice-only rule, change the caller. Keep imports pointed away from the entry.

The sky similarly waits for the runner, Tide for input reset, and session for the builder and menu. Pickups call into surf, which collects rings through pickups. Surf requests holds and hover updates from charging, which can start or end surf. Pass these operations explicitly. Read changing values such as ability capacity at use time. [Browser probes](../tests/helpers/browser.mjs) access the same instances on an intercepted test page only.

## Register a world

New worlds are files, so make them in [Studio](../README.md#skybound-studio) or by hand with the [format guide](../src/worlds/format/README.md). The steps below explain the three original worlds, which are built in code.

Follow **Saffron Rift**, world index **1**, from its travel card to the first saved Amber Gate coin. Registration spans several owners. When extending the list, preserve existing indices and check every place that assumes three destinations.

1. **Declare the destination.** Match `worlds[1]` with `portals[1]` in [portal.js](../src/worlds/shared/portal.js). The preceding world's goal opens this card at 200 rings. Rift's own goal opens the Isles at 200 coins. Check card IDs, the reveal and outer ring, the [travel and wardrobe markup](../index.html) and [portal styles](../styles/portal.css). The travel callback in [session.js](../src/progression/session.js) sets `selectedWorld`, calls `build(0)`, places the runner on the new pad and sets the safe surface and facing. Add a [tour](../src/worlds/shared/tour.js).
2. **Select and clear.** In [build.js](../src/worlds/shared/build.js), follow `selectWorld`, `resetRoutes` and `build`. The region created in [main.js](../src/main.js) distinguishes the selected Playground from the active index, which resets to zero in levels. Rift uses the 320 m limit and local [grid](../src/worlds/shared/grid.js). Check the trial selector, body class and [climate](../src/worlds/shared/world-scene.js). Clear old geometry, arrays, attempts and counters in place. [Geometry](../src/core/geometry.js) starts at seed 11 and resets to 233 per build. Pass `rand` through and preserve call order, including decorations.
3. **Build the ground and routes in order.** Playground builds the [field](../src/worlds/shared/landscape.js) before routes so builders can sample height. Levels build routes, water routes and markings before the field. Rift supplies `basin`, `sandColor`, paths and `riftSites` in [terrain.js](../src/worlds/saffron-rift/terrain.js). Check [water](../src/worlds/shared/water.js), [paving](../src/worlds/shared/paving.js) and [vegetation](../src/worlds/shared/vegetation.js) against the same terrain.
4. **Register playable surfaces.** [Shared layout](../src/worlds/shared/layout.js) passes the live platforms, height sampler, practice, abilities and coin callback into [buildRift](../src/worlds/saffron-rift/rift.js). Follow `amberGate(site(0))` into [settlements](../src/worlds/saffron-rift/settlements.js). [createRiftSite](../src/worlds/saffron-rift/construction.js) binds the site number and creates pads. A visible mesh alone provides no collision. Preserve collider dimensions, insertion order and references used by [recovery](../src/player/recovery.js). Collision only knows the platforms it has indexed, so call `indexPlatforms` in [collision.js](../src/player/collision.js) after adding or moving any once the world is built. Wire [flight routes](../src/worlds/saffron-rift/flights.js) through `trials.forWorld` in the entry and keep the `skybound-rift-run-` record prefix, names and reverse suffix stable.
5. **Place the portal and map.** [Navigation](../src/worlds/shared/navigation.js) adds the portal collider and makes it Rift's start. The [landscape pass](../src/worlds/shared/landscape-pass.js) adds roads and plants, updates the collision index, then loads [discoveries](../src/progression/discoveries.js) and puzzles. `refreshAtlas` supplies paths, summit platforms, runs, pad and labels to [map.js](../src/ui/map.js). [Areas](../src/worlds/shared/areas.js) gives each one a 3D zone, drawn on the map and used by the Studio. The last two fields of the Amber Gate site row position its label. Check the area radius and Caravan trails fallback in [radar.js](../src/ui/radar.js), the map palette, title and live markers.
6. **Restore progress before spawning.** [Collections](../src/worlds/shared/collections.js) derives coin areas from site rows. The layout callback sets `region.area` before [collectible](../src/worlds/shared/platforms.js) attaches it to the mesh. After batching, `closet.restore` assigns IDs, hides saved pickups and restores the score. The builder places the portal display, updates the race, spawns and resumes. [takeRing](../src/progression/collectibles.js) updates counts, reveals the next destination and saves Playground pickups. Level rings reset per attempt.

**Save compatibility.** Amber Gate owns 14 coins, `0:0` through `0:13`, within the Rift's 300. Rift and Isles IDs use area index and placement order within that area. Highland uses coordinates rounded to two decimals. If an ID changes, raise `SAVE_VERSION` in [save.js](../src/core/save.js), which starts a new game on the next load. Don't add migrations. Keep the `rings`, `coins` and `slices` fields under `skybound-highland-outfits-v1`. Check read, write, restore and reset together.

For another destination, review wardrobe groups, currency selection, outfit offsets and the existing level rewards option at index 3. Check [rewards](../src/progression/rewards.js), [outfits](../src/cosmetics/outfits.js), [gear patterns](../src/cosmetics/flight-gear.js), [wardrobe styles](../styles/wardrobe.css), puzzle keys, power unlocks and reset. Keep timed course inventory independent of world unlocks.

**Check the route.** With [Vite running](#running-checks), run these from the root.

```sh
npm run test:views
node tests/worlds/rift.mjs
node tests/worlds/rift-traversal.mjs
```

Expect 300, 300 and 500 unique collectibles, travel and reset assertions, and 359 passes with an empty failure list. Inspect PNG warnings in `test-artifacts/views/`. The direct view test compares spawn, camera and ordered collectible data. The [full check](#full-check) also compares pixels. In play, check the portal and labels on M, cross the changed route at speed and press R to check recovery.

## Change a course

Wall Garden is third in Footwork but has **ID 14**. Keep that ID in [campaign.js](../src/levels/campaign.js), where `levelKey` selects the saved time. `levelSets` in [progression.json](../src/worlds/progression.json) controls the sets and display order. To move the first wall, follow `course(14)` to `lesson(false)` and `wallLane` in [levels/layout.js](../src/levels/layout.js). The first transfer is step 4. Scope the edit to the ground lesson because First Flight shares this generator. Preserve route order, the checkpoint at 8 and finish at 16.

[Markers](../src/levels/markers.js) draw gates. [Gates](../src/levels/gates.js) decide when they count. Check [lessons](../src/levels/lessons.js) if the technique changes. For a Master Trial, follow the earlier branch into [trials.js](../src/levels/trials.js).

With Vite running, run `node tests/gameplay/course-test.mjs 14`. A line beginning `OK 14 16 1` means the runner won on the 16-step route with one checkpoint. The last value is rounded seconds. Run `node tests/progression/onboarding-test.mjs` for training, locks, saved progress and tours. Check the exit status of both commands. A scene loading successfully says nothing about reaching its finish.

## Change a jump

For the timing of a chained ground jump, follow the buffered input to `groundJump` in [jumps.js](../src/player/jumps.js). The current rule requires speed above 6.6 m/s and alignment above 0.65. Contact must be shorter than 180 ms, or 320 ms above 11 m/s. Jumping again after less than `chainAirTime` in the air ends the chain, so quick hops up a hill earn no Flow. Change these times in [mechanics.js](../src/core/mechanics.js) and the other conditions in `groundJump`. Check the separate chain reset in [locomotion.js](../src/player/locomotion.js) and contact reset on [landing](../src/player/landing.js). Preserve vault priority and the distinction between a chain and a banked Playground reward.

With Vite running, use `node tests/gameplay/physics.mjs`. It prints measurements on success and throws on a failed assertion such as `momentum chain`. Add boundary cases there when tuning the rule. Then [compare movement](#compare-movement). A course test can correct its steering mid-run.

## Developer tools

Run `npm run dev:tools` and press **`` ` ``** to open the tools, and again to go back. You can also pause and choose **Dev Tools**. Search finds any setting, preset, place or level. The block at the end of [main.js](../src/main.js) loads them in that mode only. Studio adds them to its playtests. `npm run dev` and builds contain none of it. The tools only know worlds that are in the game, so test a draft in Studio.

- **Instant:** warps, sliders, cheats, gear, badge levels and the HUD. Sliders last until you reset them or close the browser tab.
- **Needs Apply:** collectibles, jigsaws, levels, lessons and cosmetics. Apply writes the save, refreshes the page and puts you back where you were. Presets and raw saves do this in one click.
- **Your save is safe:** it is copied, with your latest progress, before the first warp, slider or save change. After that you're on a test save, even across refreshes, for as long as any setting is changed. **Restore My Save** brings the real one back exactly. **Keep This Save** makes the test save the real one.

These keys work while you play:

| Key | What it does |
| --- | --- |
| `` ` `` | Open or close the tools |
| `C` | Compare your settings with the normal game |
| `B` | Show or hide collision boxes, edge jump zones or whichever shapes you last had on |
| `V` | Next view, such as first person |
| `F` | Free camera. `G` moves the runner there |
| `H` | Hide the HUD |
| `P` | Save a picture |

**Copy Changes** lists your settings and the `mechanics.js` numbers behind them.

Saves belong to one address, so a different port has a separate save.

| To add | Edit |
| --- | --- |
| A slider or cheat | Put the number in [mechanics.js](../src/core/mechanics.js), map it in [switches.js](../src/dev/switches.js) and describe it in [controls.js](../src/dev/controls.js). The tab and search pick it up |
| A preset | [presets.js](../src/dev/presets.js) |
| A kind of warp | [warp.js](../src/dev/warp.js) |
| A save edit | [save.js](../src/dev/save.js) |
| A shape or a view | [shapes.js](../src/dev/shapes.js) or [camera.js](../src/dev/camera.js) |

**From the console:** `skyboundDev` does what the menu does, with the same save backup. It suits agents, because `state()` answers most questions without a screenshot. Wait for `body[data-dev-tools=ready]` first, and again after anything that refreshes.

| Call | What it does |
| --- | --- |
| `state()` | Place, speed, contact, flight, powers, race and changed settings |
| `presets`, `loadPreset('before-bonus-slot')` | List presets, or load one and refresh |
| `warp.toLandmark(0, 'Pine Ridge')`, `warp.toCoords(x, NaN, z)` | Go to a landmark, or the nearest safe ground |
| `warp.toWorld(1)`, `warp.toLevel(14)`, `warp.toCheckpoint(1)` | Go to a world, level or checkpoint |
| `settings()`, `switches.set('gravityScale', 2)`, `switches.reset()` | List, change or reset settings |
| `shapes.set({ solid: true, edge: true })` | Show shapes. Also `pickup` and `gate` |
| `save.setCount(0, 199)`, then `apply()` | Edit the save, then write it and refresh |
| `restore()` | Bring the real save back and refresh |

Worlds are 0 to 2 and levels use their saved IDs. For tests that must be exact, use the [browser probes](../tests/helpers/browser.mjs) instead.

Check changes with `npm run test:dev-tools`, which takes about a minute and starts its own servers.

## World edits

[Skybound Studio](../README.md#skybound-studio) can change original pieces in the real game. **Project → Send edits to game** writes the open world's file in [edits](../src/worlds/edits/). The whole file is replaced each time. Commit it to keep the change, or set `edits` to `[]` to undo everything.

```json
{
  "edits": [
    { "type": "crate platform", "name": "Crate", "at": [143.4, 20, -73.65], "to": [146, 20, -73.65] },
    { "type": "plant 2", "name": "Green oak", "at": [24.739, 6.289, 119.078], "removed": true }
  ]
}
```

| Field | Meaning |
| --- | --- |
| `type`, `at` | Which piece: its type and the middle of its original base, within 2 cm. Pickups use their own position |
| `to` | Where it goes |
| `scale`, `turn` | Optional size multipliers, and pitch, yaw and roll in degrees |
| `removed` | Takes the piece out |
| `essential`, `fullCharge`, `needsBadge` | A power's switches, when they differ from the original |
| `item` | What a gear crate gives: `glider` or `wingsuit` |
| `added` | A new gear crate, with `to` and `item` instead of `at` |
| `name` | For readers. The game ignores it |

[edits.js](../src/worlds/shared/edits.js) applies the file after the world is built, so collectibles keep their positions, order and IDs. An edit without exactly one match is skipped and listed in the browser console, which can happen after a world generator changes. An empty file does nothing.

- **Not sent:** collectibles, puzzle pieces, start and portal platforms, hidden markings, and originals swapped for a Studio platform. Studio lists each one. New pieces other than gear crates, terrain, water, paths and areas also stay in Studio.
- **Collectibles stay put:** moving or removing a platform leaves its collectibles where they were.
- **Drafts come first:** Studio opens the game's edits only when that world has no saved draft.

`node tests/worlds/world-edits.mjs` checks this from Studio to the game. It is part of `npm test`.

### Level edits

Saving an original level in Studio writes `src/levels/edits/<level>.json`, named by its saved ID. Delete the file to go back to the original. `edits` works as above, and can change any piece. `hideMarks` hides a platform's markings. Everything else uses the world file's own lists, such as `platforms`, `collectibles`, `terrain`, `bounds`, `start` and `sky`. `copies` holds copies of original pieces, which share the triangles in `models`.

[edits.js](../src/levels/edits.js) reads the files and [the same builder as world files](../src/worlds/format/world.js) adds what's in them. Gates follow their pieces through `steer()` in [pieces.js](../src/worlds/shared/pieces.js). Removed gates stay in `route`, marked `gone`, because steps are looked up by their order. `node tests/studio-level-edits.mjs` checks this from Studio to the game.

## Running checks

[AGENTS.md](../AGENTS.md#check) says which checks to run. This section covers how.

Install Chromium once with `npm run test:install`. Start `npm run dev -- --port 3000 --strictPort` in a second terminal, then run the tests from the repository root. For another port, start Vite on it and set `SKYBOUND_PORT` for the tests. On macOS tests keep Chromium's GPU work in its main process, because it stalls otherwise. Set `SKYBOUND_IN_PROCESS_GPU=0` to turn that off. Tests use `SKYBOUND_CHROMIUM` if set, then `/usr/bin/chromium`, then the local install.

`npm run check` needs no server. `npm run test:bundle` builds first, because the bundle tests read `dist/index.html`.

| Suite | Rough time |
| --- | ---: |
| `npm test`, which includes the Isles suite | 4.5 min |
| `npm run test:isles` | 2 min |
| `npm run test:campaign` | 1.5 min |
| `npm run test:refinements`, `npm run test:chains`, `npm run test:views` | Under 15s each |

You can run any script under `tests/` on its own, such as `node tests/gameplay/physics.mjs`. For visual changes look at desktop and touch layouts in portrait and landscape. For gameplay changes play the affected route and check respawns.

Each suite stops at the first failure and names it. After 30 minutes it stops everything it started and fails. Set `SKYBOUND_TEST_MINUTES` to change that. The suite lists are in [suites.mjs](../tests/suites.mjs). Scripts in `tests/tools/` save screenshots of fixed scenes for a closer look and are not part of any suite.

### Compare movement

Replay runs fixed inputs and compares every tick, plus three images, with the published `main` branch. It takes under a minute, starts its own servers and needs no preparation.

```sh
npm run verify:full -- --only replay
```

Differences are listed and don't fail. If you didn't mean to change movement, add `--same`, find the first tick that differs and trace it back through the jump buffer and ground contact. Use `--only fabrics` the same way for flight gear textures.

### Full check

Run this once before pushing game changes. It takes about 9 minutes and starts its own servers. Keep other browser tests idle and don't edit files while it runs.

```sh
npm run verify:full
```

| Part | Result |
| --- | --- |
| Every suite and the offline build | Must pass. It carries on after a failure and lists them all at the end |
| Movement, images, draw calls and counts, compared with `main` | Listed. Read them and check that you meant each one |
| Frame times, compared with `main` | Fails on a clear slowdown that shows up twice |
| Test lines changed or removed | Listed for the reviewer |

- `--same` makes any difference from `main` fail. Use it when the game shouldn't change.
- `--only replay,outfits` runs just those checks. An unknown name prints the full list.
- `--base COMMIT` compares with another version. Both versions run your current tests. If a comparison can't run on the old one, it says "not compared".
- `npm run verify:report` shows the latest result again and says if files have changed since.

`PASSED, REVIEW 3 DIFFERENCES` is a pass, but something differs from `main` or couldn't be compared. Say in the PR whether each difference was intended. Changed test lines don't count towards it.

Inconclusive is not a pass. It means frame times varied too much to judge, so close heavy apps and run `npm run verify:full -- --only frames`. Don't loosen its limits.

If you change `tests/verify/`, run `node tests/verify/controls.mjs`. It plants faults and harmless test edits in a throwaway copy, and fails unless each gets the right result.
