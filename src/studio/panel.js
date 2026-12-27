import css from './studio.css?inline'
import { names } from '../levels/campaign.js'
import { guideStyles, makeAsset, dispose } from '../worlds/format/assets.js'
import { tips } from '../worlds/format/brush.js'
import { gateStyles } from '../worlds/format/gates.js'
import { discs, edges, skies, skyLimits } from '../worlds/format/sky.js'
import { effects, surfaces } from '../worlds/format/surfaces.js'
import { bumpy, limits, seeds, shapes } from '../worlds/format/terrain.js'
import { createScrub } from './scrub.js'
import * as T from 'three'

const options = (items) => items.map((t) => '<option>' + t + '</option>').join('')
const segmented = (id, items) =>
  `<div class="segmented" id="${id}">${items.map(([key, text]) => `<button id="${key}">${text}</button>`).join('')}</div>`
const slider = (id, name, min, max, value, step = 1) =>
  `<label class="slide"><span>${name}<output id="${id}Out"></output></span><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}"></label>`
// Covers a huge range, with as much of the handle's travel for small sizes.
const wideSlider = (id, name, min, max, value) =>
  `<label class="slide"><span>${name}<output id="${id}Out"></output></span><input type="range" id="${id}" data-log data-min="${min}" data-max="${max}" data-value="${value}"></label>`
const tipIcon = (id) =>
  `<svg viewBox="0 0 24 24"><path d="${
    {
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
    }[id]
  }"/></svg>`

const choices = (table) =>
  Object.entries(table)
    .map(([id, { name }]) => `<option value="${id}">${name}</option>`)
    .join('')
const skyId = (key) => 'sky-' + key.replace('.', '-')
const skySlider = (key, name, step = 0.01) => slider(skyId(key), name, ...skyLimits[key], step)
const colourRow = (key, name) =>
  `<div class="pick"><span>${name}</span><button id="${skyId(key)}-reset" title="Use the original colour">Reset</button><input id="${skyId(key)}" type="color" aria-label="${name}"></div>`
const named = (table) =>
  Object.entries(table)
    .map(([id, name]) => `<option value="${id}">${name}</option>`)
    .join('')
// How a land shape is built, in groups. Studio shows the ones its shape uses.
const landGroups = [
  ['Outline', { corner: 'Roundness', taper: 'Taper', bend: 'Bend' }],
  [
    'Sides',
    {
      edge: 'Side slope',
      round: 'Side curve',
      bulge: 'Bulge',
      steps: 'Terraces',
      soft: 'Softer steps',
      ledges: 'Ledges',
      ledge: 'Ledge depth',
      leanX: 'Steeper left or right',
      leanZ: 'Steeper front or back',
    },
  ],
  [
    'Top',
    {
      dome: 'Dome or dish',
      tiltX: 'Tilt sideways',
      tiltZ: 'Tilt front to back',
      landing: 'Flat landing',
      hollow: 'Hollow depth',
      rim: 'Rim width',
      cap: 'Capped from the top',
    },
  ],
  ['Opening', { gap: 'Width', rise: 'Height', square: 'Squareness' }],
  ['Underside', { belly: 'Depth', drip: 'Roughness' }],
  [
    'Unevenness',
    {
      seed: 'Seed',
      rough: 'Outline',
      bumps: 'Surface',
      scale: 'Bump size',
      crag: 'Cragginess',
    },
  ],
  ['Blending', { join: 'Into the ground', merge: 'Into neighbours' }],
]
export const landControls = Object.assign({}, ...landGroups.map(([, group]) => group))
const metres = (v) => (+v ? v + ' m' : 'Off'),
  units = {
    join: metres,
    merge: metres,
    steps: String,
    seed: String,
    ledges: (v) => (+v ? v : 'None'),
    tiltX: (v) => v + '°',
    tiltZ: (v) => v + '°',
    scale: (v) => Math.round(v * 100) + '%',
  }
export const landValue = (key, value) =>
  units[key]?.(value) ?? (+value ? Math.round(value * 100) + '%' : key in signed ? 'None' : '0%')
const signed = { taper: 1, bend: 1, bulge: 1, leanX: 1, leanZ: 1, dome: 1 }
const landStep = (key, [min, max]) =>
  ({ scale: 0.05, join: 0.5, merge: 0.5 })[key] ?? (max - min > 2 ? 1 : 0.01)
