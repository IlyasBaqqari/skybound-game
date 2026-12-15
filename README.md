# Skybound

Open dist/index.html in a WebGL 2 browser. For development, use Node.js 22.12 or later, run `npm ci`, then `npm run dev -- --port 3000`. Run `npm run build` to create the standalone game. With the development server running and Chromium at /usr/bin/chromium, run `npm test` for movement, flight, world travel, collectibles, equipment and level checks. After building, run `npm run test:bundle` with the same server running to verify an older save in the standalone game.

## Controls

- Move with WASD or the arrow keys. Drag to look, or turn with Z and X. Press M for the map.
- Double-tap W or Up within 270 ms and keep holding the second press to sprint. Release to slow down. At the open-world boundary your runner automatically turns inland.
- Space jumps. Tap either Shift key to fire the stored power instantly, or hold Shift to charge and release to fire. E toggles the wingsuit and Q toggles the glider.
- On touch screens, use the stick to move and swipe to look. Tap Sprint to toggle it. The jump arrow always jumps. Tap or hold the coloured power button beside it to use the top power in your stack. Wingsuit and Glider appear when available.
- R respawns you at your last checkpoint. Escape pauses the game.

## Flow powers

The first two links of a chain light up yellow bars. Break the chain and the yellow bars disappear. At ×3, all three turn green and add three points to your bank. Each further link adds one. The 12-point meter stays full until you decide to spend it. Press **1** for Super Jump or **2** for Super Dash, or tap the matching choice. A respawn keeps banked points. Starting another course resets them.

You can carry **three powers** in any combination. Your next move is highlighted on the left. Flow selections and pickups both add to the front of the line. A fourth power replaces the oldest one.

**Tap to jump.** Your jump starts immediately. A tap just before landing queues another normal jump. Rapid taps let you keep chaining Flow while saving all three powers.

**Use a stored power.** Tap Shift or the coloured power button for an instant move. For Super Jump and Super Dash, holding it on the ground or in the air immediately starts the hover, zoom and charge. Release any time up to three seconds for a longer move, or keep holding at maximum charge until ready. Press again after the move to use the next stored power.

- **Blue Super Jump** adds 4.42 m on a quick release or up to 35 m at full charge. The view stays centred. Press Q on ascent to open the glider at the apex, or on descent for an immediate opening. Either way, you need more than 10 m of clearance when the glider opens. Collect rings within 4 m horizontally as you rise. Normal hard landing rules still apply.
- **Purple Super Dash** covers 8–30 m. Holding the charge stops a fall or lets your jump finish rising, then lifts you up to another 2.17 m. Aim by dragging or using Z and X. The dotted line leads to your purple ghost at the predicted endpoint. Rings along the way count up to 4 m above or below you. Fall distance starts over where you fire, so a low dash can save a long fall.
- Find blue pickups at Hollow Keep, Windmill Hill and High Peak, and purple ones near Mirror Lake, Switchyard and Sunset Town. They grant a move without spending points. Grey pickups recharge in 90 seconds of play.

## Movement

Steer in the air to curve your trajectory. Pressing back brakes gradually. Line up tight turns on the ground before takeoff. Running and swimming both start at 9 m/s. Sprinting takes you from 11 m/s to 15 m/s in about 1.7 seconds. Sprint has no cooldown or stamina limit. Faster jumps travel farther with a lower arc.

Green lightning adds six Flow points, up to the twelve-point cap. A single green pulse confirms collection. Your running speed stays the same.

Jump again within 180 ms of landing to chain jumps. Above 11 m/s the window extends to 320 ms. A small popup changes colour with each link. Jump near the edge of a platform or a downhill lip for extra height and distance. Grounded movement steps over rises up to 0.8 m. Keep pushing toward a ledge at head height to vault automatically. A reachable ledge takes priority over a wall kick, even if you press Space. Approach a tall wall at an angle and keep moving along it to run for up to 1.3 seconds. Press jump near the wall to launch away once per flight.

