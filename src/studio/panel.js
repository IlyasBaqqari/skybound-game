import css from './studio.css?inline'
import { names } from '../levels/campaign.js'
import { catalog, makeAsset, dispose } from './catalog.js'
import * as T from 'three'

export function panel(kit) {
  const host = document.createElement('div')
  host.id = 'studio'
  document.body.append(host)
  const ui = host.attachShadow({ mode: 'open' })
  const $ = (id) => ui.getElementById(id)
  const options = (items) => items.map((t) => '<option>' + t + '</option>').join('')
  ui.innerHTML = `<style>${css}</style>
 <div id="work">
 <div id="bar"><strong><i></i>Skybound <em>Studio</em></strong>
 <button id="prevScene" title="Previous scene">‹</button><button id="browse" title="Scene library (Cmd/Ctrl + K)"><span><small id="sceneType">World</small><b id="sceneTitle">Highland Park</b></span>⌄</button><button id="nextScene" title="Next scene">›</button>
 <select hidden aria-label="World or level" id="level"><optgroup label="Standard worlds">${options(['Highland Park', 'Saffron Rift'])}</optgroup><optgroup label="Checkpoint worlds"><option>Solara Isles</option></optgroup><optgroup label="Timed levels">${options(names)}</optgroup></select>
 <button id="undo" title="Undo (Ctrl Z)">↶</button><button id="redo" title="Redo">↷</button>
 <span class="spacer"></span><small id="dirty">Saved</small>
 <button id="import">Import</button><input hidden id="file" type="file" accept=".json">
 <button id="export">Export</button><button id="save">Save</button>
 <button class="accent" id="play">▶ Play here</button></div>
 <dialog id="browser"><div class="dialogHead"><h2>Scene library</h2><button id="newScene" class="accent">+ New scene</button><button id="closeBrowser" aria-label="Close">×</button></div>
 <div hidden id="newForm">
 <input id="newName" maxlength="48" placeholder="Name your scene" aria-label="Scene name">
 <label>Create<select id="newMode"><option>World</option><option>Level</option></select></label>
 <label>Rules<select id="newType"><option>Regular</option><option>Checkpoint</option></select></label>
 <label>Environment<select id="newEnv"><option>Highland</option><option>Desert</option><option>Tropical</option></select></label>
 <label>Start with<select id="newLayout"><option>Blank</option><option>Starter</option></select></label>
 <span id="createStatus"></span><button id="cancelNew">Cancel</button><button id="createScene" class="accent">Create scene</button></div>
 <input type="search" id="sceneSearch" placeholder="Find a world, level or technique…">
 <div class="row" id="filters"><button class="on">All</button><button>Worlds</button><button>Levels</button><button>Drafts</button><button>Pinned</button></div>
 <div id="catalogue"></div></dialog>
 <dialog id="unsaved"><h2>Keep your changes?</h2><p id="pending"></p><div class="row"><button id="stay">Cancel</button><button id="discard">Discard</button><button class="accent" id="saveSwitch">Save & switch</button></div></dialog>
 <div id="busy" hidden></div><div id="viewport"></div>
 <div id="rail"><button id="library" class="on">Assets</button><button id="sceneTab">Scene</button><button id="terrainTab">Terrain</button><button id="worldTab">World</button><button id="audioTab">Music</button></div>
 <aside id="left">

 <section id="palette"><h2>Assets</h2><div class="row" id="assetTabs"><button class="on" id="kitTab">Kit</button><button id="nativeTab">In scene</button><button id="savedTab">Saved</button></div><input type="search" id="search" placeholder="Find an asset…" aria-label="Search assets">
 <select id="category" aria-label="Asset family">${options([
   'All assets',
   ...new Set(
     Object.values(catalog)
       .map((c) => c.group)
       .filter((g) => g !== 'Terrain'),
   ),
 ])}</select>
 <div id="nativeTools" hidden><select id="nativeFamily" aria-label="Native category">${options(['All variants', 'Platforms', 'Structures', 'Vegetation', 'Details', 'All copies'])}</select><div class="row"><button id="older">‹</button><small id="pageNo"></small><button id="newer">›</button></div></div>
 <div id="tiles"></div><div id="variants" hidden></div><div class="note" id="assetHelp"></div></section>
 <section hidden id="sceneList"><p>Placed objects</p><div id="objects"></div>
 <p>Original assets</p><input id="findOriginal" type="search" placeholder="Filter by type or ID">
 <div id="originals"></div><div class="row"><button id="prevPage">Previous</button><button id="nextPage">Next</button></div>
 <p>Camera bookmarks</p><button id="bookmark">+ Save viewpoint</button><div id="marks"></div></section>
 </aside>
 <div id="tools">
 <button id="select" class="on">Select</button>
 <button id="translate">Move</button><button id="rotate">Rotate</button><button id="scale">Scale</button><button id="extrude" title="Pull one face (X)">Extrude</button>
 <button id="focus" title="Frame selection (F)">Focus</button>
 </div>
 <div id="cameraBar"><button id="home">Home</button><button id="top">Top</button><span></span><button id="flat" class="on" title="Travel parallel to the ground">Level</button><button id="free" title="Travel in the direction you look">Fly</button><button id="orbit" title="Orbit selection or view centre">Orbit</button><input id="speed" type="range" value="30" min="3" max="150" title="Camera speed"><button id="hidePanels" title="Toggle panels (Tab)">Panels</button></div>
 <div id="hint"></div>
 <div id="fly"><button data-key="Q">Down</button><button data-key="W">Forward</button><button data-key="E">Up</button><button data-key="A">Left</button><button data-key="S">Back</button><button data-key="D">Right</button></div>
 <aside id="right">
 <nav><button class="on" id="itemTab">Inspector</button><button id="viewTab">View</button></nav>
 <section id="item">
 <p id="objectName">No selection</p><div id="empty">Select a highlighted object or place one from Assets. Press F to orbit your selection.</div>
 <div id="inspector" hidden>
 <input id="rename" aria-label="Object name" maxlength="52">
 <div class="row"><button id="saveVariant">Save to kit</button><button id="customise">Rebuild as platform</button></div>
 <label id="markField">Attached markings<input type="checkbox" id="marksOn"></label>
 <div id="assetDetails" hidden>
 <label>Wood<input type="color" id="bark"></label>
 <label>Canopy layers<input type="number" min="2" max="7" id="layers"></label>
 <label>Fronds<input type="number" min="3" max="16" id="fronds"></label>
 <label>Roof<input type="color" id="roof"></label>
 <label>Glass<input type="color" id="glass"></label>
 <label>Glow<input type="range" min="0" max="3" step=".1" id="glow"></label>
 <label>Decorative rails<input type="checkbox" id="rails"></label></div>
 <details id="platformConfig" open><summary>Platform design</summary>
 <label>Shape<select id="profile">${options(['Rectangle', 'Octagon', 'Round'])}</select></label>
 <label>Finish<select id="finish">${options(['Timber', 'Stone', 'Metal'])}</select></label>
 <label>Edge guides<select id="guides">${options(['None', 'Sides', 'Border'])}</select></label>
 <label>Markings<input id="ink" type="color"></label>
 <label>Arrows<input type="number" id="arrows" min="0" max="4"></label>
 <label>Direction (°)<input type="number" id="heading" min="-360" max="360" step="5"></label>
 <label>Left / right<input type="range" id="across" min="-.32" max=".32" step=".01"></label>
 <label>Back / front<input type="range" id="offset" min="-.36" max=".36" step=".01"></label></details>
 <p>Position · metres</p><div class="triple" id="location"></div>
 <p>Dimensions · metres</p><div class="triple" id="dimensions"></div>
 <p>Rotation · degrees</p>
 <div class="triple"><label>Pitch<input id="pitch" type="number" step="5"></label><label>Yaw<input id="yaw" type="number" step="5"></label><label>Roll<input id="roll" type="number" step="5"></label></div>
 <label>Angle snap<select id="angle">${options(['Off', '5', '15', '30', '45', '90'])}</select></label>
 <div class="note" id="boxWarning" hidden>Collision uses the enclosing upright box, not the tilted surface.</div>
 <label id="colourField">Tint <input id="color" type="color"></label>
 <label id="planks">Boards <input id="parts" type="number" min="1" max="48"></label>
 <label id="solidField">Solid platform <input type="checkbox" id="solid"></label>
 <button id="revert" hidden>Restore original</button>
 <div class="row"><button id="ground">Ground</button><button id="clone">Duplicate</button><button id="delete">Delete</button></div>
 <button id="measure">Measure to next selection</button><div id="report"></div>
 </div>
 <p>Placement</p>
 <label>Snap <select id="snap">${options(['Off', '0.25', '0.5', '1', '2', '5'])}</select></label>
 <label>Scatter count <input type="number" id="scatter" value="1" min="1" max="30"></label>
 <label>Brush radius <input id="radius" type="number" value="12" min="2" max="60"></label>
 </section><section id="view" hidden><h2>Viewport</h2><label>Show colliders <input id="collision" type="checkbox"></label>
 <label>Show last run <input id="trail" type="checkbox" checked></label>
 <label>Movement pad<input id="pad" type="checkbox"></label>
 <label>Render scale<select id="quality">${options(['Auto', 'Full', 'Balanced', 'Fast'])}</select></label>
 <p>Navigation</p>
 <div class="note">Drag to orbit · Right drag to pan · Scroll to zoom · WASD or arrows to travel horizontally · Q/E or Page Down/Up for height · Shift for speed · Esc to cancel.</div>
 </section>
 <section id="world" hidden>
 <p id="kind"></p><div id="quota"></div>
 <div id="rules">
 <p>Collectible style</p>
 <label>Shape<select id="shape">${options(['Original', 'Ring', 'Coin', 'Slice'])}</select></label>
 <div id="nativeLabel" class="note"></div>
 <label>Tint<input id="tint" type="color"></label>
 <label>Scale<input id="size" type="number" min=".25" max="3" step=".1"></label>
 <button id="resetStyle">Restore area colours</button>
 <p>Points of interest</p>
 <select id="poiList" aria-label="Point of interest"></select>
 <input id="poiName" placeholder="Area name" maxlength="45">
 <label>Radius (m)<input type="number" id="poiRadius" min="2" max="150" value="24"></label>
 <label>Collectible tint<input id="poiColor" type="color" value="#f58744"></label>
 <div class="row"><button id="poiAdd">+ Place area</button><button id="poiMove">Move</button></div>
 <div class="row"><button id="poiFocus">Focus</button><button id="poiRemove">Delete area</button></div>
 <div class="note" id="poiInfo"></div>
 <details><summary>Reward tiers</summary><div id="tiers" class="note"></div></details>
 </div>
 <div id="practice">
 <p>Build a practice route</p>
 <label>Gap (m)<input id="gap" type="number" min="0" max="18" step=".5" value="4"></label>
 <label>Rise (m)<input id="rise" type="number" min="-4" max="4" step=".25" value=".5"></label>
 <button id="course">Create six decks</button>
 <div class="note">Builds above the view centre with collectibles, a checkpoint and a finish. Select a deck to play.</div></div>
 </section>
 <section id="land" hidden><h2>Terrain</h2><label>Terrain only<input id="isolate" type="checkbox"></label>
 <div class="row"><button id="sculptTab" class="on">Sculpt</button><button id="fillTab">Liquids</button><button id="pathsTab">Paths</button></div>
 <div id="pathTools" hidden>
 <p>Path network</p><select id="pathList" aria-label="Path"></select>
 <div class="row"><button id="pathdraw">Draw</button><button id="pathpick">Pick</button><button id="pathedit">Reshape</button></div>
 <input id="pathName" maxlength="45" placeholder="Path name">
 <label>Surface<select id="pathStyle">${options(['Gravel', 'Road', 'Dirt', 'Stone', 'Sand', 'Trail'])}</select></label>
 <label>Width<output id="pathValue">4 m</output></label><input id="pathWidth" type="range" min=".2" max="40" step=".1" value="4">
 <div class="row"><button id="pathFocus">Focus</button><button id="pathDelete">Remove</button></div>
 <div class="note">Drag to draw. Pick an existing path, then drag any section to reshape it.</div></div>
 <div id="sculptTools">
 <div id="brushes" class="row">${['Raise', 'Lower', 'Dig', 'Grow', 'Smooth', 'Flatten', 'Plateau', 'Restore'].map((k) => '<button>' + k + '</button>').join('')}</div>
 <div id="brushInfo" class="note"></div>
 <label>Radius <output id="radiusOut"></output></label><input type="range" id="worldRadius" min="2" max="60" value="12">
 <label>Strength <output id="strengthOut"></output></label><input type="range" id="strength" min=".1" max="12" value="2" step=".1">
 <label>Hardness<output id="hardnessOut"></output></label><input type="range" id="hardness" min="0" max=".95" value=".25" step=".05">
 <p>Brush presets</p><div class="row" id="presets"><button>Detail</button><button>Hills</button><button>Basin</button></div>
 <div class="note">Drag to sculpt. [ and ] resize the brush. Alt-drag orbits. Right-drag pans. Undo removes a full stroke.</div></div>
 <div id="fillTools" hidden><p>Create a pool</p><div class="row"><button id="pond">Water</button><button id="magma">Lava</button></div>
 <select id="poolMode" aria-label="Liquid tool"><option>Carve and fill</option><option>Fill existing hollow</option></select>
 <label>Radius<output id="poolOut"></output></label><input id="poolRadius" type="range" min="5" max="50" value="12">
 <label>Depth <output id="depthOut"></output></label><input id="depth" type="range" min=".25" max="40" step=".25" value="3">
 <div class="note">Click dry land to make a pool. Click inside a pool to change its liquid. Adjust the waterline below or drain to leave the hollow.</div>
 <p>Basins</p><div id="pools"></div></div>
 <p id="landReadout">Move over the landscape</p>
 </section><section id="environment">
 <p>Lighting</p>
 <label>Sun <input type="range" id="sun" min="0" max="6" step=".05"></label>
 <label>Ambient <input type="range" id="fill" min="0" max="5" step=".05"></label>
 <label>Haze <input type="range" id="mist" min="0" max="4" step=".05"></label>
 <button id="resetLight">Reset lighting</button>
 <p>Playtest</p>
 <label>Starting power<select id="power">${options(['None', 'Jump', 'Dash', 'Run'])}</select></label>
 <button id="spawn">Play from level start</button>
 <button id="photo">Capture viewport</button>
 </section>
 <section id="sound" hidden><h2>Soundtrack</h2>
 <div class="note">Choose a local audio file for this level. Save to keep it in this browser. Export includes the music.</div>
 <button id="upload" class="accent">Choose audio file</button>
 <input type="file" accept="audio/*" hidden id="track">
 <p id="trackName">No track</p>
 <button id="preview">Preview</button><progress id="audioTime" max="1" value="0"></progress><output id="elapsed">Stopped</output>
 <label>Trim silent edges<input type="checkbox" id="trim" checked></label>
 <label>Volume <input type="range" id="volume" min="0" max="1" step=".01"></label>
 <label>Loop <input type="checkbox" id="loop"></label><button id="remove">Remove track</button></section>
 </aside>
 <footer><span id="status" role="status"></span><span class="spacer"></span><span id="stats"></span></footer>
 </div>
 <div id="testing" hidden><button id="back">Edit · Esc</button><button id="restart">Retry</button><span id="run"></span></div>`
  for (const key of ['x', 'y', 'z', 'w', 'h', 'd']) {
    const parent = $('xyz'.includes(key) ? 'location' : 'dimensions')
    parent.insertAdjacentHTML(
      'beforeend',
      '<label>' + key.toUpperCase() + '<input id="' + key + '" type="number" step=".1"></label>',
    )
  }
  const panels = {
    library: 'palette',
    sceneTab: 'sceneList',
    terrainTab: 'land',
    worldTab: 'world',
    audioTab: 'sound',
  }
  const glyphs = [
    'M3 7l9-5 9 5v10l-9 5-9-5z M3 7l9 5 9-5M12 12v10',
    'M2 7l10-5 10 5-10 5z M2 12l10 5 10-5 M2 17l10 5 10-5',
    'M2 20L10 4l5 10 3-6 5 12z M7 10l3 2 2-3',
    'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M2 12h20M12 2q-9 10 0 20 9-10 0-20',
    'M9 17V5l12-3v14M9 17a3 3 0 1 1-6 0 3 3 0 1 1 6 0M21 16a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
  ]
  Object.entries(panels).forEach(([key, id], i) => {
    $(id).hidden = key !== 'library'
    $('left').append($(id))
    $(key).dataset.path = glyphs[i]
    $(key).innerHTML =
      '<svg viewBox="0 0 24 24"><path d="' +
      glyphs[i] +
      '"/></svg><span>' +
      $(key).textContent +
      '</span>'
    $(key).onclick = () => {
      for (const [k, s] of Object.entries(panels)) {
        $(s).hidden = key !== k
        $(k).classList.toggle('on', key === k)
      }
      $('work').classList.toggle('landscape', key === 'terrainTab')
      $('work').classList.remove('minimal')
      $('left').scrollTop = 0
      if (key === 'terrainTab') $('sculptTab').click()
      else $('select').click()
    }
  })
  $('world').append($('environment'))
  for (const k of ['itemTab', 'viewTab'])
    $(k).onclick = () => {
      $('view').hidden = k === 'itemTab'
      $('item').hidden = k === 'viewTab'
      for (const id of ['itemTab', 'viewTab']) $(id).classList.toggle('on', id === k)
    }
  $('fly').hidden = true
  $('pad').onchange = () => {
    $('fly').hidden = !$('pad').checked
  }
  $('hidePanels').onclick = () => $('work').classList.toggle('minimal')
  for (const [id, out] of [
    ['worldRadius', 'radiusOut'],
    ['hardness', 'hardnessOut'],
    ['strength', 'strengthOut'],
    ['depth', 'depthOut'],
    ['poolRadius', 'poolOut'],
  ]) {
    $(id).oninput = () =>
      ($(out).textContent =
        id === 'hardness' ? Math.round($(id).value * 100) + '%' : $(id).value + ' m')
    $(id).oninput()
  }
  let levelMode = false,
    checkpoint = false,
    tab = 'kitTab',
    onVariants
  const filter = () => {
    if (tab !== 'kitTab') return onVariants?.(tab)
    for (const b of $('tiles').children)
      b.hidden =
        (!levelMode && b.dataset.asset === 'Finish') ||
        (!levelMode && !checkpoint && b.dataset.asset === 'Checkpoint') ||
        (levelMode && ['Flow bolt'].includes(b.dataset.asset)) ||
        !b.textContent.toLowerCase().includes($('search').value.toLowerCase()) ||
        ($('category').selectedIndex > 0 && catalog[b.textContent].group !== $('category').value)
  }
  $('search').oninput = $('category').onchange = filter
  for (const b of $('assetTabs').children)
    b.onclick = () => {
      tab = b.id
      for (const other of $('assetTabs').children) other.classList.toggle('on', b === other)
      $('tiles').hidden = $('category').hidden = tab !== 'kitTab'
      $('variants').hidden = $('nativeTools').hidden = tab === 'kitTab'
      $('nativeFamily').hidden = tab !== 'nativeTab'
      $('search').value = ''
      $('assetHelp').textContent =
        tab === 'nativeTab'
          ? 'Original geometry from this scene. Select a variant to place a copy.'
          : tab === 'savedTab'
            ? 'Save an original or a custom platform from the inspector to reuse it in another scene.'
            : ''
      filter()
    }
  const preview = new T.WebGLRenderer({ alpha: true, antialias: true })
  preview.setSize(150, 104)
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1.45, 1.45, 1, -1, 0.01, 30)
  const light = new T.DirectionalLight(0xffedd0, 2.8)
  light.position.set(-4, 7, 3)
  scene.add(light, new T.HemisphereLight(0xffffff, 0xb2cffb, 1.7))
  camera.position.set(4, 3, 6)
  camera.lookAt(0, 0, 0)
  function thumbnail(kind, asset, button) {
    const img = new Image()
    const model = makeAsset({ ...asset, kind, x: 0, y: -asset.h / 2, z: 0, yaw: 0, parts: 10 }, kit)
    const bounds = new T.Box3().setFromObject(model)
    model.position.sub(bounds.getCenter(new T.Vector3()))
    const group = new T.Group()
    group.add(model)
    group.scale.setScalar(1.5 / Math.max(...bounds.getSize(new T.Vector3()).toArray()))
    scene.add(group)
    preview.render(scene, camera)
    img.src = preview.domElement.toDataURL()
    img.alt = ''
    button.replaceChildren(img, kind)
    dispose(group)
  }
  for (const [kind, asset] of Object.entries(catalog)) {
    if (kind === 'Replica') continue
    const button = document.createElement('button')
    thumbnail(kind, asset, button)
    button.dataset.asset = kind
    $('tiles').append(button)
  }
  return {
    $,
    ui,
    host,
    thumbnail,
    setScope(level, isCheckpoint, variants) {
      onVariants = variants
      checkpoint = isCheckpoint
      levelMode = level
      $('kitTab').click()
    },
    updateIcon: () =>
      thumbnail('Collectible', catalog.Collectible, ui.querySelector('[data-asset="Collectible"]')),
  }
}
