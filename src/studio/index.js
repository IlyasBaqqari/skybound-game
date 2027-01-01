import * as T from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { TransformControls } from 'three/addons/controls/TransformControls.js'
import { positionAsset, variant as piece } from './assets.js'
import { panel } from './panel.js'
import { noStore, openStore } from './store.js'
import { createThumbnails } from './thumbnails.js'
import { createFiles } from './files.js'
import { createGroups } from './groups.js'
import { createHub } from './hub.js'
import { createLandscape } from './landscape/page.js'
import { createLevelHub } from './level-hub.js'
import { createLevelPlayer } from './level-player.js'
import { createOrder } from './order.js'
import { createRouteTool } from './route-tool.js'
import { pathEditor } from './routes-editor.js'
import { covers } from '../worlds/shared/areas.js'
import { brushMask } from './brush-mask.js'
import { createAreas } from './areas.js'
import { createDeckPlan } from './deck-plan.js'
import { createMinimap } from './minimap.js'
import { createLibrary } from './library.js'
import { createBasins } from './basins.js'
import { createScenes } from './scenes.js'
import { createTracks } from './tracks.js'
import { singles } from '../worlds/format/format.js'
import { volumes } from '../worlds/format/volume.js'
import { playtest } from './play.js'
import { createPlaytestSave } from './playtest-save.js'
import { createProps } from './props.js'
import { createShapes } from './shapes.js'
import { sources } from './sources.js'
import { createKit } from './kit.js'
import { soundtrack } from './music.js'
import { createSkyTool } from './sky-tool.js'
import { blank } from './project.js'
import { createModel } from './editor/model.js'
import { createView } from './editor/view.js'
import { createHistory } from './editor/history.js'
import { createCamera } from './editor/camera.js'
import { createLand } from './editor/land.js'
import { createSelection } from './editor/selection.js'
import { createSceneList } from './editor/scene-list.js'
import { createSight } from './editor/sight.js'
import { createLook } from './editor/look.js'
import { createLandforms } from './editor/landforms.js'
import { createPieceHandles } from './editor/piece-handles.js'
import { createPiecePanel } from './editor/piece-panel.js'
import { createInspector } from './editor/inspector.js'
import { createHandles } from './editor/handles.js'
import { createActions } from './editor/actions.js'
import { createSettings } from './editor/settings.js'
import { createDocuments } from './editor/documents.js'
import { createPlacing } from './editor/placing.js'
import { createBrushes } from './editor/brushes.js'
import { createPointer } from './editor/pointer.js'
import { createPlaying } from './editor/playing.js'
import { createKeyboard } from './editor/keyboard.js'

