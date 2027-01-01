# Skybound Studio

[Home](../README.md) · [Scenes](#managing-scenes) · [Editing](#editing) · [Terrain](#terrain) · [Routes](#routes-and-courses) · [Playtesting](#playtesting) · [Saving](#saving-and-sharing) · [File format](../src/worlds/format/README.md)

Studio is the local desktop editor. It can write files in your checkout. Follow the [installation instructions](../README.md#play-locally) through `npm ci`, then run `npm run studio` and visit `http://localhost:41873`. Keep that terminal running. You can edit and test without building the game.

## First course

1. Choose **New level** and **Starter course**. Studio creates the file immediately. Use the flag beside **Play here** to test from the start.
2. Press Esc to return. Follow the orange trail to a tricky gap. Select the landing, press G and drag an axis to shorten the gap.
3. Open **Level → Course**. Double-click a step to frame it and mark an intermediate step as a checkpoint. Check **Bounds** for places where a fall should send the player back.
4. Select the takeoff platform and press F5 to test the jump. Return with Esc, then test from the start and save with Ctrl/Cmd+S.

Each tool has one place on the left rail. The bar at the bottom holds Select, Move, Rotate, Scale and Extrude, with Snap, which also has the display options, beside them. The camera has its own panel under the map. The panel on the right opens when something is selected. Tab hides the panels.

## Managing scenes

Studio opens on the main menu, which has your worlds, the original worlds and every set of levels. A **Legacy** label marks the worlds and levels in the older format. The logo at the top left brings you back to the menu. Click the scene name or press Ctrl/Cmd+K for the same menu as a pop-up. **Back to editor** or Esc closes it. Save and switch keeps the current draft. Discard leaves the last saved version intact.

| Scene | Where Save writes | How players reach it |
| --- | --- | --- |
| New world | One JSON file per world | Add it to world order for portal travel and builds |
| New level | One JSON file per level | Play in Studio or development. A set can list it in Studio, but the game board skips it |
| Legacy world | Browser draft over the original generator | The original remains in the game, apart from its music. Send supported edits separately |
| Legacy level | One JSON file of changes per level | Play it in the game as usual, with the changes in it |

Studio creates `src/worlds/files/` on the first file write. An empty checkout can lack the directory. Each file is named for its stable ID. Run `npm run dev` and append `/?world=your-id` to the server address, replacing `your-id` with the filename without `.json`. This also opens a draft or a file-based level.

Use **⋯** to rename, duplicate or delete a scene made in Studio. Renaming keeps the filename and ID. Duplicating creates a new ID and can copy the open draft. A duplicated level in a set goes beside the source. Legacy scenes can't be renamed, copied or deleted this way.

**Delete** removes the file and unsaved edits after confirmation. First remove a published world from the game. Deleting a level also removes its set entry. Undo at the bottom of the menu is available until the next menu change or the end of the session.

### Templates

A new world or level can start from open ground, or from a finished place such as a river valley, canyon, volcano, tropical islands or sky islands, each with its own land, sky, plants and starting point. Everything in it can be changed.

### Test world

A template for trying new assets, on plain concrete. It has one of every asset, colour, material, effect, gate, path and land shape in rows, open space with rulers by the start, a ring of every kind of ground, and slopes, ledges, gaps and walls to try moves on. Each new one is made from the current asset lists, so later additions are in it.

### World order

Only worlds have **Add to the game** and **Remove from the game**. Save the world and clear the problems on its World page before adding it. Removing it keeps its file as a draft. Drag worlds to reorder them. Players start in the first and each goal opens the next.

Use **Goals and rewards** or **Project → World order** to check the sequence. Legacy goals and outfit or slot thresholds live in [progression.json](../src/worlds/progression.json). File-based worlds keep their goal and optional puzzle reward in their own file and have no outfit or wrap catalogue. For a shared build, include both the added world file and the order change. The build excludes draft worlds and file-based levels.

### Level sets

Drag a level or use its row menu to change its position or set. Click a set title or description to edit it. **New set** inserts a set before Master Trials. Removing a custom set moves its levels to the preceding set. These changes write to [progression.json](../src/worlds/progression.json).

Footwork and Master Trials stay at the ends. Footwork needs at least two original levels and the other original sets need at least one each. Original levels always belong to a set. Trials stay together. Moving a level preserves its wrap. The game board filters out Studio levels and any sets left empty by that filter.

## Editing

Press **?** for shortcuts. Use Ctrl on Windows or Linux and Cmd on macOS for the shortcuts below.

| Action | Controls |
| --- | --- |
| Look around | Drag to orbit, right-drag to look or pan in Orbit, middle-drag to pan, scroll to zoom towards the pointer |
| Travel | WASD or arrows, Q down, E up, Shift faster. Alt-drag orbits during brush work |
| Camera | 1/2/3 for Level, Fly, Orbit. 8/9/0 for Top, Front, Side. F frames the selection, Home goes to the start |
| Edit | Ctrl/Cmd+D duplicates, Delete removes, Ctrl/Cmd+Z undoes, Ctrl/Cmd+Shift+Z redoes |
| Workspace | Tab toggles panels, Ctrl/Cmd+K switches scenes, Ctrl/Cmd+S saves |

Set camera speed under the map. Use **+** to save a view. In a world file the first five views form the arrival tour. **Project → Capture view** saves a picture.

### Scene

Everything placed, by section. Click a row to select it, double-click its name to rename it, or double-click beside the name to go there. Shift or Ctrl/Cmd picks several, and dragging a row moves it into or out of a group. Search finds kinds as well as names. Hover over a row to hide or lock it. That only affects editing, never a playtest or the file.

### Transform

Move (G), Rotate (R), Scale (T) or Extrude (X). Extrude pulls one side and keeps the opposite side fixed. Snap on the toolbar sets the distance and angle. The runner collides with a piece's real shape, however it is bent or tilted. Use Colliders in the display options to inspect it.

### Numbers

Scroll over any number or slider to change it. Shift moves ten times as far and Alt a tenth. Drag a number or its label sideways, or click it to type. A slider's value can be clicked too. Each gesture is one undo step.

## Assets

Scroll sideways through Platforms, Rocks, Plants, Buildings, Decoration and Blocks. Each has several types, with the custom pieces, presets, and the platforms and props made by the game's own builders side by side. **In scene** lists the pieces already in the open scene, and **Saved** holds pieces you kept with Save to library, separately for worlds and levels. Click a piece, then a surface. Shift-click repeats. Copies retain geometry and colour. Scripts, puzzles and reward IDs stay with the original.

### Custom pieces and presets

14 kinds of piece, such as a platform, tree, rock, building, arch and stairs, have settings of their own. Each is listed first in its group as Custom, followed by your presets and ready-made ones marked Adjustable. Set their parts, proportions and colours, and taper, bend, twist or roughen them. The Preset list on a selected piece also has the matching originals from the worlds. The originals can be bent and recoloured but keep their build. **Save as preset** keeps your own settings, and **Manage** renames, updates, duplicates and deletes them. They are saved in [presets.json](../src/studio/presets.json). Changing a preset never changes pieces you have placed.

### Platforms

Choose a preset, and a paint where the game has one. Boards, bricks and arrows keep their size when you resize or extrude. Add up to 24 arrows. Drag each one on the plan, then set its direction, size, chevrons and colour. Edge markings are separate. **Replace with editable platform** swaps an original for the matching style, without its scripted rules. Round, level platforms with equal width and depth have circular collision. Check the landing in a playtest after changing the shape.

### Scatter

In Assets, or Shapes in Terrain, choose **Scatter many**. Set the copies, spread, space between and size variety, then click the ground. Up to 2,000 props, 300 platforms or pickups, or 40 pieces of land are placed as one group. The first click on a group selects all of it, and the next picks out one piece. Escape goes back to the group. Ungroup separates them for good.

### Materials

Give any platform or prop one of 20 materials, either all of it or a part at a time, such as a building's walls, roof and windows. Platforms can have a second one on their sides. Patterns keep their real size as the piece grows. Props can add copies instead of stretching.

### Colours and effects

Platforms, props, land pieces and the ground can take a colour and a finish, such as matte, gloss, metallic, glow or sparkle. Platforms and land have a side colour too. Only platforms and props can be glass.

## Terrain

### Landscapes

Open Landscape in Terrain to shape the whole world. Start from one of 24, such as mountains, canyons, a volcano or sky islands, or press Surprise me. Variations shows six more like it to pick from. The bar along the bottom has the settings that change it most, such as height, size, edges and rivers, and a button to lay the same land out differently. **123** opens every setting at once. **Area** draws a second landscape over part of the first, and **Sky islands** adds floating land. Pick any of them from the list and the bar changes that one. A picture can be used as a height map.

Your sculpting stays on top, and pieces follow the ground.

### Sky islands

Scatter, cluster, ring, spiral or trail them, and set their number, size and look. Each one is an ordinary piece of land, so you can move, reshape or sculpt it. Changing the settings again leaves the ones you edited alone.

### Land

Terrain opens on Shapes. Place a peak, ridge, hill, plateau, sky island, rock, cave or passage, each small and plain, then drag the dots on it to change its size, height and lean. Drag a faint dot to pull the land there, double-click to add a point just there, and press Delete to take one away.

Use the bottom bar to **Add** or **Carve**, adjust roughness and blending, and choose a surface. **Join** runs its foot into the ground, **Extend** brings the ground up or down to meet it wherever you move it, from steep to gentle, and **Apart** leaves it on its own.

**Bottom** looks at a shape from below, so you can drag its underside deeper, wider or to one side, and give it edges and a surface of its own. It does the same for the floor of a cave, passage or pool.

Shapes that touch become one landform. Shift-click several, then **Join** or **Separate** them. Each landform has its own outline colour while you edit. **Ready-made** has a mountain, a range and foothills, each a group of the same basic shapes that you can take apart. Exact numbers are behind the last button. Dig and Grow work on all of it. The Test world template has a mountain with a cave, and a sky island, to pull about.

### Sculpt

In Terrain, Raise and Lower move the land by the height on the slider, once and evenly for each drag. Hold still to keep going. Level flattens to where you start, or that much higher for a plateau. Slope makes a ramp from where you press to where you let go. Smooth, Roughen and Terrace change the surface, and Erase brings back the land underneath.

Dig goes straight in along your view, and Grow pushes land out the way it faces. Both work on walls, ceilings and the underside of an island, and **More** swaps the direction of either. Hold Dig on a bank to make a cave. Random edges makes a brush's outline uneven, and Smooth to jagged takes it from soft lumps to broken rock. Tunnel cuts straight through from one side to the other. Holes and overhangs collide approximately on fine edges.

Shift does the opposite, Ctrl/Cmd smooths and Ctrl/Cmd+Z removes a whole stroke. Use [ and ] to resize the brush, up to 400 m across, and Shift with them to turn it. Each tool keeps its own settings. **More** has ten brush shapes.

### Water and lava

Terrain → Shapes has both as land shapes. Place one and drag its dots like a cave. The blue or orange dot sets how full it is, and any cave, passage or hollow can be filled from the bar too. The same liquid joins where shapes meet, while water and lava stay apart. Low ground lets it out, so on a slope it only holds what its low side can.

The original worlds, and worlds that still have older pools, also have a Pools tab in Terrain. In an original world, click dry ground there to dig and fill one. Fill a hollow uses an existing dip or a tunnel. Pools that meet join. Click existing water to select it. Set the surface height, change it to lava, move it or drain it from the list. Water runs into connected tunnels, and sealed caves stay dry. A pool that is not held in reports itself as dry. Liquid surfaces stay still.

### Paths

Choose a surface and width, then drag to draw. Pick an existing line and drag a section to reshape it. Paths paint the ground. Define timed routes separately.

## World and level settings

The World page has a tile for Settings, Surroundings, Routes, Places, Sound and Playtest, each saying what is in it. In a level it's called Level, with Course and Bounds in place of Routes and Places, and a Player tile. Under the tiles is anything still to do, such as a missing start or portal. The link at the top of each page, or World on the rail, goes back.

### Around the world

Land, sea, clouds, open sky or a dark void, at any height. **No ground** leaves only that and what you place over it. Players who fall go back to where they last stood. It is in World, under Surroundings.

### Surroundings

Under World, pick one of ten skies or set your own colours, stars, sun or moon. Change the clouds' density, height, size and colour, the scenery around the edge, and the light.

### Fog

Set fog thickness and colour in Surroundings. It covers the sky, clouds and scenery as well as the land, while light beams and portals still shine through. Enable **Changes with height** and choose the upper thickness, starting height and rate of change. Low fog fills valleys and leaves the peaks clear.

### Sound

**Around the player** sets what the place sounds like, such as a forest, a cave or a storm. It normally matches the environment. Listen plays it here, and it's heard in playtests and in the game. Water adds its own sound wherever it is.

**Picking up a collectible** sets that sound. It normally matches the collectible's shape.

**Track** sets the music. In a world it normally matches the environment, and a level has none until you choose one. Set its volume and whether it loops. New worlds and levels save all of these in their file. Saving a legacy scene puts its music in the game too, through [music.json](../src/worlds/music.json). Its other sounds stay in the draft.

**Music** in the main menu has every track in the game. Add songs there, play and rename them, or delete ones that nothing uses. **Replace** swaps in a new mix, which keeps the name and every place the song is used. Each song is made as loud as the others, has the silence at its ends trimmed and is joined up where it loops, then goes in `assets/music/`. It's in the Track list straight away. Adding music needs `ffmpeg`, which `brew install ffmpeg` gets. This is a public repository, so only commit songs you can share.

To try a song in one place first, choose an audio file up to 32 MiB under **Try your own**. It plays in place of the track, here and in playtests. **Add to the game** makes it one of the game's tracks and chooses it here. Until then Save leaves it out. Turn off **Trim silent edges** to keep intentional silence. Studio keeps the file in this browser. World and level files and their exports omit it. Legacy project exports embed the audio, so keep private or unlicensed tracks out of shared backups.

### Player

A level gives everyone the same storage slots, badges and gear, whatever they've earned, so it can be harder than the worlds they've reached. Set them under **Level → Player**. A power without its badge is only lent for a few seconds, and level 3 can store two of it. With both kinds of gear, **Starts with** picks the one in use first, and players can swap.

New levels save this in their file. Saving a legacy level puts it in the game too, through [players.json](../src/levels/players.json).

## Routes and courses

### Key items

In a world, place a start, a portal and enough collectibles to meet the goal. The two rule sets allow up to 300 or 500 items. Keep objects inside the world boundary. Choosing an existing start or portal takes you to it. Place a gear crate and pick what it gives under **Gives**. Place Jump, Dash, Run or Flow bolt pickups where players need them.

Each power has its own switches, and the original ones in the game's worlds have them too:

- **Needed to progress:** it comes back soon after it's used, even once the player has its badge. Leave it off for extras, which then take 30 seconds after they're used. Levels don't have this one, as every pickup there comes back quickly.
- **Lends the full charge:** charging beside it, or anywhere on its deck, reaches level II whatever the player's badge. Super Run has no charge, so it doesn't have this one.
- **Needs its badge:** it only appears once the player has that power's badge. Studio always shows it, and a playtest follows the badges you play with.

Place the first puzzle piece to reveal the puzzle name, reward and hints. Use 4, 8 or 12 pieces and give each a clue. A puzzle can grant a power or have no extra reward. Missing hints are advisory. An incomplete puzzle blocks adding the world to the game. The three original worlds list the pieces they already have, and their names, hints and rewards stay in the code.

World settings control collectible shape, tint and scale. To move a collectible in a full legacy world, choose **Key items → Collectible**, select the existing item and click its destination. This preserves its ID and reward ownership.

### Mark a route

Use **World → Routes** for local races or **Level → Course** for a single timed course. Click platforms, pieces or open ground in running order. Give each route at least two steps. Use a separate step for every position, including where two routes cross.

Drag rows to reorder, double-click to frame a step and hover for more options. Mark intermediate checkpoints. Choose posts, arch, hoop, chequered, flags, pad or beacon for the gate. **Invisible** lets your scenery mark the way. The last course step is the finish.

### Level bounds

Keep the start outside every out-of-bounds zone. Draw a box, radius or freeform outline from above, place a box or cover the space below the course. Entering a zone sends the player back to a checkpoint. In a file-based level you can also count touching ground or water as a fall. Course collectibles reset each run and grant no wardrobe rewards.

### Areas

Open Areas and draw a box, radius or freeform outline from above. Each area is a 3D volume with a name and colour. It colours and counts the collectibles inside it, and appears on the map with its label. Extrude pulls its sides, top or base. Where drawn areas overlap, the newest wins. The three original worlds have areas too. Move, recolour, rename or delete them, and use Restore to bring one back. An original area keeps the collectibles the game assigned to it until you change its shape or position. Reward ownership is unchanged.

### Map

The minimap is painted from the edited ground, water, paths, platforms and areas. Click it to travel, or expand it for the full map. Playtests use the same map. Levels have no areas, so their map frames the course.

## Playtesting

Open **World → Playtest** or **Level → Playtest**. Studio remembers the profile across visits. **Play as** loads a baseline and replaces custom choices.

| Baseline | Useful for |
| --- | --- |
| All unlocked | Default. Try the complete collection, gear and two slots |
| New player | Test a clean Playground after onboarding |
| At Saffron Rift | Test the first portal milestone |
| At Solara Isles | Test arrival in the third world |

Set each power to **Locked** or **Level 1–3**, toggle **Extra power slot**, and choose which gear the player owns. **Start holding** gives one unlocked power or nothing. Locking the selected power clears it. For example, compare the same launch with Jump locked, then at level 1 with Jump in hand. Levels have their own slots, badges and gear, so only **Play as** and **Start holding** show there.

- **Play here** or F5 starts on the selected solid piece, otherwise at the view centre with the scene start as fallback. The flag starts at the designated start. File scenes use the game loader on your current draft.
- **Retry** restarts a file-based level attempt. Use an in-game respawn to keep its checkpoint. In a legacy test you can retry from a Studio checkpoint. **Back to Studio** or Esc returns to the editor. Inspect the orange trail of the last run.
- **Measure to next** compares walk, sprint and edge-jump arcs between decks. It ignores obstacles, assistance and takeoff timing. Verify the transfer by playing it.
- Open **Dev tools** or press the backtick key for [warps, save presets and physics controls](DEVELOPMENT.md#developer-tools). Profile changes can reload the scene. Studio keeps undo history and isolates playtest saves from normal play.

## Saving and sharing

**Ctrl/Cmd+S** writes the scene according to the [scene table](#managing-scenes). If Studio warns that a file changed on disk, reopen it to see the outside changes. Saving again replaces that version. Export your draft first if you need both.

**Project → Export project** downloads JSON without changing the game. **Import project** accepts files up to 50 MiB. For a legacy project, save after importing to keep the restored draft. Export browser drafts before clearing site data, changing port or upgrading Studio. Browser storage also holds pinned scenes and library pieces. The files on disk survive clearing site data.

### Legacy scenes

Hover to highlight and click to select, or look under Scene. Move, resize, turn or delete them. Restore original clears the change. Some landmarks are built from separate parts, so nearby decoration, scripts and collision may not follow.

Legacy drafts store overrides. Original piece IDs depend on generation order, so recheck placement after generator changes. Draft limits include 10,000 objects, 4,000 brush strokes, 800 Dig and Grow marks, 500 paths, 150 areas, 150 bounds zones and 100 pools.

**Project → Send edits to game** replaces the original world's file in [edits](../src/worlds/edits/). Check the list of skipped edits. Moving a platform leaves its collectibles in place. Gear crates you add are sent. Other new pieces, terrain, paths and areas stay in Studio. Read [World edits](DEVELOPMENT.md#world-edits) before sharing the result.

Levels don't need that step. **Save** writes everything in an original level to its own file in `src/levels/edits/`, and the game uses it the next time it loads. Moved checkpoints, hoops and finishes count where they are now. A removed gate is no longer needed, and a placed checkpoint counts whenever it's reached. Studio lists anything it couldn't save, such as ramps and curved walls, or the last finish. Touching the ground in a level is still a fall, so land you add there is for looks.

## Checking Studio

After [browser setup](DEVELOPMENT.md#running-checks), run `npm run test:studio` for the editor smoke test. The focused checks below run separately. For example, run `node tests/studio-player.mjs` for profiles. Browser checks use their own test server.

| Area | Scripts under [tests](../tests/) |
| --- | --- |
| Managing scenes and sets | `studio-manage.mjs`, `studio-templates.mjs`, `studio-sets.mjs` |
| Authoring and navigation | `studio-authoring.mjs`, `studio-scene.mjs`, `studio-key-items.mjs`, `studio-routes.mjs` |
| Land and liquids | `studio-landscape.mjs`, `studio-sculpt.mjs`, `studio-mould.mjs`, `studio-caves.mjs`, `studio-land-pieces.mjs`, `studio-bottoms.mjs`, `studio-liquids.mjs` |
| Pieces and traversal | `studio-pieces.mjs`, `studio-shapes.mjs`, `studio-slopes.mjs`, `studio-first-person.mjs` |
| Worlds built in code | `studio-code.mjs` |
| Saving an original level to the game | `studio-level-edits.mjs` |
| The game's music | `studio-music.mjs` |
| What a level gives the player | `studio-level-player.mjs` |
| Geometry and timing | `studio-geometry.mjs`, `studio-performance.mjs` |
