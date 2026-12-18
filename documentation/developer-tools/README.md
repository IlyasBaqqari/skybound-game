# Developer Tools

Skybound includes a dev-only **Developer Tools** menu for editing save data, jumping straight to curated test states, safely warping across worlds and landmarks, tinkering with powerups/Flow/physics in real time, and toggling a configurable telemetry HUD.

It is loaded exclusively when running `npm run dev:tools` (`vite --mode devtools`, guarded by `import.meta.env.DEV && import.meta.env.MODE === 'devtools'` in [src/main.js](../../src/main.js)). Neither plain `npm run dev` nor production builds (`npm run build`) load the dev tools, and production builds tree-shake the entire dev UI, presets, HUD overlay, and styles out of [dist/index.html](../../dist/index.html).

## Documents in this folder

- [README.md](README.md) — Quick start, sidebar organisation, agent workflows, and verification commands.
- [PRESETS.md](PRESETS.md) — Complete catalogue of all 18 built-in presets and how to author new ones.
- [TINKERING.md](TINKERING.md) — Full reference for Powerups & Flow tuning, Physics & Player mechanics, Dev HUD metrics, safe teleport rules, and `window.__skyboundDev`.
- [ARCHITECTURE.md](ARCHITECTURE.md) — Module layout, `localStorage` key map, Highland ring cataloguing, and invariants to preserve.

## Quick start

1. Start Vite with Developer Tools enabled:
   ```sh
   npm run dev:tools -- --port 3000 --strictPort
   ```
2. Open the game and pause (`Escape` or click `#pause`).
3. Click the floating **Dev Tools** pill (`#devToolsTrigger`) centred above the pause card to open `<dialog id="devTools">`.
4. Press `Escape` or click the close button (`.dtClose`) to return to the pause screen without unpausing. Click **Resume Game** in the footer to close both the dialog and the pause menu.

> The floating trigger stays outside `#overlay` in `document.body`, so existing pause-card layouts and test assertions such as `#overlay button:visible` remain unaffected.

## Navigation layout

The modal uses a grouped left sidebar on desktop (collapsing to a horizontal scrollable strip below `820px`):

| Group | Section | What you can do |
| --- | --- | --- |
| **Testing** | **Presets** | Filter by category (`All presets`, `Onboarding`, `Before unlock`, `Campaign`) or search by name/tag and load any of 18 curated states in one click. |
| **Testing** | **Warp & Teleport** | Jump directly to Highland Park, Saffron Rift, or Solara Isles (bypassing portal locks); safely teleport to the world portal, next collectible, next puzzle piece, any named landmark, or exact `X / Y / Z` coordinates. |
| **Save Data** | **Collectibles** | Edit Highland rings (`0–300`), Saffron Rift coins (`0–300`), and Solara Isles slices (`0–500`) via slider, number input, milestone quick-buttons, or per-area flight-gear set controls (`0`, `-1`, `Full`). |
| **Save Data** | **Campaign & Jigsaws** | Toggle individual jigsaw pieces (`8 / 8 / 12`) and view power-slot math, change onboarding `phase`, world tour `seen` flags, `Auto-run`, and lessons, bulk-clear sets (`None`, `To Final`, `All`), edit best times, or `Play` any of the 28 courses directly. |
| **Save Data** | **Cosmetics** | Equip any outfit (`0–24`) or wingsuit/glider flight-gear pattern. |
| **Save Data** | **Raw Save** | Inspect, copy, edit, and import all `skybound-*` and `valley-*` game save keys as JSON, clear local run records, or wipe save data. |
| **Tinkering** | **Powerups & Flow** | Trigger live session powers (`Fill Flow`, `+ Super Jump/Dash/Run`, `Clear Stack`, `Highlight Beacons`), toggle infinite powers or infinite Super Run, tune power duration/speed/charge/distance, and modify Flow gauge rules (`flowMax`, gain, bolt points, chain window, extra slots). |
| **Tinkering** | **Physics & Player** | Adjust simulation `timeScale` (`0.2×–2×`), toggle `No Fall / Impact Crash` and `No Lava Burn`, and tune run/sprint speed, gravity, jump power, wall-run duration, collectible magnet radius, any-altitude flight, flight speed, and flight sink rate. |
| **Tinkering** | **Dev HUD** | Toggle the live on-screen telemetry overlay (`#devHud`), pick screen corner and compact mode, and enable/disable individual metrics (FPS, coordinates, velocity, movement state & clearance, Flow & stack, world/course progress, active tuning badges). |

