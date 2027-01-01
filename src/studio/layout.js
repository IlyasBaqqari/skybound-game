import ambience from '../worlds/ambience.json'
import music from '../worlds/music.json'
import { tips } from '../worlds/format/brush.js'
import { mechanics } from '../core/mechanics.js'
import { types as powers } from '../player/abilities.js'
import { items } from '../player/equipment.js'
import {
  guides,
  pathStyles,
  pickupName,
  pickupSounds,
  rules,
  sizes,
} from '../worlds/format/format.js'
import { gateStyles } from '../worlds/format/gates.js'
import { discs, edges, skies, skyLimits } from '../worlds/format/sky.js'
import { effects, surfaces } from '../worlds/format/surfaces.js'
import { icon } from './dom.js'
import { pieceLimits } from '../worlds/format/land-pieces.js'
import { pieceControls } from './editor/piece-panel.js'
import { stages } from './playtest-save.js'
import { tokenShapes } from './project.js'
import { environments } from './scenes.js'
import { templates } from './templates/index.js'

// Everything on Studio's page, written out once. panel.js brings it to life.

// ---- Pieces used many times
const options = (items) => items.map((t) => `<option>${t}</option>`).join('')
const named = (table) =>
  Object.entries(table)
    .map(([id, name]) => `<option value="${id}">${name}</option>`)
    .join('')
const choices = (table) =>
  named(Object.fromEntries(Object.entries(table).map(([id, { name }]) => [id, name])))
const widths = Object.fromEntries(
  Object.entries(sizes).map(([id, half]) => [id, half * 2 + ' m across']),
)
const segmented = (id, items) =>
  `<div class="segmented" id="${id}">${items.map(([key, text]) => `<button id="${key}">${text}</button>`).join('')}</div>`
const slider = (id, name, min, max, value, step = 1) =>
  `<label class="slide"><span>${name}<output id="${id}Out"></output></span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`
// Covers a huge range, with as much of the handle's travel for small sizes.
const wideSlider = (id, name, min, max, value) =>
  `<label class="slide"><span>${name}<output id="${id}Out"></output></span><input type="range" id="${id}" data-log data-min="${min}" data-max="${max}" data-value="${value}"></label>`
const toggle = (id, text, on = false, more = '') =>
  `<label class="check"${more}><span>${text}</span><input id="${id}" type="checkbox"${on ? ' checked' : ''}></label>`
const colour = (id, name, resetId, more = '') =>
  `<div class="pick"${more}><span>${name}</span><button id="${resetId}" title="Use the original colour">Reset</button><input id="${id}" type="color" aria-label="${name}"></div>`
const iconButton = (id, name, title, text = '') =>
  `<button id="${id}" class="${text ? 'withIcon' : 'iconOnly'}" title="${title}"${text ? '' : ` aria-label="${title}"`}>${icon(name)}${text && `<span>${text}</span>`}</button>`
const closeButton = (id) => iconButton(id, 'close', 'Close')
const key = (text) => `<kbd>${text}</kbd>`

// ---- The tools
// One entry per tool: its button, the page it opens, its name and its icon. A line on the
// rail parts what you build with from the scene as a whole.
export const tools = [
  ['library', 'palette', 'Assets', 'assets'],
  ['terrainTab', 'land', 'Terrain', 'terrain'],
  ['pathsTab', 'pathTools', 'Paths', 'paths'],
  ['keyTab', 'keyItems', 'Key items', 'key'],
  [],
  ['worldTab', 'world', 'World', 'world'],
  [],
  ['sceneTab', 'sceneList', 'Scene', 'scene'],
]
// The pages inside World, each a tile on its first page. The last part marks those that
// only world files have.
export const worldPages = [
  ['settingsTab', 'worldSettings', 'Settings', 'settings'],
  ['skyTab', 'skyTools', 'Surroundings', 'sky'],
  ['routesTab', 'routeTools', 'Routes', 'route', 'file'],
  ['areasTab', 'areaTools', 'Places', 'place'],
  ['audioTab', 'sound', 'Sound', 'music'],
  ['playerTab', 'playerPage', 'Player', 'player'],
  ['playtestTab', 'playtestPage', 'Playtest', 'play'],
]
const back = `<button class="back" title="Back to the overview">${icon('left')}<span>World</span></button>`

// ---- Along the top
const bar = (mark) => `
 <header id="bar">
 <button id="mainMenu" title="Main menu" aria-label="Main menu">${mark}</button>
 <div class="cluster"><button id="browse" title="Switch world or level (Cmd/Ctrl + K)"><span><small id="sceneType"></small><b id="sceneTitle"></b></span>${icon('down')}</button>${iconButton('prevScene', 'left', 'Previous scene')}${iconButton('nextScene', 'right', 'Next scene')}</div>
 <span class="spacer"></span>
 <div class="cluster">${iconButton('undo', 'undo', 'Undo (Cmd/Ctrl + Z)')}${iconButton('redo', 'redo', 'Redo (Shift + Cmd/Ctrl + Z)')}</div>
 <button id="save" class="withIcon" title="Save (Cmd/Ctrl + S)">${icon('save')}<span id="dirty">Saved</span></button>
 <div class="menu"><button id="fileMenu" class="iconOnly" aria-haspopup="true" aria-expanded="false" title="Project" aria-label="Project">${icon('more')}</button>
 <div class="popover" hidden><button id="publish">Send edits to game</button><button id="worldOrder">World order</button><hr><button id="import">Import project</button><button id="export">Export project</button><button id="photo">Capture view</button></div></div>
 <input hidden id="file" type="file" accept=".json">
 <div class="cluster joined">${iconButton('play', 'play', 'Play from the view centre or selection (F5)', 'Play here')}${iconButton('spawn', 'flag', 'Play from the start')}</div>
 </header>`

