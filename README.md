# Skybound

Open dist/index.html in a WebGL 2 browser. For development, use Node.js 22.12 or later, run `npm ci`, then `npm run dev -- --port 3000`. Run `npm run build` to create the standalone game. With the development server running and Chromium at /usr/bin/chromium, run `npm test` for the movement, flight and level checks.

## Controls

- Use WASD or the arrow keys to move. Drag to look or press Z and E to turn. M expands the map.
- Double-tap a different WASD direction within 270 ms while running on the ground. Hold the second press to keep going after the pivot. A pivot dips your speed, banks into the turn and adds up to 1.3 m/s on exit.
- Space jumps. R and the pause menu’s Respawn button use the black dot wipe to return to your last platform or level checkpoint. Escape pauses.
- Touch players can use the stick, swipe to look and tap the arrow to jump. Tap Q to deploy flight gear when prompted.

## Flow powers

Three linked jumps add three points. Each further link adds one. Shorter chains leave the bank alone. The 12-point meter stays full while you play, with no timeout or pause. Press **1** for Super Jump or **2** for Super Dash, or tap the matching choice. Selecting spends the bank. The coloured glow lasts until you use that move. A respawn keeps banked points. Starting another course resets them.

- **Blue Super Jump** launches from the ground. Tap Space to rise about 4.42 m. Hold Space for three seconds and release to rise 35 m above your takeoff point. Press Q during ascent to open the parachute at the apex. You can also open it immediately on descent. Normal hard landing rules still apply.
- **Purple Super Dash** travels along your movement direction, or the camera heading from rest. Once armed, tap 1 for 8 m. Hold 1 for three seconds and release for 30 m. Space remains a normal jump while the dash is equipped or charging. You can dash across a gap or while airborne.
- On touch screens hold and release the jump arrow for Super Jump or the Dash button for Super Dash. Push the stick to its outer rim to sprint. Collect blue pickups at Hollow Keep, Windmill Hill and High Peak or purple pickups near Mirror Lake, Switchyard and Sunset Town. They grant one move without spending points. Grey pickups recharge in 90 seconds of play.

## Movement

At speed, steer in the air to curve your trajectory. Pressing back brakes gradually. Line up tight turns on the ground before takeoff. Normal movement is 9 m/s. Hold either Shift key to sprint from 11 m/s up to 15 m/s in about 1.7 seconds. Sprint has no cooldown or stamina limit. Faster jumps travel farther with a lower arc. Let go to slow down for precision jumps. Swimming uses the base speed of 9 m/s.

Lightning gives an immediate 17 m/s boost for nine seconds. The green glow pulses for the final 2.5 seconds. Keep holding Shift as it expires to return to 15 m/s. Timed jumps and pivots can temporarily carry extra momentum.

Jump again within 180 ms of landing to chain jumps. Above 11 m/s the window extends to 320 ms. A small popup changes colour with each link. Jump near the edge of a platform or a downhill lip for extra height and distance. Grounded movement steps over rises up to 0.8 m. Keep pushing toward a ledge at head height to vault automatically. A reachable ledge takes priority over a wall kick, even if you press Space. Approach a tall wall at an angle and keep moving along it to run for up to 1.3 seconds. Press jump near the wall to launch away once per flight.

## Navigation and High Peak

The local map follows you. Nearby uncollected rings use their location's colour. The full map shows collected and total counts at 14 named locations. Yellow connecting-path rings count toward Trails. The top counter includes every location. Counts survive respawns and reset when you restart the playground or switch modes.

The local map covers about 128 m on foot and 249 m in flight. Press M or click the map to see the whole world or level. North stays up.

Take the northwest path from Basecamp to Pine Ridge. Follow the ochre trail and orange posts for about 695 m through five marked stations to the summit at 162 m. Jump onto the split timber crossings, use the isolated rocks to cross gullies and land on the launch pads. R returns you to a checkpoint if you get stuck.

1. Jump out over the drop. Press Q once you have more than 10 m of clearance. The suit takes 1.5 seconds to deploy. A low deployment can still end in a crash.
2. Steer with A/D or drag. W dives faster, S brakes. Press Q again and allow two full seconds for your parachute to open. The altitude beside the flight prompt is clearance over the surface directly below you.
3. Press Q once more to release a fully opened chute. The gauge above the speed display shows clearance and changes colour below the 16 m fall limit. If the terrain drops away after you release, you can still fall too far. A safe release onto the marked landing zone counts as a parachute landing.
4. Land under the open canopy to pack your gear. An unprotected fall of at least 16 m or contact before the chute opens triggers a ragdoll. You return to safe ground, a nearby High Peak station or your last level checkpoint.

## Timed routes

Meadow Run, Amber Crossing and Frostline Pass have eight gates each. Land on at least two of the three approaches before each gate. Turquoise gates save progress. Rings are optional. Times are stored locally when available.

Skyway Bend and Cloudfall Canyon each include four flights. Touch the orange launch, jump toward the next target and use Q twice as described above. The guide shows horizontal range and drop to the landing zone. Glide with W released for the suggested chute timing. Continue along the ridge to the checkpoint and the next launch.

Glacier Rise teaches Super Jump, Relay Ridge uses Super Dash, and Split Spire alternates both. Land on the striped launch pad to get the required move. Line up on the stripe for a dash and charge slightly beyond the gap. For jumps, charge above the height marked on the route panel and steer toward the landing.

## Continuing locally

Open this folder in a local Codex conversation. The game, movement, race layouts and HUD logic live in main.js. The Flow meter and pickups live in abilities.js. The charge glow and release burst are in charge.js. The roads, valley terrain and lake crossing data are in valley.js. Sprint courses and their elevation profiles are in speedways.js. The boundary check and dot wipe are in boundaries.js. Run node drive.mjs with the dev server running for the bidirectional road test. The page and controls use index.html and style.css. The development server must be running on port 3000 for physics.mjs. Run node smoke.mjs http://localhost:3000/dist/index.html after building to check each scene in the standalone bundle.