## The world portal

Collect **200 Highland Park rings** to activate the metal disc in the clearing west of Basecamp. Press M to locate it. When you’re nearby and facing the locked pad, the marker shows how many rings you have and how many are left. On your 200th ring the camera cuts to the portal, then restores your position and momentum. Saves that already have at least 200 rings start with the portal open.

Stand still in the glow for **2.5 seconds** to travel. Movement cancels the countdown. Traverse the disc at any speed without opening the menu. Choose a destination or press Escape to stay in your current world. After arriving, step off the pad before using it again. Collect **200 Saffron Rift coins** to fill the cyan outer ring at Amber Gate and open Solara Isles. If you already have enough coins, the destination is available immediately.

## Saffron Rift

Start at Amber Gate on the southwest plateau. The Silk Road practice route begins directly ahead. Follow the trails north to the rooftop bazaar and Palm Reach, or head east along the southern rim to the locks, salt gardens and Copper Mine. A missed jump can become a swim. Look for low docks leading back up from the water. Mint gates mark 16 timed ground routes with separate times in each direction.

At the southwest foot of the **Sunspire**, follow the white coins and arrows around the mesa. The five pairs of green crystals mark checkpoints. Blue pads grant Super Jump for the next cliff, purple pads grant Super Dash for the longer crossings. Hold Shift at takeoff and release when charged. These pads recharge in two seconds. To try **Sunwake**, sprint off the east side of the observatory, press E once clear of the ledge and steer through five aerial hoops toward Sailport. Open the parachute with Q to land or aim for open water.

At **Starwatch** on the northern rim, start at the south arch. Follow the blue coins clockwise around the tower. Use the four Super Jump pads to reach the observatory at 194 m. Hold each jump to full charge, then steer onto the next terrace. For **Starlight**, follow the red arrows west off the runway, press E and bank through seven hoops towards Palm Reach. Your time starts at the first hoop and ends at the mint hoop. Use Q to land or splash down in the lagoon.

### Rift wardrobe

Open Outfits with O and switch collections using the world selector. All worlds and levels share your equipped outfit and flight gear. Each world keeps its own collection count.

| Unlock | Saffron Rift outfit |
| --- | --- |
| Portal opens at 200 Highland rings | Dune Scout |
| 30 coins | Hibiscus |
| 80 coins | Blue Lotus |
| 150 coins | Scarab |
| 300 coins | Eclipse |

Finish a coin colour to unlock the matching wingsuit and glider. The 14 destinations each have an illustrated set. The yellow Caravan trails coins unlock a fifteenth. Collecting everything across all three worlds gives you 52 flight patterns in addition to Match outfit.

## Solara Isles

Start at the southeast portal in **Cala Verde**. The playable region is 960 m across, compared with 640 m in each earlier world. Press M to plan a crossing. The mint gates beside the fruit stands start Citrus Sprint. Head north past Mango Grove to run the roofs of Mosaic Port or turn west along the pontoons towards Sail Loft. The 35 sea lanes include sprint lines, coral outcrops, gaps for Super Dash and timed races. Purple stripes mark dash pickups. Aim the ghost at the other striped landing before releasing.

Look for the tall tree in Sky Garden, the lighthouse at Gale Point and the golden tower of Sun Temple. Follow their spiralling routes, using the blue pads to clear the big climbs. At the top of the lighthouse, sprint east along the arrows for **Tailwind**. Press E when clear of the ledge and bank through the five hoops. The last hoop is mint. Use Q with room for the glider to open or land in open water.

On the northwest island, take **Bairro Beat** across the brightly painted rooftops of Vila Sol. At the top of town, take the trail around **Mt Brasa** for 60 slices or follow the ravine into **Ember Vault** to collect 24 more on the inner walls. Pairs of mint crystals mark stations. Use a full Super Jump at each blue pad, then steer onto the next ledge. Touching lava burns the runner and returns you to a checkpoint. Both climbs lead to the rim. Sprint off the east ledge for the seven hoops of **Firebird**.