// ---- The panel on the left, a page per tool
const assets = `
 <section id="palette"><h2>Assets</h2>
 <div id="scatterBox"><div class="sticky">${segmented('placeMode', [
   ['placeOne', 'Place one'],
   ['placeMany', 'Scatter many'],
 ])}</div>
 <div id="scatterMore" class="well"><label>Copies<input type="number" id="scatter" value="40" min="2" max="2000"></label>
 <input type="range" id="scatterRange" min="0" max="100" aria-label="Copies">
 ${wideSlider('radius', 'Spread', 1, 450, 24)}${slider('apart', 'Space between', 0, 60, 2, 0.5)}${slider('vary', 'Size variety', 0, 80, 15, 5)}
 ${toggle('scatterTurn', 'Turn at random', true)}${toggle('scatterDry', 'Keep out of water', true)}
 <p class="note" id="scatterNote"></p></div></div>
 <label class="searchBox">${icon('search')}<input type="search" id="search" placeholder="Search assets" aria-label="Search assets"></label>
 ${segmented('assetTabs', [
   ['kitTab', 'Library'],
   ['nativeTab', 'In scene'],
   ['savedTab', 'Saved'],
 ])}
 <div class="chips" id="category" role="group" aria-label="Categories"></div>
 <div id="tiles"></div><p class="note" id="assetHelp"></p></section>`

const brushIcons = {
  round: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0',
  square: 'M4 4h16v16H4z',
  soft: 'M9 4h6q5 0 5 5v6q0 5-5 5H9q-5 0-5-5V9q0-5 5-5z',
  diamond: 'M12 3l9 9-9 9-9-9z',
  triangle: 'M12 4l9 16H3z',
  hexagon: 'M12 3l8 4.5v9L12 21l-8-4.5v-9z',
  star: 'M12 3l2.6 6 6.4.6-4.8 4.3 1.4 6.3L12 17l-5.6 3.2 1.4-6.3L3 9.6 9.4 9z',
  cross: 'M9 3h6v6h6v6h-6v6H9v-6H3V9h6z',
  ring: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M16 12a4 4 0 1 1-8 0 4 4 0 1 1 8 0',
  rough: 'M13 3q5 0 6 4t2 6-4 5-6 3-6-3-2-6 3-5 7-4',
}
const sculptTools = ['Raise', 'Lower', 'Level', 'Slope', 'Smooth', 'Roughen', 'Terrace', 'Erase'],
  digTools = ['Dig', 'Grow', 'Tunnel'],
  buttons = (names) => names.map((k) => `<button>${k}</button>`).join('')
const terrain = `
 <section id="land"><h2>Terrain</h2>
 ${segmented('landMode', [
   ['landShapes', 'Shapes'],
   ['landBrushes', 'Sculpt'],
   ['landScape', 'Landscape'],
   ['landPools', 'Pools'],
 ])}
 <div id="shapePage"><h3>Build up</h3><div id="shapeCards" class="cards"></div><h3>Carve out</h3><div id="hollowCards" class="cards"></div><h3>Fill</h3><div id="liquidCards" class="cards"></div><h3>Ready-made</h3><div id="wholeCards" class="cards"></div></div>
 <div id="scapePage"><p class="note" id="scapeLegacy">Landscapes are for worlds made in Studio. This original keeps its own ground, which you can still sculpt.</p>
 <div id="scapeFields">
 <div class="pageHead"><h3 id="scapeTitle"></h3><button id="scapeMore"></button></div>
 <div id="scapePresets" class="scapes"></div><div id="scapeSpread" class="lines"></div>
 <div class="row scapeActs"><button id="scapeVary" title="Six more like the one you have">Variations</button><button id="scapeSurprise" title="Something new altogether">Surprise me</button></div>
 <div id="scapeLayers"></div>
 <label id="scapeFollow" class="check" title="Keep what you placed standing on the land as it changes"><span>Pieces follow the ground</span><input id="scapeKeep" type="checkbox" checked></label>
 <input hidden id="scapeFile" type="file" accept="image/*"></div></div>
 <div id="poolPage"><div id="poolTools">
 ${segmented('liquidKind', [
   ['pond', 'Water'],
   ['magma', 'Lava'],
 ])}
 ${segmented('liquidMode', [
   ['carve', 'Dig a pool'],
   ['hollow', 'Fill a hollow'],
 ])}
 <p class="note" id="liquidInfo"></p>
 ${wideSlider('poolRadius', 'Radius', 2, 150, 12)}${wideSlider('depth', 'Depth', 0.1, 100, 3)}
 <h3>In this scene</h3></div><div id="pools"></div></div>
 <div id="brushPage">
 <div id="brushes"><div class="tiles four">${buttons(sculptTools)}</div><h3>Holes and overhangs</h3><div class="tiles three">${buttons(digTools)}</div></div>
 <p id="brushInfo" class="note"></p>
 ${wideSlider('worldRadius', 'Size', 0.5, 200, 14)}${wideSlider('strength', '<i id="strengthName">Height</i>', 0.05, 60, 4)}${slider('lift', 'Raise by', -40, 80, 0, 0.5)}${slider('amount', 'Amount', 0.05, 1, 0.7, 0.05)}${slider('hardness', 'Edge hardness', 0, 0.95, 0.1, 0.05)}
 ${slider('uneven', 'Random edges', 0, 1, 0, 0.05)}<div id="jaggedBox">${slider('jagged', 'Smooth to jagged', 0, 1, 0.3, 0.05)}</div>
 <details class="fold"><summary>More</summary>
 <div id="digWay"><h3>Direction</h3>
 ${segmented('digAlong', [
   ['alongView', 'My view'],
   ['alongLand', 'The land'],
 ])}
 <p id="alongInfo" class="note"></p></div>
 <h3 id="targetTitle">Works on</h3>
 ${segmented('brushTarget', [
   ['targetBoth', 'Both'],
   ['targetGround', 'Ground'],
   ['targetShapes', 'Old shapes'],
 ])}
 <p id="targetInfo" class="note"></p>
 <h3>Brush shape</h3>
 <div id="brushTips" class="tips">${Object.entries(tips)
   .map(
     ([id, name]) =>
       `<button data-tip="${id}" title="${name}" aria-label="${name}"><svg viewBox="0 0 24 24"><path d="${brushIcons[id]}"/></svg></button>`,
   )
   .join('')}</div>
 ${slider('brushTurn', 'Turn', 0, 360, 0, 1)}${wideSlider('stretch', 'Stretch', 0.1, 10, 1)}${wideSlider('brushTall', 'Height', 0.1, 10, 1)}
 ${toggle('isolate', 'Show only the ground')}</details></div></section>`

