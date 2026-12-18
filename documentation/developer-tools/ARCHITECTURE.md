# Developer Tools Architecture

This document explains how the dev tools interact with Skybound’s save storage, live simulation, and runtime tuning, and lists the invariants to preserve when updating them.

## File layout

| File | Responsibility | Bundled in `dist/index.html`? |
| --- | --- | --- |
| [src/core/tuning.js](../../src/core/tuning.js) | Shared `DEFAULT_TUNING` and mutable `tuning` object read by physics, abilities, and flight (defaults equal base gameplay bit-for-bit) | Yes (tiny ~1 KB constants object; never mutated in prod) |
| [src/dev/tools.js](../../src/dev/tools.js) | Mounts `#devToolsTrigger` above `#overlay section`, builds the sidebar `<dialog id="devTools">`, renders all 9 sections, isolates keyboard events, exposes `window.__skyboundDev` | No (`import.meta.env.DEV && import.meta.env.MODE === 'devtools'` lazy import) |
| [src/dev/state.js](../../src/dev/state.js) | Reads/writes live game state and `localStorage`, catalogues Highland ring IDs, validates safe teleports (lava, water, slope, collision), applies presets, exports/imports raw save JSON | No |
| [src/dev/presets.js](../../src/dev/presets.js) | Declarative list of 18 presets and category metadata | No |
| [src/dev/hud.js](../../src/dev/hud.js) | Configurable `<aside id="devHud">` telemetry overlay with its own RAF loop (only active when enabled) persisted in `skybound-dev-hud-v1` | No |
| [styles/dev-tools.css](../../styles/dev-tools.css) | On-theme styles for `#devToolsTrigger`, `#devHud`, and `#devTools`, imported only from `src/dev/tools.js` | No |
| [tests/ui/dev-tools.mjs](../../tests/ui/dev-tools.mjs) | Playwright verification for prod exclusion, trigger geometry, all tabs, tuning & Dev HUD, 50-landmark survival audit, presets, reload persistence, and responsive layouts | No |

## Minimal hooks in core game modules

### Live save-sync hooks

- [src/levels/campaign.js](../../src/levels/campaign.js): `setTime(id, time)`, `setKeepsakes(list)`, and `journey.state` / `journey.set(next)`.
- [src/levels/lessons.js](../../src/levels/lessons.js): `lessonIds`, `readLessons()`, `setLessons(ids)`.
- [src/ui/wardrobe.js](../../src/ui/wardrobe.js): `closet.state()` and `closet.sync({ rings, coins, slices, look, gear })`.
- [src/progression/session.js](../../src/progression/session.js): returns `updateAccess`, `startTour`, and `playgroundCards` alongside existing session controls.

Unused named exports (`setTime`, `setKeepsakes`, `lessonIds`, `readLessons`, `setLessons`) are tree-shaken during production builds.

### Live runtime-tuning hooks

Each simulation module reads directly from `tuning` in [src/core/tuning.js](../../src/core/tuning.js) so tinkering applies immediately on the next frame with zero drift when defaults are active:

- [src/player/abilities.js](../../src/player/abilities.js): `flowAlwaysEnabled`, `alwaysFullFlow`, `flowMax`, `flowGainScale`, `extraSlots`, `jumpChargeScale`, `jumpHeightScale`, `dashChargeScale`, `dashDistanceScale`.
- [src/player/charging.js](../../src/player/charging.js): `infinitePowers`, `infiniteSurf`, `surfDuration`, `flowAlwaysEnabled`.
- [src/player/surf.js](../../src/player/surf.js): `infiniteSurf`, `surfDrainScale`.
- [src/progression/collectibles.js](../../src/progression/collectibles.js): `infiniteSurf`, `surfDrainScale`, `flowBoltGain`, `pickupRadiusScale`.
- [src/player/locomotion.js](../../src/player/locomotion.js): `speedScale`, `surfSpeedScale`, `surfDrainScale`, `infiniteSurf`, `wallRunDurationScale`, `chainWindowScale`, `jumpPowerScale`, `gravityScale`, `noLavaBurn`, `noCrash`.
- [src/player/flight.js](../../src/player/flight.js): `anyAltitudeFlight`, `flightSpeedScale`, `flightSinkScale`, `gravityScale`, `noLavaBurn`, `noCrash`.
- [src/core/simulation.js](../../src/core/simulation.js): `noLavaBurn`.
- [src/main.js](../../src/main.js): `timeScale` in `frame()`, plus the `if (import.meta.env.DEV && import.meta.env.MODE === 'devtools')` dynamic import of `src/dev/tools.js` (enabled via `npm run dev:tools`).

## Managed `localStorage` keys

All keys exported, imported, or wiped by the **Raw Save** tab share the `skybound-` or `valley-` prefix **excluding** `skybound-dev-*`:

