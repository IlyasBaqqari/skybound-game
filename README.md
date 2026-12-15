# Skybound

Open dist/index.html in a WebGL 2 browser. For development, use Node.js 22.12 or later, run `npm ci`, then `npm run dev -- --port 3000`. Run `npm run build` to create the standalone game. With the development server running and Chromium at /usr/bin/chromium, run `npm test` for movement, flight, world travel, collectibles, equipment and level checks. After building, run `npm run test:bundle` with the same server running to verify an older save in the standalone game.

## Controls

- Use WASD or the arrow keys to move. Drag to look or press Z and E to turn. M expands the map.
- Double-tap a different WASD direction within 270 ms while running on the ground. Hold the second press to keep going after the pivot. A pivot dips your speed, banks into the turn and adds up to 1.3 m/s on exit.
- Space jumps. R and the pause menu’s Respawn button use the black dot wipe to return to your last platform or level checkpoint. Escape pauses.
- Touch players can use the stick, swipe to look and tap the arrow to jump. Tap Q to deploy flight gear when prompted.

## Flow powers

Your first two links light up yellow bars after any saved green bars. Break the chain and the yellow bars disappear. At ×3, all three turn green and add three points to your bank. Each further link adds one. The 12-point meter stays full while you play, with no timeout or pause. Press **1** for Super Jump or **2** for Super Dash, or tap the matching choice. Selecting spends the bank. The coloured glow lasts until you use that move. A respawn keeps banked points. Starting another course resets them.

Once armed, press and hold **1** to charge either power. Release **1** to use it. The selection press does not spend the move. A full charge takes three seconds.

- **Blue Super Jump** adds a 4.42 m jump on a tap or up to 35 m at full charge. To double jump, hold 1, jump with Space and release 1 in the air. You can also start charging after jumping. Press Q on ascent to open the parachute at the apex. You can open it immediately on descent. While Super Jump is active, rings at your height are collected within a 4 m horizontal radius. Normal hard landing rules still apply.
- **Purple Super Dash** locks your horizontal position immediately. A ground charge starts 0.6 m up, then gains another 2.17 m over three seconds. In midair, it stops a fall or carries you up through the remainder of your jump, adding the same gradual lift. Space cannot stack jumps during a charge. Drag or use Z and E to aim. A translucent purple copy of your runner shows the predicted endpoint and stays there until you arrive. Super Dash picks up rings along the path up to 4 m above or below the centre of your runner. The view zooms in by up to 20° and widens again on release. Dash range is 8–30 m.
- On touch screens use the separate Boost or Dash button for powers and the arrow for a normal jump. Push the stick to its outer rim to sprint. Collect blue pickups at Hollow Keep, Windmill Hill and High Peak or purple pickups near Mirror Lake, Switchyard and Sunset Town. They grant one move without spending points. Grey pickups recharge in 90 seconds of play.

## Movement

At speed, steer in the air to curve your trajectory. Pressing back brakes gradually. Line up tight turns on the ground before takeoff. Normal movement is 9 m/s. Hold either Shift key to sprint from 11 m/s up to 15 m/s in about 1.7 seconds. Sprint has no cooldown or stamina limit. Faster jumps travel farther with a lower arc. Let go to slow down for precision jumps. Swimming uses the base speed of 9 m/s.

Lightning gives an immediate 17 m/s boost for nine seconds. The green glow pulses for the final 2.5 seconds. Keep holding Shift as it expires to return to 15 m/s. Timed jumps and pivots can temporarily carry extra momentum.

Jump again within 180 ms of landing to chain jumps. Above 11 m/s the window extends to 320 ms. A small popup changes colour with each link. Jump near the edge of a platform or a downhill lip for extra height and distance. Grounded movement steps over rises up to 0.8 m. Keep pushing toward a ledge at head height to vault automatically. A reachable ledge takes priority over a wall kick, even if you press Space. Approach a tall wall at an angle and keep moving along it to run for up to 1.3 seconds. Press jump near the wall to launch away once per flight.

