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

## High Peak and flight

From Basecamp take the northwestern path to Pine Ridge. Follow the gravel trail through the forest to High Peak. Follow the west side to the first flag on the north face and climb the switchbacks. The orange arrows at 175.5 m mark the launch toward Sunset Town.

1. Run and jump outward. Press Q once you have at least 32 m of clearance. The wingsuit takes 0.85 seconds to deploy.
2. Steer with A/D or drag. W speeds up and dives, S brakes. Press Q again to open the parachute. Give it two full seconds before contact. Your clearance is shown on screen.
3. Touch down with a fully open canopy to pack both items automatically. Impacts while deploying or gliding and unprotected falls of 16 m or more cause a ragdoll and return you to your last safe ground in Playground or your last checkpoint in Levels.

## Timed routes

Meadow Run, Amber Crossing and Frostline Pass each have 32 route markers. Follow white chevrons and the map through the logs, cliff trail, rooftops, ruins, stream crossings and finishing ridge. Land on the three turquoise gates in order, then reach the checkered gate. Rings are optional. Best times are stored locally when available.