### Tide puzzle and Wave Run

Find 12 golden jigsaw pieces around Solara. From 100 metres away their pale beams mark the area. Within 50 metres, look for a floating, glowing piece. Each find reveals part of a beach illustration. Press J or tap the puzzle count to see it. Pieces stay collected between visits. This puzzle is separate from the 500 orange slices.

Yellow shoe pickups beside the sea crossings immediately start an eight-second Wave Run. You can use them before finishing the puzzle. They return after 38 seconds of play. Completing the puzzle unlocks **3** at full Flow in every world. Press 3 or select Wave Run to store it, then tap Shift or the yellow ≈ button to start a 20-second run. You can start from the water.

Wave Run carries you at 22.5 m/s. Turn the camera or steer with the usual movement controls, allowing extra room to bank. Space and the jump arrow still jump. When the timer runs out, deep water brings you back to swimming. You can walk across shallows less than 0.93 m deep.

Vila Sol rises from the waterfront towards the clock tower. Look for the purple launch strips on either side of the fountain square. At Sun Temple, cross from the last gallery onto the upper steps to reach the stone ring.

### Island wardrobe

The 21 locations have 430 orange slices between them. Look for two more on each sea lane. Collect a complete colour to unlock a matching wingsuit and glider. There are 22 sets including the yellow Sea lanes set. The pink outer portal ring fills at 350 slices, ready for a future destination.

| Unlock | Solara Isles outfit |
| --- | --- |
| 200 Saffron Rift coins | Island Skipper |
| 50 slices | Guava |
| 100 slices | Marlin |
| 150 slices | Reef Diver |
| 200 slices | Manta |
| 250 slices | Lionfish |
| 300 slices | Firebird |
| 400 slices | Storm Macaw |
| 500 slices | Sol Invictus |

## Navigation and High Peak

The local map follows you. Nearby uncollected rings use their location's colour. The full map shows collected and total counts at 14 named locations. Yellow connecting-path rings count toward Trails. The top counter includes every location. World rings stay collected across respawns, mode changes and reloads in this browser. Level rings reset on each run and do not count toward outfits.

The local map covers about 128 m on foot and 249 m in flight. Press M or click the map to see the whole world or level. North stays up.

Take the northwest path from Basecamp to Pine Ridge. Follow the ochre trail and orange posts for about 695 m through five marked stations to the summit at 162 m. Jump onto the split timber crossings, use the isolated rocks to cross gullies and land on the launch pads. R returns you to a checkpoint if you get stuck.

1. Jump out over the drop. Press E once you have more than 10 m of clearance. The wingsuit takes 0.7 seconds to deploy. Press E again to fold it. A low deployment can still end in a crash.
2. Steer with A/D or drag. W dives faster, S brakes. Press Q to open your glider from free fall or the wingsuit with more than 10 m of clearance over land, water or a platform. Allow two full seconds for it to open. The altitude beside the flight prompt is clearance over the surface directly below you.
3. Press Q once more to release a fully opened chute. The gauge above the speed display shows clearance and changes colour below the 16 m fall limit. If the terrain drops away after you release, you can still fall too far. A safe release onto the marked landing zone counts as a parachute landing.
4. Land under the open canopy to pack your gear. An unprotected fall of at least 16 m or contact before the chute opens triggers a ragdoll. You return to safe ground, a nearby High Peak station or your last level checkpoint.

## Playground runs

All 15 Highland Park local runs start at either mint gate. Follow the highlighted point on the minimap. The arrows on the timer show your direction. Forward and reverse best times are saved separately.

## Timed routes

Meadow Run, Amber Crossing and Frostline Pass have eight gates each. Visit gates in order. A ground gate counts when you stand on its platform or come close at deck height. You can approach from any direction, even while charging a power. Airborne hoops count from either direction with an open wingsuit or parachute. Turquoise gates save progress. Near misses at deck height get a small landing assist. Rings are optional. Times are stored locally when available.

