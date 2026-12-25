# Skybound

You need Node.js 24+, or 22.13+ on the 22.x line, and a WebGL 2 browser.

- **Play:** run `npm ci`, then `npm run build`, and open `dist/index.html`. The single file works offline.
- **Develop:** run `npm ci`, then `npm run dev -- --port 3000 --strictPort`.
- **Edit worlds:** run `npm run studio` after installing dependencies. Open [Skybound Studio](http://localhost:41873) in a desktop browser. This local prototype is separate from the shipped game.

### Skybound Studio

Click the scene name or press Ctrl/Cmd+K. Search the three worlds and 28 levels by name, campaign set or technique. Filter saved drafts, star favourites for the tab or use the arrows to step through scenes in campaign order. Save & switch keeps the current draft; Discard leaves the last saved version intact. Tab toggles the panels.

To build a test route, open Meadow Run, choose **Level → Create six decks**, then **Play here**. At the top of the screen, use **Retry** for the latest Studio checkpoint or **Edit** (Esc) to return. The orange line shows your last attempt.

- **Create:** in the scene library click **New scene** and choose World or Level. Worlds have Regular or Checkpoint rules. Pick Highland, Desert or Tropical styling and either flat Blank ground or a Starter layout. Starter geometry and rules come from a campaign scene, with the environment controlling colours and atmosphere. Each scene has a separate local draft. Blank worlds count placed collectibles towards 300 or 500 in playtests; they don't create permanent campaign unlocks.
- **Asset library:** Kit contains editable assets. In scene shows the current generator's static geometry and vegetation, grouped into variants. Select All copies to browse individual instances. Save to kit adds a variant to Saved for reuse in scenes of the same type. Saving the same name replaces that preset. Copies contain geometry and colour, not scripted behaviours, puzzle logic or a new reward ID. Use the original gameplay pickups from Kit instead. Change wood, foliage, windows, roofs, lamp glow or decorative rails in the inspector where supported.
- **Platforms:** place a Platform and open Platform design to change the shape, finish, guides, marking colour, arrow count, angle and position. Linked course markings move with native platforms; toggle Attached markings where available. Rebuild as platform hides the original and creates an editable replacement. This doesn't recreate scripted gates or takeoff rules. Round, untilted platforms with equal width and depth have circular collision. Other shapes use the enclosing box.
- **Points of interest:** in World, enter a name, radius and colour, choose Place area and click the centre. Move or resize an area to recolour collectibles automatically. Where areas overlap, the newest wins. Campaign reward ownership is unchanged.
- **Navigate:** Level keeps WASD or arrows horizontal. Fly follows camera pitch; right-drag to look around. Select an object and choose Orbit to pivot around it, or press F to frame it. Alt-drag orbits while sculpting. Outside Fly, right-drag pans. Scroll to zoom. Use Q/E or Page Down/Up for height, hold Shift for speed and adjust the slider on the camera bar. View has render quality and movement pad controls. Scene stores camera bookmarks.
- **Edit original assets:** hover to highlight and click to select, or search under Scene → Original assets. Use the inspector or gizmo to move, resize or turn an asset. Delete hides it; Restore original clears its override. Original surfaces, plants and pickups keep their source identity. An original with Solid platform checked has a linked collider. Some landmarks are assembled from separate pieces. Their decorative parts, scripted paths, nearby collectibles and independent collision volumes do not automatically follow an edit.
- **World rules:** Highland Park and Saffron Rift are Standard worlds (300 collectibles, 640 m across). Solara Isles is a Checkpoint world (500, 960 m across). The World tab shows the actual reward tiers. Change the collectible shape, tint and scale here to update the world and palette. Original keeps the area's own model and colours. Pick Collectible in Assets, choose an existing one and click its destination. Deleting frees that same slot for placement; refill it before testing. IDs and reward ownership stay unchanged.
- **Timed levels:** place extra gold collectibles freely. Their count resets for a new run and does not buy world rewards. Studio courses use the game's Jump, Dash and Run models. Worlds and levels have separate drafts and soundtracks.
- **Place:** choose an asset and click a surface. Shift-click to repeat. Increase Scatter count to place a cluster. Ctrl/Cmd+D duplicates a placed asset, Delete removes it, Ctrl/Cmd+Z undoes and Shift+Ctrl/Cmd+Z redoes.
- **Transform:** select an object, then Move (G), Rotate (R), Scale (T) or Extrude (X). Drag a rotation ring for pitch, yaw or roll. Angle snapping is optional. Extrude pulls a side of the object's local bounding box and keeps the opposite side fixed; it does not create new mesh topology. The runner uses upright colliders, so a rotated platform's enclosing box is not a walkable incline. Inspect it in View → Show colliders.
- **Test:** select a solid deck to spawn on top, or aim the centre of the view at a surface. F5 or Play here starts a test. World also provides a start power and level-start spawn. Select one deck, choose Measure to next selection, then select the other to compare ideal walk, sprint and edge-jump arcs. These ignore obstacles, assistance and actual takeoff timing.
- **Sculpt:** open Terrain → Sculpt. Terrain only hides obstructing props. Hold or drag to repeat; Ctrl/Cmd+Z removes a whole stroke. The coloured mask previews the footprint. Use [ and ] to resize. Raise, Lower, Smooth, Flatten, Plateau and Restore edit ground height. Flatten and Plateau sample the first height of each stroke. Dig and Grow use a 3D sphere instead: aim into a bank or underneath a ledge to cut or extend it. Alt-drag to orbit. The 3D patches use the terrain grid and a one-metre vertical sampling interval, so fine edges and collision are approximate. Restore affects heights, not 3D stamps.
- **Water and lava:** Terrain → Liquids → Carve and fill creates a pool on dry land with one click. Use the radius and depth sliders and Resize to adjust an excavated pool, or Move pool and click a new centre. Drain leaves the hollow. To use a depression made with Lower, choose Fill existing hollow instead. Connected ground triangles fill to the requested height or the spill point. Switch materials and raise or lower the waterline from the pool list. These are static height-field fills, not cave flooding or a fluid simulation. Open edges and fills beyond 18,000 grid samples count as spilling.
- **Paths:** choose Terrain → Paths, select a width and surface, then drag to draw. Pick an existing line or choose one from the list. Drag a section to reshape it. This edits the painted path network, not street blocks drawn as rectangles, meshes, navigation or race routes.
- **Music:** choose a browser-decodable audio file up to 32 MiB. Preview shows elapsed time. Loop repeats on the decoded audio clock; disable Trim silent edges for intentional silence. Browser media playback is a fallback when decoding fails and may not loop seamlessly. Audio stays local and is embedded in exports. Do not commit exports containing private or unlicensed music.
- **Save:** Save or Ctrl/Cmd+S stores one draft per level in IndexedDB for this browser and origin. Export a JSON backup before clearing site data or changing browser or port. Import on the matching level, then Save. Playtest progress uses tab storage instead of the normal game profile.

The editor saves overrides, not rewritten world generators. Original scenery IDs depend on generation order, so keep an export and recheck placement if the generator changes. Limits per draft: 1,500 objects, 4,000 height stamps, 800 volumetric stamps, 500 paths, 100 areas and 100 basin seeds. Custom scene exports include the template. Importing one from another scene creates an independent copy. Exported projects do not change the production build.

Run `npm run test:studio` after browser setup for an isolated edit/save/play check, and `node tests/studio-authoring.mjs` for templates, paths, native variants, POIs, platform editing and held strokes. Run `node tests/studio-geometry.mjs` for brush geometry, spill and extrusion checks. Run `node tests/studio-performance.mjs` for the median CPU time of 50 picks and 12 m height stamps on synthetic heights using both actual grid layouts. This excludes GPU work, 3D remeshing, rendering and stroke-end liquid rebuilding.

### Development

`npm run fix` applies lint fixes and formats the game JavaScript. `npm run lint` and `npm run format:check` check without writing.

Browser tests need Chromium. After `npm ci`, run `npm run test:install` once per machine and after upgrading Playwright. It installs into this checkout's ignored `.playwright/` directory.

See the [developer guide](documentation/DEVELOPMENT.md) for the code map and tests, and [AGENTS.md](AGENTS.md#check) for which checks to run.

## First run

Start with Meadow Run, Amber Crossing and Wall Garden. Select Continue after Wall Garden to enter Highland Park. The two short Playground cards explain exploration and how to change modes. The wardrobe, Progress and mode buttons appear after the second card. Return to Levels whenever you want to take the Footwork skill check, Frostline Pass.

Each world gets a short tour on the first visit. When control returns in Saffron Rift or Solara Isles, select the outfit card to view or equip the new starter look. The game remembers completed tours and training progress in this browser. Players with existing records or collectibles keep their progress and rewards.

## Controls

- Move with WASD or the arrow keys. Drag to look, or turn with Z and X. Press M for the map.
- With Auto-run off, double-tap W or Up within 270 ms and keep holding the second press to sprint. Release to slow down. At the open-world boundary your runner automatically turns inland.
- Space jumps. Tap either Shift key to fire the stored power instantly, or hold Shift to charge and release to fire. E toggles the wingsuit and Q toggles the glider.
- On touch screens, use the stick to move and swipe to look. Tap Sprint to toggle it. In portrait orientation, speed and altitude sit at the top left. The powers appear vertically along the right edge, with storage and the charge bar above Jump. Landscape screens show the choices in a horizontal row. The jump arrow always jumps. Tap or hold the coloured power button beside it to use the top power in your stack. Wingsuit and Glider appear when available.
- R respawns you at your last checkpoint. Escape pauses the game. Choose Playground or Levels in Pause. Tap the shirt beside the collectible count to change outfits.
- Switch on **Auto-run** in Pause to move forward automatically. Press W once to sprint and again to return to normal speed. Hold S, Down or pull the stick back to stop, including when using a portal. The setting is saved locally. Flight keeps manual controls.

## Flow powers

Each world has a hidden jigsaw. Press J or tap the puzzle counter to see your pieces. A new player starts without stored powers. In timed levels, collect powers directly from the course. You have full use of each pickup regardless of your puzzle progress. The advanced trials show two or three slots according to the longest sequence in that course. You can still chain Flow and see your combo in timed levels. The meter and Flow Charges only appear in the open world.

Solve puzzles in any order. Each picture grants its own power. The first completed puzzle also unlocks **Flow and one power slot**. The second adds its power only. The third adds another slot. Collecting 450 slices in Solara Isles independently adds one slot, for a maximum of three.

Select the collectible counter in the open world to see your progress toward the next reward. The wardrobe shows locked outfits as grey silhouettes.

| World | Pieces | Power |
| --- | --- | --- |
| Highland Park | 8 blue | Super Jump |
| Saffron Rift | 8 purple | Super Dash |
| Solara Isles | 12 yellow | Super Run |

The puzzle panel gives a clue for a missing piece. Look for the glowing columns above landmarks. Look for Flow Charges shaped like green lightning bolts along the way. The final piece pauses play and snaps into the finished illustration. Press Continue to return to the same spot.

Before you finish the matching puzzle, Highland's blue pickups launch you 13 m immediately, the Rift's purple pads aim and fire a dash across their gap, and yellow pickups start an eight-second run. Each jigsaw has its own save. Flow Charges highlight remaining pieces for ten seconds, even up close.

Once you unlock Flow, the first two jumps of a chain light up yellow bars. Reach ×3 to bank all three points, then earn one per link. While you have one power, a full 12-point meter automatically banks that power as soon as you have room. Once you have a choice, the meter stays full until you press **1** for Jump, **2** for Dash or **3** for Run, or tap an unlocked power. The newest charge fires first. Adding a power to a full stack replaces the oldest one.

Tap Shift or the coloured power button beside Jump to use a stored move. Hold to charge a jump for **1.25 seconds** or a dash for **0.75 seconds**. Release early for a shorter move, or hold at full charge to aim. Press Space or tap Jump during the charge to cancel and keep your power. Outside a charge, Space always jumps.

- **Blue Super Jump** adds 4.42 m on a quick release or up to 35 m at full charge. The view stays centred. Press Q on ascent to open the glider at the apex, or on descent for an immediate opening. Either way, you need more than 10 m of clearance when the glider opens. Collect rings within 4 m horizontally as you rise. Normal hard landing rules still apply.
- **Purple Super Dash** covers 8–30 m. Holding the charge stops a fall or lets your jump finish rising, then lifts you up to another 2.17 m. Aim by dragging or using Z and X. The dotted line leads to your purple ghost at the predicted endpoint. Rings along the way count up to 4 m above or below you. Fall distance starts over where you fire, so a low dash can save a long fall.
- **Yellow Super Run** has 20 seconds of charge on flat ground outside Tidal Lift. Its bar turns orange as the slope burns through charge faster. Descents save up to 20% of the usual drain. Stay grounded to hold a steep downhill line or climb a slope. A sheer wall blocks a head-on run. Enter a half-pipe from the water to follow the curve. Ride off a vertical lip for a boosted launch, then keep holding forward or release the controls to catch the ramp on the way down.
- **Super wall kick** works during Super Run. Press Space or tap Jump while climbing a steep face, on the upper part of a ramp or at a high wall. The kick turns you away from the surface and launches you about 14 m upward. Land before kicking again.

Rings, coins and orange slices collect within 2.25 m horizontally. For the first 0.36 seconds after landing, the radius grows to 2.85 m. A separate vertical check keeps collectibles on distant floors out of reach.

## Movement

Steer in the air to curve your trajectory. Pressing back brakes gradually. Line up tight turns on the ground before takeoff. Running and swimming both start at 9 m/s. Sprinting takes you from 11 m/s to 15 m/s in about 1.7 seconds. Sprint has no cooldown or stamina limit. Faster jumps travel farther with a lower arc.

Once Flow is unlocked, each Flow Charge also adds six points, up to the twelve-point cap. A single green pulse confirms collection. Your running speed stays the same.

Jump again within 180 ms of landing to chain jumps. Above 11 m/s the window extends to 320 ms. A small popup changes colour with each link. Jump near the edge of a platform or a downhill lip for extra height and distance. Grounded movement steps over rises up to 0.8 m. Keep pushing toward a ledge at head height to vault automatically. A reachable ledge takes priority over a wall kick, even if you press Space. Sprint and jump alongside a tall wall to run for up to 1.3 seconds. Follow the mint markings and keep pressing forward to follow an inside bend. Press jump near the wall to launch away once per flight.

## The world portal

Collect **200 Highland Park rings** to activate the metal disc in the clearing west of Basecamp. Press M to locate it. When you’re nearby and facing the locked pad, the marker shows how many rings you have and how many are left. On your 200th ring the camera cuts to the portal, then restores your position and momentum. Saves that already have at least 200 rings start with the portal open.

Stand still in the glow for **2.5 seconds** to travel. Movement cancels the countdown. Traverse the disc at any speed without opening the menu. Choose a destination or press Escape to stay in your current world. After arriving, step off the pad before using it again. Collect **200 Saffron Rift coins** to fill the cyan outer ring at Amber Gate and open Solara Isles. If you already have enough coins, the destination is available immediately.

## Saffron Rift

Start at Amber Gate on the southwest plateau. The Silk Road practice route begins directly ahead. Follow the trails north to the rooftop bazaar and Palm Reach, or head east along the southern rim to the locks, salt gardens and Copper Mine. A missed jump can become a swim. Look for low docks leading back up from the water. Mint gates mark 16 timed ground routes with separate times in each direction.

At the southwest foot of the **Sunspire**, follow the white coins and arrows around the mesa. The five pairs of green crystals mark checkpoints. Blue pads grant Super Jump for the next cliff, purple pads grant Super Dash for the longer crossings. Locked moves activate automatically on these pads. With the power unlocked, hold Shift at takeoff and release when charged. These pads recharge in two seconds. To try **Sunwake**, sprint off the east side of the observatory, press E once clear of the ledge and steer through five aerial hoops toward Sailport. Open the parachute with Q to land or aim for open water.

At **Starwatch** on the northern rim, start at the south arch. Follow the blue coins clockwise around the tower. Use the four Super Jump pads to reach the observatory at 194 m. Hold each jump to full charge, then steer onto the next terrace. For **Starlight**, follow the red arrows west off the runway, press E and bank through seven hoops towards Palm Reach. Your time starts at the first hoop and ends at the mint hoop. Use Q to land or splash down in the lagoon.

### Rift wardrobe

Open Outfits with O and switch collections using the world selector. All worlds and levels share your equipped outfit and flight gear. Each world keeps its own collection count.

| Unlock | Saffron Rift outfit |
| --- | --- |
| First arrival in Saffron Rift, after the tour | Dune Scout |
| 30 coins | Hibiscus |
| 80 coins | Blue Lotus |
| 150 coins | Scarab |
| 300 coins | Eclipse |

Finish a coin colour to unlock the matching wingsuit and glider. The 14 destinations each have an illustrated set. The yellow Caravan trails coins unlock a fifteenth. Collecting everything across all three worlds gives you 53 flight sets in addition to Match outfit.

## Solara Isles

Start at the southeast portal in **Cala Verde**. The playable region is 960 m across, compared with 640 m in each earlier world. Press M to plan a crossing. The mint gates beside the fruit stands start Citrus Sprint. Head north past Mango Grove to run the roofs of Mosaic Port or turn west along the pontoons towards Sail Loft. The 35 sea lanes include sprint lines, coral outcrops, gaps for Super Dash and timed races. Purple stripes mark dash pickups. Aim the ghost at the other striped landing before releasing.

Look for the tall tree in Sky Garden, the lighthouse at Gale Point and the golden tower of Sun Temple. Follow their spiralling routes, using the blue pads to clear the big climbs. At the top of the lighthouse, sprint east along the arrows for **Tailwind**. Press E when clear of the ledge and bank through the five hoops. The last hoop is mint. Use Q with room for the glider to open or land in open water.

On the northwest island, take **Bairro Beat** across the brightly painted rooftops of Vila Sol. At the top of town, take the trail around **Mt Brasa** for 60 slices or follow the ravine into **Ember Vault** to collect 24 more on the inner walls. Pairs of mint crystals mark stations. Alternate blue launches with purple dash crossings. Approach the mint walls at an angle and jump away near the far end. Touching lava burns the runner and returns you to a checkpoint. Both climbs lead to the rim. Sprint off the east ledge for the seven hoops of **Firebird**.

### Super Run and the ocean routes

Look for 12 golden pieces near the island climbs. Their beacons stay visible through mist and soften to a glow at 50 m. The completed beach picture unlocks Super Run. The puzzle is separate from the 500 slices.

Before solving the puzzle, yellow pickups start an eight-second run. Afterward, each pickup stores a full 20-second Super Run, including those collected while running. Tap Shift or the yellow ≋ button to start from the water or refresh an active run. Super Run carries you at 22.5 m/s on flat ground. Turn the camera or steer with the usual movement controls, allowing extra room to bank. Space and the jump arrow still jump. When the timer runs out, deep water brings you back to swimming.

Race **Sunbreak** along the southern coast for 12 slices or **Outer Reef** down the west coast. Enter either end, follow the floating flags and collect the yellow pickups. After unlocking Super Run, activate a stored charge as you enter the course. Ride both Sunbreak ramps to collect the last two slices. A centred launch on the north ramp of Outer Reef reaches a puzzle piece high over the water. The two directions have separate best times.

Vila Sol rises from the waterfront towards the clock tower. Look for the purple launch strips on either side of the fountain square. At Sun Temple, cross from the last gallery onto the upper steps to reach the stone ring.

### Island wardrobe

The 22 locations have 442 orange slices between them. The sea lanes hold the remaining 58. Collect a complete colour to unlock a matching wingsuit and glider. There are 23 sets including the yellow Sea lanes set. The pink outer portal ring fills at 350 slices, ready for a future destination.

| Unlock | Solara Isles reward |
| --- | --- |
| First arrival in Solara Isles, after the tour | Island Skipper |
| 50 slices | Guava |
| 100 slices | Marlin |
| 150 slices | Reef Diver |
| 200 slices | Manta |
| 250 slices | Lionfish |
| 300 slices | Firebird |
| 400 slices | Storm Macaw |
| 450 slices | Extra power slot |
| 500 slices | Sol Invictus |

## Navigation and High Peak

The local map follows you. Nearby uncollected rings use their location's colour. The full map shows collected and total counts at 14 named locations. Yellow connecting-path rings count toward Trails. The top counter includes every location. World rings stay collected across respawns, mode changes and reloads in this browser. Level rings reset on each run and do not count toward outfits.

The local map covers about 128 m on foot and 249 m in flight. Press M or click the map to see the whole world or level. North stays up.

Take the northwest path from Basecamp to Pine Ridge. Follow the ochre trail and orange posts for about 695 m through five marked stations to the summit at 162 m. Jump onto the split timber crossings, use the isolated rocks to cross gullies and land on the launch pads. R returns you to a checkpoint if you get stuck.

1. Jump out over the drop. Press E once you have more than 10 m of clearance. The wingsuit takes 0.7 seconds to deploy. Press E again to fold it. A low deployment can still end in a crash.
2. Steer with A/D or drag. W dives faster, S brakes. Press Q to open your glider from free fall or the wingsuit with more than 10 m of clearance over land, water or a platform. Allow 0.4 seconds for it to open. Braking starts only when the canopy fills. The canopy stays narrow until the moment it can support a safe landing. The altitude beside the flight prompt is clearance over the surface directly below you.
3. Press Q once more to release a fully opened chute. The gauge above the speed display shows clearance and changes colour below the 16 m fall limit. If the terrain drops away after you release, you can still fall too far. A safe release onto the marked landing zone counts as a parachute landing.
4. Land under the open canopy to pack your gear. An unprotected fall of at least 16 m or contact before the chute opens triggers a ragdoll. You return to safe ground, a nearby High Peak station or your last level checkpoint.

## Playground runs

All 15 Highland Park local runs start at either mint gate. Follow the highlighted point on the minimap. The arrows on the timer show your direction. Forward and reverse best times are saved separately.

## Timed routes

There are 28 courses. Each new technique starts with an illustrated card. Read it before the clock starts, then use **Pause → Review technique** to revisit it. On each course, follow the arrows between gates. You can cut corners or skip intermediate landings for a faster time.

Finish the first five sets in order. Each skill check awards an outfit and opens one independent Master Trial. Finish those five trials to unlock Grandmaster. Frostline Pass awards all four Footwork flight sets together. Each later course unlocks one flight set. The gear shares a shape and pattern within each group, with a different colour for each run. Choose your reward on the finish screen or visit Level rewards in the wardrobe. **Pause → Progress** tracks both modes.

| Set | Courses in order | Outfit |
| --- | --- | --- |
| Footwork | Meadow Run → Amber Crossing → Wall Garden → Frostline Pass | Street Rebel |
| Flight School | Breeze Basin → Blue Plunge → First Flight → Skyway Bend → Cloud Circuit → Cloudfall Canyon | Stardust |
| Super Jump | Glacier Rise → Second Wind → Bell Tower → Updraft Keep | Iron Knight |
| Super Dash | Relay Ridge → Violet Drift → Prism Cut → Razor Ridge | Neon Fox |
| Super Run | Skipping Stones → Breakwater Bend → Tidal Lift → Split Spire | Deep Current |
| Master Trials | Switchback, Jetstream, Crown Ascent, Night Express, Storm Crest → Grandmaster | Void Ronin |

Visit gates in order. Regular gates and checkpoints count during a jump up to 4.75 m above the deck. Aim for the centre of each hoop, with a little leeway at the upper edge. Airborne hoops require an open wingsuit or parachute. Passing through a hoop awards the ring inside it, even on an off-centre line. Turquoise gates save progress. Rings are optional. Best times are stored locally.

Finish by landing on the chequered deck. Flying over it or passing the edge does not stop the clock. On a water finish, splash down inside the chequered ring. Your time locks on contact and you can keep moving through the confetti for 1.6 seconds before results.

Glacier Rise teaches Super Jump and Relay Ridge uses Super Dash. Land on the striped pad to pick up the suggested power. In **Tidal Lift**, walk into the floating yellow Super Run pickup on each deck. Face the flags and tap Shift or the yellow ≋ button to start each crossing. The pickup returns when you respawn. Steer through the slalom, aim up the curved ramp and land on the raised platform. After the third crossing, follow the blue trail up the mountain. Tidal Lift gives you 10.5 seconds of charge per deck on flat ground. Take both yellow refills during the climb. Each restores up to seven seconds, and missing either sends you back to the last checkpoint when you run out. At the fourth checkpoint, collect a fresh charge to cross the lake. Follow the flags around the islands, pass beneath the bridge and jump on the yellow part of the final curved wall to kick back onto the finish. Aim halfway up the band for the three airborne rings. Split Spire starts on the water before combining jumps and dashes.

Start with **Breeze Basin**. Use the glider alone to turn through the broad gates and land on the marked pad. **Blue Plunge** teaches wingsuit turns and ends with a dive into the water. **First Flight** combines the two for a landing on solid ground. Later courses tighten the hoops. Look one turn ahead and bank as you pass each ring.

Skyway Bend and Cloudfall Canyon include multiple flights. Jump toward the target and press E for the suit, then Q for the glider. The guide shows range and drop to the landing zone. Glide with W released for the suggested chute timing. At the last cliff in Cloudfall Canyon, follow the orange chevrons into a seven-hoop descent. Start turning as soon as you pass each hoop. Three mint hoops save your progress in flight. Dive straight into the marked bay at the bottom.

## Master Trial chains

In both modes the filled leftmost icon shows the next power. The charge bar turns mint when the dash ghost reaches a marked landing. The charge bar sits above storage. In the open world, puzzles and slice collecting unlock up to three slots. The most recent pickup goes first. Keep the power from each coloured approach pad until you reach the last stripe. Aim through the matching hoops and use a full charge for each Jump or Dash. You can hold the next charge as you rise. A checkpoint retry resets the pickups for another attempt.

| Course | Slots | Challenges near the finish |
| --- | --- | --- |
| Switchback and Jetstream | — | Footwork and flight only |
| Crown Ascent | 2 | Chain two Super Jumps for the 61 m climb |
| Night Express | 2 | Double Dash, then Jump into Dash |
| Storm Crest | 2 | Jump into Dash, then launch from the water ramp and Dash to the pier |
| Grandmaster | 3 | Double Dash, Jump into Dash, then Jump into two Dashes |

On **Night Express**, aim across diagonal gaps and check the ghost’s feet against the raised platforms before releasing. On the marked high launches in Crown Ascent, Night Express and Grandmaster, charge a Super Jump and open your wingsuit at the apex to line up the first turn.

## Air trials

- **Violet Drift** has four raised dash landings. Hold Shift at the front stripe. Aim with the camera. Release Shift when the purple ghost is over the landing.
- **Second Wind** is designed for midair Super Jumps. Hold Shift as you jump from the blue strip. Charge fully for the last 36 m climb.
- **Cloud Circuit** starts at 245 m. Run off the orange edge, press E, steer with A and D, and fly through seven hoops. Mint hoops save your position and restart you in the air. Press Q and land under canopy on the final target. Opening the chute earlier allows a slower approach. A low approach reduces your descent speed slightly.
- **Razor Ridge** and **Storm Crest** combine airborne boosts, hovering, sprint jumps, mint wall runs and two parachute landings each. Follow the curved line of hoops between launches and landings.

## Outfits

Select Outfits or press O to pause and open the wardrobe. Click any outfit to preview it, then drag the model to rotate it. The left and right arrows work when the preview has focus. Choose Equip outfit to wear your selection in the playground and all levels. Press Escape or O to return.

Of the 300 Highland Park rings, 30 unlock Seafoam and 80 unlock Wildberry. Nightglide unlocks at 150. Collect all 300 for Solar Crown. Rings are never spent. Your browser saves your collection and outfit locally for this copy of Skybound.

## Flight gear

Complete every ring of one colour to unlock a matching wingsuit and glider. Highland Park has 15 sets, one for each named location and one for the yellow Trails rings. Rings collected before this update count too.

Open Outfits with O and select Flight gear to see each collection’s progress. Pick a design, switch between Wingsuit and Glider to inspect both, then select Equip set. The pattern stays on both pieces across outfit changes and levels. Select Match outfit and equip it to restore the colours that came with your current outfit. Flight gear is cosmetic.

## Reset progress

Open Outfits (O) and select Reset progress below either wardrobe tab. Cancel or press Escape to keep your save. Confirming permanently removes this browser’s Skybound ring, coin, slice and puzzle collections, portal access, outfits and flight gear unlocks, level records and local course records in both directions. The screen wipes and you return to the welcome card at Meadow Run in the starter outfit. Training and first-visit tours start over.