// Everything about the whole scene shares one panel. Only world files have the
// pages marked true.
const worldPages = [
  ['worldTab', 'Overview'],
  ['skyTab', 'Sky'],
  ['routesTab', 'Routes', true],
  ['puzzleTab', 'Puzzle', true],
  ['areasTab', 'Places', true],
  ['audioTab', 'Music'],
]
// One entry per tool. Each opens one panel with the same heading and spacing.
const tools = [
  [
    'worldTab',
    'world',
    'World',
    'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
  ],
  ['sceneTab', 'sceneList', 'Scene', 'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5'],
  ['library', 'palette', 'Assets', 'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5M12 12v10'],
  ['terrainTab', 'land', 'Terrain', 'M2 20L10 4l5 10 3-6 5 12z M7 10l3 2 2-3'],
  ['waterTab', 'liquids', 'Water', 'M12 3q7 8 7 12a7 7 0 0 1-14 0q0-4 7-12M9 16a3 3 0 0 0 3 3'],
  ['pathsTab', 'pathTools', 'Paths', 'M5 21c0-7 14-5 14-11 0-5-9-3-9-7M5 21h.1M10 3h.1'],
  ['areasTab', 'areaTools', 'Areas', 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M12 8v8M8 12h8'],
  // These have no button of their own. They are pages of World.
  ['skyTab', 'skyTools', 'Sky', ''],
  ['routesTab', 'routeTools', 'Routes', ''],
  ['puzzleTab', 'puzzleTools', 'Puzzle', ''],
  ['audioTab', 'sound', 'Music', ''],
]
export function panel(kit) {
  const host = document.createElement('div')
  host.id = 'studio'
  document.body.append(host)
  const ui = host.attachShadow({ mode: 'open' })
  const $ = (id) => ui.getElementById(id)
  ui.innerHTML = `<style>${css}</style>
 <div id="work">
 <div id="viewport"></div>
 <header id="bar"><button id="mainMenu" title="Main menu"><i></i><span>Main menu</span></button>
 <div class="cluster"><button id="prevScene" title="Previous scene" aria-label="Previous scene">‹</button><button id="browse" title="Switch world or level (Cmd/Ctrl + K)"><span><small id="sceneType">World</small><b id="sceneTitle">Highland Park</b></span>⌄</button><button id="nextScene" title="Next scene" aria-label="Next scene">›</button><button id="worldOrder" title="World order, unlocks and rewards">World order</button></div>
 <select hidden aria-label="World or level" id="level"><optgroup label="Standard worlds">${options(['Highland Park', 'Saffron Rift'])}</optgroup><optgroup label="Checkpoint worlds"><option>Solara Isles</option></optgroup><optgroup label="Timed levels">${options(names)}</optgroup></select>
 <div class="cluster"><button id="undo" title="Undo (Cmd/Ctrl + Z)" aria-label="Undo">↶</button><button id="redo" title="Redo (Shift + Cmd/Ctrl + Z)" aria-label="Redo">↷</button></div>
 <span class="spacer"></span><small id="dirty">Saved</small><button id="save">Save</button>
 <div class="menu"><button id="fileMenu" aria-haspopup="true" aria-expanded="false" title="Project">Project ⌄</button><div class="popover" hidden><button id="import">Import project</button><button id="export">Export project</button><button id="publish">Send edits to game</button><button id="photo">Capture view</button></div></div>
 <input hidden id="file" type="file" accept=".json">
 <div class="cluster"><button class="accent" id="play" title="Play from the view centre or selection (F5)">▶ Play here</button><button id="spawn">From start</button></div></header>

 <nav id="rail" aria-label="Tools">${tools.map(([key, , title, path]) => `<button id="${key}"><svg viewBox="0 0 24 24"><path d="${path}"/></svg><span>${title}</span></button>`).join('')}</nav>
 <aside id="left">
 <div id="worldPages" class="segmented" hidden>${worldPages.map(([key, name]) => `<button data-page="${key}">${name}</button>`).join('')}</div>
 <section id="palette"><h2>Assets</h2>
 <div class="scatterBox"><div class="segmented" id="placeMode"><button id="placeOne">Place one</button><button id="placeMany">Scatter many</button></div></div>
 <div id="scatterMore"><label>Copies<input type="number" id="scatter" value="40" min="2" max="2000"></label>
 <input type="range" id="scatterRange" min="0" max="100" aria-label="Copies">
 ${wideSlider('radius', 'Spread', 1, 450, 24)}${slider('apart', 'Space between', 0, 60, 2, 0.5)}${slider('vary', 'Size variety', 0, 80, 15, 5)}
 <label class="check">Turn at random<input id="scatterTurn" type="checkbox" checked></label>
 <label class="check">Keep out of water<input id="scatterDry" type="checkbox" checked></label>
 <p class="note" id="scatterNote"></p></div>
 <div class="segmented" id="assetTabs"><button class="on" id="kitTab">Library</button><button id="nativeTab">In scene</button><button id="savedTab">Saved</button></div>
 <input type="search" id="search" placeholder="Search assets" aria-label="Search assets">
 <div class="chips" id="category"></div>
 <div id="tiles"></div><p class="note" id="assetHelp"></p></section>

 <section id="land"><h2>Terrain</h2>
 ${segmented('landMode', [
   ['landShapes', 'Shapes'],
   ['landBrushes', 'Brushes'],
 ])}
 <div id="shapePage"><p class="note">Place a shape, then move, turn and resize it like anything else. Shapes that touch can blend together.</p><div id="shapeCards" class="cards"></div></div>
 <div id="brushPage">
 <div id="brushes" class="tiles">${['Raise', 'Lower', 'Dig', 'Grow', 'Smooth', 'Flatten', 'Plateau', 'Restore'].map((k) => '<button>' + k + '</button>').join('')}</div>
 <p id="brushInfo" class="note"></p>
 <h3>What it changes</h3>
 ${segmented('brushTarget', [
   ['targetBoth', 'Both'],
   ['targetGround', 'Ground'],
   ['targetShapes', 'Shapes'],
 ])}
 <p id="targetInfo" class="note"></p>
 <h3>Brush</h3>
 <div id="brushTips" class="tips">${Object.entries(tips)
   .map(
     ([id, name]) =>
       `<button data-tip="${id}" title="${name}" aria-label="${name}">${tipIcon(id)}</button>`,
   )
   .join('')}</div>
 ${wideSlider('worldRadius', 'Radius', 0.5, 200, 12)}${wideSlider('strength', 'Strength', 0.05, 60, 2)}${slider('hardness', 'Edge hardness', 0, 0.95, 0.25, 0.05)}
 ${slider('brushTurn', 'Turn', 0, 360, 0, 1)}${wideSlider('stretch', 'Stretch', 0.1, 10, 1)}${wideSlider('brushTall', 'Height', 0.1, 10, 1)}
 <h3>Presets</h3><div class="row" id="presets"><button>Detail</button><button>Hills</button><button>Basin</button></div>
 <label class="check">Hide everything but the ground<input id="isolate" type="checkbox"></label></div></section>

 <section id="liquids"><h2>Water and lava</h2>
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
 <h3>In this scene</h3><div id="pools"></div>
 <div id="seaBox"><h3>Sea around the edge</h3><p class="note" id="seaInfo"></p><button id="seaSwitch" class="wide"></button></div></section>

 <section id="pathTools"><h2>Paths</h2>
 ${segmented('pathMode', [
   ['pathdraw', 'Draw'],
   ['pathpick', 'Pick'],
   ['pathedit', 'Reshape'],
 ])}
 <p class="note">Drag to draw a path. Pick an existing one, then drag any part of it to reshape it.</p>
 <label>Path<select id="pathList" aria-label="Path"></select></label>
 <label>Name<input id="pathName" maxlength="45" placeholder="Path name"></label>
 <label>Surface<select id="pathStyle">${options(['Gravel', 'Road', 'Dirt', 'Stone', 'Sand', 'Trail'])}</select></label>
 <label class="slide"><span>Width<output id="pathValue">4 m</output></span><input id="pathWidth" type="range" data-log data-min=".2" data-max="120" data-value="4"></label>
 <div class="row"><button id="pathFocus">Go to</button><button id="pathDelete" class="danger">Remove</button></div></section>

 <section id="areaTools"><h2 id="areasTitle">Areas</h2>
 <p class="note" id="areasNote"></p>
 <h3>Draw from above</h3>
 <div class="tiles three" id="areaShapes"><button id="area-box"><svg viewBox="0 0 24 24"><path d="M4 5h16v14H4z"/></svg>Box</button><button id="area-circle"><svg viewBox="0 0 24 24"><path d="M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 12h9"/></svg>Radius</button><button id="area-polygon"><svg viewBox="0 0 24 24"><path d="M5 17q-4-9 5-11 3-4 8-1 5 5 1 10-4 6-14 2"/></svg>Freeform</button></div>
 <div id="boundsMore"><div class="row"><button id="boundsPlace">Place a box</button><button id="boundsBelow">Everything below</button></div>
 <label class="check">Always show them<input id="boundsShow" type="checkbox" checked></label></div>
 <h3 id="areasHere">In this world</h3><div id="areaList"></div><p class="note" id="areaRest"></p></section>

 <section id="routeTools"><h2 id="routesTitle">Routes</h2>
 <p class="note" id="routesNote"></p>
 <button id="routeNew" class="wide">New route</button>
 <div id="routeList" class="list"></div>
 <div id="routeEditor" hidden>
 <label>Name<input id="routeName" maxlength="45"></label>
 <label>What to do<input id="routeSkill" maxlength="80" placeholder="Jump between the decks"></label>
 <h3>Steps</h3><div id="stepList"></div>
 <div id="stepEditor"><label>Gate<select id="stepGate">${named(gateStyles)}</select></label>
 <div class="pick"><span>Gate colour</span><button id="stepReset" title="Use the usual colour">Reset</button><input id="stepColor" type="color" aria-label="Gate colour"></div>
 <p class="note" id="stepNote"></p>
 <button id="stepAll" class="wide">Use this gate for every step</button></div>
 <button id="stepsAdd" class="accent wide">Add steps</button>
 <button id="routeDelete" class="danger wide">Delete route</button></div></section>

 <section id="puzzleTools"><h2>Puzzle</h2>
 <p id="puzzleState" class="summary"></p>
 <label>Name<input id="puzzleName" maxlength="45" placeholder="Puzzle name"></label>
 <label>Reward<select id="puzzleReward"><option value="">Nothing extra</option><option value="jump">Super Jump</option><option value="dash">Super Dash</option><option value="surf">Super Run</option></select></label>
 <p class="note">The original worlds already give one of these powers each. A second puzzle for the same power is another way to earn it.</p>
 <h3>Pieces</h3><div id="pieceList"></div>
 <button id="puzzleAdd" class="accent wide">Add piece</button></section>

 <section id="sceneList"><h2>Scene</h2>
 <h3>Placed pieces</h3><input id="findPlaced" type="search" placeholder="Search placed pieces" aria-label="Search placed pieces"><div id="objects" class="list"></div>
 <h3>Original pieces</h3><input id="findOriginal" type="search" placeholder="Search by name or place" aria-label="Search original pieces">
 <div id="originals" class="list"></div><div class="row"><button id="prevPage">Previous</button><button id="nextPage">Next</button></div>
 <h3>Saved views</h3><div id="marks" class="list"></div><button id="bookmark" class="wide">Save this view</button></section>

 <section id="world"><h2 id="worldHeading">World settings</h2>
 <div id="hub" hidden><p id="hubSummary" class="summary"></p><div id="checks"></div>
 <h3 id="edgeTitle">Around the edge</h3>
 ${segmented('worldEdge', [
   ['edgeSea', 'Sea'],
   ['edgeLand', 'Land'],
 ])}
 ${slider('seaLevel', 'Sea level', -50, 100, 5, 0.5)}
 <p class="note" id="edgeNote"></p>
 <div id="fallRules"><h3>Falling off</h3>
 <label class="check">Touching the ground sends you back<input id="fallGround" type="checkbox"></label>
 <label class="check">Touching water sends you back<input id="fallWater" type="checkbox"></label>
 <p class="note">Shapes and platforms are always safe. Draw other places to avoid with Bounds.</p></div>
 <h3>Settings</h3>
 <label>Name<input id="worldName" maxlength="48"></label>
 <label id="goalField">Goal to open the next world<input id="worldGoal" type="number" min="1" max="500"></label>
 <label>Environment<select id="worldClimate"><option value="highland">Highland</option><option value="rift">Desert</option><option value="isles">Tropical</option></select></label>
 <label id="rulesField">Rules<select id="worldRules"><option value="regular">Regular · 300</option><option value="checkpoint">Checkpoint · 500</option></select></label>
 <label>Size<select id="worldSize"><option value="standard">Standard · 640 m</option><option value="large">Large · 960 m</option></select></label>
 <label>Ground height (m)<input id="groundHeight" type="number" step="1" min="-50" max="200" data-slow="1"></label>
 <label>Ground surface<select id="groundSurface"><option value="">Match the environment</option>${choices(surfaces)}</select></label>
 <div class="pick"><span>Ground colour</span><button id="groundReset" title="Use the surface's own colour">Reset</button><input id="groundColor" type="color" aria-label="Ground colour"></div>
 <label>Ground effect<select id="groundEffect">${choices(Object.fromEntries(Object.entries(effects).filter(([, e]) => !e.pieces)))}</select></label>
</div>
 <div id="worldStat" class="stat"><b id="kind"></b><span id="quota"></span></div>
 <div id="rules"><h3>Collectibles</h3>
 <label>Shape<select id="shape">${options(['Original', 'Ring', 'Coin', 'Slice'])}</select></label>
 <p id="nativeLabel" class="note"></p>
 <label>World tint<input id="tint" type="color"></label>
 <label>Scale<input id="size" type="number" min=".25" max="3" step=".1"></label>
 <button id="resetStyle" class="wide">Use area colours</button>
 <details class="fold" id="tierFold"><summary>Reward tiers</summary><div id="tiers" class="note"></div></details></div>
 <div id="practice"><h3>In this level</h3><div id="levelChecks"></div><h3>Practice route</h3>
 <label>Gap (m)<input id="gap" type="number" min="0" max="18" step=".5" value="4"></label>
 <label>Rise (m)<input id="rise" type="number" min="-4" max="4" step=".25" value=".5"></label>
 <button id="course" class="wide">Create six decks</button>
 <p class="note">Built above the view centre, with a checkpoint and a finish.</p></div>
 <h3>Playtest</h3>
 <label>Player<select id="player">${options(['Everything unlocked', 'Test save'])}</select></label>
 <p class="note">The developer tools edit the test save. Press \` in a playtest to open them.</p>
 <label>Starting power<select id="power">${options(['None', 'Jump', 'Dash', 'Run'])}</select></label></section>

 <section id="skyTools"><h2>Sky</h2>
 <label>Preset<select id="skyPreset">${choices(skies)}</select></label>
 <h3>Colours</h3>
 ${colourRow('top', 'Sky')}${colourRow('horizon', 'Horizon')}${colourRow('haze', 'Haze')}${colourRow('sun', 'Sunlight')}
 <label>In the sky<select id="sky-disc"><option value="">Match the environment</option>${named(discs)}</select></label>
 ${skySlider('stars', 'Stars')}
 <h3>Clouds</h3>
 ${skySlider('clouds.amount', 'Density')}${skySlider('clouds.height', 'Height', 1)}${skySlider('clouds.size', 'Size')}${skySlider('clouds.flat', 'Flatness')}${colourRow('clouds.color', 'Colour')}
 <button id="skyClouds" class="wide">Use the original clouds</button>
 <h3>Around the edge</h3>
 <label>Scenery<select id="sky-edge-kind">${named(edges)}</select></label>
 <div id="edgeMore">${skySlider('edge.amount', 'Amount')}${skySlider('edge.height', 'Height')}${skySlider('edge.fade', 'Fade into haze')}${colourRow('edge.color', 'Colour')}</div>
 <h3>Light</h3>
 <label>Sun<input type="range" id="sun" min="0" max="3" step=".05"></label>
 <label>Ambient<input type="range" id="fill" min="0" max="3" step=".05"></label>
 <label>Haze<input type="range" id="mist" min="0" max="4" step=".05"></label>
 <button id="resetLight" class="wide">Reset light</button>
 <button id="skyReset" class="wide danger">Reset the whole sky</button></section>

 <section id="sound"><h2>Music</h2>
 <p class="note">Your track is saved with this scene and included when you export it.</p>
 <button id="upload" class="accent wide">Choose audio file</button>
 <input type="file" accept="audio/*" hidden id="track">
 <div class="stat"><b id="trackName">No track</b><span id="elapsed">Stopped</span></div>
 <progress id="audioTime" max="1" value="0"></progress><button id="preview" class="wide">Preview</button>
 <label>Volume<input type="range" id="volume" min="0" max="1" step=".01"></label>
 <label class="check">Trim silent edges<input type="checkbox" id="trim" checked></label>
 <label class="check">Loop<input type="checkbox" id="loop"></label><button id="remove" class="wide danger">Remove track</button></section>
 </aside>

 <aside id="right" hidden><section id="inspector">
 <div class="head"><small id="objectName"></small><button id="deselect" title="Close (Esc)" aria-label="Close">×</button></div>
 <input id="rename" aria-label="Name" maxlength="52">
 <div id="areaDetails"><div id="areaLook"><label>Colour<input type="color" id="areaColor"></label><div class="chips swatches" id="areaColors"></div></div><p class="note" id="areaInfo"></p></div>
 <div id="groupConfig"><p class="note" id="groupInfo"></p>
 <div id="groupSizeField">${slider('groupSize', 'Resize the pieces', 25, 300, 100)}</div>
 <label class="check">Follow the ground<input id="groupFollow" type="checkbox" checked></label>
 <div class="row"><button id="groupShuffle">Vary them again</button><button id="ungroup">Ungroup</button></div></div>
 <div id="memberConfig"><p class="note">One piece of a group.</p><div class="row"><button id="wholeGroup">Select the group</button><button id="leaveGroup">Take it out</button></div></div>
 <div id="presetConfig"><label>Preset<select id="preset"></select></label>
 <label class="check">Take its size too<input id="presetSized" type="checkbox"></label>
 <div class="row"><button id="presetSave" title="Keep these settings to use again">Save as preset</button><button id="presetManage">Manage presets</button></div></div>
 <div id="lookConfig">
 <div id="colourField" class="pick"><span id="colourName">Colour</span><button id="colourReset" title="Use the original colour">Reset</button><input id="color" type="color" aria-label="Colour"></div>
 <div id="sideField" class="pick"><span>Side colour</span><button id="sideReset" title="Use the original colour">Reset</button><input id="sideColor" type="color" aria-label="Side colour"></div>
 <label id="materialField">Material<select id="material"><option value="">From the preset</option>${choices(surfaces)}</select></label>
 <label id="effectField">Effect<select id="effect">${choices(effects)}</select></label></div>
 <div id="platformConfig">
 <div id="paintField"><span>Paint</span><div class="chips swatches" id="paint"></div></div>
 <h3>Arrows</h3>
 <div class="planBox"><div id="plan"></div></div>
 <button id="arrowAdd" class="wide">Add arrow</button>
 <div id="arrowFields"><div class="head"><b id="arrowTitle"></b><button id="arrowRemove" class="danger">Remove</button></div>
 <div class="compass" id="compass">${[
   [315, '↖'],
   [0, '↑'],
   [45, '↗'],
   [270, '←'],
   [90, '→'],
   [225, '↙'],
   [180, '↓'],
   [135, '↘'],
 ]
   .map(([a, t]) => `<button data-angle="${a}" title="${a}°">${t}</button>`)
   .join('')}</div>
 <label>Direction (°)<input type="number" id="arrowAngle" min="0" max="359"></label><input type="range" id="arrowTurn" min="0" max="359" aria-label="Turn arrow">
 <label>Chevrons<select id="arrowCount">${options([1, 2, 3])}</select></label>
 <label>Size<input type="number" id="arrowSize" min=".25" max="4" step=".25"></label>
 <label>Colour<input type="color" id="arrowColor"></label></div>
 <h3>Edge markings</h3>
 <label>Pattern<select id="guides">${options(guideStyles)}</select></label>
 <label>Colour<input id="ink" type="color"></label></div>
 <div id="landConfig">
 <label>Shape<select id="landShape">${choices(shapes)}</select></label>
 <label>Surface<select id="landSurface"><option value="ground">Match the ground</option>${choices(surfaces)}</select></label>
 <label>Sides<select id="landSides"><option value="auto">Match the surface</option>${choices(surfaces)}</select></label>
 <div class="row"><button id="landSculpt">Shape with brushes</button><button id="landClean">Clear brushwork</button></div>
 ${landGroups
   .map(([title, group], i) => {
     const rows = Object.entries(group).map(([key, name]) => {
       const range = { ...limits, seed: seeds, bumps: bumpy }[key]
       return slider('land-' + key, name, ...range, range[0], landStep(key, range))
     })
     if (title === 'Top')
       rows.push(
         `<label id="capField">Cap surface<select id="landCap">${choices(surfaces)}</select></label>`,
       )
     if (title === 'Unevenness')
       rows.splice(1, 0, '<button id="landShuffle" class="wide">Try another seed</button>')
     return `<details class="fold landGroup" ${i < 2 || title === 'Unevenness' ? 'open' : ''}><summary>${title}</summary>${rows.join('')}</details>`
   })
   .join('')}
 <button id="landReset" class="wide">Reset to the preset</button>
 <label class="check" id="floatField">Grow from the ground<input id="landGrounded" type="checkbox"></label></div>
 <label id="markField" class="check">Attached markings<input type="checkbox" id="marksOn"></label>
 <h3>Position (m)</h3><div class="triple" id="location"></div>
 <h3 id="sizeTitle">Size (m)</h3><div class="triple" id="dimensions"></div>
 <h3>Rotation (°)</h3><div class="triple"><label id="pitchField">Pitch<input id="pitch" type="number" step="5"></label><label>Yaw<input id="yaw" type="number" step="5"></label><label id="rollField">Roll<input id="roll" type="number" step="5"></label></div>
 <p class="note" id="boxWarning" hidden>Collision uses an upright box around the tilted piece.</p>
 <label id="repeatField" class="check">Add copies instead of stretching<input id="repeat" type="checkbox"></label>
 <label id="hintField">Hint<input id="pieceHint" maxlength="120" placeholder="Where to look"></label>
 <label id="solidField" class="check">Solid<input type="checkbox" id="solid"></label>
 <div class="actions"><button id="ground">Drop to ground</button><button id="clone">Duplicate</button><button id="saveVariant">Save to library</button><button id="measure">Measure to next</button><button id="customise">Replace with editable platform</button><button id="revert">Restore original</button><button id="delete" class="danger">Delete</button></div>
 <p class="note" id="partOf"></p><p class="note" id="report"></p>
 <div id="formConfig"></div></section></aside>

 <div id="nav"><div id="map"><canvas id="minimap" width="392" height="392" title="Click to travel"></canvas><button id="expandMap" title="Open the full map" aria-label="Open the full map">⤢</button></div>
 <div id="cam" role="group" aria-label="Camera">
 ${segmented('cameraModes', [
   ['flat', 'Level'],
   ['free', 'Fly'],
   ['orbit', 'Orbit'],
 ])}
 <label title="Scroll while holding the right button to change it">Speed<input id="speed" type="range" value="30" min="3" max="150"><output id="speedOut">30</output></label>
 <div class="views"><button id="focus" title="Frame the selection (F)">Focus</button><button id="home" title="Go to the start (Home)">Start</button><button id="overview" title="See the whole scene">All</button><button id="top" title="Look straight down (8)">Top</button><button id="front" title="Look north (9)">Front</button><button id="side" title="Look west (0)">Side</button></div>
 <details id="camHelp"><summary>Mouse and keys</summary><dl><dt>Drag</dt><dd>Orbit</dd><dt>Right-drag</dt><dd id="lookHelp">Look around</dd><dt>Middle-drag</dt><dd>Pan</dd><dt>Scroll</dt><dd>Zoom to pointer</dd><dt>W A S D</dt><dd>Move</dd><dt>Q E</dt><dd>Down, up</dd><dt>Shift</dt><dd>Faster</dd><dt>1 2 3</dt><dd>Level, Fly, Orbit</dd></dl></details></div></div>
 <div id="hint"></div>
 <div id="fly"><button data-key="Q">Down</button><button data-key="W">Forward</button><button data-key="E">Up</button><button data-key="A">Left</button><button data-key="S">Back</button><button data-key="D">Right</button></div>
 <div id="dock" role="toolbar" aria-label="Edit and view">
 <button id="select" class="on" title="Select (Esc)">Select</button><button id="translate" title="Move (G)">Move</button><button id="rotate" title="Rotate (R)">Rotate</button><button id="scale" title="Scale (T)">Scale</button><button id="extrude" title="Pull one face (X)">Extrude</button>
  <span class="divider"></span><div class="menu up"><button id="viewMenu" aria-haspopup="true" aria-expanded="false">Snapping and display ⌄</button><div class="popover" hidden>
 <h3>Snapping</h3><label>Distance (m)<select id="snap">${options(['Off', '0.25', '0.5', '1', '2', '5'])}</select></label>
 <label>Angle (°)<select id="angle">${options(['Off', '5', '15', '30', '45', '90'])}</select></label>
 <h3>Display</h3><label>Render scale<select id="quality">${options(['Auto', 'Full', 'Balanced', 'Fast'])}</select></label>
 <label class="check">Map and camera<input id="showMap" type="checkbox" checked></label>
 <label class="check">Colliders<input id="collision" type="checkbox"></label>
 <label class="check">Last run<input id="trail" type="checkbox" checked></label>
 <label class="check">Movement pad<input id="pad" type="checkbox"></label>
 <button id="hidePanels" class="wide" title="Tab">Hide panels</button></div></div></div>
 <footer><span id="status" role="status"></span><span class="spacer"></span><span id="landReadout"></span><span id="stats"></span></footer>

 <dialog id="browser"><div class="dialogHead"><h2 id="menuTitle">Worlds and levels</h2><strong id="menuLogo"><i></i>Skybound <em>Studio</em></strong><button id="newWorld" class="accent">New world</button><button id="newLevel">New level</button><button id="menuOrder" title="Which worlds players see, and what opens them">World order</button><button id="fullMenu">Main menu</button><button id="closeBrowser" aria-label="Close">×</button></div>
 <div hidden id="newForm">
 <input id="newName" maxlength="48" placeholder="Name" aria-label="Name">
 <label>Create<select id="newMode"><option>World</option><option>Level</option></select></label>
 <label>Rules<select id="newType"><option>Regular</option><option>Checkpoint</option></select></label>
 <label>Environment<select id="newEnv"><option>Highland</option><option>Desert</option><option>Tropical</option></select></label>
 <label id="newStart">Start with<select id="newLayout"><option>Blank</option><option>Starter course</option></select></label>
 <label>Around the edge<select id="newEdge"><option>Sea</option><option>Land</option></select></label>
 <label>Size<select id="newSize"><option value="">Usual</option><option value="standard">640 m</option><option value="large">960 m</option></select></label>
 <span id="createStatus"></span><button id="cancelNew">Cancel</button><button id="createScene" class="accent">Create</button></div>
 <input type="search" id="sceneSearch" placeholder="Search worlds, levels and techniques" aria-label="Search scenes">
 <div class="chips" id="filters"><button class="on">All</button><button>Worlds</button><button>Levels</button><button>Drafts</button><button>Pinned</button></div>
 <div id="catalogue"></div></dialog>
 <dialog id="orderDialog"><div class="dialogHead"><h2>World order</h2><span id="orderState" role="status"></span><button id="orderSave" class="accent">Save order</button><button id="orderClose" aria-label="Close">×</button></div>
 <p class="note">Players start in the first world. Reaching a world’s goal opens the next one.</p>
 <div id="orderList"></div><h3 id="draftHead">Not in the game yet</h3><div id="orderDrafts"></div></dialog>
 <dialog id="presetDialog"><div class="dialogHead"><h2>Presets</h2><span id="presetState" role="status"></span><button id="presetClose" aria-label="Close">×</button></div>
 <form id="presetNew"><label>Name<input id="presetName" maxlength="48" placeholder="Such as Autumn oak"></label><button class="accent">Save these settings</button></form>
 <p class="note" id="presetNote"></p><div id="presetList"></div></dialog>
 <dialog id="published"><h2>Edits sent to the game</h2><p id="publishedInfo"></p><ul id="publishedSkips"></ul><p class="note">Only moved, resized, turned and removed originals are sent. New pieces, terrain, water, paths, areas and collectibles stay in Studio.</p><div class="row"><button id="publishedClose" class="accent">Done</button></div></dialog>
 <dialog id="unsaved"><h2>Keep your changes?</h2><p id="pending" class="note"></p><div class="row"><button id="stay">Cancel</button><button id="discard" class="danger">Discard</button><button class="accent" id="saveSwitch">Save and switch</button></div></dialog>
 <dialog id="mapDialog"><div class="dialogHead"><h2 id="mapTitle"></h2><span id="mapCount"></span><button id="closeMap" aria-label="Close">×</button></div><canvas id="bigMap" width="920" height="920"></canvas><p class="note">Click anywhere to travel there.</p></dialog>
 <div id="busy" hidden><i></i><span></span></div>
 </div>
 <div id="testing" hidden><button id="back">Edit · Esc</button><button id="restart">Retry</button><button id="devOpen" title="Developer tools">Dev tools · \`</button><span id="run"></span></div>`
  for (const key of ['x', 'y', 'z', 'w', 'h', 'd'])
    $('xyz'.includes(key) ? 'location' : 'dimensions').insertAdjacentHTML(
      'beforeend',
      '<label>' +
        { w: 'Width', h: 'Height', d: 'Depth' }[key] +
        '<input id="' +
        key +
        '" type="number" step=".1"></label>',
    )
  for (const k of ['x', 'y', 'z']) $(k).parentElement.firstChild.data = k.toUpperCase()
  let onTool = () => {},
    fileWorld = false,
    fileLevel = false,
    tool
  // A world file keeps routes, puzzle and places together under World.
  function setKind(isFile, isLevel = false) {
    fileWorld = isFile
    fileLevel = isFile && isLevel
    $('work').classList.toggle('fileLevel', fileLevel)
    $('work').classList.toggle('fileWorld', isFile)
    $('routesTab').hidden = $('puzzleTab').hidden = $('audioTab').hidden = $('skyTab').hidden = true
    for (const b of $('worldPages').children)
      b.hidden = isFile
        ? fileLevel && ['puzzleTab', 'areasTab'].includes(b.dataset.page)
        : worldPages.find(([k]) => k === b.dataset.page)[2]
    $('worldPages').querySelector('[data-page=routesTab]').textContent = fileLevel
      ? 'Course'
      : 'Routes'
    $('goalField').hidden = $('rulesField').hidden = fileLevel
    $('fallRules').hidden = !fileLevel
    $('seaBox').hidden = !isFile
    $('hub').hidden = !isFile
    $('worldStat').hidden = $('tierFold').hidden = isFile
  }
  function open(key) {
    for (const [k, id] of tools) {
      $(id).hidden = key !== k
      $(k).classList.toggle('on', key === k)
    }
    const world =
      worldPages.some(([k, , fileOnly]) => k === key && (fileWorld || !fileOnly)) &&
      !(fileLevel && key === 'areasTab')
    $('worldPages').hidden = !world
    for (const b of $('worldPages').children) b.classList.toggle('on', b.dataset.page === key)
    $('worldTab').classList.toggle('on', world)
    $('work').classList.remove('minimal')
    $('left').scrollTop = 0
    tool = key
    onTool(key)
  }
  for (const [key, id] of tools) {
    $(id).hidden = true
    $(key).onclick = () => open(key)
  }
  for (const b of $('worldPages').children) b.onclick = () => open(b.dataset.page)
  // One popover at a time. Close on an outside click or Escape.
  const popovers = [...ui.querySelectorAll('.menu')]
  function close(except) {
    for (const menu of popovers) {
      if (menu === except) continue
      menu.lastElementChild.hidden = true
      menu.firstElementChild.setAttribute('aria-expanded', 'false')
    }
  }
  for (const menu of popovers) {
    const [button, body] = menu.children
    button.onclick = () => {
      close(menu)
      body.hidden = !body.hidden
      button.setAttribute('aria-expanded', String(!body.hidden))
    }
  }
  $('fileMenu').parentElement.lastElementChild.addEventListener('click', () => close())
  ui.addEventListener('pointerdown', (e) => close(e.target.closest('.menu')), true)
  $('fly').hidden = true
  $('pad').onchange = () => ($('fly').hidden = !$('pad').checked)
  $('showMap').onchange = () => ($('nav').hidden = !$('showMap').checked)
  $('hidePanels').onclick = () => {
    const hidden = $('work').classList.toggle('minimal')
    $('hidePanels').textContent = hidden ? 'Show panels' : 'Hide panels'
  }
  const scrub = createScrub(ui)
  $('seaLevel').dataset.slow = 1
  for (const id of ['yaw', 'arrowAngle', 'brushTurn']) $(id).dataset.round = 1
  for (const id of ['x', 'y', 'z']) $(id).dataset.step = 0.5
  for (const id of ['w', 'h', 'd']) $(id).dataset.step = 0.5
  for (const id of ['pitch', 'yaw', 'roll']) $(id).dataset.step = 5
  for (const id of [
    'worldRadius',
    'hardness',
    'strength',
    'depth',
    'poolRadius',
    'brushTurn',
    'stretch',
    'brushTall',
  ]) {
    $(id).oninput = () =>
      ($(id + 'Out').textContent =
        { hardness: Math.round($(id).value * 100) + '%', brushTurn: $(id).value + '°' }[id] ??
        (['stretch', 'brushTall'].includes(id)
          ? Math.round($(id).value * 100) + '%'
          : $(id).value + ' m'))
    $(id).oninput()
  }
  const preview = new T.WebGLRenderer({ alpha: true, antialias: true })
  preview.setSize(190, 124)
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1.5, 1.5, 0.98, -0.98, 0.01, 30)
  const light = new T.DirectionalLight(0xffedd0, 2.8)
  light.position.set(-4, 7, 3)
  scene.add(light, new T.HemisphereLight(0xffffff, 0xb2cffb, 1.7))
  camera.position.set(4, 3.6, 6)
  camera.lookAt(0, 0, 0)
  function thumbnail(o, target) {
    const model = makeAsset({ ...o, x: 0, y: 0, z: 0, yaw: 0, pitch: 0, roll: 0, parts: 10 }, kit)
    const bounds = new T.Box3().setFromObject(model)
    const group = new T.Group()
    model.position.sub(bounds.getCenter(new T.Vector3()))
    group.add(model)
    group.scale.setScalar(2.1 / bounds.getSize(new T.Vector3()).length())
    scene.add(group)
    preview.render(scene, camera)
    const img = new Image()
    img.src = preview.domElement.toDataURL()
    img.alt = ''
    target.replaceChildren(img)
    dispose(group)
  }
  return {
    $,
    ui,
    host,
    thumbnail,
    scrub,
    open,
    setKind,
    close,
    onTool(fn) {
      onTool = fn
    },
    get tool() {
      return tool
    },
  }
}