export async function createStudio(game) {
  const {
    display,
    lighting,
    terrain,
    landscapeSource,
    session,
    actor,
    race,
    blocks,
    build,
    navigation,
    skyLayers,
    stands,
    grass,
    worldScene,
  } = game
  const { scene, renderer } = display,
    { region, surface } = terrain,
    { waterMaterial } = terrain.water,
    { shadowCenter, runner } = actor.avatar
  // The ground stays open to edits for as long as Studio is.
  region.studio = true
  const kit = createKit(game),
    native = sources(
      game,
      (p) => session.mode || navigation.zones.find((zone) => covers(zone, p))?.name,
    )
  const chrome = panel()
  const { $, ui, notify } = chrome,
    thumbnail = createThumbnails(kit)
  const style = document.createElement('style')
  style.textContent =
    'body.editing > :not(#game,#studio,#loading,script,style){display:none!important} body:not(.editing)>header{top:56px!important}'
  document.head.append(style)
  document.body.classList.add('editing')
  const store = await openStore().catch(() => noStore)
  const viewport = $('viewport'),
    camera = display.camera.clone()
  const gizmo = new TransformControls(camera, viewport)
  const orbit = new OrbitControls(camera, viewport)
  orbit.maxDistance = 900
  orbit.minDistance = 0.5
  orbit.zoomToCursor = true
  orbit.mouseButtons.MIDDLE = T.MOUSE.PAN
  gizmo.setSize(0.78)
  const layer = new T.Group(),
    helpers = new T.Group(),
    boxes = new T.Group(),
    models = new Map()
  const outline = new T.BoxHelper(new T.Group(), 0x72ffda)
  helpers.add(gizmo.getHelper(), boxes, outline)
  scene.add(layer, helpers)
  const props = createProps(layer, stands)
  const audio = soundtrack($, notify)
  const playSave = createPlaytestSave($, {
    game,
    store,
    inLevel: () => studio.isLevel(),
    keep: (choice) =>
      store.set('playtest', choice).catch(() => notify('This save lasts until you close Studio')),
    changed() {
      // Take over from a save set up in the developer tools.
      studio.simulated = false
      studio.hub.render()
    },
  })
  const test = playtest(
    game,
    $,
    layer,
    helpers,
    models,
    orbit,
    gizmo,
    notify,
    audio,
    () => playSave.starting,
  )
  const mask = brushMask()

  // What the parts of the editor share. Each part in editor/ adds its own functions, so
  // `studio.select(id)` works from anywhere.
  const studio = {
    game,
    chrome,
    $,
    ui,
    notify,
    store,
    audio,
    playSave,
    test,
    kit,
    thumbnail,
    native,
    props,
    mask,
    // The game's own scene, which the editor works on directly.
    scene,
    renderer,
    lighting,
    terrain,
    region,
    surface,
    landscapeSource,
    waterMaterial,
    session,
    actor,
    runner,
    shadowCenter,
    race,
    blocks,
    build,
    navigation,
    skyLayers,
    stands,
    grass,
    worldScene,
    // The editor's camera, and everything it draws on top.
    viewport,
    camera,
    orbit,
    gizmo,
    layer,
    helpers,
    boxes,
    outline,
    models,

    // The open scene. Worlds made in Studio also have draft.world.
    draft: blank(),
    music: null,
    level: 0,
    dirty: false,
    loading: false,
    // Highland loads first, behind the main menu.
    ready: false,

    // The selected id. Originals, areas and groups are edited through a stand-in.
    selected: null,
    // Several picked together. While they are, the selected id is `*`.
    picks: new Set(),
    sourceObject: null,
    bunch: null,
    measuring: null,
    dragging: false,

    // The tool in hand: a handle, a piece to place, a brush or a liquid.
    mode: 'select',
    asset: '',
    variant: null,
    relocate: null,
    brush: '',
    liquid: '',
    // The page of the terrain tool: shapes, brushes or scape.
    landPageName: 'shapes',

    // The stroke being painted.
    pointer: null,
    painting: false,
    held: null,
    lastStamp: null,
    nextStamp: 0,
    // The tool this stroke uses, which Shift can make the opposite of the one in hand.
    stroking: null,
    shorelineDirty: false,

    // The ground before any brushwork, and what changed since land was last drawn.
    original: null,
    soil: 0,
    // Boxes around the strokes since then, and around the one being painted.
    strokes: [],
    stroke: null,
    landText: '',
    // Grass is planted again once an edit is finished.
    bare: true,

    cameraMode: 'flat',
    gliding: null,
    lastMotion: 0,
  }

  createModel(studio)
  createView(studio)
  createHistory(studio)
  createCamera(studio)
  createLand(studio)
  createSelection(studio)
  createSceneList(studio)
  createSight(studio)
  createLook(studio)
  createPiecePanel(studio)
  createInspector(studio)
  createHandles(studio)
  createPieceHandles(studio)
  createLandforms(studio)
  createActions(studio)
  createSettings(studio)
  createDocuments(studio)
  createPlacing(studio)
  createBrushes(studio)
  createPointer(studio)
  createPlaying(studio)
  createKeyboard(studio)
  const {
    uid,
    change,
    focus,
    landTool,
    overhead,
    select,
    redraw,
    isLevel,
    show,
    quota,
    load,
    chooseGameplay,
    chooseVariant,
    invalidate,
    isGroup,
    everyone,
    picture,
    travel,
    current,
    cancelChange,
    rebuildTerrain,
    light,
    openTool,
    play,
    frame,
  } = studio

  studio.groups = createGroups({
    getDraft: () => studio.draft,
    picks: () => studio.picks,
    height: (x, z) => surface.height(x, z),
  })
  studio.files = createFiles()
  studio.paths = pathEditor(game, $, () => studio.draft, change, focus, notify, landTool, uid)
  studio.areas = createAreas(game, helpers, {
    $,
    getDraft: () => studio.draft,
    change,
    select,
    notify,
    focus,
    redraw,
    topView: () => overhead(170),
    newId: uid,
    selected: () => studio.selected,
  })
  studio.routes = createRouteTool($, helpers, {
    getDraft: () => studio.draft,
    geometry: game.geometry,
    isLevel,
    change,
    select,
    show,
    focus,
    notify,
    redraw,
    newId: uid,
    selected: () => studio.selected,
    isOpen: () => chrome.tool === 'routesTab',
    preview: (id) => (id ? studio.preview(id) : studio.clearHover()),
  })
  // The solid land at a spot, from the bottom up, with any that floats.
  const landAt = (x, z) => {
    const y = surface.baseHeight(x, z)
    return studio.volume.spans(x, z, y) ?? [[-Infinity, y]]
  }
  studio.landTop = (x, z) => landAt(x, z).at(-1)?.[1] ?? surface.baseHeight(x, z)
  studio.landUnder = (x, z, y) =>
    landAt(x, z).findLast(([, top]) => top <= y + 1 && top > y - 6)?.[1] ?? null
  studio.levelPlayer = createLevelPlayer($, {
    getDraft: () => studio.draft,
    change,
    changed: () => studio.hub.render(),
  })
  studio.hub = createHub($, {
    player: studio.levelPlayer,
    landUnder: studio.landUnder,
    track: () => studio.songName(),
    inLevel: () => !!session.mode,
    playtest: playSave,
    places: () => $('areaList').childElementCount,
    getDraft: () => studio.draft,
    originals: () => studio.originals(),
    change,
    show,
    quota,
    arm: chooseGameplay,
    open: chrome.open,
    selected: () => studio.selected,
    isOutside: (o) => Math.max(Math.abs(o.x), Math.abs(o.z)) > region.limit,
    reland: (apply) => studio.landscape.edit(apply),
    renamed() {
      $('sceneTitle').textContent = studio.draft.world.name
      studio.files.preview(studio.draft)
    },
    reload: () =>
      load(studio.level, true, {
        draft: studio.draft,
        music: studio.music,
        dirty: true,
        history: true,
      }),
  })
  studio.levelHub = createLevelHub($, game, {
    getDraft: () => studio.draft,
    show,
    areas: studio.areas,
    open: chrome.open,
    arm: chooseGameplay,
    armGate: (style) => chooseVariant(piece('Platform', style), 'Platform'),
    addStart(at) {
      change()
      const start = { ...piece('Start'), ...at, id: uid('Start'), pitch: 0, roll: 0 }
      studio.draft.objects.push(start)
      redraw()
      show(start.id)
    },
  })
  createOrder($, studio.files, {
    getDraft: () => studio.draft,
    level: () => studio.level,
    load: (n) => load(n),
    notify,
    setGoal(goal) {
      change()
      studio.draft.world.goal = goal
      studio.hub.render()
    },
  })
  createTracks($, studio.files, {
    getDraft: () => studio.draft,
    changed() {
      studio.listSongs()
      studio.syncSound()
    },
    replaced: audio.replaced,
  })
  studio.forms = createShapes($, thumbnail, studio.files, {
    everyone: () => everyone(),
    change,
    redraw,
    notify,
    allowed: (only) => studio.variants.allowed(only),
    place: (o) => chooseVariant(o, o.kind),
    listed: () => studio.variants.filter(),
    // Show a setting as it is dragged, without drawing everything again.
    live(some) {
      if (isGroup()) props.sync(studio.draft.objects.filter((o) => o.kind === 'Prop'))
      for (const o of some) if (models.has(o.id)) positionAsset(models.get(o.id), o)
      renderer.shadowMap.needsUpdate = true
      invalidate()
    },
  })
  // What the world already had as it is in the draft, then everything added to it.
  studio.originals = () =>
    Array.from(native.entries.values(), (r) => ({
      ...(studio.draft.edits[r.id] ?? native.describe(r)),
      id: r.id,
    })).filter((o) => !o.removed)
  studio.everything = () => [...studio.originals(), ...studio.draft.objects]
  studio.variants = createLibrary($, native, thumbnail, game, store, {
    presets: studio.forms.items,
    placed: (kind) => singles.includes(kind) && studio.draft.objects.find((o) => o.kind === kind),
    count: (kind) => studio.everything().filter((o) => o.kind === kind).length,
    quota: () => studio.quota(),
    show,
    choose: chooseVariant,
    chooseGameplay,
    notify,
  })
  studio.scenes = createScenes($, {
    store,
    files: studio.files,
    load,
    picture,
    current: () => studio.level,
    unsaved: () => studio.dirty,
    draft: () => studio.draft,
    renamed(name) {
      studio.draft.world.name = name
      $('sceneTitle').textContent = name
      document.title = 'Skybound Studio · ' + name
      studio.files.preview(studio.draft)
      studio.hub.render()
    },
    closed: () => studio.setDirty(false),
    notify,
  })
  // The land and its shapes as they stand, for a playtest to start from.
  region.shelf = {
    shapes: () =>
      new Map(
        studio.draft.objects
          .filter((o) => o.kind === 'Terrain')
          .map(({ id }) => [id, models.get(id)?.children[0]?.geometry])
          // One cut by a stroke that isn't finished has to be built again.
          .filter(([, geometry]) => geometry && geometry.userData.used === undefined),
      ),
  }
  studio.volume = volumes(
    game,
    () => studio.draft,
    (o) => test.active || !studio.isHidden(o.id),
  )
  studio.minimap = createMinimap(game, {
    $,
    getDraft: () => studio.draft,
    areas: studio.areas,
    paths: studio.paths,
    camera,
    orbit,
    title: () => $('sceneTitle').textContent,
    top: (x, z) => studio.landTop(x, z),
    climate: () => navigation.climateFor(session.mode),
    invalidate,
    vector: () => new T.Vector3(),
    travel,
  })
  studio.plan = createDeckPlan($, current, change, () => {
    const o = current()
    positionAsset(models.get(o.id), o)
    renderer.shadowMap.needsUpdate = true
    invalidate()
  })
  studio.basins = createBasins(game, studio.volume, {
    $,
    notify,
    change,
    cancelChange,
    newId: uid,
    getDraft: () => studio.draft,
    focus,
    excavate: rebuildTerrain,
    listed: () => studio.poolTab(),
    arm: (kind) => studio.liquid || landTool(kind),
    disarm: () => select(null),
  })
  studio.landscape = createLandscape(studio)
  studio.skyTool = createSkyTool($, {
    getDraft: () => studio.draft,
    change,
    apply: light,
    climate: () => region.climate,
  })

  // Load the page again and carry on with the draft, playing from a place if there is one.
  // Undo steps share what didn't change, which lasts as long as they are kept together.
  async function reopen(at, simulated) {
    await store.set('recover', {
      level: studio.level,
      seen: studio.files.lastSeen(studio.level),
      draft: studio.draft,
      music: studio.music,
      dirty: studio.dirty,
      past: studio.past,
      future: studio.future,
      simulated,
      at,
    })
    studio.dirty = false
    location.reload()
  }
  // Give the player the save chosen in World. Returns whether the page has to load again
  // first, which it then does by itself.
  studio.dressUp = (at) => {
    if (studio.simulated) return false
    if (!studio.dev.start(playSave.choice, playSave.full)) return false
    chrome.busy('Setting up the save')
    reopen(at, false).catch((e) => {
      $('busy').hidden = true
      notify('Cannot change the save · ' + e.message)
    })
    return true
  }
  chrome.onTool(openTool)
  $('devOpen').onclick = () => studio.dev?.open()
  const kept = await store.get('recover').catch(() => null)
  // An earlier save set up in the developer tools lasts until Studio is opened again.
  studio.simulated = !!kept?.simulated
  await playSave.load()
  await load(0)
  studio.ready = true
  // The developer tools note Highland's rings as they load, so open it first.
  studio.dev = await game.devTools({
    playing: () => test.active,
    leave() {
      if (!test.active || test.left) return
      test.leave()
      navigation.resolveArea = undefined
      studio.basins.clear()
      studio.volume.clear()
    },
    // Changes to the test save need a fresh page. Keep the draft and the playtest.
    reload() {
      const { pos, player } = actor
      const at = { x: pos.x, y: pos.y, z: pos.z, heading: player.yaw }
      return reopen(test.active ? at : null, studio.dev.testing)
    },
  })
  // Most playtests start with everything unlocked. The save is read as the page loads.
  if (!kept && playSave.full && studio.dev.finish()) return new Promise(() => location.reload())
  if (kept) {
    await store.remove('recover')
    studio.files.remember(kept.level, kept.seen)
    // Highland is already open behind the loading screen.
    if (kept.level !== 0 || kept.dirty || kept.past?.length || kept.future?.length)
      await load(kept.level, true, kept)
    else studio.scenes.opened(0)
    if (kept.at) {
      play(true, kept.at)
      studio.dev.arrive()
    }
  } else await studio.scenes.menu(true)
  chrome.host.classList.remove('starting')
  return { frame }
}
