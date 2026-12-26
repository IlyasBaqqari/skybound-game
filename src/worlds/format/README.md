# World files

Each file in `src/worlds/files/` is one world. The game builds it directly, and Studio opens and saves the same file. Nothing is generated from it.

- [format.js](format.js) reads, checks and writes the file. It is the only code that knows this layout.
- [world.js](world.js) builds a world from it in the game.
- [progression.json](../progression.json) lists the worlds players see, in order. A file that isn't listed is a draft: it opens in development and Studio, and builds leave it out.

To try one, run `npm run dev` and open `/?world=test-world`.

## Rules

- **Every item has an `id`** that is unique in its file. Saves, routes and records use it, so never change an ID or give an old one to something else. Order in a list only matters for route steps and overlapping places.
- **Positions are `[x, y, z]` in metres.** `y` is the base of the item, up is positive and north is `-z`. `size` is `[width, height, depth]`. `turn` is `[pitch, yaw, roll]` in degrees.
- **Leave out what you don't need.** Defaults are never written.
- A mistake stops the world from loading. The message lists every problem and its place in the file.

Studio keeps one item on each line. Prettier skips this folder so that stays true.

## Layout

| Key | What it holds |
| --- | --- |
| `format` | Always `1` |
| `id`, `name` | The file name without `.json`, and the name players see |
| `climate` | `highland`, `rift` or `isles`. Sets the sky, light and ground colours |
| `rules` | `regular` (up to 300 collectibles) or `checkpoint` (up to 500) |
| `size` | `standard` is 640 m across, `large` is 960 m |
| `goal` | Collectibles needed to open the next world |
| `ground` | `height` of the flat ground, `sea` level or `null`, and an optional `surface` |
| `look` | Collectible `shape` (`ring`, `coin`, `slice`), `tint` and `size` |
| `light` | `sun`, `fill` and `mist` |
| `start`, `portal` | One each: `id`, `at`, `yaw` |
| `places` | Named areas on the map: `name`, `color`, `shape` (`box`, `circle`, `polygon`), `at`, `size` |
| `routes` | `name`, `skill` and `steps`. A step is `{ "object": "deck-1" }` for a platform, or has its own `id` and `at` on open ground. Add `"checkpoint": true` to save progress there |
| `puzzle` | `name`, `reward` (`jump`, `dash`, `surf` or `null`) and 4, 8 or 12 `pieces` with an optional `hint` |
| `collectibles`, `pickups` | `id` and `at`. Pickups also have a `kind`: `Jump`, `Dash`, `Run` or `Flow bolt` |
| `platforms`, `props` | `style` is a key in [styles.js](styles.js). Platforms can have a `material`, `guides`, `ink`, `arrows`, `color` and `paint`. Props can have `"repeat": true`, which fills their size with whole copies |
| `terrain` | Land shapes. See [terrain](#terrain) and [materials](#materials) |
| `strokes`, `dug` | Brush strokes on the ground, applied in order, and hollows or overhangs |
| `pools` | Water or lava. Each fills the hollow around it up to `at[1]` |
| `paths` | Ground paths: `style`, `width` and `[x, z]` `points` |
| `views` | Camera views. The first five become the arrival tour |

## Terrain

A land shape is described by a few numbers, so it stays sharp at any size and the runner collides with what is drawn. `at` is the middle of its base. Leave out `size` or any option to use the shape's own default, listed in [terrain.js](terrain.js).

```json
{ "id": "lookout", "shape": "plateau", "at": [40, 14, -20], "size": [30, 8, 24], "yaw": 25, "surface": "sand", "edge": 0.3 }
```

| Key | What it does |
| --- | --- |
| `shape` | `hill`, `ridge`, `plateau`, `ramp`, `steps`, `peak`, `boulder`, `crater`, `arch` or `island` |
| `surface`, `sides` | Keys in [surfaces.js](surfaces.js). `surface` is `ground` unless set, which matches the world. `sides` is `auto`, which suits the surface |
| `edge` | How much of the shape its sides take up. `0` is a sheer drop, `1` slopes all the way to the middle |
| `round` | `0` for straight sides, `1` for sides that curve in and out |
| `corner` | `0` for a square outline, `1` for a round one |
| `rough` | `0` is smooth, `1` is very uneven |
| `join` | Metres over which it blends into the ground. `0` is a hard line |
| `merge` | Metres over which it blends into shapes it touches. The smaller of the two counts |
| `steps`, `hollow` | How many terraces, and how deep a crater is from `0` to `1` |
| `float` | `true` leaves it in the air instead of growing it from the ground |

- Shapes turn level, with `yaw`. They can't tip over.
- Runners can climb a slope of about 1.1 metres up for each metre along, and step up 0.8 metres. Steeper land slides them back down.
- `dug` cuts the ground, not land shapes. Use an `arch`, or an `island` with room beneath it, to go under land.

## Materials

`ground.surface`, a shape's `surface` and `sides`, and a platform's `material` all use the keys in [surfaces.js](surfaces.js), such as `grass`, `brick` or `ice`. Their patterns are drawn in metres by [materials.js](materials.js), so bricks stay brick sized however far a piece is stretched.

To add one, give it a name, colour and pattern in `surfaces.js`. For a new pattern, name it there and draw it in `materials.js`. Studio's lists pick both up. Materials change how a piece looks, not how it plays.

[test-world.json](../files/test-world.json) has every platform, prop, material and land shape laid out by type, with steps, gaps, slopes and walls to try moves on.
