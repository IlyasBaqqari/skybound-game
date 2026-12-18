# Tinkering, Runtime Tuning, and Dev HUD

Skybound’s Developer Tools include live runtime tuning for powerups, the Flow gauge, base locomotion, gravity, flight, simulation speed, and safety overrides—plus a configurable on-screen telemetry HUD (`#devHud`).

All tuning values live in [src/core/tuning.js](../../src/core/tuning.js). When untouched, every parameter equals its `DEFAULT_TUNING` value so gameplay and physics tests stay bit-for-bit identical to production. Tuning overrides last for the current session and can be reset individually, per card, or globally via **Reset Tweaks** in the dialog footer.

## Powerups & Flow (`Powerups & Flow` tab)

### Powerup tuning

| Parameter (`tuning.*`) | Default | Range | Effect |
| --- | --- | --- | --- |
| `infinitePowers` | `false` | boolean | Firing Super Jump, Super Dash, or Super Run does not pop it from `abilities.stack`. |
| `infiniteSurf` | `false` | boolean | Active Super Run never drains on flat ground, hills, or water ramps. |
| `surfDuration` | `20` | `5–60 s` | Duration of a stored Super Run (scales Tidal Lift proportionally). |
| `surfSpeedScale` | `1` | `0.5–2.5×` | Multiplies flat Super Run speed (`22.5 m/s` base). |
| `surfDrainScale` | `1` | `0–2×` | Multiplies Super Run flat, slope, and ramp drain (`0` pauses drain). |
| `jumpHeightScale` | `1` | `0.5–2.5×` | Scales Super Jump min/max target height (`4.42–35 m` base). |
| `jumpChargeScale` | `1` | `0.1–2×` | Scales Super Jump full-charge time (`1.25 s` base; lower = faster charge). |
| `dashDistanceScale` | `1` | `0.5–2.5×` | Scales Super Dash min/max distance (`8–30 m` base). |
| `dashChargeScale` | `1` | `0.1–2×` | Scales Super Dash full-charge time (`0.75 s` base; lower = faster charge). |

### Flow gauge mechanics

| Parameter (`tuning.*`) | Default | Range | Effect |
| --- | --- | --- | --- |
| `alwaysFullFlow` | `false` | boolean | Keeps `abilities.points` topped up at `flowMax` whenever Flow is enabled. |
| `flowAlwaysEnabled` | `false` | boolean | Enables Flow and `1 / 2 / 3` power picking in Playground without solving puzzles (grants at least 1 slot). |
| `flowMax` | `12` | `4–24 pts` | Points required to fill the Flow meter (HUD cells scale proportionally). |
| `flowGainScale` | `1` | `0.25–4×` | Multiplies Flow gained from jump chains and Flow Charge bolts. |
| `flowBoltGain` | `6` | `1–12 pts` | Base Flow points awarded per green lightning bolt. |
| `chainWindowScale` | `1` | `0.5–3×` | Scales the `180 / 320 ms` jump-chain grace window and `340 ms` reset timer. |
| `extraSlots` | `0` | `0–3` | Adds bonus storage slots on top of unlocked capacity (capped at `4`). |

## Physics & Player (`Physics & Player` tab)

| Parameter (`tuning.*`) | Default | Range | Effect |
| --- | --- | --- | --- |
| `timeScale` | `1` | `0.2–2×` | Scales the fixed-step simulation accumulator in `src/main.js` (slow-motion or fast-forward). |
| `noCrash` | `false` | boolean | Disables hard-fall (`16 m`) ragdolls and wingsuit ground impact crashes. |
| `noLavaBurn` | `false` | boolean | Prevents lava burn respawns in Mt Brasa & Ember Vault so you can inspect the caldera floor. |
| `pickupRadiusScale` | `1` | `0.5–4×` | Multiplies ring/coin/slice horizontal collection radius (`2.25 / 2.85 / 4 m` base). |
| `speedScale` | `1` | `0.5–2.5×` | Scales walk (`9 m/s`), jog (`11 m/s`), and sprint (`15 m/s`) speeds. |
| `gravityScale` | `1` | `0.25–2×` | Scales gravity (`24 m/s²` base) in locomotion and free-fall flight. |
| `jumpPowerScale` | `1` | `0.5–2.5×` | Scales ground and edge-jump launch vertical velocity. |
| `wallRunDurationScale` | `1` | `0.5–3×` | Scales max wall-run duration (`1.3 s` base). |
| `anyAltitudeFlight` | `false` | boolean | Removes the `10 m` minimum clearance (`MIN_FLIGHT`) for Wingsuit (`E`) and Glider (`Q`). |
| `flightSpeedScale` | `1` | `0.5–2.5×` | Scales wingsuit (`25 m/s`) and glider horizontal flight speed. |
| `flightSinkScale` | `1` | `0.2–2×` | Scales wingsuit and glider vertical sink rate (lower = flatter glide). |

