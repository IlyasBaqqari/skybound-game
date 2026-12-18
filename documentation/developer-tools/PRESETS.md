# Developer Tools Presets

All built-in presets are defined in [src/dev/presets.js](../../src/dev/presets.js) and applied by `applyPreset()` in [src/dev/state.js](../../src/dev/state.js).

Every preset writes a clean, complete save state to `localStorage`, syncs live in-memory systems (`closet`, `tide`, `campaign`, `lessons`, `journey`, `portal`, `abilities`, HUD), closes the pause overlay, and launches the target scene.

## Built-in presets

### Onboarding

| ID | Name | Key state | Destination & behaviour |
| --- | --- | --- | --- |
| `fresh-save` | **Fresh Save (Welcome)** | `phase: 'welcome'`, `seen: 0`, 0 levels, 0 collectibles, 0 puzzles, no lessons read | Runs `startGame()` → Meadow Run with Welcome & first lesson cards |
| `mid-training-wall-garden` | **Final Training Course** | `phase: 'training'`, `seen: 0`, Meadow Run + Amber Crossing cleared | Runs `startGame()` → Wall Garden with its lesson card |
| `just-finished-training` | **Just Finished Training** | `phase: 'tour'`, `seen: 0`, all 3 intro courses cleared (`1, 2, 14`) | Highland Park → starts Highland first-visit tour, then Playground & Switch Modes cards |
| `playground-ready-clean` | **Playground Ready (Clean)** | `phase: 'ready'`, `seen: 1`, 3 intro courses cleared, 0 collectibles, 0 puzzles | Highland Park spawn with full HUD, Wardrobe, and Levels unlocked |

### Before unlock

| ID | Name | Key state | Destination & behaviour |
| --- | --- | --- | --- |
| `before-first-outfit` | **Before Seafoam Outfit** | `29/300` Highland rings | Highland Park, teleported near next uncollected ring (1 ring → *Seafoam*) |
| `before-basecamp-gear` | **Before Flight Gear Set** | Basecamp rings set to `total - 1` | Highland Park, teleported near remaining Basecamp ring (1 ring → Basecamp wingsuit + glider) |
| `before-rift-portal` | **Before Saffron Rift Portal** | `199/300` Highland rings, *Nightglide* worn | Highland Park, teleported near next ring (1 ring → 200-ring portal reveal cinematic) |
| `rift-portal-ready` | **Saffron Rift Arrival Ready** | `200/300` Highland rings, `seen: 1` (Rift unseen), Super Jump solved | Highland Park beside open portal pad (travel → Rift tour + *Dune Scout*) |
| `before-isles-portal` | **Before Solara Isles Portal** | `200` rings, `199/300` Rift coins, `seen: 3`, Jump solved, Dash `7/8` | Saffron Rift, teleported near next coin (1 coin → Solara Isles portal unlock) |
| `isles-first-arrival` | **Solara Isles First Arrival** | `200` rings, `200` coins, `seen: 3` (Isles unseen), Jump + Dash solved | Solara Isles → starts first-visit tour + *Island Skipper* reward |
| `before-flow-unlock` | **Before Flow & Super Jump** | `60` rings, Highland jigsaw `7/8` | Highland Park, teleported near final blue piece (1 piece → Super Jump + Flow + Slot 1) |
| `before-third-power` | **Before Super Run & Slot 2** | Jump + Dash solved, Solara jigsaw `11/12`, `seen: 7` | Solara Isles, teleported near final yellow piece (1 piece → Super Run + Slot 2) |
| `before-bonus-slot` | **Before Bonus Power Slot** | All 3 puzzles solved (`2` slots), `449/500` Solara slices, all regular sets cleared | Solara Isles, teleported near next slice (1 slice → 3rd power slot notification) |

### Campaign

| ID | Name | Key state | Destination & behaviour |
| --- | --- | --- | --- |
| `before-frostline` | **Before Footwork Skill Check** | Intro cleared (`1, 2, 14`), `35` rings | Launches **Frostline Pass** (`3`) — clearing awards *Street Rebel* + opens *Switchback* |
| `before-flight-school` | **Start of Flight School** | Footwork mastered, *Street Rebel* worn | Launches **Breeze Basin** (`27`) with its paraglider lesson card |
| `before-super-powers-campaign` | **Start of Super Jump Set** | Footwork + Flight School mastered, *Stardust* worn | Launches **Glacier Rise** (`6`) with its Super Jump lesson card |
| `before-grandmaster` | **Before Grandmaster Trial** | All 5 regular sets + 5 Master Trials cleared (`27/28`), 3 puzzles solved | Launches **Grandmaster** (`26`) — clearing awards *Void Ronin* |
| `completionist-100` | **100% Everything Unlocked** | `300` rings, `300` coins, `500` slices, all 28 jigsaw pieces (`3` slots), all `28` courses, all lessons, *Void Ronin* + *Prismatic Halo* | Highland Park spawn |

## Preset schema

Add new presets to the `PRESETS` array in [src/dev/presets.js](../../src/dev/presets.js):

```js
{
  id: 'my-test-state',            // Unique slug
  category: 'unlock',             // 'onboarding' | 'unlock' | 'campaign'
  name: 'Display Title',
  badge: '199 / 200',             // Short pill shown in card header
  accent: '#ffb44a',              // Card left border & badge tint (--ink)
  summary: 'One-line description of what this sets and tests.',
  tags: ['199 rings', 'Near ring'],

  // Onboarding & discovery
  phase: 'ready',                 // 'welcome' | 'training' | 'tour' | 'explore' | 'modes' | 'ready'
  seen: 1,                        // Bitmask: 1 Highland, 2 Rift, 4 Isles
  wallGardenRings: 0,             // Optional saved Wall Garden rings count

  // Campaign & lessons
  clearedLevels: [1, 2, 14],      // Array of course IDs to mark cleared
  lessons: 'all',                 // 'all' | 'none' | number[] (defaults to cleared lesson IDs)
  clearRecords: true,             // Clears practice & flight trial records unless false

  // Collectibles (use count OR per-area overrides per world)
  rings: 199,                     // 0..300 (or ringAreas: { Basecamp: 'all-1' | 'all' | number })
  coins: 0,                       // 0..300 (or coinAreas: { ... })
  slices: 0,                      // 0..500 (or sliceAreas: { ... })

  // World jigsaws: [Highland, Rift, Isles], each 0..total | 'all-1' | 'all'
  puzzles: ['all', 0, 0],

  // Equipped cosmetics
  look: 0,                        // Outfit index in src/cosmetics/outfits.js (0..24)
  gear: null,                     // Pattern name string or null ('Match outfit')

  // Launch target
  world: 0,                       // 0 Highland Park, 1 Saffron Rift, 2 Solara Isles
  level: 0,                       // 0 Playground, or course ID (1..28)
  launch: undefined,              // Optional: 'startGame' | 'tour' | 'playgroundCards'
  spawnAt: 'nextCollectible',     // Optional (when level === 0): 'portal' | 'nextCollectible' | 'nextPiece'
}
```

### Teleport clearance note

`spawnAt: 'nextCollectible'` and `spawnAt: 'nextPiece'` place the runner `4.2 m` horizontally away from the target, facing it, on matching platform or terrain height. Keep this offset greater than `2.85 m` (the post-landing pickup radius) so loading a `Before unlock` preset never auto-collects the final item on spawn.