const pathPage = `
 <section id="pathTools"><h2>Paths</h2>
 ${segmented('pathMode', [
   ['pathdraw', 'Draw'],
   ['pathpick', 'Pick'],
   ['pathedit', 'Reshape'],
 ])}
 <p class="note">Drag to draw a path. Pick an existing one, then drag any part of it to reshape it.</p>
 <label>Path<select id="pathList" aria-label="Path"></select></label>
 <label>Name<input id="pathName" maxlength="45" placeholder="Path name"></label>
 <label>Surface<select id="pathStyle">${options(pathStyles)}</select></label>
 <label class="slide"><span>Width<output id="pathValue">4 m</output></span><input id="pathWidth" type="range" data-log data-min=".2" data-max="120" data-value="4"></label>
 <div class="row"><button id="pathFocus">Go to</button><button id="pathDelete" class="danger">Remove</button></div></section>`

const areaPage = `
 <section id="areaTools">${back}<h2 id="areasTitle">Areas</h2>
 <p class="note" id="areasNote"></p>
 <h3>Draw from above</h3>
 <div class="tiles three tall" id="areaShapes">${iconButton('area-box', 'box', 'Draw a box', 'Box')}${iconButton('area-circle', 'circle', 'Draw a circle', 'Radius')}${iconButton('area-polygon', 'polygon', 'Draw any outline', 'Freeform')}</div>
 <div id="boundsMore"><div class="row"><button id="boundsPlace">Place a box</button><button id="boundsBelow">Everything below</button></div>
 ${toggle('boundsShow', 'Always show them', true)}</div>
 <h3 id="areasHere">In this world</h3><div id="areaList"></div><p class="note" id="areaRest"></p></section>`

const routePage = `
 <section id="routeTools" class="treePage">${back}<h2 id="routesTitle">Routes</h2>
 <p class="note" id="routesNote"></p>
 <div id="routeRows" class="treeRows" role="tree" aria-label="Routes"></div>
 <div id="routeMore">
 <label id="skillField">What to do<input id="routeSkill" maxlength="80" placeholder="Jump between the decks"></label>
 <div id="stepEditor"><label>Gate<select id="stepGate">${named(gateStyles)}</select></label>
 ${colour('stepColor', 'Gate colour', 'stepReset')}
 <p class="note" id="stepNote"></p>
 <button id="stepAll" class="wide">Use this gate for every step</button></div></div></section>`

// What a world is played for, apart from what it is built of. The cards come from library.js.
const keyPage = `
 <section id="keyItems"><h2>Key items</h2>
 <div id="keyCards"></div>
 <div id="puzzleBox"><p id="puzzleState" class="summary"></p>
 <div id="puzzleFields"><label>Name<input id="puzzleName" maxlength="45" placeholder="Puzzle name"></label>
 <label title="The original worlds give one of each. A second is another way to earn it.">Reward<select id="puzzleReward"><option value="">Nothing extra</option>${choices(powers)}</select></label></div>
 <div id="pieceList"></div></div></section>`

const scenePage = `
 <section id="sceneList" class="treePage"><h2>Scene</h2>
 <label class="searchBox">${icon('search')}<input id="findPlaced" type="search" placeholder="Search" aria-label="Search the scene"></label>
 <div id="sceneRows" class="treeRows" role="tree" aria-label="Scene"><div id="sceneAll"></div><p id="sceneNone" class="note" hidden></p></div></section>`

const plainEffects = Object.fromEntries(Object.entries(effects).filter(([, e]) => !e.pieces))
const worldPage = `
 <section id="world"><h2 id="worldHeading">World</h2>
 <div id="worldStat" class="stat"><b id="kind"></b><span id="quota"></span></div>
 <p id="hubSummary" class="summary"></p>
 <div class="places">${worldPages
   .map(
     ([id, , name, sign]) =>
       `<button id="${id}">${icon(sign)}<span>${name}</span><small></small></button>`,
   )
   .join('')}</div>
 <div id="hub" hidden><h3 id="checksTitle">Still to do</h3><div id="checks"></div></div>
 <div id="levelBox"><h3>To play it</h3><div id="levelChecks"></div></div></section>
 <section id="worldSettings">${back}<h2>Settings</h2>
 <div id="fileSettings">
 <label>Name<input id="worldName" maxlength="48"></label>
 <label id="goalField">Goal to open the next world<input id="worldGoal" type="number" min="1" max="500"></label>
 <label>Environment<select id="worldClimate">${named(environments)}</select></label>
 <label id="rulesField">Rules<select id="worldRules">${named({ regular: 'Regular · ' + rules.regular, checkpoint: 'Checkpoint · ' + rules.checkpoint })}</select></label>
 <label>Size<select id="worldSize">${named(widths)}</select></label>
 <h3>Ground</h3>
 <label>Height (m)<input id="groundHeight" type="number" step="1" min="-50" max="200" data-slow="1"></label>
 <label>Surface<select id="groundSurface"><option value="">Match the environment</option>${choices(surfaces)}</select></label>
 ${colour('groundColor', 'Colour', 'groundReset')}
 <label>Effect<select id="groundEffect">${choices(plainEffects)}</select></label>
 <div id="fallRules"><h3>Falling off</h3>
 ${toggle('fallGround', 'Touching the ground sends you back')}${toggle('fallWater', 'Touching water sends you back')}
 <p class="note">Shapes and platforms are always safe. Draw other places to avoid with Bounds.</p></div></div>
 <div id="rules"><h3>Collectibles</h3>
 <label>Shape<select id="shape">${options(tokenShapes)}</select></label>
 <p id="nativeLabel" class="note"></p>
 <label>World tint<input id="tint" type="color"></label>
 <label>Scale<input id="size" type="number" min=".25" max="3" step=".1"></label>
 <button id="resetStyle" class="wide">Use area colours</button>
 <details class="fold" id="tierFold"><summary>Reward tiers</summary><div id="tiers" class="note"></div></details></div>
 <div id="practice"><h3>Practice route</h3>
 <label>Gap (m)<input id="gap" type="number" min="0" max="18" step=".5" value="4"></label>
 <label>Rise (m)<input id="rise" type="number" min="-4" max="4" step=".25" value=".5"></label>
 <button id="course" class="wide">Create six decks</button>
 <p class="note">Built above the view centre, with a checkpoint and a finish.</p></div></section>`