| Key / Pattern | Owner | Format |
| --- | --- | --- |
| `skybound-highland-outfits-v1` | [src/ui/wardrobe.js](../../src/ui/wardrobe.js) | JSON `{ rings, coins, slices, look, gear }` |
| `skybound-trails-<id>` (`id !== 13`) | [src/levels/campaign.js](../../src/levels/campaign.js) | Best time in seconds (number string) |
| `skybound-master-storm` (`id === 13`) | [src/levels/campaign.js](../../src/levels/campaign.js) | Best time in seconds for Storm Crest |
| `skybound-onboarding-v1` | [src/levels/campaign.js](../../src/levels/campaign.js) | JSON `{ phase, seen, rings? }` |
| `skybound-campaign-keepsakes-v1` | [src/levels/campaign.js](../../src/levels/campaign.js) | JSON array of legacy retained gear/outfit names |
| `skybound-highland-jigsaw-v1` | [src/progression/tide.js](../../src/progression/tide.js) | 8-bit integer bitmask (`0–255`) for Super Jump |
| `skybound-rift-jigsaw-v1` | [src/progression/tide.js](../../src/progression/tide.js) | 8-bit integer bitmask (`0–255`) for Super Dash |
| `skybound-solara-jigsaw-v1` | [src/progression/tide.js](../../src/progression/tide.js) | 12-bit integer bitmask (`0–4095`) for Super Run |
| `skybound-lessons-1` | [src/levels/lessons.js](../../src/levels/lessons.js) | JSON array of read lesson course IDs |
| `skybound-auto-run` | [src/core/controls.js](../../src/core/controls.js) | `'on'` or `'off'` |
| `valley-*`, `skybound-rift-run-*`, `skybound-isles-run-*` | [src/worlds/shared/practice.js](../../src/worlds/shared/practice.js) | Local timed run best times (forward and `-reverse`) |
| `skybound-rift-flight-*`, `skybound-isles-flight-*` | [src/worlds/shared/flight-trials.js](../../src/worlds/shared/flight-trials.js) | Aerial hoop trial best times |
| `skybound-dev-hud-v1` *(dev-only, excluded from game save export/wipe)* | [src/dev/hud.js](../../src/dev/hud.js) | JSON Dev HUD configuration |

## Highland Park ring ID cataloguing

Collectible IDs differ by world in [src/ui/wardrobe.js](../../src/ui/wardrobe.js):

- **Saffron Rift** (`worldIndex === 1`) and **Solara Isles** (`worldIndex === 2`) use deterministic `areaIndex:itemIndex` IDs derived statically from `coinAreas` and `sliceAreas`.
- **Highland Park** (`worldIndex === 0`) identifies each ring by its 3D world position (`x.toFixed(2),y.toFixed(2),z.toFixed(2)`), and `closet.restore(rings, 0)` discards any saved ring ID not matching a real mesh in Highland Park.

To ensure Highland ring edits and presets survive world rebuilds and page reloads, [src/dev/state.js](../../src/dev/state.js):

1. Snapshots all 300 real `r.ringId` values grouped by all 15 Highland areas (`captureHighlandCatalog()`) whenever Highland Park is loaded.
2. If the game started in a training level before Highland Park was ever built, `ensureHighlandCatalog()` temporarily builds Highland Park once to collect the exact 300 IDs, caches them for the rest of the session, and restores the prior scene if requested.

## Invariants to preserve

1. **Zero production or standard-dev leakage of dev UI**: Keep all `src/dev/*` imports strictly inside `if (import.meta.env.DEV && import.meta.env.MODE === 'devtools')` and import `styles/dev-tools.css` only from `src/dev/tools.js`. Never add dev-tools markup to [index.html](../../index.html).
2. **Bit-for-bit default parity in `src/core/tuning.js`**: Every default in `DEFAULT_TUNING` must preserve exact base physics, powerup, and Flow behaviour so all gameplay and parity tests stay deterministic.
3. **Keep `#devToolsTrigger` outside `#overlay`**: Tests such as [tests/progression/onboarding-test.mjs](../../tests/progression/onboarding-test.mjs) assert exact visible buttons inside `#overlay` (`#overlay button:visible`). Mounting `#devToolsTrigger` as a sibling on `document.body` keeps those selectors clean.
4. **Keep keyboard input isolated**: `<dialog id="devTools">` stops `keydown` propagation so typing into search, coordinate, number, or JSON inputs never triggers game hotkeys (`O`, `R`, `M`, `J`, `1–3`), and `Escape` closes only the dev dialog back to Pause.
5. **Keep all teleports safe**: Any new landmark, world, or hazard must pass the 180-tick survival audit in [tests/ui/dev-tools.mjs](../../tests/ui/dev-tools.mjs) (`isSafeStandingSpot` + `findSafeLandmarkSpot`).
6. **Update both HUD layers on live collectible edits**: Call both `update()` (from `src/levels/progress.js`, which updates `#count`) and `hud()` (from `src/ui/instruments.js`, which updates power slots and gauges) after mutating collectibles in place.