## The world portal

Collect **200 Highland Park rings** to activate the metal disc in the clearing west of Basecamp. Press M to locate it. When you’re nearby and facing the locked pad, the marker shows how many rings you have and how many are left. On your 200th ring the camera cuts to the portal, then restores your position and momentum. Saves that already have at least 200 rings start with the portal open.

Stand still in the glow for **2.5 seconds** to travel. Movement cancels the countdown. Traverse the disc at any speed without opening the menu. Choose a destination or press Escape to stay in your current world. After arriving, step off the pad before using it again. The cyan outer ring at Amber Gate tracks the first 200 local coins toward a future destination. Only Highland Park and Saffron Rift are available.

## Saffron Rift

Start at Amber Gate on the southwest plateau. The Silk Road practice route begins directly ahead. Follow the trails north to the rooftop bazaar and Palm Reach, or head east along the southern rim to the locks, salt gardens and Copper Mine. A missed jump can become a swim. Look for low docks leading back up from the water. Mint gates mark 16 timed ground routes with separate times in each direction.

At the southwest foot of the **Sunspire**, follow the white coins and arrows around the mesa. The five pairs of green crystals mark checkpoints. Blue pads grant Super Jump for the next cliff, purple pads grant Super Dash for the longer crossings. Hold 1 and release to use either move. These pads recharge in two seconds. To try **Sunwake**, sprint off the east side of the observatory, press Q once clear of the ledge and steer through five aerial hoops toward Sailport. Open the parachute with Q to land or aim for open water.

### Rift wardrobe

Open Outfits with O and switch collections using the world selector. Both worlds and all levels share your equipped outfit and flight gear. Each world has 300 collectibles and keeps its own count.

| Unlock | Saffron Rift outfit |
| --- | --- |
| Portal opens at 200 Highland rings | Dune Scout |
| 30 coins | Hibiscus |
| 80 coins | Blue Lotus |
| 150 coins | Scarab |
| 300 coins | Eclipse |

Finish a coin colour to unlock the matching wingsuit and glider. The 14 destinations each have an illustrated set. The yellow Caravan trails coins unlock a fifteenth. Completing both worlds gives you 30 flight patterns in addition to Match outfit.

## Navigation and High Peak

The local map follows you. Nearby uncollected rings use their location's colour. The full map shows collected and total counts at 14 named locations. Yellow connecting-path rings count toward Trails. The top counter includes every location. World rings stay collected across respawns, mode changes and reloads in this browser. Level rings reset on each run and do not count toward outfits.

The local map covers about 128 m on foot and 249 m in flight. Press M or click the map to see the whole world or level. North stays up.

Take the northwest path from Basecamp to Pine Ridge. Follow the ochre trail and orange posts for about 695 m through five marked stations to the summit at 162 m. Jump onto the split timber crossings, use the isolated rocks to cross gullies and land on the launch pads. R returns you to a checkpoint if you get stuck.

1. Jump out over the drop. Press Q once you have more than 10 m of clearance. The suit takes 1.5 seconds to deploy. A low deployment can still end in a crash.
2. Steer with A/D or drag. W dives faster, S brakes. Press Q again and allow two full seconds for your parachute to open. The altitude beside the flight prompt is clearance over the surface directly below you.
3. Press Q once more to release a fully opened chute. The gauge above the speed display shows clearance and changes colour below the 16 m fall limit. If the terrain drops away after you release, you can still fall too far. A safe release onto the marked landing zone counts as a parachute landing.
4. Land under the open canopy to pack your gear. An unprotected fall of at least 16 m or contact before the chute opens triggers a ragdoll. You return to safe ground, a nearby High Peak station or your last level checkpoint.

## Playground runs

All 15 Highland Park local runs start at either mint gate. Follow the highlighted point on the minimap. The arrows on the timer show your direction. Forward and reverse best times are saved separately.

## Timed routes

