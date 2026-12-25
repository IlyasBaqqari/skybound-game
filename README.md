# Skybound

You need Node.js 24+, or 22.13+ on the 22.x line, and a WebGL 2 browser.

- **Play:** run `npm ci`, then `npm run build`, and open `dist/index.html`. The single file works offline.
- **Develop:** run `npm ci`, then `npm run dev -- --port 3000 --strictPort`.
- **Edit worlds:** run `npm run studio` after installing dependencies. Open [Skybound Studio](http://localhost:41873) in a desktop browser. It runs only on your computer. Edits to original pieces can be [sent to the game](#skybound-studio).
- **Test and tweak:** run `npm ci`, then `npm run dev:tools`. See [developer tools](#developer-tools).

### Skybound Studio

Each tool has one place on the left rail: Assets, Terrain, Water, Paths, Areas, Scene, World or Level, and Music. The bar at the bottom holds Select, Move, Rotate, Scale and Extrude, the camera shortcuts and a View menu. The panel on the right opens when something is selected. Tab hides the panels.

Click the scene name or press Ctrl/Cmd+K to find any of the three worlds or 28 levels. Save and switch keeps the current draft. Discard leaves the last saved version intact.

To build a test route, open Meadow Run, choose **Level → Create six decks**, then **Play here**. **Retry** returns to the latest Studio checkpoint and **Edit** (Esc) returns to the editor. The orange line shows your last attempt.

- **Create:** in the scene library click **New scene** and choose World or Level. Worlds have Regular (300 collectibles) or Checkpoint (500) rules. Pick Highland, Desert or Tropical styling and Blank ground or a Starter layout. Blank worlds count placed collectibles in playtests without creating campaign unlocks.
- **Assets:** pieces are sorted by category, then type, then variant. Library has 41 platform styles and 48 props made by the game's own builders. Its Gameplay category has the original pickups. In scene lists the pieces already in the open scene, and Saved holds pieces you kept with Save to library, separately for worlds and levels. Click a piece, then a surface. Shift-click repeats and Scatter places a cluster. Checkpoint and finish gates work during a playtest. Copies of scene pieces hold geometry and colour, not scripts, puzzles or reward IDs.
- **Platforms:** choose a style, and a paint where the game has one. Boards, bricks and arrows keep their size when you resize or extrude. Add up to 24 arrows. Drag each one on the plan, then set its direction, size, chevrons and colour. Edge markings are separate. Replace with editable platform swaps an original for the matching style, without its scripted rules. Round, level platforms with equal width and depth have circular collision. Other shapes use an upright box.
- **Areas:** open Areas and draw a box, radius or freeform outline from above. Each area is a 3D volume with a name and colour. It colours and counts the collectibles inside it, and appears on the map with its label. Extrude pulls its sides, top or base. Where drawn areas overlap, the newest wins. The three original worlds have areas too. Move, recolour, rename or delete them, and use Restore to bring one back. An original area keeps the collectibles the game assigned to it until you change its shape or position. Reward ownership is unchanged.
- **Map:** the minimap is painted from the edited ground, water, paths, platforms and areas. Click it to travel, or expand it for the full map. Playtests use the same map. Levels have no areas, so their map frames the course.
- **Water and lava:** click dry ground to dig and fill a pool. Fill a hollow uses an existing dip or a tunnel made with Dig. There is one liquid at any point on the map: pools that meet join, and clicking existing water selects it. Set the surface height, change it to lava, move it or drain it from the list. Water runs into connected tunnels, and sealed caves stay dry. A pool that is not held in reports itself as dry. Liquids are still surfaces, not a flow simulation.
- **Terrain:** hold or drag to repeat. Ctrl/Cmd+Z removes a whole stroke. Use [ and ] to resize the brush. Raise, Lower, Smooth, Flatten, Plateau and Restore edit ground height. Dig and Grow use a sphere, so they can cut into a bank or extend a ledge. Their collision samples the ground every metre and is approximate on fine edges. Restore affects heights, not Dig and Grow.
- **Paths:** choose a surface and width, then drag to draw. Pick an existing line and drag a section to reshape it. This edits the painted path network, not meshes or race routes.
- **Original pieces:** hover to highlight and click to select, or search under Scene. Move, resize, turn or delete them. Restore original clears the change. Some landmarks are built from separate parts, so nearby decoration, scripts and collision may not follow.
- **Transform:** Move (G), Rotate (R), Scale (T) or Extrude (X). Extrude pulls one side and keeps the opposite side fixed. Snapping for distance and angle is in View. A tilted platform still collides as an upright box, which View → Colliders shows.
- **Navigate:** drag to orbit or right-drag to pan. View has Level, Fly and Orbit cameras, speed, render quality and a movement pad. In Fly, right-drag looks around. Use WASD or arrows, Q and E for height and Shift for speed. F frames the selection. Alt-drag orbits while a brush is active. Scene stores saved views.
- **World rules:** World shows the collectible count and reward tiers, and sets the collectible shape, tint and scale. In a full world, pick Collectible in Assets, choose an existing one and click its destination. IDs and reward ownership stay unchanged. Collectibles placed in levels reset each run and do not buy rewards.
- **Test:** F5 or Play here starts on the selected platform, or where the view is centred. Measure to next compares walk, sprint and edge-jump arcs between two decks. It ignores obstacles, assistance and takeoff timing.
- **Music:** choose an audio file up to 32 MiB. Turn off Trim silent edges to keep intentional silence. Audio stays local and is embedded in exports, so don't commit exports containing private or unlicensed music.
- **Save:** Ctrl/Cmd+S stores one draft per scene in this browser. Use Project → Export for a JSON backup before clearing site data or changing port. Older drafts are upgraded when opened. Playtest progress is kept apart from the normal game profile.
- **Send edits to game:** in the three original worlds, Project → Send edits to game writes your changes to original pieces to a file for that world. The normal game, developer tools and builds then use it. See [world edits](documentation/DEVELOPMENT.md#world-edits) for what is left out.

The editor saves overrides, not rewritten world generators. In drafts, original piece IDs depend on generation order, so keep an export and recheck placement if a generator changes. Limits per draft: 1,500 objects, 4,000 height stamps, 800 Dig and Grow stamps, 500 paths, 150 areas and 100 pools. Exported projects do not change the game.

After browser setup, run `npm run test:studio` for editing, saving and playing, and `node tests/studio-authoring.mjs` for scenes, areas, arrows, pools and paths. `node tests/studio-geometry.mjs` checks brushes, liquids and extrusion. `node tests/studio-performance.mjs` times 50 picks and height stamps on both grid layouts, without GPU work.

### Developer tools

Jump to any world or level, tune the physics and try things out without risking your save.

1. Run `npm ci` the first time, then `npm run dev:tools`.
2. Open the address it prints.
3. Press the **`` ` ``** key while you play, or pause and choose **Dev Tools**.

- **Presets and warps:** start from a ready-made save, or go straight to a landmark, level or checkpoint.
- **Physics and powers:** change speed, gravity, jumps, flight and Flow. Press **C** to compare with the normal game.
- **Shapes:** press **B** to see collision boxes. Turn on edge jump zones, pickup ranges and level gates in **HUD & Shapes**.
- **Camera:** press **V** to change view or **F** to fly the camera around.
- **Your save:** it's backed up before your first change. Choose **Restore My Save** to get it back.
- **Started fresh?** Each address has its own save. To use the one from `npm run dev` above, stop that server and run `npm run dev:tools -- --port 3000 --strictPort`.

`npm run dev` and builds don't include these tools. The [developer guide](documentation/DEVELOPMENT.md#developer-tools) lists every shortcut.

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
