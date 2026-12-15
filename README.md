# Skybound

Open dist/index.html in a WebGL 2 browser. For development, use Node.js 22.12 or later, run `npm ci`, then `npm run dev -- --port 3000`. Run `npm run build` to create the standalone game. With the development server running and Chromium at /usr/bin/chromium, run `npm test` for the movement, flight and level checks.

## Controls

- Use WASD or the arrow keys to move. Drag to look or press Z and E to turn. M expands the map.
- Double-tap a different WASD direction within 270 ms while running on the ground. Hold the second press to keep going after the pivot. A pivot dips your speed, banks into the turn and adds up to 1.3 m/s on exit.
- Space jumps. Shift sprints. R returns to your last platform or level checkpoint. Escape pauses.
- Touch players can use the stick, swipe to look, toggle Sprint and tap the arrow to jump. Tap Q to deploy flight gear when prompted.

## Movement

Normal running speed is 9 m/s. Sprinting at 15 m/s makes jumps longer and lower. Sprint for five seconds and you will slow to 7.6 m/s for a 4.5 second recharge. Release Shift before emptying the meter to recover faster. Green lightning gives nine seconds of unlimited sprint. The green glow pulses in the last 2.5 seconds.

Jump within 180 ms of landing to carry momentum. Jump near the edge of a platform or a downhill lip for extra height and distance. Keep pushing toward a ledge at head height to vault automatically. Approach a tall wall at an angle and keep moving along it to run for up to 1.3 seconds. Press jump near the wall to launch away once per flight.

## Navigation and High Peak

The local map follows you. Nearby uncollected rings use their location's colour. The full map shows collected and total counts at 14 named locations. Yellow connecting-path rings count toward Trails. The top counter includes every location. Counts survive respawns and reset when you restart the playground or switch modes.

The local map covers about 128 m on foot and 249 m in flight. Press M or click the map to see the whole world or level. North stays up.

Take the northwest path from Basecamp to Pine Ridge. Follow the ochre trail and orange posts for about 695 m through five marked stations to the summit at 162 m. Jump onto the split timber crossings, use the isolated rocks to cross gullies and land on the launch pads. R returns you to a checkpoint if you get stuck.

1. Jump out over the drop. Press Q once you have more than 10 m of clearance. The suit takes 1.5 seconds to deploy. A low deployment can still end in a crash.
2. Steer with A/D or drag. W dives faster, S brakes. Press Q again and allow two full seconds for your parachute to open. The altitude beside the flight prompt is clearance over the surface directly below you.
3. Press Q once more to release a fully opened chute. The gauge above stamina shows clearance and changes colour below the 16 m fall limit. If the terrain drops away after you release, you can still fall too far. A safe release onto the marked landing zone counts as a parachute landing.
4. Land under the open canopy to pack your gear. An unprotected fall of at least 16 m or contact before the chute opens triggers a ragdoll. You return to safe ground, a nearby High Peak station or your last level checkpoint.

## Timed routes

Meadow Run, Amber Crossing and Frostline Pass have eight gates each. Land on at least two of the three approaches before each gate. Turquoise gates save progress. Rings are optional. Times are stored locally when available.

Skyway Bend and Cloudfall Canyon each include four flights. Touch the orange launch, jump toward the next target and use Q twice as described above. The guide shows horizontal range and drop to the landing zone. Glide with W released for the suggested chute timing. Continue along the ridge to the checkpoint and the next launch.

## Continuing locally

Open this folder in a local Codex conversation. The game, movement, race layouts and HUD logic live in main.js. The roads, valley terrain and lake crossing data are in valley.js. Sprint courses and their elevation profiles are in speedways.js. The boundary check and dot wipe are in boundaries.js. Run node drive.mjs with the dev server running for the bidirectional road test. The page and controls use index.html and style.css. The development server must be running on port 3000 for physics.mjs. Run node smoke.mjs http://localhost:3000/dist/index.html after building to check each scene in the standalone bundle.