const levels = `<option value="0">Locked</option>${[1, 2, 3].map((n) => `<option value="${n}">Level ${n}</option>`).join('')}`
const badges = `<option value="0">No badge</option>${[1, 2, 3].map((n) => `<option value="${n}">Level ${n}</option>`).join('')}`
// Only levels have this page. The worlds go by what the player has earned.
const playerPage = `
 <section id="playerPage" class="lines">${back}<h2>Player</h2>
 <p class="note">What everyone has in this level, whatever they've earned.</p>
 <label>Storage slots<select id="levelSlots"><option value="0">None</option>${options([1, 2, 3])}</select></label>
 <h3>Badges</h3>
 ${Object.entries(powers)
   .map(([kind, { name }]) => `<label>${name}<select id="level-${kind}">${badges}</select></label>`)
   .join('')}
 <p class="note">Without its badge, a power is only lent for ${mechanics.pickups.borrowTime} seconds. Level 3 can store two of it.</p>
 <h3>Gear</h3>
 ${Object.entries(items)
   .map(([id, { name }]) => toggle('level-' + id, name))
   .join('')}
 <label id="levelFirstField">Starts with<select id="levelFirst">${choices(items)}</select></label></section>`

const playtestPage = `
 <section id="playtestPage" class="lines">${back}<h2>Playtest</h2>
 <label>Play as<select id="playFrom">${named(stages)}</select></label>
 <div id="playPowers"><h3>Powers</h3>
 ${Object.entries(powers)
   .map(([kind, { name }]) => `<label>${name}<select id="play-${kind}">${levels}</select></label>`)
   .join('')}
 ${toggle('playSlot', 'Extra power slot')}</div>
 <label>Start holding<select id="power"><option value="">Nothing</option>${['Jump', 'Dash', 'Run'].map((kind) => `<option value="${kind}">${pickupName(kind)}</option>`).join('')}</select></label>
 <div id="playGear"><h3>Gear</h3>
 ${Object.entries(items)
   .map(([id, { name }]) => toggle('play-' + id, name))
   .join('')}</div></section>`

const skyId = (k) => 'sky-' + k.replace('.', '-')
const skySlider = (k, name, step = 0.01) => slider(skyId(k), name, ...skyLimits[k], step)
const skyColour = (k, name) => colour(skyId(k), name, skyId(k) + '-reset')
const skyPage = `
 <section id="skyTools" class="lines">${back}<h2>Surroundings</h2>
 <label>Sky<select id="skyPreset">${choices(skies)}</select></label>
 <h3>Around the world</h3><div id="skyAround"></div>
 <label>Scenery<select id="sky-edge-kind">${named(edges)}</select></label>
 <div id="edgeMore">${skySlider('edge.amount', 'Amount')}${skySlider('edge.height', 'Height')}${skySlider('edge.fade', 'Fade into fog')}${skyColour('edge.color', 'Colour')}</div>
 <h3>Light</h3>
 ${slider('sun', 'Sun', 0, 3, 1, 0.05)}${slider('fill', 'Ambient', 0, 3, 1, 0.05)}
 <button id="resetLight" class="wide">Reset light</button>
 <h3>Fog</h3>
 ${slider('mist', 'Thickness', 0, 10, 1, 0.05)}${skyColour('haze', 'Colour')}
 ${toggle('fogLayer', 'Changes with height')}
 <div id="fogFields">${skySlider('fog.above', 'Higher up', 0.05)}${skySlider('fog.from', 'Starts at', 1)}${skySlider('fog.over', 'Blends over', 1)}</div>
 <h3>Colours</h3>
 ${skyColour('top', 'Sky')}${skyColour('horizon', 'Horizon')}${skyColour('sun', 'Sunlight')}
 <label>In the sky<select id="sky-disc"><option value="">Match the environment</option>${named(discs)}</select></label>
 ${skySlider('stars', 'Stars')}
 <h3>Clouds</h3>
 ${skySlider('clouds.amount', 'Density')}${skySlider('clouds.height', 'Height', 1)}${skySlider('clouds.size', 'Size')}${skySlider('clouds.flat', 'Flatness')}${skyColour('clouds.color', 'Colour')}
 <button id="skyClouds" class="wide">Use the original clouds</button>
 <button id="skyReset" class="wide danger">Reset the whole sky</button></section>`

const titles = (table) =>
  named(Object.fromEntries(Object.entries(table).map(([id, { title }]) => [id, title])))
const musicPage = `
 <section id="sound">${back}<h2>Sound</h2>
 <label>Around the player<select id="ambience" data-quiet><option value="">Match the environment</option>${titles(ambience.places)}</select></label>
 <button id="hearAmbience" class="wide" data-quiet>Listen</button>
 <label>Picking up a collectible<select id="pickup" data-quiet><option value="">Match its shape</option>${named(pickupSounds)}</select></label>
 <h3>Music</h3>
 <label>Track<select id="song" data-quiet><option id="usualSong" value=""></option><option id="noSong" value="none">${music.tracks.none.title}</option><option id="ownSong" value="own" hidden></option></select></label>
 <div class="stat"><b id="trackName"></b><span id="elapsed">Stopped</span></div>
 <progress id="audioTime" max="1" value="0"></progress><button id="preview" class="wide" data-quiet>Preview</button>
 ${slider('volume', 'Volume', 0, 1, music.volume, 0.01)}
 ${toggle('loop', 'Loop')}
 <h3>Try your own</h3>
 <p class="note">Hear a file of yours here and in playtests. It isn’t in the game until you add it.</p>
 <button id="upload" class="wide">Choose audio file</button>
 <button id="keepSong" class="wide accent">Add to the game</button>
 <input type="file" accept="audio/*" hidden id="track">
 ${toggle('trim', 'Trim silent edges', true, ' id="trimField"')}
 <button id="remove" class="wide danger">Remove track</button></section>`