## Configurable Dev HUD (`Dev HUD` tab)

Managed by [src/dev/hud.js](../../src/dev/hud.js) and rendered in `<aside id="devHud">` (`pointer-events: none`, zero CPU when disabled).

- **Persistence**: Stored in `localStorage` under `skybound-dev-hud-v1`, separate from game saves (never exported in **Raw Save** and preserved across **Wipe All Save Keys**).
- **Layout options**:
  - `Show Dev HUD Overlay` (master toggle, default off)
  - `Compact Layout` (dense spacing for narrow/mobile viewports)
  - `Screen Position`: `Top-Left` (default, below `#brand`), `Top-Right` (left of minimap), `Bottom-Left`, `Bottom-Right`
- **Configurable metrics**:
  - **FPS & Frame Time** (`fps`): Smoothed FPS, frame ms, and active `timeScale` tag.
  - **Coordinates & Facing** (`coords`): Runner `X, Y, Z` and camera `Yaw° / Pitch°`.
  - **Velocity & Speed** (`velocity`): Horizontal speed (`m/s`) and `[Vx, Vy, Vz]`.
  - **Movement State & Clearance** (`state`): Active state (`Ground`, `Air`, `Swim`, `Wall Run`, `Wingsuit`, `Glider`, `Super Run`, `Charging`, `Super Dash`, `Vault`, `Crash`, `Lava Burn`), altitude clearance above `collision.below()`, world/course name, and active Flow chain.
  - **Flow & Power Stack** (`flow`): Flow points, slot capacity, queued stack, and active Super Run remaining seconds.
  - **World / Course Progress** (`progress`): Open-world collectible & jigsaw totals, or course timer, rings, and checkpoints.
  - **Active Tuning Badges** (`overrides`): Pill tags listing every non-default `tuning` override currently active.

## Safe teleport validation

All teleports in **Warp & Teleport** (landmarks, portal, next collectible, next puzzle piece, and auto-ground custom coordinates) validate candidate landing points through `isSafeStandingSpot()` in [src/dev/state.js](../../src/dev/state.js):

1. **Lava avoidance**: Rejects any spot inside Solara Isles’ volcanic caldera (`atLava(x, z)`) unless standing on an elevated walkable platform at least `3 m` above `lavaY` (`14`). Landmarks whose map centre lies over lava (`Mt Brasa`, `Ember Vault`) automatically resolve onto safe trailhead or entrance spots along their own collectibles.
2. **Water avoidance**: Rejects wet/deep-water terrain points so you land on dry ground or a dock/platform.
3. **Slope & geometry clearance**: Checks terrain flatness (`±1.2 m` sample diff `<= 1.8 m`) and verifies via `collision.localPlatforms()` that the runner is not embedded inside a building/wall or blocked by a low ceiling (`< 2.15 m`).
4. **Pickup clearance**: Collectible and puzzle-piece teleports stay at least `4.2 m` away from the target (outside the `2.85 m` post-landing pickup radius) so `Before unlock` presets never auto-collect on spawn.

## Console handle for scripting & probes

When running `npm run dev:tools`, `window.__skyboundDev` exposes:

- `window.__skyboundDev.dev` — full `createDevState` API (presets, collectibles, puzzles, campaign, teleports)
- `window.__skyboundDev.devHud` — `config`, `updateConfig(patch)`, `resetConfig()`, `refresh()`
- `window.__skyboundDev.tuning` — live mutable tuning object
- `window.__skyboundDev.resetTuning(keys?)` — reset specific keys or all overrides
- `window.__skyboundDev.activeTuningOverrides()` — array of `[key, currentValue, defaultValue]`

`window.__skyboundDev` is never defined in production builds (`dist/index.html`).
