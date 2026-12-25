# Brief: make Skybound Studio a real world editor

For the agent working on `perplexity/world-edit`.

The owner likes this direction, but it is still a proposal. Do sections 1 and 2 first, then show them the Red Canyon proof before going further. Follow `AGENTS.md`: commit locally, and push only when asked.

## What the owner wants

- An easy editor for managing Skybound's worlds, for people and agents.
- Terrain you can **drag and adjust**. Objects already feel good in Studio. Terrain feels weird.
- Edits that reach the real game without anyone hand-editing world code.
- A clearer world structure, so new worlds are easier to make.

The first real use is reworking the existing worlds for `documentation/brainstorming/VISION.md`.

## The main idea

World code stays the recipe. The editor saves a **changes file** for each world, and the normal game applies it while building that world.

```text
world code  →  terrain shapes  →  generated objects  →  object changes  →  play
               └──────────── from the changes file ────────────┘
```

People change the file by dragging things. Agents change it as text. Git shows every change. Today Studio drafts live in one browser, and exports never reach the game.

## 1. Catch up with main

Commit your current work first. It includes changes to swimming, water, maps and navigation that aren't on the branch yet.

`main` has moved on by two merged pull requests: [3](https://github.com/IlyasBaqqari/skybound-game/pull/3) and [4](https://github.com/IlyasBaqqari/skybound-game/pull/4). A trial merge of `a248e9c` gave six conflicts, one in each file. Your uncommitted work may add more.

| File | How to resolve it |
| --- | --- |
| `src/core/simulation.js` | Keep your `region.lavaAt` logic, and only burn when `mechanics.lava.burns` is on |
| `src/player/flight.js`, `src/player/locomotion.js` | Keep both conditions: `mechanics.lava.burns` and `!region.studioBlank` |
| `src/main.js` | Keep your `studio` branch and its `else { startGame() … }`. Keep main's `devtools` block after it |
| `package.json` | Keep both sets of scripts |
| `README.md` | Keep both sections |

**What's new in main**

- **`src/core/mechanics.js`** holds speeds, jumps, gravity, powers, Flow and camera numbers. Read values when you use them, because the dev tools change them during play.
- **`npm run dev:tools`** opens a menu for warps, presets and tuning. It loads from `src/dev/`, never in builds.
- **`skyboundDev`** does the same from the console. `skyboundDev.state()` reports the game in under 700 characters. See "Developer tools" in `documentation/DEVELOPMENT.md`.

**What to adapt**

- `jumpGuide` in `src/studio/routes.js` has its own jump and gravity numbers: `10.3`, `8.65`, `10.95`, `48` and `24`. Use `mechanics.jump` and `mechanics.gravity.normal`. `10.95` is `running + edgeBonus`, and `48` is twice gravity.
- The Vite config change makes the full check's old and new measurements incomparable. Follow "Full check" in `documentation/DEVELOPMENT.md`, which explains `npm run baseline -- --phase NAME`.
- Water-level changes in `src/player/swimming.js` affect players. Run the movement checks in `AGENTS.md` and tell the owner what changed.

## 2. Prove it in Red Canyon

The vision wants Red Canyon in Highland Park reworked: a modest waterfall from the south, a larger pool, rocks and varied jumps, keeping its broad shape and outward water flow. That tests terrain, water and objects in one small area.

Build only what this needs:

1. Two terrain shapes, **Valley** and **Flat area**, with drag handles.
2. Moving, resizing and removing generated objects.
3. A Highland changes file that `npm run dev`, `npm run dev:tools` and the build all apply.
4. A saved change that survives a refresh and appears in the normal game.

**It's done when** the owner can reshape part of the canyon, save, open the normal game and play the result. Ask how it felt before building more.

## 3. Terrain people can drag

Likely reasons it feels weird now. Confirm them with the owner:

- **Brushes leave stamps, not things.** You can't pick up a hill and move it.
- **The grid is coarse.** Highland and Rift have a point every 2 m, or 1 m in part of the map. The Isles use 2.25 m. Small strokes look jagged.
- **Two systems overlap.** Raise and Lower change ground height. Dig and Grow cut 3D shapes with different limits.

Store shapes that stay editable:

| Shape | Handles |
| --- | --- |
| Hill or mountain | Top, height, width, edge softness |
| Valley or river | Points along a line, width, depth, bank softness |
| Flat area | Outline, height, edge softness |
| Cliff | Line, height, steepness |
| Path or road | Points, width, and how far it levels the ground |
| Pool | Outline and water level |

- Click a shape to select it. Drag it to move it, or drag a handle to change it. The panel shows the same values as numbers.
- Preview while dragging. Rebuild only the area the shape touches, from the original heights plus every overlapping shape.
- Apply shapes in list order, and let people reorder them.
- Add a little natural variation, so shapes match the hand-written terrain.
- Keep each handle at least two grid cells wide, so shapes can't get too thin to show.
- Keep brushes for touch-ups and 3D digging for caves, under **Advanced**. Leave both out of the changes file for now.

## 4. The changes file

A possible location is `src/worlds/highland-park/changes.json`. Start small:

```json
{
  "version": 1,
  "terrain": [
    {
      "id": "canyon-pool",
      "type": "flat",
      "points": [[-226, 120], [-204, 122], [-206, 146], [-228, 144]],
      "height": 2,
      "soft": 6
    }
  ],
  "objects": [
    {
      "target": { "kind": "rock", "x": -205.4, "z": 81 },
      "move": [1.5, 0, 0],
      "note": "This jump felt too tight"
    },
    { "target": { "kind": "rock", "x": -227.1, "z": 97 }, "remove": true }
  ]
}
```

The coordinates are only examples.

- **Validate it** when it loads. A bad entry should be skipped and reported, not break the world.
- **Keep it readable:** stable order, rounded numbers, short names and optional notes.
- **Save to the repo.** Start with Export. Later, Studio's dev server could write the file directly, but only to those fixed paths and only after validation.
- **Show a summary** before saving, such as "2 rocks moved, 1 removed, 1 valley added".
- **An empty file must change nothing.** Test that the world comes out identical.

## 5. Traps

**Object identity.** Studio names generated objects by build order, such as `mesh:42`. If world code adds an object earlier, `mesh:42` becomes something else and the edit moves the wrong thing without warning. Match on kind and original x/z instead. If there isn't exactly one match, skip the change and list it for the owner. Never guess.

**Collectible IDs.** Preserve these or migrate them:

- Highland ring IDs are their full position, including height, set in `src/ui/wardrobe.js`. Moving a ring, **or raising the ground under it**, creates a new ID.
- Coins and slices use their area and placement order. Adding or removing one shifts the later IDs.
- The vision plans a single save reset, and wants IDs stable after it. That's the natural time to give every collectible a permanent name. Agree this with the owner. Until then, don't let the changes file affect any collectible's ID.

**Build order.** In the Playground, terrain is built before routes, and many objects ask for the ground height as they're placed.

- Apply terrain shapes straight after the heights are made in `src/worlds/shared/landscape.js`, so those objects follow the new ground. Studio currently sculpts after the whole world is built, so they don't.
- Levels work the other way round: their terrain is shaped around their platforms. Leave levels out of the first version.
- Preserve the order of random calls. Changed slopes can change which trees are placed, and that can shift everything after them.

**One edit, several systems.** Moving something can also affect its collision, collectibles, map, route gates and decoration. Highland's roads clear trees and draw the map too. Say in the editor what won't follow, or block that edit.

## 6. How agents fit in

An agent can edit the changes file, run the world's checks, then look with `npm run dev:tools` and `skyboundDev`. That needs no new tools.

- **Big changes:** the agent edits world code.
- **Fine tuning:** the owner drags things, or the agent edits the changes file.
- **Tidying up:** when a world has many changes, an agent can fold them into the world code and empty the file. The result should look and play the same.

Hold off on an MCP server. Consider one only if agents struggle with the file and console in practice. It should then be a thin layer over the same validation.

## 7. Easier new worlds, later

`riftSites` in `src/worlds/saffron-rift/terrain.js` already lists each place's position, height, size and coins as data. Build on that idea: a world could describe its size, places, terrain shapes, paths, water, colours, spawn, portal and rewards in one definition, with code for anything special.

"Register a world" in `documentation/DEVELOPMENT.md` lists everything a world touches today, including places that assume three worlds. Use it as the checklist. Don't convert the existing worlds just for tidiness. Try the format on the next new world.

## 8. Smaller improvements

- **Autosave** drafts. Studio only warns about unsaved work when you leave, so a crash loses it.
- **Split `src/studio/index.js`** as you touch it. It's about 1,800 lines. Separate terrain, selection and saving first.
- **Keep the main view simple:** Select, Terrain, Add, Play and Save. Put the rest behind menus.
- **Share with the dev tools** only where both need the same thing. The free camera, safe landing search and collision view in `src/dev/` are candidates.
- **Pause work** on blank worlds, templates and more kit assets until the Red Canyon proof works.

## 9. Checks

- An empty changes file gives identical terrain, objects and collectible IDs in all three worlds.
- A saved change appears in normal play and in the build.
- A target that no longer matches is skipped and reported.
- Editing a shape, then undoing it, restores the exact heights.
- Collectible totals stay at 300, 300 and 500, with the same IDs.
- Run what `AGENTS.md` lists for worlds and movement, then the full check once before pushing.

## Questions for the owner

1. What feels weird about terrain: the controls, the look, or getting the shape you want?
2. Can collectibles get permanent IDs as part of the planned save reset?
3. After Red Canyon, should levels be editable too, or just worlds?