Skyway Bend and Cloudfall Canyon each include four flights. Touch the orange launch, jump toward the next target and press E for the suit, then Q for the glider. The guide shows horizontal range and drop to the landing zone. Glide with W released for the suggested chute timing. Continue along the ridge to the checkpoint and the next launch.

Glacier Rise teaches Super Jump, Relay Ridge uses Super Dash, and Split Spire alternates both. Land on the striped launch pad to pick up the suggested power. Line up on the stripe for a dash and charge slightly beyond the gap. For jumps, charge above the height marked on the route panel and steer toward the landing.

## Air trials

- **Violet Drift** has four raised dash landings. Hold Shift at the front stripe. Aim with the camera. Release Shift when the purple ghost is over the landing.
- **Second Wind** is designed for midair Super Jumps. Hold Shift as you jump from the blue strip. Charge fully for the last 36 m climb.
- **Cloud Circuit** starts at 245 m. Run off the orange edge, press E, steer with A and D, and fly through seven hoops. Mint hoops save your position and restart you in the air. Press Q and land under canopy on the final target. Opening the chute earlier allows a slower approach. Fly through the middle of the wider hoops to collect gold rings. A low approach reduces your descent speed slightly.
- **Razor Ridge** and **Storm Crest** combine airborne boosts, hovering, sprint jumps, mint wall runs and two parachute landings each. Storm Crest has optional flying hoops on the descents.

## Continuing locally

Open this folder in a local Codex conversation. The game, movement, race layouts and HUD logic live in main.js. Saffron Rift terrain, routes and coins live in rift.js. Solara Isles terrain, sea lanes, slices and volcano effects live in isles.js. Run `npm run test:isles` to check travel, rewards, the puzzle, water running, lava, flights and individual jumps in Solara Isles. Portal visuals, travel and the activation cutscene live in portal.js. Wardrobe saves, character models and flight patterns live in wardrobe.js, outfits.js and flight-gear.js. The Flow meter and pickups live in abilities.js. The jigsaw, shoreline pickups, water trail and eruption splash live in tide.js. The dash ghost, charge glow and release burst are in charge.js. The roads, valley terrain and lake crossing data are in valley.js. Sprint courses and their elevation profiles are in speedways.js. The boundary check and dot wipe are in boundaries.js. Run node drive.mjs with the dev server running for the bidirectional road test. The page and controls use index.html and style.css. The development server must be running on port 3000 for physics.mjs. Run node smoke.mjs http://localhost:3000/dist/index.html after building to check each scene in the standalone bundle.

## Outfits

Select Outfits or press O to pause and open the wardrobe. Click any outfit to preview it, then drag the model to rotate it. The left and right arrows work when the preview has focus. Choose Equip outfit to wear your selection in the playground and all levels. Press Escape or O to return.

Of the 300 Highland Park rings, 30 unlock Seafoam and 80 unlock Wildberry. Nightglide unlocks at 150. Collect all 300 for Solar Crown. Rings are never spent. Your browser saves your collection and outfit locally for this copy of Skybound.

## Flight gear

Complete every ring of one colour to unlock a matching wingsuit and glider. Highland Park has 15 sets, one for each named location and one for the yellow Trails rings. Rings collected before this update count too.

Open Outfits with O and select Flight gear to see each collection’s progress. Pick a design, switch between Wingsuit and Glider to inspect both, then select Equip set. The pattern stays on both pieces across outfit changes and levels. Select Match outfit and equip it to restore the colours that came with your current outfit. Flight gear is cosmetic.

## Reset progress

Open Outfits (O) and select Reset progress below either wardrobe tab. Cancel or press Escape to keep your save. Confirming permanently removes this browser’s Skybound ring, coin, slice and puzzle collections, portal access, outfits and flight gear unlocks, level records and local course records in both directions. The screen wipes and you return to the initial Basecamp spawn in the starter outfit.