// ---- The selected piece, on the right
const compass = [
  [315, 'up left', '↖'],
  [0, 'up', '↑'],
  [45, 'up right', '↗'],
  [270, 'left', '←'],
  [90, 'right', '→'],
  [225, 'down left', '↙'],
  [180, 'down', '↓'],
  [135, 'down right', '↘'],
]
const ended = (html, [low, high]) =>
  html.replace(
    '</label>',
    `<span class="ends"><small>${low}</small><small>${high}</small></span></label>`,
  )
// Each setting of a land shape by itself, behind the bar's numbers button.
const pieceRows = Object.entries(pieceControls)
  .map(([key, { name, ends }]) => {
    const [min, max] = pieceLimits[key]
    return ended(slider('piece-' + key, name, min, max, 0, max > 1 ? 0.5 : 0.01), ends)
  })
  .join('')
const axis = (id, name, more = '') =>
  `<label class="axis ${name.toLowerCase()}"${more}>${name}<input id="${id}" type="number" step=".1"></label>`
const inspector = `
 <aside id="right" hidden><section id="inspector">
 <div class="head"><small id="objectName"></small>${closeButton('deselect')}</div>
 <input id="rename" aria-label="Name" maxlength="52">
 <div class="quick">${iconButton('ground', 'down', 'Drop to the ground', 'Ground')}${iconButton('clone', 'add', 'Duplicate (Cmd/Ctrl + D)', 'Copy')}${iconButton('delete', 'close', 'Delete', 'Delete')}</div>
 <div id="areaDetails"><div id="areaLook"><label>Colour<input type="color" id="areaColor"></label><div class="chips swatches" id="areaColors"></div></div><p class="note" id="areaInfo"></p></div>
 <div id="groupConfig"><p class="note" id="groupInfo"></p>
 <div id="groupSizeField">${slider('groupSize', 'Resize the pieces', 25, 300, 100)}</div>
 ${toggle('groupFollow', 'Follow the ground', true)}
 <div class="row"><button id="groupShuffle">Vary them again</button><button id="ungroup">Ungroup</button><button id="regroup">Group</button></div></div>
 <div id="memberConfig"><p class="note">One piece of a group.</p><div class="row"><button id="wholeGroup">Select the group</button><button id="leaveGroup">Take it out</button></div></div>
 <div id="numbersHome"><div id="numbers">
 <h3>Position (m)</h3><div class="triple" id="location">${axis('x', 'X')}${axis('y', 'Y')}${axis('z', 'Z')}</div>
 <h3 id="sizeTitle">Size (m)</h3><div class="triple" id="dimensions">${axis('w', 'Width')}${axis('h', 'Height')}${axis('d', 'Depth')}</div>
 <h3>Rotation (°)</h3><div class="triple">${axis('pitch', 'Pitch', ' id="pitchField"')}${axis('yaw', 'Yaw')}${axis('roll', 'Roll', ' id="rollField"')}</div></div></div>
 <label id="hintField">Hint<input id="pieceHint" maxlength="120" placeholder="Where to look"></label>
 <label id="gearField">Gives<select id="gearItem">${choices(items)}</select></label>
 <div id="powerFlags"><h3>Pickup</h3>
 ${toggle('essential', 'Needed to progress', false, ' id="essentialField" title="Comes back soon after it’s used, even once its badge is earned. Others take ' + mechanics.pickups.powerReturn + ' seconds"')}
 ${toggle('fullCharge', 'Lends the full charge', false, ' id="fullChargeField" title="Charges to level II beside it, whatever the player’s badge"')}
 ${toggle('needsBadge', 'Needs its badge', false, ' id="needsBadgeField" title="Only appears in the world once the player has earned this power’s badge"')}</div>
 <div id="switchBox">
 <label id="solidField" class="check"><span>Solid</span><input type="checkbox" id="solid"></label>
 <label id="repeatField" class="check"><span>Add copies instead of stretching</span><input id="repeat" type="checkbox"></label>
 <label id="markField" class="check"><span>Attached markings</span><input type="checkbox" id="marksOn"></label></div>
 <div id="presetConfig"><h3>Preset</h3><select id="preset" aria-label="Preset"></select>
 ${toggle('presetSized', 'Take its size too')}
 <div class="row"><button id="presetSave" title="Keep these settings to use again">Save as preset</button><button id="presetManage">Manage</button></div></div>
 <div id="lookHome"><div id="lookConfig"><h3>Look</h3>
 <div id="colourField" class="pick"><span id="colourName">Colour</span><button id="colourReset" title="Use the original colour">Reset</button><input id="color" type="color" aria-label="Colour"></div>
 ${colour('sideColor', 'Side colour', 'sideReset', ' id="sideField"')}
 <label id="materialField"><span id="materialName">Material</span><select id="material"><option value="">Original</option><option value="mixed" hidden disabled>Mixed</option>${choices(surfaces)}</select></label>
 <label id="sidesField">Side material<select id="sides"><option value="">Match the material</option>${choices(surfaces)}</select></label>
 <label id="effectField">Effect<select id="effect">${choices(effects)}</select></label></div></div>
 <p class="note" id="oldLand">An old land shape. It can be moved, resized or deleted. New land is made from the shapes in Terrain.</p>
 <div id="formConfig"></div>
 <div id="platformConfig">
 <div id="paintField"><span>Paint</span><div class="chips swatches" id="paint"></div></div>
 <details class="fold" open><summary>Arrows</summary>
 <div class="planBox"><div id="plan"></div></div>
 <button id="arrowAdd" class="wide">Add arrow</button>
 <div id="arrowFields"><div class="head"><b id="arrowTitle"></b><button id="arrowRemove" class="danger">Remove</button></div>
 <div class="compass" id="compass">${compass.map(([a, name, t]) => `<button data-angle="${a}" title="${a}°" aria-label="Point ${name}">${t}</button>`).join('')}</div>
 <label>Direction (°)<input type="number" id="arrowAngle" min="0" max="359"></label><input type="range" id="arrowTurn" min="0" max="359" aria-label="Turn arrow">
 <label>Chevrons<select id="arrowCount">${options([1, 2, 3])}</select></label>
 <label>Size<input type="number" id="arrowSize" min=".25" max="4" step=".25"></label>
 <label>Colour<input type="color" id="arrowColor"></label></div></details>
 <details class="fold" open><summary>Edge markings</summary>
 <label>Pattern<select id="guides">${options(guides)}</select></label>
 <label>Colour<input id="ink" type="color"></label></details></div>
 <div class="actions"><button id="saveVariant">Save to library</button><button id="measure">Measure to next</button><button id="customise">Replace with an editable platform</button><button id="revert">Restore the original</button></div>
 <p class="note" id="partOf"></p><p class="note" id="report"></p></section></aside>`

