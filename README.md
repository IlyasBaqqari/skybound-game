# Skybound

You need Node.js 24+, or 22.13+ on the 22.x line, and a WebGL 2 browser.

- **Play:** run `npm ci`, then `npm run build`, and open `dist/index.html`. The single file works offline.
- **Develop:** run `npm ci`, then `npm run dev -- --port 3000 --strictPort`.
- **Edit worlds:** run `npm run studio` after installing dependencies. Open [Skybound Studio](http://localhost:41873) in a desktop browser. It runs only on your computer. New worlds save as files the game loads directly.
- **Test and tweak:** run `npm ci`, then `npm run dev:tools`. See [developer tools](#developer-tools).

### Skybound Studio

Each tool has one place on the left rail. The bar at the bottom holds Select, Move, Rotate, Scale and Extrude, with Snap, which also has the display options, beside them. The camera has its own panel under the map. The panel on the right opens when something is selected. Tab hides the panels.

Studio opens on the main menu, which has your worlds, the original worlds and every set of levels. A **Legacy** label marks the worlds and levels in the older format. The logo at the top left brings you back to the menu. Click the scene name or press Ctrl/Cmd+K for the same menu as a pop-up. **Back to editor** or Esc closes it. Save and switch keeps the current draft. Discard leaves the last saved version intact.

To build a test route, choose **New level**, pick **Starter course**, then **Play here**. **Retry** returns to the latest Studio checkpoint and **Back to Studio** (Esc) returns to the editor. The orange line shows your last attempt.

**Worlds and levels you make**

New worlds and levels live in [src/worlds/files](src/worlds/files/), one readable file each. They start with a free name, such as New world (1), which you can change. Save writes the file and the game loads it as it is. The [format guide](src/worlds/format/README.md) covers editing by hand. The three original worlds and the 28 original levels use the older format, with their own tools below.

- **World:** its first page has a tile for Settings, Surroundings, Routes, Places, Music and Playtest, each saying what is in it. In a level it's called Level, with Course and Bounds in place of Routes and Places. Under the tiles is anything still to do, such as a missing start or portal. The link at the top of each page, or World on the rail, goes back.
- **Key items:** the things a world is played with have a page of their own on the rail: the start, the portal, crates with the paraglider or wingsuit in them, collectibles, powers and puzzle pieces. There is one start, one portal and one of each crate, so choosing one that is already placed goes to it. A puzzle's name, reward and hints appear there with its first piece.
- **Levels:** a level has one timed course and the same tools as a world. It starts from your level start, saves at checkpoints and ends at the last step. Bounds draws the areas that send players back, and the Level panel can also count touching the ground or water as a fall. New levels open in development and Studio, and aren't part of the game's own level list.
- **Courses and routes:** both use one editor. Click platforms, pieces or open ground to add steps. They are listed like the scene, so you can drag to reorder them, double-click to go to one and hover for more. Each step can be a checkpoint and has a gate: posts, arch, hoop, chequered, flags, pad, beacon or Invisible, which leaves your own pieces or land to mark the way.
- **Landscapes:** Landscape, in Terrain, shapes the whole world. Start from one of 24, such as mountains, canyons, a volcano or sky islands, or press Surprise me. Variations shows six more like it to pick from. The bar along the bottom has the settings that change it most, such as height, size, edges and rivers, and a button to lay the same land out differently. **123** opens every setting at once. **Area** draws a second landscape over part of the first, and **Sky islands** adds floating land. Pick any of them from the list and the bar changes that one. A picture can be used as a height map. Your sculpting stays on top, and pieces follow the ground.
- **Sky islands:** scatter, cluster, ring, spiral or trail them, and set their number, size and look. Each one is an ordinary piece of land, so you can move, reshape or sculpt it. Changing the settings again leaves the ones you edited alone.
- **Around the world:** land, sea, clouds, open sky or a dark void, at any height. **No ground** leaves only that and what you place over it. Players who fall go back to where they last stood. It is in World, under Surroundings.
- **Level sets:** the menu lists levels by set. Drag a level to another set or place, or use the list on its row. Click a set's name or description to change it, and use New set to add one. The game's own level board uses the same sets. The first set and Master Trials stay in place, the trials stay together, and the original sets can't be emptied, because outfits and trials depend on them. Levels made in Studio can go in a set, but the game can't open them from its board yet.
- **World order:** drag the worlds in the menu to reorder them. **Goals and rewards** sets which worlds players see, what opens each one and what it gives. A world that isn't in the list is a draft that only you can see. To try one in the game, run `npm run dev` and open `/?world=` with its file name.
- **Land:** Terrain opens on Shapes. Place a peak, ridge, hill, plateau, sky island, rock, cave or passage, each small and plain, then drag the dots on it to change its size, height and lean. Drag a faint dot to pull the land there, double-click to add a point just there, and press Delete to take one away. A bar along the bottom has the rest: **Add** or **Carve** out, its shape, how smooth or jagged it is, how gently it blends, and its surface. **Join** runs its foot into the ground, **Extend** brings the ground up or down to meet it wherever you move it, from steep to gentle, and **Apart** leaves it on its own. **Bottom** looks at a shape from below, so you can drag its underside deeper, wider or to one side, and give it edges and a surface of its own. It does the same for the floor of a cave, passage or pool. Shapes that touch become one landform. Shift-click several, then **Join** or **Separate** them. Each landform has its own outline colour while you edit. **Ready-made** has a mountain, a range and foothills, each a group of the same basic shapes that you can take apart. Exact numbers are behind the last button. Dig and Grow work on all of it. The Test world template has a mountain with a cave, and a sky island, to pull about.
- **Materials:** give any platform or prop one of 20 materials, either all of it or a part at a time, such as a building's walls, roof and windows. Platforms can have a second one on their sides. Patterns keep their real size as the piece grows. Props can add copies instead of stretching.
- **Templates:** a new world or level can start from open ground, or from a finished place such as a river valley, canyon, volcano, tropical islands or sky islands, each with its own land, sky, plants and starting point. Everything in it can be changed.
- **Test world:** a template for trying new assets, on plain concrete. It has one of every asset, colour, material, effect, gate, path and land shape in rows, open space with rulers by the start, a ring of every kind of ground, and slopes, ledges, gaps and walls to try moves on. Each new one is made from the current asset lists, so later additions are in it.
- **Managing worlds:** the ⋯ button on a world, or on a level made in Studio, renames it, duplicates it, adds it to the game or takes it out, or deletes it. A world in the game has to be removed from it before it can be deleted. Deleting asks first, and can be undone from the bottom of the menu until your next change there or until Studio closes.
- **Testing:** playtests use the game's own loader. In World, under Playtest, choose how far through the game the player is, their powers, power levels and gear, and a power to start with. Every playtest starts from that save until you change it. The [developer tools](#developer-tools) are there too, from the bar at the top or the **`` ` ``** key.

**Every scene**

- **Numbers:** scroll over any number or slider to change it. Shift moves ten times as far and Alt a tenth. Drag a number or its label sideways, or click it to type. A slider's value can be clicked too. Each gesture is one undo step.
- **Custom pieces and presets:** 14 kinds of piece, such as a platform, tree, rock, building, arch and stairs, have settings of their own. Each is listed first in its group as Custom, followed by your presets and ready-made ones marked Adjustable. Set their parts, proportions and colours, and taper, bend, twist or roughen them. The Preset list on a selected piece also has the matching originals from the worlds. The originals can be bent and recoloured but keep their build. **Save as preset** keeps your own settings, and **Manage** renames, updates, duplicates and deletes them. They are saved in [presets.json](src/studio/presets.json). Changing a preset never changes pieces you have placed.
- **Scatter:** in Assets, or Shapes in Terrain, choose **Scatter many**. Set the copies, spread, space between and size variety, then click the ground. Up to 2,000 props, 300 platforms or pickups, or 40 pieces of land are placed as one group. The first click on a group selects all of it, and the next picks out one piece. Escape goes back to the group. Ungroup separates them for good.
- **Colours and effects:** platforms, props, land pieces and the ground can take a colour and a finish, such as matte, gloss, metallic, glow or sparkle. Platforms and land have a side colour too. Only platforms and props can be glass.
- **Surroundings:** under World, pick one of ten skies or set your own colours, stars, sun or moon. Change the clouds' density, height, size and colour, the scenery around the edge, and the light.
- **Fog:** also in Surroundings. Set its thickness and colour. It covers the sky, clouds and scenery as well as the land, while light beams and portals still shine through. **Changes with height** makes it clear or thicken further up: choose how thick it is there, the height it starts to change and how gradually. Low fog fills valleys and leaves the peaks clear.
- **Assets:** pieces are sorted by what they are: Platforms, Rocks, Plants, Buildings, Decoration and Blocks, in a row that scrolls sideways. Each has several types, with the custom pieces, presets, and the platforms and props made by the game's own builders side by side. In scene lists the pieces already in the open scene, and Saved holds pieces you kept with Save to library, separately for worlds and levels. Click a piece, then a surface. Shift-click repeats. A world has one start and one portal, so once placed their cards select them instead. Checkpoint and finish gates work during a playtest. Copies of scene pieces hold geometry and colour, not scripts, puzzles or reward IDs.
- **Platforms:** choose a preset, and a paint where the game has one. Boards, bricks and arrows keep their size when you resize or extrude. Add up to 24 arrows. Drag each one on the plan, then set its direction, size, chevrons and colour. Edge markings are separate. Replace with editable platform swaps an original for the matching style, without its scripted rules. Round, level platforms with equal width and depth have circular collision. The runner collides with a piece as it is drawn, including any bend, twist or tilt.
- **Areas:** open Areas and draw a box, radius or freeform outline from above. Each area is a 3D volume with a name and colour. It colours and counts the collectibles inside it, and appears on the map with its label. Extrude pulls its sides, top or base. Where drawn areas overlap, the newest wins. The three original worlds have areas too. Move, recolour, rename or delete them, and use Restore to bring one back. An original area keeps the collectibles the game assigned to it until you change its shape or position. Reward ownership is unchanged.
- **Map:** the minimap is painted from the edited ground, water, paths, platforms and areas. Click it to travel, or expand it for the full map. Playtests use the same map. Levels have no areas, so their map frames the course.
- **Original levels:** the Level panel shows a level's start, checkpoints, finish and out of bounds boxes. Under Bounds, draw a box, radius or freeform outline, place a box, or cover everything below the course. Entering one sends the player back to their last checkpoint. These stay in Studio's drafts and playtests, like other level edits.
- **Water and lava:** Terrain → Shapes has both as land shapes. Place one and drag its dots like a cave. The blue or orange dot sets how full it is, and any cave, passage or hollow can be filled from the bar too. The same liquid joins where shapes meet, while water and lava stay apart. Low ground lets it out, so on a slope it only holds what its low side can. The original worlds, and worlds that still have older pools, also have a Pools tab in Terrain. In an original world, click dry ground there to dig and fill one. Fill a hollow uses an existing dip or a tunnel. There is one liquid at any point on the map: pools that meet join, and clicking existing water selects it. Set the surface height, change it to lava, move it or drain it from the list. Water runs into connected tunnels, and sealed caves stay dry. A pool that is not held in reports itself as dry. Liquids are still surfaces, not a flow simulation.
- **Sculpt:** in Terrain, Raise and Lower move the land by the height on the slider, once and evenly for each drag. Hold still to keep going. Level flattens to where you start, or that much higher for a plateau. Slope makes a ramp from where you press to where you let go. Smooth, Roughen and Terrace change the surface, and Erase brings back the land underneath. Dig goes straight in along your view, and Grow pushes land out the way it faces. Both work on walls, ceilings and the underside of an island, and **More** swaps the direction of either. Hold Dig on a bank to make a cave. Random edges makes a brush's outline uneven, and Smooth to jagged takes it from soft lumps to broken rock. Tunnel cuts straight through from one side to the other. Holes and overhangs collide approximately on fine edges. Shift does the opposite, Ctrl/Cmd smooths and Ctrl/Cmd+Z removes a whole stroke. Use [ and ] to resize the brush, up to 400 m across, and Shift with them to turn it. Each tool keeps its own settings. **More** has ten brush shapes.
- **Paths:** choose a surface and width, then drag to draw. Pick an existing line and drag a section to reshape it. This edits the painted path network, not meshes or race routes.
- **Scene:** everything placed, by section. Click a row to select it, double-click its name to rename it, or double-click beside the name to go there. Shift or Ctrl/Cmd picks several, and dragging a row moves it into or out of a group. Search finds kinds as well as names. Hover over a row to hide or lock it. That only affects editing, never a playtest or the file.
- **Original pieces:** hover to highlight and click to select, or look under Scene. Move, resize, turn or delete them. Restore original clears the change. Some landmarks are built from separate parts, so nearby decoration, scripts and collision may not follow.
- **Transform:** Move (G), Rotate (R), Scale (T) or Extrude (X). Extrude pulls one side and keeps the opposite side fixed. Snap on the toolbar sets the distance and angle. The runner collides with a piece's real shape, however it is bent or tilted. Colliders there shows it.
- **Navigate:** drag to orbit or right-drag to look around. The camera panel has Level, Fly and Orbit modes, speed, and buttons to frame the selection, the start or a side view. Use WASD or arrows, Q and E for height and Shift for speed. F frames the selection. Alt-drag orbits while a brush is active. The + in the camera panel saves a view.
- **World rules:** World shows the collectible count and reward tiers, and sets the collectible shape, tint and scale. In a full world, pick Collectible in Key items, choose an existing one and click its destination. IDs and reward ownership stay unchanged. Collectibles placed in levels reset each run and do not buy rewards.
- **Test:** F5 or Play here starts on the selected platform, or where the view is centred. You start with everything unlocked. Use the developer tools to try an earlier point in the game. Measure to next compares walk, sprint and edge-jump arcs between two decks. It ignores obstacles, assistance and takeoff timing.
- **Music:** choose an audio file up to 32 MiB. Turn off Trim silent edges to keep intentional silence. Audio stays local and is embedded in exports, so don't commit exports containing private or unlicensed music.
- **Save:** Ctrl/Cmd+S writes a world file, or stores one draft per scene in this browser for original worlds and levels. Use Project → Export for a JSON backup before clearing site data or changing port. A Studio update can clear drafts, pinned scenes and saved pieces kept in the browser. World files are never touched. Playtest progress is kept apart from the normal game profile.
- **Send edits to game:** in the three original worlds, Project → Send edits to game writes your changes to original pieces to a file for that world. The normal game, developer tools and builds then use it. See [world edits](documentation/DEVELOPMENT.md#world-edits) for what is left out.

For original worlds and levels, the editor saves overrides, not rewritten world generators. In drafts, original piece IDs depend on generation order, so keep an export and recheck placement if a generator changes. Limits per draft: 10,000 objects, 4,000 strokes, 800 Dig and Grow marks, 500 paths, 150 areas and 100 pools. Exported projects do not change the game.

After browser setup, run `npm run test:studio` for editing, saving and playing, and `node tests/studio-authoring.mjs` for scenes, areas, arrows, pools and paths. `node tests/studio-sculpt.mjs` tries every sculpting tool, `node tests/studio-landscape.mjs` covers landscapes, surroundings and sky islands, and `node tests/studio-sets.mjs` covers level sets. `node tests/studio-mould.mjs` covers Dig and Grow, `node tests/studio-slopes.mjs` walking, sliding and vaulting on land, `node tests/studio-caves.mjs` tunnels, ceilings and overhangs, `node tests/studio-land-pieces.mjs` land pieces, `node tests/studio-bottoms.mjs` their bottoms, `node tests/studio-liquids.mjs` water and lava shapes, `node tests/studio-scene.mjs` the scene list, `node tests/studio-routes.mjs` routes and courses, `node tests/studio-key-items.mjs` key items, number fields and fog, `node tests/studio-pieces.mjs` materials and collision on edited pieces, `node tests/studio-shapes.mjs` turned and tilted pieces, `node tests/studio-player.mjs` what a playtest starts with, and `node tests/studio-first-person.mjs` the first person view in caves and pools and beside tilted pieces. `node tests/studio-geometry.mjs` checks brushes, digging, liquids, extrusion and landscape files. `node tests/studio-performance.mjs` times 50 picks and height stamps on both grid layouts, without GPU work. These start their own server and keep any worlds they make in memory, so your files are safe.

### Developer tools

Jump to any world or level, tune the physics and try things out without risking your save.

1. Run `npm ci` the first time, then `npm run dev:tools`.
2. Open the address it prints.
3. Press the **`` ` ``** key while you play, or pause and choose **Dev Tools**.

- **Presets and warps:** start from a ready-made save, or go straight to a landmark, level or checkpoint.
- **Physics and powers:** change speed, gravity, jumps, flight and Flow. Press **C** to compare with the normal game.
- **Shapes:** press **B** to see collision boxes. Turn on edge jump zones, pickup ranges and level gates in **HUD & Shapes**.
- **Camera:** press **V** to change view or **F** to fly the camera around.
- **Your save:** it's backed up before your first change. Choose **Restore My Save** to get it back.
- **Started fresh?** Each address has its own save. To use the one from `npm run dev` above, stop that server and run `npm run dev:tools -- --port 3000 --strictPort`.

Playtests in Skybound Studio have them too. `npm run dev` and builds don't. The [developer guide](documentation/DEVELOPMENT.md#developer-tools) lists every shortcut.

### Development

`npm run fix` applies lint fixes and formats the game JavaScript. `npm run lint` and `npm run format:check` check without writing.

Browser tests need Chromium. After `npm ci`, run `npm run test:install` once per machine and after upgrading Playwright. It installs into this checkout's ignored `.playwright/` directory.

See the [developer guide](documentation/DEVELOPMENT.md) for the code map and tests, and [AGENTS.md](AGENTS.md#check) for which checks to run.

## First run

Start with Meadow Run, Amber Crossing and Wall Garden. Select Continue after Wall Garden to enter Highland Park. The two short Playground cards explain exploration and how to change modes. The wardrobe, Progress and mode buttons appear after the second card. Return to Levels whenever you want to take the Footwork skill check, Frostline Pass.

Each world gets a short tour on the first visit. When control returns in Saffron Rift or Solara Isles, select the outfit card to view or equip the new starter look. The game remembers completed tours and training progress in this browser. Players with existing records or collectibles keep their progress and rewards.

## Controls

- Move with WASD or the arrow keys. Drag to look, or turn with Z and X. Press M for the map.
- With Auto-run off, double-tap W or Up within 270 ms and keep holding the second press to sprint. Release to slow down. At the open-world boundary your runner automatically turns inland.
- Space jumps. Hold either Shift key to charge a stored power and release it to fire. Tap Shift to start a Super Run. Q uses your equipped gear and E starts a Flow Charge. O or G opens the Gear menu.
- On touch screens, use the stick to move and swipe to look. Tap the runner to toggle sprinting. To put the stick on the right and the buttons on the left, switch on **Swap controls** in Settings. The jump arrow always jumps. Hold the coloured power button beside it to charge the next stored power. The gear button is dimmed until you can use it, and Flow Charge appears when it's ready. In portrait, speed and altitude sit beside the map.
- R respawns you at your last checkpoint. Escape pauses the game. Pause also leads to Levels, Progress, Gear and Settings. Tap the gear button beside the collectible count to open the Gear menu.
- Switch on **First person** in Settings to see through the runner's eyes. Look down to see their body. You keep control of the view while they stand idle, and it follows their face when they crash. It goes underwater with them after a dive, and a Super Run over water splashes it. Kicking off a wall or sliding down a hill turns the view to face the way they're going, and looking the other way stops it. Portals switch the picture off like an old television and back on in the next place. World tours and Super Run wall hits are still shown from outside. Super Jump tints the view in its colour until the top of the climb, and Super Dash and Super Run do for as long as they last. The view bobs with each step unless your device asks for reduced motion. The setting is saved locally.
- Switch on **Auto-run** in Pause to move forward automatically. Press W once to sprint and again to return to normal speed. Hold S, Down or pull the stick back to stop, including when using a portal. The setting is saved locally. Flight keeps manual controls.
- The key list in the corner is on by default. Switch off **Show controls** in Pause to hide it for good. The rest of the HUD fades out after six seconds without input and returns as soon as you touch anything.
- While you're gliding, a rail above the speed shows your height over the ground, and in water it shows your depth. On foot, a warning appears once a fall is going to be too far to land.

## Flow powers

Each world has a hidden jigsaw. Press J or tap the puzzle counter to see your pieces. A new player starts without stored powers. In timed levels, collect powers directly from the course. You have full use of each pickup regardless of your puzzle progress. The advanced trials show two or three slots according to the longest sequence in that course. You can still chain Flow and see your combo in timed levels. The meter and Flow Charges only appear in the open world.

Solve puzzles in any order. Each picture grants its own power. The first completed puzzle also unlocks **Flow and one power slot**. The second adds its power only. The third adds another slot. Collecting 450 slices in Solara Isles independently adds one slot, for a maximum of three.

Select the collectible counter in the open world to see your progress toward the next reward. The rewards track shows locked outfits as grey silhouettes.

| World | Pieces | Power |
| --- | --- | --- |
| Highland Park | 8 blue | Super Jump |
| Saffron Rift | 8 purple | Super Dash |
| Solara Isles | 12 yellow | Super Run |

The puzzle panel gives a clue for a missing piece. Look for the glowing columns above landmarks. Grab a Flow Charge to light up the remaining pieces for ten seconds. The final piece pauses play and snaps into the finished picture. Press Continue to return to the same spot.

Before you finish the matching puzzle, Highland's blue pickups launch you 13 m immediately, the Rift's purple pads aim and fire a dash across their gap, and yellow pickups start an eight-second run. Each jigsaw has its own save. Finishing one also adds extra pickups for that power around every world.

**Flow Charge:** chains and green Flow Charge pickups fill the nine-point gauge. Reach ×3 to bank the chain's first points. Quick hops up a hill end the chain. With a full gauge, press E for four seconds of lighter gravity. If it runs out in the air, it lasts until you land. This works on every jump, and a Super Jump rises about 40% higher.

**Falls:** a drop of 16 m or more is fatal. The lighter gravity of a Flow Charge or Super Run raises that to 25 m. Your arms start to stir just before that point, and flail once you've fallen too far to land safely. A crash throws you with the speed you came in at, over whatever's around you. If you tumble into water, you float there until you respawn.

**Storage:** the Playground holds one of each power. The oldest fires first and its slot is slightly larger. A pickup you can't use yet, because you've just taken it or have no room, shrinks to a small glowing ball. The orb grows back there as soon as you can take it. Step off a pickup before collecting it a second time.

### Power badges

Finishing a puzzle earns that power's badge at level I. The small shield beside a badge shows its level, and its question mark explains each level reached. Levels II and III can't be earned yet. Only the [developer tools](documentation/DEVELOPMENT.md#developer-tools) set them. Courses always lend level II, and marked launch pads lend the full charge.

| Power | Level I | Level II adds | Level III adds |
| --- | --- | --- | --- |
| Super Jump | 15 m | 30 m | Two stored, a banked jump and a mid-air follow-up |
| Super Dash | 15 m | 27 m | Two stored and aiming up to 45° up or down |
| Super Run | Ground and water. Hills burn through it | Hill climbs | Two stored and a long leap off steep hills |

- **Super Jump** needs solid ground. Hold for 0.625 seconds for level I, or 1.25 seconds for the full height. At level III, stand still at full charge and then move to bank the jump for five seconds. The glow around you pulses before it runs out. Press Shift to launch, even in the air. You can also charge a second jump while the first one flies.
- **Super Dash** charges in 0.375 or 0.9 seconds and also works in the air. The ghost shows where you'll arrive. Let go early and you drop from where you are, and can't charge again until you land. Hold forward to carry speed out of the dash.
- **Super Run** lasts 20 seconds on flat ground. Hitting anything solid ends it in flames. A half-pipe launch uses up the rest of the run. Jumping off a steep hill costs three seconds.

Press Space or tap Jump during a charge to cancel it and keep the power.

Rings, coins and orange slices collect within 2.25 m horizontally. For the first 0.36 seconds after landing, the radius grows to 2.85 m. A separate vertical check keeps collectibles on distant floors out of reach.

## Movement

Steer in the air to curve your trajectory. Pressing back brakes gradually. Line up tight turns on the ground before takeoff. Running and swimming both start at 9 m/s. Sprinting takes you from 11 m/s to 15 m/s in about 1.7 seconds. Sprint has no cooldown or stamina limit. Faster jumps travel farther with a lower arc.

Jump again within 180 ms of landing to chain jumps. Above 11 m/s the window extends to 320 ms. A small popup changes colour with each link. Jump near the edge of a platform or a downhill lip for extra height and distance. Grounded movement steps over rises up to 0.8 m. Keep pushing toward a ledge at head height to vault automatically. A reachable ledge takes priority over a wall kick, even if you press Space. Sprint and jump alongside a tall wall to run for up to 1.3 seconds. Follow the mint markings and keep pressing forward to follow an inside bend. Press jump near the wall to launch away once per flight.

Open ground steeper than about 50° gives way, and steeper hills slide faster. Steer to drift across the slide, or jump to kick away from the hill. Past about 70° there is nothing to slide on, so you fall. Steep banks can't be climbed from the water, and jumping onto one slides you back in. Platforms, narrow ledges and Super Runs keep their grip. A Super Run that climbs onto a face too steep even for it ends there, and you slide or fall instead of crashing.

## The world portal

Collect **200 Highland Park rings** to activate the metal disc in the clearing west of Basecamp. Press M to locate it. When you’re nearby and facing the locked pad, the marker shows how many rings you have and how many are left. On your 200th ring the camera cuts to the portal, then restores your position and momentum. Saves that already have at least 200 rings start with the portal open.

Stand still in the glow for **2.5 seconds** to travel. Movement cancels the countdown. Traverse the disc at any speed without opening the menu. Choose a destination or press Escape to stay in your current world. After arriving, step off the pad before using it again. Collect **200 Saffron Rift coins** to fill the cyan outer ring at Amber Gate and open Solara Isles. If you already have enough coins, the destination is available immediately.

## Saffron Rift

Start at Amber Gate on the southwest plateau. The Silk Road practice route begins directly ahead. Follow the trails north to the rooftop bazaar and Palm Reach, or head east along the southern rim to the locks, salt gardens and Copper Mine. A missed jump can become a swim. Look for low docks leading back up from the water. Mint gates mark 16 timed ground routes with separate times in each direction.

At the southwest foot of the **Sunspire**, follow the white coins and arrows around the mesa. The five pairs of green crystals mark checkpoints. Blue pads grant Super Jump for the next cliff, purple pads grant Super Dash for the longer crossings. Locked moves activate automatically on these pads. With the power unlocked, hold Shift at takeoff and release when charged. These pads recharge in two seconds. To try **Sunwake**, ready the wingsuit with Q, sprint off the east side of the observatory and steer through five aerial hoops toward Sailport. Press Q for the parachute to land, or aim for open water.

At **Starwatch** on the northern rim, start at the south arch. Follow the blue coins clockwise around the tower. Use the four Super Jump pads to reach the observatory at 194 m. Hold each jump to full charge, then steer onto the next terrace. For **Starlight**, ready the wingsuit, follow the red arrows west off the runway and bank through seven hoops towards Palm Reach. Your time starts at the first hoop and ends at the mint hoop. Use Q to land or splash down in the lagoon.

### Rift wardrobe

Open Outfits from the Gear menu and scroll to the Saffron Rift section. All worlds and levels share your equipped outfit and wrap.

| Unlock | Saffron Rift outfit |
| --- | --- |
| First arrival in Saffron Rift, after the tour | Dune Scout |
| 30 coins | Hibiscus |
| 80 coins | Blue Lotus |
| 150 coins | Scarab |
| 300 coins | Eclipse |

Finish a coin colour to unlock the matching wrap. The 14 destinations each have an illustrated one. The yellow Caravan trails coins unlock a fifteenth. Collecting everything across all three worlds gives you 53 wraps in addition to Match outfit.

## Solara Isles

Start at the southeast portal in **Cala Verde**. The playable region is 960 m across, compared with 640 m in each earlier world. Press M to plan a crossing. The mint gates beside the fruit stands start Citrus Sprint. Head north past Mango Grove to run the roofs of Mosaic Port or turn west along the pontoons towards Sail Loft. The 35 sea lanes include sprint lines, coral outcrops, gaps for Super Dash and timed races. Purple stripes mark dash pickups. Aim the ghost at the other striped landing before releasing.

Look for the tall tree in Sky Garden, the lighthouse at Gale Point and the golden tower of Sun Temple. Follow their spiralling routes, using the blue pads to clear the big climbs. At the top of the lighthouse, sprint east along the arrows for **Tailwind**. Press E when clear of the ledge and bank through the five hoops. The last hoop is mint. Use Q with room for the glider to open or land in open water.

On the northwest island, take **Bairro Beat** across the brightly painted rooftops of Vila Sol. At the top of town, take the trail around **Mt Brasa** for 60 slices or follow the ravine into **Ember Vault** to collect 24 more on the inner walls. Pairs of mint crystals mark stations. Alternate blue launches with purple dash crossings. Approach the mint walls at an angle and jump away near the far end. Touching lava burns the runner and returns you to a checkpoint. Both climbs lead to the rim. Sprint off the east ledge for the seven hoops of **Firebird**.

### Super Run and the ocean routes

Look for 12 golden pieces near the island climbs. Their beacons stay visible through mist and soften to a glow at 50 m. The completed beach picture unlocks Super Run. The puzzle is separate from the 500 slices.

Before solving the puzzle, yellow pickups start an eight-second run. Afterward, each pickup stores a full 20-second Super Run, including those collected while running. Tap Shift or the yellow ≋ button to start from the water or refresh an active run. Super Run carries you at 22.5 m/s on flat ground. Turn the camera or steer with the usual movement controls, allowing extra room to bank. Space and the jump arrow still jump. When the timer runs out, deep water brings you back to swimming.

Race **Sunbreak** along the southern coast for 12 slices or **Outer Reef** down the west coast. Enter either end, follow the floating flags and collect the yellow pickups. After unlocking Super Run, activate a stored charge as you enter the course. Ride both Sunbreak ramps to collect the last two slices. A centred launch on the north ramp of Outer Reef reaches a puzzle piece high over the water. The two directions have separate best times.

Vila Sol rises from the waterfront towards the clock tower. Look for the purple launch strips on either side of the fountain square. At Sun Temple, cross from the last gallery onto the upper steps to reach the stone ring.

### Island wardrobe

The 22 locations have 442 orange slices between them. The sea lanes hold the remaining 58. Collect a complete colour to unlock a matching wingsuit and glider. There are 23 sets including the yellow Sea lanes set. The pink outer portal ring fills at 350 slices, ready for a future destination.

| Unlock | Solara Isles reward |
| --- | --- |
| First arrival in Solara Isles, after the tour | Island Skipper |
| 50 slices | Guava |
| 100 slices | Marlin |
| 150 slices | Reef Diver |
| 200 slices | Manta |
| 250 slices | Lionfish |
| 300 slices | Firebird |
| 400 slices | Storm Macaw |
| 450 slices | Extra power slot |
| 500 slices | Sol Invictus |

## Navigation and High Peak

The local map follows you. Nearby uncollected rings use their location's colour. The full map names 14 locations. Each shows its collected and total counts until you finish it, then a tick. Yellow connecting-path rings count toward Trails. The top counter includes every location. World rings stay collected across respawns, mode changes and reloads in this browser. Level rings reset on each run and do not count toward outfits.

The local map covers about 128 m on foot and 249 m in flight. Press M or click the map to see the whole world or level. North stays up.

Take the northwest path from Basecamp to Pine Ridge. Follow the ochre trail and orange posts for about 695 m through five marked stations to the summit at 162 m. Jump onto the split timber crossings, use the isolated rocks to cross gullies and land on the launch pads. R returns you to a checkpoint if you get stuck.

1. With the wingsuit equipped, press Q on the ground to ready it, then jump out over the drop. It opens by itself once you have more than 10 m of clearance and takes 0.7 seconds.
2. Steer with A/D or drag. W dives faster, S brakes. Press Q in the wingsuit to open its parachute. With the paraglider equipped, press Q in free fall instead. Both need more than 10 m of clearance and take 0.4 seconds to open. Braking starts only when the canopy fills. The canopy stays narrow until the moment it can support a safe landing. The altitude above the speed is clearance over the surface directly below you.
3. Press Q once more to release a fully opened paraglider. The wingsuit's parachute stays open until you land. The gauge above the speed display shows clearance and changes colour below the 16 m fall limit. If the terrain drops away after you release, you can still fall too far. A safe release onto the marked landing zone counts as a parachute landing.
4. Land under the open canopy to pack your gear. An unprotected fall of at least 16 m or contact before the chute opens triggers a ragdoll. You return to safe ground, a nearby High Peak station or your last level checkpoint.

## Playground runs

All 15 Highland Park local runs start at either mint gate. Follow the highlighted point on the minimap. The arrows on the timer show your direction. Forward and reverse best times are saved separately.

## Timed routes

There are 28 courses. Each new technique starts with a card showing the move in play. Read it before the clock starts, then use **Pause → Review technique** to revisit it. On each course, follow the arrows between gates. You can cut corners or skip intermediate landings for a faster time.

Choose Levels in Pause to open the board. Each set is a pinned card. Select one to see what it teaches, its reward and its levels.

Finish the first five sets in order. Each skill check awards an outfit and opens one independent Master Trial. Finish those five trials to unlock Grandmaster. Frostline Pass awards all four Footwork wraps together. Each later course unlocks one. The wraps share a pattern within each group, with a different colour for each run. Choose your reward on the finish screen or visit Outfits and Wraps in the Gear menu. Levels are numbered within their set. A locked set keeps its name and courses hidden until you open it. **Pause → Progress** tracks both modes.

| Set | Courses in order | Outfit |
| --- | --- | --- |
| Footwork | Meadow Run → Amber Crossing → Wall Garden → Frostline Pass | Street Rebel |
| Flight School | Breeze Basin → Blue Plunge → First Flight → Skyway Bend → Cloud Circuit → Cloudfall Canyon | Stardust |
| Super Jump | Glacier Rise → Second Wind → Bell Tower → Updraft Keep | Iron Knight |
| Super Dash | Relay Ridge → Violet Drift → Prism Cut → Razor Ridge | Neon Fox |
| Super Run | Skipping Stones → Breakwater Bend → Tidal Lift → Split Spire | Deep Current |
| Master Trials | Switchback, Jetstream, Crown Ascent, Night Express, Storm Crest → Grandmaster | Void Ronin |

Visit gates in order. Regular gates and checkpoints count during a jump up to 4.75 m above the deck. Aim for the centre of each hoop, with a little leeway at the upper edge. Airborne hoops require an open wingsuit or parachute. Passing through a hoop awards the ring inside it, even on an off-centre line. Turquoise gates save progress. Rings are optional. Best times are stored locally.

Finish by landing on the chequered deck. Flying over it or passing the edge does not stop the clock. On a water finish, splash down inside the chequered ring. Your time locks on contact and you can keep moving through the confetti for 1.6 seconds before results.

Glacier Rise teaches Super Jump and Relay Ridge uses Super Dash. Land on the striped pad to pick up the suggested power. In **Tidal Lift**, walk into the floating yellow Super Run pickup on each deck. Face the flags and tap Shift or the yellow ≋ button to start each crossing. The pickup returns when you respawn. Steer through the slalom, aim up the curved ramp and land on the raised platform. After the third crossing, follow the blue trail up the mountain. Tidal Lift gives you 10.5 seconds of charge per deck on flat ground. Take both yellow refills during the climb. Each restores up to seven seconds, and missing either sends you back to the last checkpoint when you run out. At the fourth checkpoint, collect a fresh charge to cross the lake. Follow the flags around the islands, pass beneath the bridge and jump on the yellow part of the final curved wall to kick back onto the finish. Aim halfway up the band for the three airborne rings. Split Spire starts on the water before combining jumps and dashes.

Start with **Breeze Basin**. Use the glider alone to turn through the broad gates and land on the marked pad. **Blue Plunge** teaches wingsuit turns and ends with a dive into the water. **First Flight** combines the two for a landing on solid ground. Later courses tighten the hoops. Look one turn ahead and bank as you pass each ring.

Skyway Bend and Cloudfall Canyon include multiple flights. Press Q to ready the wingsuit before each drop and it opens by itself. Press Q for its parachute. The guide shows range and drop to the landing zone. Glide with W released for the suggested chute timing. At the last cliff in Cloudfall Canyon, follow the orange chevrons into a seven-hoop descent. Start turning as soon as you pass each hoop. Three mint hoops save your progress in flight. Dive straight into the marked bay at the bottom.

## Master Trial chains

In both modes the larger, filled icon on the left shows the next power. The oldest pickup goes first. The charge fills the storage bar and turns mint when the dash ghost reaches a marked landing. Keep the power from each coloured approach pad until you reach the last stripe. Aim through the matching hoops and use a full charge for each Jump or Dash. A checkpoint retry resets the pickups for another attempt.

| Course | Slots | Challenges near the finish |
| --- | --- | --- |
| Switchback and Jetstream | — | Footwork and flight only |
| Crown Ascent | 2 | Chain two Super Jumps for the 61 m climb |
| Night Express | 2 | Double Dash, then Jump into Dash |
| Storm Crest | 2 | Jump into Dash, then launch from the water ramp and Dash to the pier |
| Grandmaster | 3 | Double Dash, Jump into Dash, then Jump into two Dashes |

On **Night Express**, aim across diagonal gaps and check the ghost’s feet against the raised platforms before releasing. On the marked high launches in Crown Ascent, Night Express and Grandmaster, charge a Super Jump and open your wingsuit at the apex to line up the first turn.

## Air trials

- **Violet Drift** has four raised dash landings. Hold Shift at the front stripe. Aim with the camera. Release Shift when the purple ghost is over the landing.
- **Second Wind** is a chain of Super Jumps. Charge each one on solid ground, and fully for the last climb.
- **Cloud Circuit** starts at 245 m. Press Q on the orange edge to ready the wingsuit, run off, steer with A and D, and fly through seven hoops. Mint hoops save your position and restart you in the air. Press Q and land under canopy on the final target. Opening the chute earlier allows a slower approach. A low approach reduces your descent speed slightly.
- **Razor Ridge** and **Storm Crest** combine Super Jumps, dashes, sprint jumps, mint wall runs and two parachute landings each. Follow the curved line of hoops between launches and landings.

## Gear, outfits and wraps

Press O or select the gear button to open the menu. It opens on Gear, with Outfits and Wraps beside it. Click anything unlocked to equip it straight away. Outfits and Wraps are grouped by world and level set. Select a card to see how it's unlocked, or how you unlocked it, beside the model. Drag the model to rotate it, or use the left and right arrows when it has focus. Press Escape or O to return.

**Gear** lists the equipment you've found, your power badges and your stored powers. Find the paraglider and the wingsuit in crates. Stand still on solid ground to swap them. Q opens the paraglider in the air. Q on the ground readies the wingsuit, which opens by itself after you leave a high edge. Press Q again to open its parachute.

**Outfits:** the menu lists what you own, plus the rewards from any level set you've opened. Of the 300 Highland Park rings, 30 unlock Seafoam and 80 unlock Wildberry. Nightglide unlocks at 150. Collect all 300 for Solar Crown. Rings are never spent. Your browser saves your collection and outfit locally for this copy of Skybound.

**Wraps** decorate your gear. Complete every ring of one colour to unlock one. Highland Park has 15, one for each named location and one for the yellow Trails rings. A wrap you've started shows your progress as a ring. Wraps stay on across outfits and levels. The card at the top restores the colours of your current outfit.

## Reset progress

Pause, open Progress and select Reset progress. Cancel or press Escape to keep your save. Confirming permanently removes this browser’s Skybound ring, coin, slice and puzzle collections, portal access, gear, badge levels, outfits and wraps, level records and local course records in both directions. The screen wipes and you return to the welcome card at Meadow Run in the starter outfit. Training and first-visit tours start over.

An update that changes how saves work starts everyone on a new game. Only how you like to play carries over: auto-run, swapped controls and whether the key list shows.
