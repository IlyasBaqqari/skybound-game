# World files

Each file in `src/worlds/files/` is one world or level. The game builds it directly, and Studio opens and saves the same file. Nothing is generated from it.

- [format.js](format.js) reads, checks and writes the file. It is the only code that knows this layout.
- [world.js](world.js) builds a world from it in the game.
- [progression.json](../progression.json) lists the worlds players see, in order, and the sets levels come in. A file that isn't listed is a draft: it opens under `npm run dev` and in Studio. `npm run dev:tools` and builds leave it out.

To try one, run `npm run dev` and open `/?world=` followed by its ID.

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
| `type` | `level` for a timed level. Left out for a world. See [levels](#levels) |
| `id`, `name` | The file name without `.json`, and the name players see |
| `code` | The code the world is built on, such as `sunset-street`. See [code](#code) |
| `climate` | `highland`, `rift` or `isles`. Sets the sky, light and ground colours |
| `rules` | `regular` (up to 300 collectibles) or `checkpoint` (up to 500) |
| `size` | `standard` is 640 m across, `large` is 960 m |
| `goal` | Collectibles needed to open the next world |
| `ground` | `height` of the flat ground, `sea` level or `null`, and an optional `surface`, `color` and `effect`. Instead of a sea, `below` can be `{ "kind": "clouds", "at": -8 }`, or `sky` or `void`. `"open": true` takes the ground away and leaves only what is below |
| `land` | The landscape the ground is shaped into. See [landscape](#landscape) |
| `look` | Collectible `shape` (`ring`, `coin`, `slice`), `tint` and `size` |
| `light` | `sun`, `fill` and `mist`, each a share of the usual amount. `1` is normal and can be left out |
| `sky` | Sky colours, clouds and the scenery around the edge. See [sky](#sky) |
| `ambience` | What the place sounds like: a key in [ambience.json](../ambience.json), such as `forest`, `cave` or `none`. Left out, it follows `climate` |
| `music` | `track`, a key in [music.json](../music.json) or `none`, with `volume` from 0 to 1 and `loop`. Anything left out is as usual: the track follows `climate` in a world, and a level has none |
| `pickup` | The sound of picking up a collectible: `ring`, `coin`, `slice` or `none`. Left out, it follows the `shape` in `look` |
| `start`, `portal` | One each: `id`, `at`, `yaw` |
| `places` | Named areas on the map: `name`, `color`, `shape` (`box`, `circle`, `polygon`), `at`, `size` |
| `routes` | `name`, `skill` and `steps`. A step is `{ "object": "deck-1" }` for a platform, or has its own `id` and `at` on open ground. Add `"checkpoint": true` to save progress there. See [steps](#steps) |
| `puzzle` | `name`, `reward` (`jump`, `dash`, `surf` or `null`) and 4, 8 or 12 `pieces` with an optional `hint` |
| `gear` | Crates with equipment inside: `id`, `at` and `item`, which is `glider` or `wingsuit` |
| `changes` | What Studio changed on the parts its code builds. See [parts](#parts) |
| `collectibles`, `pickups` | `id` and `at`. Pickups also have a `kind`: `Jump`, `Dash`, `Run` or `Flow bolt`. Powers can have `"essential": true`, which brings them back quickly even with the badge, and Jump and Dash `"fullCharge": true`, which lends level II beside them. `"needsBadge": true` keeps a power out of the world until its badge is earned |
| `platforms`, `props` | `style` is a key in [styles.js](styles.js). Both can have a `material`, `color`, `sideColor`, `effect` and [`form`](#form). Platforms can also have `guides`, `ink`, `arrows` and `paint`, and props `"solid": true` and `"repeat": true`, which fills their size with whole copies |
| `pieces` | Land pieces, which join into each other. See [land pieces](#land-pieces) |
| `terrain` | Older land shapes, which Studio no longer adds. See [terrain](#terrain) and [materials](#materials) |
| `strokes`, `dug` | Brush [strokes](#strokes) on the ground, applied in order, and [digging and growing](#dug), which can make caves and overhangs |
| `pools` | Water or lava. Each fills the hollow around it up to `at[1]` |
| `paths` | Ground paths: `style`, `width` and `[x, z]` `points` |
| `views` | Camera views. The first five become the arrival tour |

## Code

A world can stand on code of its own, written as freely as the original worlds. `"code": "sunset-street"` builds [src/worlds/code/sunset-street.js](../code/) first, in the game and in Studio, then everything in the file on top. The code exports any of these:

```js
export default {
  // The ground before any brush strokes. `y` is what the file's own settings give.
  height: (x, z, y) => y + 4 * Math.sin(x / 40),
  // Change `top` and `side`, the colours of level and steep ground.
  color(x, y, z, top, side) {},
  // Add anything, with the tools the original worlds use.
  build({ geometry, blocks, platforms, decks, ground, part }) {},
}
```

- `geometry` draws boxes, meshes, leaves and so on. `blocks` holds what is drawn and `platforms` what is solid.
- `decks.platform(x, y, z, w, d, kind, false, base)` builds a house, crate or deck with its collider. Always give the last two.
- `ground(x, z)` is the height of the ground before brush strokes.
- Collectibles, routes, the start and the portal go in the world file.

### Parts

Name anything that should be changed by hand. Studio can move, turn, resize or delete it whole, with its colliders:

```js
part('house-3', [x, y, z], () => decks.platform(x, 7, z, 10, 9.5, 'house', false, y))
```

The point is the middle of its base, and everything built inside belongs to the part. Build in world coordinates as usual. `geometry.rand` starts from a seed of the part's own, so changing one part never changes another.

Studio saves only what is different, by name:

```json
{ "part": "house-3", "to": [12, 20, -30], "scale": [1, 1.2, 1], "turn": [0, 15, 0] }
{ "part": "lamp-2", "removed": true }
```

- **Never rename a part or give its name to something else.** Its changes are found by that name.
- **Never make a name from a place in a list**, as in `'lamp-' + (i + 1)`. Adding or reordering items would hand their changes to different parts. Write the name out beside each item, as [sunset-street.js](../code/sunset-street.js) does, and give a new item a new name wherever it goes.
- A part that was moved stays where it was put, even if the code later moves it. Everything else about it still follows the code.
- Changes to a part the code no longer builds stay in the file, and Studio lists them under Still to do.
- Anything outside a part shows in Studio but can't be selected.
- Change the code or the file, not both by hand. Only Studio writes `changes`.

## Steps

```json
{ "object": "deck-2", "checkpoint": true, "gate": "arch", "color": "#ffd35c" }
{ "id": "over-the-gap", "at": [12, 20, -30], "size": [6, 4, 6], "yaw": 45, "gate": "none" }
```

`gate` is a key in [gates.js](gates.js). Without one, the step looks as it always has. `none` draws nothing, so existing pieces or land can mark the way. `size` is the space players have to enter, for a step with its own place. Checkpoints count from 6 m around that.

## Levels

A level has `"type": "level"` and exactly one route, which is its course. The clock starts with the player and stops at the last step. It has no portal, puzzle or places, and takes three more keys:

| Key | What it does |
| --- | --- |
| `bounds` | Areas that send players back to their last checkpoint, written like `places` |
| `falls` | `"ground": true` and `"water": true` count touching either as a fall |
| `player` | What the player has in this level, such as `{ "slots": 2, "badges": { "jump": 3, "surf": 1 }, "gear": ["wingsuit"] }`. It replaces what they've earned, without changing their save |

In `player`, `slots` is 0 to 3 powers they can store. `badges` gives `jump`, `dash` and `surf` a level from 1 to 3. Level 3 is needed to hold two of the same power. Leave one out and its pickups lend the power for a few seconds instead. `gear` can have `glider` and `wingsuit`, and the first is in use at the start. Without a `player`, a level gives one slot, every badge at level 2 and no gear. The original levels keep theirs in [players.json](../../levels/players.json).

Powers work as they do in a world, except that every pickup comes back soon after its power is used. Falling clears stored powers and brings the pickups back.

A level can be in one of the `levelSets` in `progression.json`, by its `id`. The game can't open these from its level board yet, so they stay out of builds. Numbers in those lists are the original levels.

## Form

`form` holds the settings that shape a piece. Only write the ones you change.

```json
{ "id": "old-oak", "style": "any-tree", "at": [8, 14, 3], "size": [9, 9, 9], "form": { "canopy": "cloud", "layers": 9, "roots": 0.4, "bend": 0.1 } }
```

- **Any piece** takes `taper`, `bulge`, `twist` (degrees), `bend`, `leanX`, `leanZ`, `rough`, `roughSize` and `seed`.
- **Blank pieces** have styles that start with `any-`, such as `any-platform` or `any-tree`. Each has settings of its own, listed with their limits in [generic.js](generic.js). A setting the piece doesn't have is reported with the ones it does.
- Collision follows the shape a piece is given, including bends and tilts. A piece is wrapped in one solid shape, or a few angled ones when it bends, by [hitboxes.js](hitboxes.js). Tilted tops are slopes to run up or slide down. Players run through leaves.

[presets.json](../../studio/presets.json) holds the presets saved in Studio, as `id`, `name`, `type`, `style`, `size` and the same look and `form` keys. The ready-made ones are in [piece-presets.js](../../studio/piece-presets.js). Presets are copied into a piece, so a world file never depends on them.

## Groups

Give platforms, props, pickups, collectibles or land shapes the same `group`, such as `"group": "pine-wood"`, and Studio picks them up as one. The name only has to be shared by the group and used by nothing else. Give a group a name people can read with `"groups": { "pine-wood": "Pine wood" }` at the top of the file. The game ignores it, except that [land pieces](#land-pieces) only join others of their own group.

## Land pieces

Shapes that join each other and the ground, for mountains, caves and sky islands. Mountains are joined first and weathered after, so ridges and gullies carry on from one into the next. The game works out the finished land once, as it loads, then draws it and collides with it from the same numbers. `at` is the middle of the base, before any turn.

```json
"pieces": [
  { "id": "summit", "shape": "peak", "at": [0, 14, -110], "size": [120, 74, 110], "group": "mountain" },
  { "id": "shoulder", "shape": "peak", "at": [40, 14, -88], "size": [76, 42, 72], "group": "mountain" },
  { "id": "cave", "shape": "cave", "at": [0, 14, -92], "size": [40, 14, 32], "group": "mountain" }
]
```

| Key | What it does |
| --- | --- |
| `shape` | `cone` (a plain peak), `peak` (a whole mountain with arms), `ridge`, `mound` (a hill), `mesa` (a plateau), `island`, `ball` (a rock), `cave`, `passage` or `pool` (a basin, open above). `block` and `slab` still load |
| `size`, `turn` | Width, height and depth up to 400 m, and pitch, yaw and roll in degrees. Mountains and islands only turn level, or hang upside down with `[180, 0, 0]` |
| `lean` | How far the top sits from above the base, as `[x, z]` in metres |
| `sharp` | `0` for a round top or corners, `1` for sharp ones. A ball has none |
| `soft` | How gently it joins other pieces, up to 40 m |
| `spread` | How far its foot runs out into the ground, up to 40 m |
| `bumps`, `seed` | How weathered it is, from `0` to `1`, and which version of the shape it is |
| `cliffs` | How much its steep sides stand out in ledges, from `0` to `1` |
| `points` | Up to 24 points dragged on it, each `[x, y, z, dx, dy, dz, reach]`: where on the piece, how far it was pulled and how much of the land follows, all as shares of its size |
| `joined` | `false` keeps it apart from the ground, such as for a sky island. A hollow piece then only cuts its own group |
| `raised` | `true` brings the ground up or down to meet it, wherever it sits |
| `flare` | How far that ground slopes out, from `0` for steep to `1` for gentle. `0.5` unless set |
| `hollow` | `true` takes the shape out of the land instead. Caves, passages and pools always do |
| `liquid`, `level` | `water` or `lava` to fill a hollow piece, and how full: `0` is empty and `1` is up to the rim. It never rises past where the land lets it out |
| `bottom` | The [bottom](#bottoms) of the piece, or the floor of a hollow one |
| `group` | Pieces only join others with the same group. Those without one count as a group together |
| `surface`, `sides`, `color`, `sideColor`, `effect` | As for [terrain](#terrain). A hollow piece is `rock` unless set |

Make walls and roofs at least 2 m thick, as the land is kept on a 0.75 m grid.

### Bottoms

`"bottom": { "deep": 18, "flat": 0.6, "lean": [3, -2], "bumps": 0.4, "surface": "stone" }` shapes the underside of a piece, or the floor of a hollow one. Every key is optional. A mountain only has a bottom when it is not `joined`, and keeps these settings for later when it is.

| Key | What it does |
| --- | --- |
| `deep` | How far down it goes, from 1 to 400 m. Mountains are measured from their base, and rocks, caves and passages from their middle. Islands and basins are as deep as their `size` is tall instead |
| `flat` | `0` comes to a point and `1` is flat, with steep sides |
| `lean` | How far its lowest part sits to one side, as `[x, z]` in metres |
| `bumps` | How weathered it is, from `0` to `1`. The same as the rest unless set |
| `surface` | Any [surface](#terrain), or `auto` to match the rest |

## Terrain

These are from before [land pieces](#land-pieces). Worlds that have them keep them, and Studio can still move, resize and delete them.

A land shape is described by a few numbers, so it stays sharp at any size and the runner collides with what is drawn. `at` is the middle of its base. Leave out `size` or any option to use the shape's own default, listed in [terrain.js](terrain.js).

```json
{ "id": "lookout", "shape": "plateau", "at": [40, 14, -20], "size": [30, 8, 24], "yaw": 25, "surface": "sand", "edge": 0.3 }
```

| Key | What it does |
| --- | --- |
| `shape` | `hill`, `ridge`, `plateau`, `mesa`, `ramp`, `steps`, `peak`, `spire`, `dune`, `boulder`, `sphere`, `crater`, `arch` or `island` |
| `surface`, `sides` | Keys in [surfaces.js](surfaces.js). `surface` is `ground` unless set, which matches the world. `sides` is `auto`, which suits the surface |
| `seed` | Any whole number up to `9999`. Each one gives a different uneven pattern. Without it, the pattern comes from the `id` |
| `edge` | How much of the shape its sides take up. `0` is a sheer drop, `1` slopes all the way to the middle |
| `round` | `0` for straight sides, `1` for sides that curve in and out |
| `corner` | `0` for a square outline, `1` for a round one |
| `rough`, `bumps` | How uneven the outline and the surface are. `bumps` follows `rough` unless set |
| `scale`, `crag` | The size of the bumps, and how sharp they are |
| `taper`, `bend` | Narrows one end, and curves the outline, from `-1` to `1` |
| `bulge` | Swells the sides out, or draws them in below `0` |
| `ledges`, `ledge` | How many ledges ring the sides, and how deep they are |
| `leanX`, `leanZ` | Makes one side steeper than the other |
| `dome`, `tiltX`, `tiltZ` | Rounds or dishes the top, and tilts it by up to 35 degrees |
| `cap`, `capSurface` | How far a second surface, such as snow, reaches down from the top |
| `join` | Metres over which it blends into the ground. `0` is a hard line |
| `merge` | Metres over which it blends into shapes it touches. The smaller of the two counts |
| `steps`, `soft` | How many terraces, and how rounded they are |
| `landing` | How much of a ramp's top is flat |
| `hollow`, `rim` | How deep a crater is, and how wide its rim is |
| `gap`, `rise`, `square` | The width, height and squareness of an arch's opening |
| `belly`, `drip` | How deep and how rough the underside of an island is |
| `color`, `sideColor`, `effect` | See [materials](#materials) |
| `strokes` | Brushwork on this shape. `at` is `[x, z]` as a share of its size, from the middle, so it moves and turns with the shape |
| `float` | `true` leaves it in the air instead of growing it from the ground |

- Shapes turn level, with `yaw`. They can't tip over.
- Runners can climb a slope of about 1.1 metres up for each metre along, and step up 0.8 metres. Steeper land slides them back down. They can vault low ledges with a flat top, but can't run along land or kick off it.
- `dug` works on land shapes as well as the ground. See [dug](#dug).
- A stroke can have a `tip` from [brush.js](brush.js), with `turn` in degrees and `stretch`. Balls in `dug` also take `tall`. `target` is `ground` or `shapes` when a stroke only applies to one. `uneven` is how far its edge strays from that shape, from 0 to 1, `jagged` takes the edge from smooth lumps at 0 to broken rock at 1, and `seed` picks the pattern.

## Landscape

`land` is a recipe, not a list of heights, so it stays small and gives the same land every time. [landscape.js](landscape.js) turns it into ground and lists every setting with its limits.

```json
"land": {
  "clearing": { "at": [0, 0], "radius": 14 },
  "cover": { "high": { "surface": "snow", "at": 70, "fade": 0.3 }, "sides": "stone" },
  "layers": [{ "id": "land-1", "pattern": "ridges", "seed": 7, "height": 110, "size": 260 }]
}
```

| Key | What it does |
| --- | --- |
| `layers` | Up to 12, laid over each other in order. Each has a `pattern`, a `seed` and any settings that differ from the usual. `mix` is `blend`, `add`, `highest` or `lowest`. `area` keeps it to a circle, with `at`, `radius` and `fade` |
| `clearing` | Level ground to start from, whatever the land does around it |
| `cover` | A second surface `low` down, another `high` up, and one for steep `sides` |
| `islands` | The settings the sky islands were made with: `layout`, `seed`, `surface` and those in [islands.js](islands.js). The islands themselves are in `pieces`, so they can be edited. Their IDs start with `sky-island-` |

## Strokes

```json
{ "id": "stroke-1", "mode": "Raise", "path": [[10, 4], [18, 6]], "radius": 14, "strength": 4 }
```

A stroke with a `path` of `[x, z]` points moves the land under it once, however it was drawn. `mode` is `Raise`, `Lower`, `Flatten`, `Smooth`, `Restore`, `Plateau`, `Slope`, `Roughen` or `Terrace`. `level` is the height `Flatten` and `Plateau` work to, and where a `Slope` starts. `end` is where the slope finishes. Strokes with an `at` instead of a `path` are single stamps.

## Dug

Each item in `dug` has an `id`, a `mode` of `Dig` or `Grow` and a `radius`, and is one of two kinds:

- **A stroke** has a `path` of `[x, y, z, nx, ny, nz]` points: a place on the land's surface, then the way to push. That is the way the land faces there, or back towards the camera for one made straight along the view. It moves that surface in or out by `strength` metres, evenly along the path, with `hardness` for its edges. `on` lists the land shapes it was made on. Shapes that aren't listed are left alone. A stroke on a single shape moves and turns with it, and `from` is the `[x, y, z, yaw]` that shape had when the stroke was made.
- **A ball** has `at` instead, and cuts or adds a sphere with crisp edges. Studio's Tunnel makes a row of them.

[mould.js](mould.js) works out the strokes and [volume.js](volume.js) draws and collides with the result.

## Materials

`ground.surface`, a shape's `surface` and `sides`, and a platform's `material` all use the keys in [surfaces.js](surfaces.js), such as `grass`, `brick` or `ice`. Their patterns are drawn in metres by [materials.js](materials.js), so bricks stay brick sized however far a piece is stretched.

To add one, give it a name, colour and pattern in `surfaces.js`. For a new pattern, name it there and draw it in `materials.js`. Studio's lists pick both up. Materials change how a piece looks, not how it plays.

A platform's `sides` is a second material for its sides. A prop made of several parts can have `materials` instead of `material`, with one for each part, such as `{ "wall": "brick", "roof": "tile", "glass": "crystal" }`. Parts that aren't listed keep their own look. `partsOf` in [styles.js](styles.js) gives the parts of a piece.

`color` changes the main colour and `sideColor` the sides. `effect` is how the piece catches the light: `matte`, `satin`, `gloss`, `metallic`, `glow`, `pearl`, `sparkle` or `glass`. It works over any material. Land and the ground can't be `glass`.

## Sky

Everything is optional, and a world without `sky` looks like the originals.

```json
"sky": { "preset": "sunset", "stars": 0.2, "clouds": { "amount": 0.7, "height": 90 }, "edge": { "kind": "mesas", "height": 1.4 } }
```

| Key | What it does |
| --- | --- |
| `preset` | A key in [sky.js](sky.js), such as `dawn`, `sunset`, `night` or `storm`. The keys below change parts of it |
| `top`, `horizon`, `haze`, `sun` | Colours |
| `stars`, `disc` | How many stars from `0` to `1`, and `none`, `sun` or `moon` |
| `clouds` | `amount`, `height` in metres, `size`, `flat` and `color` |
| `fog` | Makes the fog change with height: its thickness `above`, the height it starts to change `from`, and how many metres it changes `over`. Below that it is as thick as `light.mist` |
| `edge` | The far scenery: `kind`, `amount`, `height`, `fade` and `color`. It is only decoration, beyond where players can go |

[test-world.js](../../studio/templates/test-world.js) makes the Test world, which Studio offers as a start for new worlds. It lays out one of everything from the same lists the game uses, so a new style, material, effect or setting is in the next one made.