// ---- Selected land, along the bottom
// Settings that are only sometimes needed open from a button, and take the shared fields for
// numbers and colours with them.
const landBar = `
 <div id="landBar" role="toolbar" aria-label="Land" hidden>
 <div id="landOne">
 <div class="segmented tall" id="landWay"><button id="landAdd">Add</button><button id="landCarve">Carve out</button></div>
 <div id="landShape" role="group" aria-label="Shape"></div></div>
 <div id="landMany"><p><b id="landCount"></b><small id="landParts"></small></p>
 ${iconButton('landJoin', 'join', 'Blend these into one landform', 'Join')}${iconButton('landSplit', 'split', 'Keep each of these to itself', 'Separate')}</div>
 <div id="landPoint">${ended(slider('pointReach', 'Pulls', 0.08, 1, 0.34, 0.01), ['A little land', 'A lot'])}${iconButton('pointRemove', 'delete', 'Remove this point (Delete)', 'Remove point')}</div>
 <div id="landFeel">${ended(slider('landEdges', 'Edges', 0, 1, 0.5, 0.01), ['Smooth', 'Jagged'])}${ended(slider('landBlend', 'Blend', 0, 1, 0.5, 0.01), ['Crisp', 'Soft'])}</div>
 <div id="landLow" hidden>${ended(slider('lowBumps', 'Edges', 0, 1, 0.5, 0.01), ['Smooth', 'Jagged'])}${ended(slider('lowFlat', 'Shape', 0, 1, 0.5, 0.01), ['Pointed', 'Flat'])}
 <div class="lowSide"><select id="lowSurface" aria-label="Surface of the bottom"><option value="auto">Match the rest</option>${choices(surfaces)}</select><button id="lowReset">Reset bottom</button></div></div>
 <div id="landGround"><div class="segmented" role="group" aria-label="Ground"><button id="groundApart" title="Doesn’t blend into the ground">Apart</button><button id="groundJoin" title="Blends into the ground where they touch">Join</button><button id="groundExtend" title="The ground stretches to stay connected, wherever you move it">Extend</button></div><div class="segmented" id="landFill" role="group" aria-label="Filled with"><button id="fillNone">Empty</button><button id="fillWater">Water</button><button id="fillLava">Lava</button></div>
 <div class="pair"><div class="menu up"><button id="landSurface" aria-haspopup="true" aria-expanded="false"><i></i><span></span>${icon('up')}</button><div class="popover" hidden>
 <label>Surface<select id="pieceSurface"><option value="ground">Match the ground</option>${choices(surfaces)}</select></label>
 <label>Sides<select id="pieceSides"><option value="auto">Match the surface</option>${choices(surfaces)}</select></label><div id="landLook"></div></div></div>
 <div id="landSlope" title="How steeply the ground comes up">${ended(slider('piece-flare', 'Slopes', 0, 1, 0.5, 0.01), ['Steep', 'Gentle'])}</div>
 <div id="landLevel" title="How full it is">${ended(slider('piece-level', 'Level', 0, 1, 0.5, 0.01), ['Low', 'Brim'])}</div></div></div>
 <div id="landActs"><button id="landBottom" aria-pressed="false" title="Shape its bottom">Bottom</button><button id="landAlone" class="iconOnly" title="Separate from its landform" aria-label="Separate from its landform">${icon('split')}</button>${iconButton('pieceSeed', 'shuffle', 'Try another version')}
 <div class="menu up"><button id="landNumbers" class="iconOnly" aria-haspopup="true" aria-expanded="false" title="Exact numbers" aria-label="Exact numbers">123</button><div class="popover wide" hidden><div id="landPlace"></div><div id="landDetail">${pieceRows}${toggle('landCuts', 'Cut into the ground too')}</div>
 <div class="row"><button id="landDrop">Drop to the ground</button><button id="pointsClear">Clear points</button><button id="landKeep">Save to library</button></div></div></div>
 ${iconButton('landCopy', 'copy', 'Duplicate (Cmd/Ctrl + D)')}${iconButton('landDelete', 'delete', 'Delete')}</div></div>`

// The landscape has the same kind of bar, while its page is open.
const scapeBar = `
 <div id="scapeBar" role="toolbar" aria-label="Landscape" hidden>
 <b id="scapeName"></b><div id="scapeDials"></div>
 <div id="scapeActs"><button id="scapeDraw" title="Draw the area on the ground">Draw</button>${iconButton('scapeShuffle', 'shuffle', 'Lay it out differently')}
 <div class="menu up"><button id="scapeNumbers" class="iconOnly" aria-haspopup="true" aria-expanded="false" title="Every setting" aria-label="Every setting">123</button><div class="popover" id="scapeDetail" hidden></div></div>
 ${iconButton('scapeClear', 'delete', 'Remove the landscape')}</div></div>`