Meadow Run, Amber Crossing and Frostline Pass have eight gates each. Visit gates in order. A ground gate counts when you stand on its platform or come close at deck height. You can approach from any direction, even while charging a power. Airborne hoops count from either direction with an open wingsuit or parachute. Turquoise gates save progress. Near misses at deck height get a small landing assist. Rings are optional. Times are stored locally when available.

Skyway Bend and Cloudfall Canyon each include four flights. Touch the orange launch, jump toward the next target and use Q twice as described above. The guide shows horizontal range and drop to the landing zone. Glide with W released for the suggested chute timing. Continue along the ridge to the checkpoint and the next launch.

Glacier Rise teaches Super Jump, Relay Ridge uses Super Dash, and Split Spire alternates both. Land on the striped launch pad to pick up the suggested power. Line up on the stripe for a dash and charge slightly beyond the gap. For jumps, charge above the height marked on the route panel and steer toward the landing.

## Air trials

- **Violet Drift** has four raised dash landings. Reach the front stripe before holding 1. Aim with the camera. Release 1 when the purple ghost is over the landing.
- **Second Wind** is designed for midair Super Jumps. Charge on the blue strip and use Space first. For the last 36 m climb, release the full charge near your normal jump’s apex.
- **Cloud Circuit** starts at 245 m. Run off the orange edge, press Q, steer with A and D, and fly through seven hoops. Mint hoops save your position and restart you in the air. Press Q again and land under canopy on the final target. Opening the chute earlier allows a slower approach. Fly through the middle of the wider hoops to collect gold rings. A low approach reduces your descent speed slightly.
- **Razor Ridge** and **Storm Crest** combine airborne boosts, hovering, sprint jumps, mint wall runs and two parachute landings each. Storm Crest has optional flying hoops on the descents.

## Continuing locally

Open this folder in a local Codex conversation. The game, movement, race layouts and HUD logic live in main.js. Saffron Rift terrain, routes and coins live in rift.js. Portal visuals, travel and the activation cutscene live in portal.js. Wardrobe saves, character models and flight patterns live in wardrobe.js, outfits.js and flight-gear.js. The Flow meter and pickups live in abilities.js. The dash ghost, charge glow and release burst are in charge.js. The roads, valley terrain and lake crossing data are in valley.js. Sprint courses and their elevation profiles are in speedways.js. The boundary check and dot wipe are in boundaries.js. Run node drive.mjs with the dev server running for the bidirectional road test. The page and controls use index.html and style.css. The development server must be running on port 3000 for physics.mjs. Run node smoke.mjs http://localhost:3000/dist/index.html after building to check each scene in the standalone bundle.

## Outfits

Select Outfits or press O to pause and open the wardrobe. Click any outfit to preview it, then drag the model to rotate it. The left and right arrows work when the preview has focus. Choose Equip outfit to wear your selection in the playground and all levels. Press Escape or O to return.

Of the 300 Highland Park rings, 30 unlock Seafoam and 80 unlock Wildberry. Nightglide unlocks at 150. Collect all 300 for Solar Crown. Rings are never spent. Your browser saves your collection and outfit locally for this copy of Skybound.

## Flight gear

Complete every ring of one colour to unlock a matching wingsuit and glider. Highland Park has 15 sets, one for each named location and one for the yellow Trails rings. Rings collected before this update count too.

Open Outfits with O and select Flight gear to see each collection’s progress. Pick a design, switch between Wingsuit and Glider to inspect both, then select Equip set. The pattern stays on both pieces across outfit changes and levels. Select Match outfit and equip it to restore the colours that came with your current outfit. Flight gear is cosmetic.

## Reset progress

Open Outfits (O) and select Reset progress below either wardrobe tab. Cancel or press Escape to keep your save. Confirming permanently removes this browser’s Skybound ring and coin collections, portal access, outfits and flight gear unlocks, level records and local course records in both directions. The screen wipes and you return to the initial Basecamp spawn in the starter outfit.