Sidebar items display live indicator pills when tinkering overrides are active (count badge) or when the Dev HUD is enabled (`ON`). A **Reset Tweaks** button appears in the footer whenever any runtime override is non-default.

## Agent automation recipes

Browser-driving agents (Playwright or IDE browser tools) can control the menu through stable selectors and accessible roles:

| Control | Selector / Role |
| --- | --- |
| Pause button | `#pause` |
| Floating Dev Tools trigger | `#devToolsTrigger` |
| Dev Tools modal | `#devTools[open]` |
| Live Dev HUD overlay | `#devHud` (`data-pos="top-left\|top-right\|bottom-left\|bottom-right"`) |
| Header telemetry chips | `.dtStats` / `.dtChip` |
| Sidebar section tabs | `role="tab"` (`Presets`, `Warp & Teleport`, `Collectibles`, `Campaign & Jigsaws`, `Cosmetics`, `Raw Save`, `Powerups & Flow`, `Physics & Player`, `Dev HUD`) |
| Preset cards & load button | `.dtPresetCard` containing preset title → button `Load` |
| Toggle cards | `.dtToggleCard` containing toggle title |
| Reset all runtime tweaks | button `Reset Tweaks` |
| Raw save JSON textarea | `.dtTextarea` |

### Common QA flows

- **Test a 1-pickup unlock cinematic or notification** (e.g. 200-ring portal reveal, 450-slice extra power slot, 29→30 Seafoam outfit, final jigsaw piece):
  1. Pause (`#pause`) → click `#devToolsTrigger`.
  2. On **Presets**, click **Load** on the matching `Before unlock` preset (for example, `Before Saffron Rift Portal` or `Before Bonus Power Slot`).
  3. The preset sets exact save state, closes Dev Tools, and safely places the runner `4.2 m` away from—and facing—an uncollected collectible or puzzle piece (outside the `2.85 m` landing pickup radius). Move forward briefly to trigger the unlock.
- **Inspect movement mechanics in slow motion with telemetry**:
  1. Open **Dev HUD** → enable `Show Dev HUD Overlay` + `Coordinates & Facing` + `Velocity & Speed` + `Movement State & Clearance`.
  2. Open **Physics & Player** → set `Simulation Time Scale` to `0.5x` (and optionally `No Fall / Impact Crash`).
  3. Click **Resume Game** to observe live frame-by-frame behaviour.
- **Inspect lava areas or tough climbs without dying**:
  1. Open **Physics & Player** → toggle `No Lava Burn` and `No Fall / Impact Crash` (or **Powerups & Flow** → toggle `Infinite Stored Powers` / `Infinite Super Run`).
  2. Open **Warp & Teleport** → select `Mt Brasa` or `Ember Vault` and click **Go** (all landmark teleports automatically land on safe ground/platforms outside lava).
- **Reproduce a bug from a player save**:
  1. Open **Raw Save**, paste the `localStorage` JSON object into `.dtTextarea`, and click **Apply JSON & Reload** to cold-boot the game with that exact save.

## Verification

Run these checks from the repository root after editing anything under `src/dev/`, `src/core/tuning.js`, `styles/dev-tools.css`, or the dev-sync hooks:

```sh
npm run lint
npm run build
grep -E "devToolsTrigger|Developer Tools|mountDevTools|dtPresetCard|before-rift-portal|dev-tools|__skyboundDev|devHud" dist/index.html
```

The `grep` command must return no matches (exit code `1`), proving the production bundle contains no dev-tools UI, HUD, or console handle.

With `npm run dev:tools` running on port `3000` (or `SKYBOUND_PORT`), run:

```sh
node tests/ui/dev-tools.mjs
npm run test:bundle
```

`tests/ui/dev-tools.mjs` verifies production exclusion, floating trigger alignment, all 9 sidebar tabs, powerup/physics tuning & reset, Dev HUD toggles & reload persistence, responsive layouts, **and a 180-tick physics survival audit across all 50 landmarks, portals, collectibles, and puzzle pieces in all 3 worlds**. Pass `SHOTS=1` to write inspection PNGs into the ignored `test-artifacts/` directory.
