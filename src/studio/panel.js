import css from './studio.css?inline'
import { names } from '../levels/campaign.js'
import { catalog, makeAsset, dispose } from './catalog.js'
import * as T from 'three'

export function panel() {
  const host = document.createElement('div')
  host.id = 'studio'
  document.body.append(host)
  const ui = host.attachShadow({ mode: 'open' })
  const $ = (id) => ui.getElementById(id)
  const options = (items) => items.map((t) => '<option>' + t + '</option>').join('')
  ui.innerHTML = `<style>${css}</style>
 <div id="work">
 <div id="bar"><strong><i></i>Skybound <em>Studio</em></strong>
 <select aria-label="Level" id="level">${options(['Highland Park', 'Saffron Rift', 'Solara Isles', ...names])}</select>
 <button id="undo" title="Undo (Ctrl Z)">Undo</button><button id="redo">Redo</button>
 <span class="spacer"></span><small id="dirty">Saved</small>
 <button id="import">Import</button><input hidden id="file" type="file" accept=".json">
 <button id="export">Export</button><button id="save">Save</button>
 <button class="accent" id="play">▶ Play here</button></div>
 <div id="viewport"></div>
 <aside id="left">
 <nav><button id="library" class="on">Assets</button><button id="sceneTab">Scene</button></nav>
 <section id="palette"><input type="search" id="search" placeholder="Find an asset…" aria-label="Search assets">
 <select id="category" aria-label="Asset family">${options(['All assets', ...new Set(Object.values(catalog).map((c) => c.group))])}</select>
 <div id="tiles"></div></section>
 <section hidden id="sceneList"><p>Custom objects</p><div id="objects"></div><p>Camera bookmarks</p><button id="bookmark">+ Save viewpoint</button><div id="marks"></div></section>
 </aside>
 <div id="tools">
 <button id="select" class="on">Select</button>
 <button id="translate">Move</button><button id="rotate">Rotate</button><button id="scale">Scale</button>
 <button id="focus" title="Frame selection (F)">Focus</button>
 <button id="home">Home</button><button id="top">Top</button>
 </div>
 <div id="hint"></div>
 <aside id="right">
 <nav><button class="on" id="itemTab">Object</button><button id="worldTab">World</button><button id="audioTab">Music</button></nav>
 <section id="item">
 <p id="objectName">No selection</p>
 <div id="inspector" hidden>
 <input id="rename" aria-label="Object name" maxlength="52">
 <p>Position · metres</p><div class="triple" id="location"></div>
 <p>Dimensions · metres</p><div class="triple" id="dimensions"></div>
 <label>Heading ° <input id="yaw" type="number" step="15"></label>
 <label>Tint <input id="color" type="color"></label>
 <label id="planks">Boards <input id="parts" type="number" min="1" max="48"></label>
 <label>Solid platform <input type="checkbox" id="solid"></label>
 <div class="row"><button id="ground">Ground</button><button id="clone">Duplicate</button><button id="delete">Delete</button></div>
 <button id="measure">Measure to next selection</button><div id="report"></div>
 </div>
 <p>Placement</p>
 <label>Snap <select id="snap">${options(['Off', '0.25', '0.5', '1', '2', '5'])}</select></label>
 <label>Scatter count <input type="number" id="scatter" value="1" min="1" max="30"></label>
 <label>Brush radius <input id="radius" type="number" value="12" min="2" max="60"></label>
 <label>Show colliders <input id="collision" type="checkbox"></label>
 <label>Show last run <input id="trail" type="checkbox" checked></label>
 <p>Navigation</p><div class="note">Drag to orbit · Right drag to pan · Scroll to zoom · WASD to fly · Q/E down/up · Shift for speed · Esc to cancel.</div>
 </section>
 <section id="world" hidden>
 <p>Build a practice route</p>
 <label>Gap (m)<input id="gap" type="number" min="0" max="18" step=".5" value="4"></label>
 <label>Rise (m)<input id="rise" type="number" min="-4" max="4" step=".25" value=".5"></label>
 <button id="course">Create six decks</button>
 <div class="note">Builds above the view centre towards the horizon, with tokens, a checkpoint and a finish. Select a deck to play.</div>
 <p>Sculpt terrain</p>
 <div id="brushes" class="row">${['Raise', 'Lower', 'Smooth', 'Flatten'].map((k) => '<button>' + k + '</button>').join('')}</div>
 <label>Radius <input type="number" id="worldRadius" min="2" max="60" value="12"></label>
 <label>Strength <input type="number" id="strength" min=".1" max="12" value="2" step=".5"></label>
 <div class="note">Click the terrain to stamp. Flatten uses the first click as its reference height. Existing scenery stays fixed.</div>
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
 <section id="sound" hidden><p>Level soundtrack</p>
 <div class="note">Choose a local audio file for this level. Save to keep it in this browser. Export includes the music.</div>
 <button id="upload" class="accent">Choose audio file</button>
 <input type="file" accept="audio/*" hidden id="track">
 <p id="trackName">No track</p>
 <audio controls id="audio" preload="metadata"></audio>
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
  for (const [key, id] of [
    ['itemTab', 'item'],
    ['worldTab', 'world'],
    ['audioTab', 'sound'],
  ]) {
    $(key).onclick = () => {
      for (const s of ['world', 'item', 'sound']) $(s).hidden = s !== id
      for (const s of ['itemTab', 'worldTab', 'audioTab']) $(s).classList.toggle('on', key === s)
    }
  }
  for (const key of ['sceneTab', 'library'])
    $(key).onclick = () => {
      $('palette').hidden = key !== 'library'
      $('sceneList').hidden = key === 'library'
      for (const id of ['sceneTab', 'library']) $(id).classList.toggle('on', id === key)
    }
  const filter = () => {
    for (const b of $('tiles').children)
      b.hidden =
        !b.textContent.toLowerCase().includes($('search').value.toLowerCase()) ||
        ($('category').selectedIndex > 0 && catalog[b.textContent].group !== $('category').value)
  }
  $('search').oninput = $('category').onchange = filter
  const preview = new T.WebGLRenderer({ alpha: true, antialias: true })
  preview.setSize(150, 104)
  const scene = new T.Scene(),
    camera = new T.OrthographicCamera(-1.45, 1.45, 1, -1, 0.01, 30)
  const light = new T.DirectionalLight(0xffedd0, 2.8)
  light.position.set(-4, 7, 3)
  scene.add(light, new T.HemisphereLight(0xffffff, 0xb2cffb, 1.7))
  camera.position.set(4, 3, 6)
  camera.lookAt(0, 0, 0)
  for (const [kind, asset] of Object.entries(catalog)) {
    const button = document.createElement('button'),
      img = new Image()
    const model = makeAsset({ ...asset, kind, x: 0, y: -asset.h / 2, z: 0, yaw: 0, parts: 10 })
    const group = new T.Group()
    group.add(model)
    group.scale.setScalar(1.5 / Math.max(asset.h, asset.w, asset.d))
    scene.add(group)
    preview.render(scene, camera)
    img.src = preview.domElement.toDataURL()
    img.alt = ''
    button.append(img, kind)
    button.dataset.asset = kind
    $('tiles').append(button)
    dispose(group)
  }
  preview.dispose()
  preview.forceContextLoss()
  return { $, ui, host }
}