// ---- Over the view
const over = `
 <div id="nav"><div id="map"><canvas id="minimap" width="392" height="392" title="Click to travel"></canvas>${iconButton('expandMap', 'expand', 'Open the full map')}</div>
 <div id="cam" role="group" aria-label="Camera">
 ${segmented('cameraModes', [
   ['flat', 'Level'],
   ['free', 'Fly'],
   ['orbit', 'Orbit'],
 ])}
 <label class="slide" title="Scroll while holding the right button to change it"><span>Speed<output id="speedOut">30</output></span><input id="speed" type="range" value="30" min="3" max="150"></label>
 <div class="views"><button id="focus" title="Frame the selection (F)">Focus</button><button id="home" title="Go to the start (Home)">Start</button><button id="overview" title="See the whole scene">All</button><button id="top" title="Look straight down (8)">Top</button><button id="front" title="Look north (9)">Front</button><button id="side" title="Look west (0)">Side</button></div>
 <div class="savedViews"><span id="marks"></span>${iconButton('bookmark', 'add', 'Save this view')}</div></div>
 <div id="readout"><span id="landReadout"></span><span id="stats"></span></div></div>
 <div id="fly" data-quiet><button data-key="Q">Down</button><button data-key="W">Forward</button><button data-key="E">Up</button><button data-key="A">Left</button><button data-key="S">Back</button><button data-key="D">Right</button></div>
 <div id="dock"><div id="hint"></div><div id="dockTools" role="toolbar" aria-label="Edit and view">
 ${iconButton('select', 'select', 'Select (Esc)', 'Select')}${iconButton('translate', 'translate', 'Move (G)', 'Move')}${iconButton('rotate', 'rotate', 'Rotate (R)', 'Rotate')}${iconButton('scale', 'scale', 'Scale (T)', 'Scale')}${iconButton('extrude', 'extrude', 'Pull one face (X)', 'Extrude')}
 <span class="divider"></span><div class="menu up"><button id="viewMenu" class="withIcon" aria-haspopup="true" aria-expanded="false" title="Snapping and display">${icon('snap')}<span>Snap</span></button><div class="popover" hidden>
 <h3>Snapping</h3><label>Distance (m)<select id="snap">${options(['Off', '0.25', '0.5', '1', '2', '5'])}</select></label>
 <label>Angle (°)<select id="angle">${options(['Off', '5', '15', '30', '45', '90'])}</select></label>
 <h3>Display</h3><label>Render scale<select id="quality">${options(['Auto', 'Full', 'Balanced', 'Fast'])}</select></label>
 ${toggle('showMap', 'Map and camera', true)}${toggle('collision', 'Colliders')}${toggle('trail', 'Last run', true)}${toggle('pad', 'Movement pad')}
 <button id="hidePanels" class="wide" title="Tab">Hide panels</button></div></div>
 ${iconButton('helpOpen', 'help', 'Mouse and keys (?)')}</div></div>
 <div id="status" role="status"></div>`

// ---- Windows
const shortcuts = [
  [
    'Look around',
    [
      ['Drag', 'Orbit'],
      ['Right-drag', 'Look, or pan in Orbit'],
      ['Middle-drag', 'Pan'],
      ['Scroll', 'Zoom to the pointer'],
      ['W A S D', 'Move'],
      ['Q E', 'Down and up'],
      ['Shift', 'Move faster'],
      ['1 2 3', 'Level, Fly, Orbit'],
      ['8 9 0', 'Top, Front, Side'],
      ['F', 'Focus on the selection'],
      ['Home', 'Go to the start'],
    ],
  ],
  [
    'Edit',
    [
      ['G', 'Move'],
      ['R', 'Rotate'],
      ['T', 'Scale'],
      ['X', 'Extrude a face'],
      ['⌘ D', 'Duplicate'],
      ['Delete', 'Delete'],
      ['⌘ Z', 'Undo'],
      ['⇧ ⌘ Z', 'Redo'],
      ['Esc', 'Step back, then let go'],
      ['Shift-click', 'Place more than one'],
    ],
  ],
  [
    'Brushes and numbers',
    [
      ['[ ]', 'Brush size'],
      ['⇧ [ ]', 'Turn the brush'],
      ['Shift-drag', 'Do the opposite, such as lower instead of raise'],
      ['⌘-drag', 'Smooth with any brush'],
      ['Alt-drag', 'Orbit while a brush is out'],
      ['Scroll', 'Change the number under the pointer'],
      ['Shift', 'Bigger steps'],
      ['Alt', 'Finer steps'],
    ],
  ],
  [
    'Studio',
    [
      ['⌘ K', 'Switch world or level'],
      ['⌘ S', 'Save'],
      ['F5', 'Play here'],
      ['Tab', 'Hide or show the panels'],
      ['?', 'This window'],
    ],
  ],
]
const mac = /Mac|iP/.test(navigator.platform)
const keys = (text) =>
  (mac ? text : text.replace('⌘', 'Ctrl').replace('⇧', 'Shift')).split(' ').map(key).join('')
const pick = (id, all) =>
  `<div class="segmented" id="${id}">${all
    .map(([value, name]) => `<button type="button" data-value="${value}">${name}</button>`)
    .join('')}</div>`
const newChoices = `
 <div class="choice"><span>Make a</span>${pick('newMode', [
   ['world', 'World'],
   ['level', 'Level'],
 ])}</div>
 <h3>Start with</h3>
 <div id="newStart" role="group" aria-label="Start with">${Object.entries(templates)
   .map(
     ([id, { name }]) =>
       `<button type="button" data-value="${id}"><span class="view"></span><b>${name}</b></button>`,
   )
   .join('')}</div>
 <p class="note" id="newAbout"></p>
 <div class="choice" id="newLook"><span>Environment</span>${pick('newEnv', Object.entries(environments))}</div>
 <div class="choice" id="newRules"><span>Collectibles</span>${pick('newType', [
   ['regular', 'Up to ' + rules.regular],
   ['checkpoint', 'Up to ' + rules.checkpoint],
 ])}</div>
 <div class="choice" id="newSizes"><span>Size</span>${pick('newSize', Object.entries(widths))}</div>`
