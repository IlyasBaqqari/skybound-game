import * as T from 'three'
import { forget } from '../../worlds/format/progress.js'

// Starts a playtest from the start or from here.
export function createPlaying(studio) {
  const {
    $,
    beginning,
    build,
    camera,
    cast,
    chrome,
    clearHover,
    current,
    game,
    hit,
    isolate,
    keys,
    layer,
    nameParts,
    navigation,
    notify,
    props,
    race,
    region,
    runner,
    session,
    stands,
    test,
    ui,
  } = studio
  // Play a world file exactly as the game would, then come back to the draft.
  function playFile(point, heading) {
    let index
    try {
      nameParts()
      index = studio.files.preview(studio.draft)
    } catch (e) {
      return notify('Cannot play yet · ' + e.message)
    }
    if (!studio.simulated) forget(studio.draft.world.id)
    studio.basins.clear()
    studio.volume.clear()
    layer.visible = false
    region.editing = false
    region.selectedWorld = index
    game.blocks.visible = stands.grove.visible = true
    build(0)
    stands.focus.value = runner.position
    test.start([], point, heading, true)
  }
  function play(start = false, at = null) {
    isolate(false)
    clearHover()
    game.collision.indexPlatforms()
    const o = current()
    if (
      !session.mode &&
      Object.values(studio.draft.edits).some((x) => x.kind === 'Collectible' && x.removed)
    ) {
      notify('World incomplete · Place the missing collectibles before playtesting')
      return
    }
    cast(innerWidth / 2, innerHeight / 2)
    const p =
      at ??
      (start ? beginning() : o?.solid ? { x: o.x, y: o.y + o.h, z: o.z } : hit() || race.start)
    const facing = start
      ? (p.heading ?? T.MathUtils.degToRad(p.yaw || 0))
      : camera.rotation.clone().reorder('YXZ').y
    if (!at && studio.dressUp({ x: p.x, y: p.y, z: p.z, heading: facing })) return
    keys.clear()
    $('faces').hidden = true
    chrome.close()
    ui.activeElement?.blur()
    studio.paths.stop()
    // Each playtest starts with the level's first item, not the last one's choice.
    game.equipment.lend(null)
    if (studio.draft.world) return playFile(p, facing)
    studio.applySight(true)
    props.sync(studio.draft.objects.filter((o) => o.kind === 'Prop'))
    studio.volume.play(true)
    studio.basins.play(true)
    studio.minimap.paint()
    navigation.resolveArea = session.mode ? undefined : studio.areas.resolve
    for (const place of studio.areas.places) place.found = 0
    for (const ring of game.rings) if (!ring.visible && ring.area) ring.area.found++
    stands.focus.value = runner.position
    // The level is already built, with what it gave the player when it was opened.
    if (session.mode) {
      const player = studio.levelPlayer.current
      game.abilities.setPlayer(player)
      game.equipment.lend(player.gear, session.mode)
    }
    test.start(studio.draft.objects, p, facing)
  }
  $('play').onclick = () => play()
  $('spawn').onclick = () => play(true)
  Object.assign(studio, { play })
}
