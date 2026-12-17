# Phase 1 regression baseline

## Reference build

Captured on 2026-12-17 from `89c8d9abb35ecec13e05f285ee4b53feb427671e` on macOS arm64 with Node 24.21.0, npm 12.2.0, Vite 8.4.3, Playwright 1.66.0 and Chromium headless shell 160.0.8195.19.

The locked install and Vite build reproduced the tracked `dist/index.html` exactly. The standalone file is 1,125,810 bytes, with SHA-256 `a0335ecec1414758a189549d4ad560014ef96d5553d01d03ddead9c6861c05c9`. Rebuilding after the test changes produced the same bytes.

All 47 original browser scripts required `/usr/bin/chromium`, which is absent on this Mac. The original gate test failed at launch. To collect results, a temporary export of the source revision used Playwright’s installed executable by removing just that option. The original server ran on port 3000. The migrated suites ran against the working checkout on port 3100 with `SKYBOUND_PORT=3100`. See the [test setup](../../../README.md#browser-tests).

## Browser checks

| Command | Original result |
| --- | --- |
| `npm test` | Stopped at the final reset assertion in `rift.mjs` after the 24 course cases, movement, gear and save checks. |
| `npm run test:campaign` | Stopped in `finish-test.mjs` with “card repeated”. |
| `npm run test:isles` | Run separately after the Rift failure. Stopped at the Sunbreak clearance check in `isles.mjs`. |
| `npm run test:chains` | Passed touch inputs and all four course cases at both timings. |
| `npm run test:refinements` | Passed, including 154 mobile states. |
| `npm run test:bundle` | Passed the fresh profile, earlier campaign save and portal travel cases. |

Ran the remaining original scripts individually to avoid hiding failures behind the first failed command. Rift traversal passed 359 cases and the Isles suite reached 1,286 successful traversal cases. The tide, water routes, Super Run, progression, discovery and reward checks all passed.

### Corrections to the tests

- The lesson dialog clears its open flag before its close handler records progress. The finish test now waits for the close event before checking the original assertion.
- Resetting progress starts Meadow Run with 18 level pickups. The Rift test checks the welcome card, locked portal and cleared counts, then reloads with only onboarding skipped to verify all 300 unique Highland rings.
- The Sunbreak slices at (355, 454) and (−117, 457) sit 1.13 m above the circular riding surface. The high edge of a ramp panel gave a false obstruction. The test checks both slices against the curve and retains the other terrain and platform checks. The original water route test collected all 12 Sunbreak slices across both directions.

### Verified result after migration

The gameplay suite including Isles, campaign, chains, refinements, bundle and fixed-view checks all passed. The 24 course results and eight early and late chain results matched the original output. Opening the standalone file directly with the smoke script loaded Basecamp, all 28 levels and Basecamp again. This smoke check covers scene loading. The full offline onboarding playthrough remains a plan-wide acceptance check.

## Reproducible world views

Run `npm run test:views` with Vite running. The test uses a returning player without collectibles, freezes animation and renders the WebGL canvas at each spawn at 960 × 600, pixel ratio 1 and time 1,000 ms. The HTML HUD is outside the canvas. The [reference manifest](../../../tests/worlds/world-views.json) records the camera, spawn, count and SHA-256 digests of the PNG and the ordered JSON rows `[ringId, x, y, z]`.

| World | Spawn (x, y, z) | Unique items |
| --- | --- | ---: |
| Highland Park | (0, 14, 1.25) | 300 |
| Saffron Rift | (−258, 52.29, 256) | 300 |
| Solara Isles | (392, 15.29, 399) | 500 |

The initial Rift captures differed while the spawn and item data matched. Pickups and Flow Charges read `performance.now()` independently of the frame timestamp. Freezing both clocks in the test page produced identical PNGs for all three worlds with the original and shared launch code and on a repeat run.

The test fails on changed scene data. PNG differences produce a warning because graphics drivers can affect pixels. Inspect the images in `test-artifacts/views/` when a warning appears. Use `npm run test:views -- test-artifacts/another-run` to keep a separate capture. Generated images and logs stay outside Git.

## Playwright route inventory

The 40 original entry-module probes now use [injectMain](../../../tests/helpers/browser.mjs). The helper appends each probe to the served module for that page only. The new world-view test is the 41st caller. The original names below omit `.mjs`.

| Probe | Original scripts |
| --- | --- |
| QA harness or finish probe (16) | academy, audit-dash, chain-touch, course-test, discovery, finish-test, level-pickups, milestones-test, mobile-hud, onboarding-test, progression, refinements, reward-check, super-run, tide, water-routes |
| Gameplay functions (10) | drive, gates, overlaps, physics, reverse, roads, scan, supers, watercheck, wings |
| Camera scenes (5) | air-scenes, dash-scenes, rivers-scenes, scenes, valley-scenes |
| Traversal (2) | isle-traversal, rift-traversal |
| World, wardrobe, save and movement helpers (7) | gear, isles, movement-scenes, outfits, portal-bundle, reset, rift |

Three more scripts intercept HTML without modifying the entry module. The lesson layout test constructs an isolated card page. The first-run and campaign bundle tests serve standalone HTML and reject other requests. The portal bundle test uses both a module probe to seed the old save and a separate HTML route.

The [gate test](../../../tests/gameplay/gates.mjs) moved first. It reported levels 1, 4, 9, 10, 11, 12 and 13. An in-memory copy with an impossible gate target failed at the injected assertion. The remaining scripts adopted the helper in place, keeping their own viewport, touch, animation and timing settings.