const windows = (logo) => `
 <dialog id="browser"><div class="dialogHead"><span id="menuLogo">${logo}</span><h2 id="menuTitle">Worlds and levels</h2><span class="spacer"></span><button id="menuMusic" title="Add, hear and rename the game’s music">Music</button>${iconButton('newLevel', 'add', 'Make a new level', 'New level')}<button id="newWorld" class="accent withIcon">${icon('add')}<span>New world</span></button><button id="fullMenu">Main menu</button>${iconButton('closeBrowser', 'close', 'Close this window (Esc)', 'Back to editor')}</div>
 <div class="menuTools"><label class="searchBox">${icon('search')}<input type="search" id="sceneSearch" placeholder="Search worlds, levels and skills" aria-label="Search scenes"></label>
 <div class="segmented" id="filters">${['All', 'Worlds', 'Levels', 'Edited', 'Pinned'].map((t, i) => `<button${i ? '' : ' class="on"'}>${t}</button>`).join('')}</div></div>
 <div id="catalogue"></div><div id="menuUndo" role="status" hidden><span></span><button>Undo</button></div><div id="sceneMenu" class="popover" popover role="menu"></div></dialog>
 <dialog id="renameDialog" class="small"><form id="renameForm"><div class="dialogHead"><h2 id="renameTitle"></h2></div>
 <input id="sceneName" maxlength="48" aria-label="Name" autocomplete="off"><p id="renameStatus" class="warn"></p>
 <div class="row"><button type="button" id="renameCancel">Cancel</button><button class="accent">Rename</button></div></form></dialog>
 <dialog id="deleteDialog" class="small"><div class="dialogHead"><h2 id="deleteTitle"></h2></div><p id="deleteInfo" class="note"></p>
 <div class="row"><button id="deleteCancel" autofocus>Cancel</button><button id="deleteConfirm" class="danger">Delete</button></div></dialog>
 <dialog id="newDialog" class="small"><form id="newForm"><div class="dialogHead"><h2 id="newTitle">New world</h2></div>
 <input id="newName" maxlength="48" placeholder="Give it a name" aria-label="Name" autocomplete="off">
 ${newChoices}
 <p id="createStatus" class="warn"></p>
 <div class="row"><button type="button" id="cancelNew">Cancel</button><button id="createScene" class="accent">Create</button></div></form></dialog>
 <dialog id="orderDialog"><div class="dialogHead"><h2>World order</h2><span id="orderState" role="status"></span><button id="orderSave" class="accent">Save order</button>${closeButton('orderClose')}</div>
 <p class="note">Players start in the first world. Reaching a world’s goal opens the next one.</p>
 <div id="orderList"></div><h3 id="draftHead">Not in the game yet</h3><div id="orderDrafts"></div></dialog>
 <dialog id="musicDialog"><div class="dialogHead"><h2>Music</h2><span id="musicState" role="status"></span><button id="addMusic" class="accent">Add music</button>${closeButton('musicClose')}</div>
 <p class="note">Everything here is in the Track list of each world and level, under Sound.</p>
 <input type="file" accept="audio/*" multiple hidden id="musicFile"><input type="file" accept="audio/*" hidden id="mixFile"><div id="musicList"></div></dialog>
 <dialog id="presetDialog"><div class="dialogHead"><h2>Presets</h2><span id="presetState" role="status"></span>${closeButton('presetClose')}</div>
 <form id="presetNew"><label>Name<input id="presetName" maxlength="48" placeholder="Such as Autumn oak"></label><button class="accent">Save these settings</button></form>
 <p class="note" id="presetNote"></p><div id="presetList"></div></dialog>
 <dialog id="published" class="small"><div class="dialogHead"><h2 id="publishedTitle">Edits sent</h2></div><p id="publishedInfo"></p><ul id="publishedSkips"></ul><p id="publishedNote" class="note">Only gear crates and moved, resized, turned and removed originals are sent. Other new pieces, terrain, water, paths, areas and collectibles stay in Studio.</p><div class="row"><button id="publishedClose" class="accent">Done</button></div></dialog>
 <dialog id="unsaved" class="small"><div class="dialogHead"><h2>Keep your changes?</h2></div><p id="pending" class="note"></p><div class="row"><button id="stay">Cancel</button><button id="discard" class="danger">Discard</button><button class="accent" id="saveSwitch">Save and switch</button></div></dialog>
 <dialog id="mapDialog"><div class="dialogHead"><h2 id="mapTitle"></h2><span id="mapCount"></span>${closeButton('closeMap')}</div><canvas id="bigMap" width="920" height="920"></canvas><p class="note">Click anywhere to travel there.</p></dialog>
 <dialog id="helpDialog"><div class="dialogHead"><h2>Mouse and keys</h2><span class="spacer"></span>${closeButton('helpClose')}</div>
 <div class="helpGrid">${shortcuts
   .map(
     ([title, rows]) =>
       `<div><h3>${title}</h3><dl>${rows
         .map(([k, what]) => `<dt>${/drag|click/i.test(k) ? key(k) : keys(k)}</dt><dd>${what}</dd>`)
         .join('')}</dl></div>`,
   )
   .join('')}</div></dialog>`

export const layout = (logo, mark, grid) => `
 <div id="work">
 <div id="viewport"></div>
 ${bar(mark)}
 <div id="panel"><nav id="rail" aria-label="Tools">${tools
   .map(([k, , title, picture]) =>
     k
       ? `<button id="${k}" title="${title}">${icon(picture)}<span>${title}</span></button>`
       : '<hr>',
   )
   .join('')}</nav>
 <aside id="left">
 ${assets}${terrain}${pathPage}${areaPage}${routePage}${keyPage}${scenePage}${worldPage}${skyPage}${musicPage}${playerPage}${playtestPage}
 </aside></div>
 ${inspector}${over}${landBar}${scapeBar}${windows(logo)}
 <div id="dragTag" hidden></div>
 <div id="busy" hidden>${grid}${logo}<i></i><span id="busyText"></span></div>
 </div>
 <div id="testing" hidden><button id="back" class="accent">Back to Studio ${key('Esc')}</button>${iconButton('restart', 'restart', 'Start again', 'Retry')}<button id="devOpen" class="withIcon" title="Developer tools">${icon('tools')}<span>Dev tools</span>${key('`')}</button><span id="run"></span></div>`
