# Skybound

Chain jumps across rooftops, run up a wave ramp and fly through hoops above the sea. Skybound is a 3D parkour game for desktop and touch browsers.

[Player guide](documentation/PLAYING.md) · [Studio manual](documentation/STUDIO.md) · [Development](documentation/DEVELOPMENT.md) · [Snapshots](documentation/SNAPSHOTS.md)

![Jumping between crates and rings in Highland Park](assets/lessons/explore.webp)

## Play locally

Use a WebGL 2 browser and Node.js with npm. We recommend Node.js 24 or newer. The locked dependencies also support 22.13+ on the 22.x line and 20.19+ on the 20.x line. From the repository root, run

```sh
npm ci
npm run build
```

Open the generated **dist/index.html** directly in your browser. The single file works offline. Rebuild after changing the source. Your browser stores progress locally, so a different address or port can have a different save.

## Choose a run

- **Levels** starts with three training runs. Learn wall kicks, flight and powers across 28 timed courses, including six Master Trials.
- **Playground** opens after Wall Garden. Explore three worlds, race local routes, find flight gear and solve jigsaws to store powers. Collect rings, coins and slices for outfits and gear wraps.

![Banking through a mint checkpoint above the clouds](assets/lessons/thread.webp)

## Quick controls

| Action | Keyboard and mouse |
| --- | --- |
| Move and look | WASD or arrows to move, drag or use Z/X to turn |
| Sprint and jump | Double-tap W or Up and hold the second press. Space jumps |
| Use the newest stored power | Hold Shift and release at a charge stage. Tap Shift for Super Run |
| Use flight gear | Q in the air for the paraglider. For the wingsuit, press Q on the ground, launch and let it open automatically. Q in flight commits you to the emergency parachute |
| Spend a full Flow gauge | E |
| Map, puzzle and gear | M, J and O or G |
| Swap gear while standing still | 1 for the paraglider, 2 for the wingsuit |
| Respawn or pause | R or Esc |

On touch, move with the stick, swipe to look and tap the runner button to sprint. See [controls and settings](documentation/PLAYING.md#controls) for auto-run, first person and touch layout.

## Skybound Studio

Run `npm run studio` and open `http://localhost:41873` on desktop. Build a landscape, mark a course and playtest it with a chosen save. The [Studio manual](documentation/STUDIO.md) explains what gets saved locally and how to add a world to the game.

## Development

- Run `npm run dev -- --port 3000 --strictPort` for live changes. For [developer tools](documentation/DEVELOPMENT.md#developer-tools), use `npm run dev:tools` instead and press the backtick key or choose **Pause → Dev Tools**. Studio and developer tools are excluded from the offline game.
- Run `npm run check:docs` for Markdown. For browser checks, run `npm run test:install` after installing or updating Playwright. It installs Chromium under `.playwright/`.
- `npm run check` runs lint, formatting checks, the build and initial browser checks without a dev server. `npm test` needs the dev server above. Use `npm run lint` and `npm run format:check` for read-only source checks. `npm run fix` applies lint fixes and formats source.
- Follow [AGENTS.md](AGENTS.md#check) and [Running checks](documentation/DEVELOPMENT.md#running-checks) for targeted suites. Before pushing game changes, run [the full check](documentation/DEVELOPMENT.md#full-check) once with `npm run verify:full`. It starts its own servers. Read the differences even on a pass. `npm run verify:report` reopens the report.
