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
| `platforms`, `props` | `style` is a key in [styles.js](styles.js). Platforms can have `guides`, `ink`, `arrows`, `color` and `paint` |
| `terrain` | Land shapes. See [terrain](#terrain) |
| `strokes`, `dug` | Brush strokes on the ground, applied in order, and hollows or overhangs |
| `pools` | Water or lava. Each fills the hollow around it up to `at[1]` |
| `paths` | Ground paths: `style`, `width` and `[x, z]` `points` |
| `views` | Camera views. The first five become the arrival tour |
