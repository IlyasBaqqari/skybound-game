import { blank, validate } from '../project.js'
import { download } from '../dom.js'
import { fileId } from '../files.js'
import { sceneInfo } from '../scenes.js'
import { fromEdits, levelText, publish } from '../publish.js'
import { readLevel } from '../../levels/edits.js'
import players from '../../levels/players.json'
import { worldEdits } from '../../worlds/shared/edits.js'
import { worlds } from '../../worlds/registry.js'
import { originalKey, originalMusic, withUsual } from '../../effects/music.js'

// Opens, saves, imports, exports and publishes scenes.
export function createDocuments(studio) {
  const {
    $,
    actor,
    build,
    camera,
    change,
    chrome,
    future,
    home,
    isolate,
    keys,
    landscapeSource,
    mask,
    nameParts,
    native,
    notify,
    orbit,
    past,
    refresh,
    region,
    session,
    setDirty,
    store,
    surface,
    terrain,
    test,
  } = studio
  const { route } = studio.game
  // The game's own choice of music for the original that's open.
  const gameMusic = (draft) => Object.assign(draft, withUsual(originalMusic(session, region)))
  // What the game gives the player in the original level that's open.
  const gamePlayer = (draft) => {
    if (session.mode) draft.player = structuredClone(players[session.mode])
  }
  // One exported before the game had music only knows how loud a file being tried out was.
  const beforeMusic = (draft) => !('track' in draft)

  // A kept draft is one already open, put back after the page or world changed.
  async function load(n, discard = false, kept = null) {
    if (studio.loading) return
    const file = fileId(n),
      title = sceneInfo(n)?.title
    if (!title) return notify('That world is no longer here')
    if (studio.dirty && !discard) {
      $('pending').textContent =
        $('sceneTitle').textContent + ' has changes you haven’t saved. Next up is ' + title + '.'
      $('unsaved').showModal()
      $('stay').onclick = () => $('unsaved').close()
      $('discard').onclick = () => {
        $('unsaved').close()
        load(n, true)
      }
      $('saveSwitch').onclick = async () => {
        await $('save').onclick()
        $('unsaved').close()
        if (!studio.dirty) load(n, true)
      }
      return
    }
    studio.loading = true
    // The loading screen already covers the first scene.
    if (studio.ready) chrome.busy('Opening ' + title)
    keys.clear()
    try {
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
      let data = kept ?? (await store.get('scene:' + n))
      // A level's draft in this browser only counts while the game still has what it was
      // saved with. Otherwise someone has changed the level since.
      const number = !file && n > 2 ? n - 2 : 0,
        // Putting a draft back isn't seeing the file again, so Save still notices if it's changed.
        text = number && !kept ? await studio.files.openLevel(number) : null,
        inGame = text && JSON.parse(text)
      if (number && !kept && data && (data.was ?? null) !== text) data = null
      const next =
        kept ??
        (file
          ? { draft: await studio.files.open(file), music: data?.music }
          : data
            ? validate(data)
            : {
                draft: { ...blank(), ...(inGame && readLevel(number, inGame)) },
                music: null,
              })
      if (file && !kept) next.draft.trim = data?.trim
      // The game reads settings such as the climate and sea from the file.
      const index = file && studio.files.preview(next.draft)
      const eye = kept?.history && [camera.position.clone(), orbit.target.clone()]
      studio.level = n
      await studio.loadSight(n)
      studio.basins.clear()
      studio.volume.clear()
      studio.landText = ''
      studio.strokes = []
      studio.soil++
      isolate(false)
      region.editing = !!file
      region.selectedWorld = file ? index : n < 3 ? n : 0
      build(file || n < 3 ? 0 : n - 2)
      mask.install(landscapeSource.ground.material)
      // The parts below ask what kind of scene is open, so this one has to be in place.
      studio.draft = next.draft
      studio.music = next.music
      if (!file && (!kept || beforeMusic(next.draft))) gameMusic(next.draft)
      if (!file && !(kept && next.draft.player)) gamePlayer(next.draft)
      // List everything the world was built with, whatever this save has earned.
      studio.game.abilities.settle(true)
      if (!file && n < 3) studio.game.tide.showPieces(true, true)
      native.capture()
      // A draft put back after a test already has these as edits.
      if (file && !kept) {
        const { edits, rest } = native.restore(studio.draft.changes)
        Object.assign(studio.draft, { edits, changes: rest })
      }
      studio.areas.capture()
      session.paused = true
      actor.avatar.runner.visible = false
      studio.original = surface.heights.slice()
      studio.basins.capture()
      studio.landOpened()
      surface.waterCeiling = Math.max(terrain.water.waterAt(0, 0), n === 18 ? 100 : 6)
      // Without a saved draft, start from the edits the game already has.
      const list = n < 3 ? worldEdits[n].edits : inGame?.edits,
        shipped = !data && list ? fromEdits(native, list, number) : null
      if (shipped) {
        studio.draft.edits = shipped.edits
        studio.draft.objects.push(...shipped.objects)
      }
      $('publish').hidden = !(n < 3)
      chrome.setKind(!!file, studio.draft.world?.type === 'level')
      studio.routes.reset()
      studio.selected = studio.measuring = studio.gliding = null
      if (!kept?.history) {
        past.splice(0, past.length, ...(kept?.past ?? []))
        future.splice(0, future.length, ...(kept?.future ?? []))
      }
      test.clear(studio.simulated || !studio.playSave.full)
      if (eye) {
        camera.position.copy(eye[0])
        orbit.target.copy(eye[1])
      } else {
        chrome.open(file ? 'worldTab' : 'library')
        home()
      }
      // Take up the land the game has just worked out, where there is any.
      const { brushes, volumes, objects } = studio.draft
      refresh(!!(brushes.length || volumes.length || objects.some((o) => o.kind === 'Land')))
      studio.variants.reset()
      studio.landscape.reset()
      setDirty(!!kept?.dirty)
      studio.minimap.refresh()
      $('report').textContent = ''
      if (studio.ready) studio.scenes.opened(n)
      if (studio.ready)
        notify(
          store.missing && !file
            ? 'This browser can’t keep drafts. Use Export to save your work.'
            : shipped?.skipped.length
              ? 'Opened ' + title + '. ' + shipped.skipped.length + ' game edits no longer match'
              : file && studio.draft.changes.length
                ? 'Opened ' + title + '. Some changes no longer match. See Still to do'
                : 'Opened ' + title + (data && !file ? ' with your saved draft' : ''),
        )
    } catch (e) {
      notify(e.message)
      console.error(e)
    } finally {
      studio.loading = false
      chrome.busy()
    }
  }
  // A song that's being tried out is only in this browser.
  const ownSong = () => (studio.music ? ', apart from your own music. Add it under Sound' : '')
  async function saveFile() {
    const stamp = past.at(-1)
    try {
      nameParts()
      const path = await studio.files.save(studio.draft)
      // A music file is only being tried out, so it stays out of the world's.
      await store
        .set('scene:' + studio.level, { music: studio.music, trim: studio.draft.trim })
        .catch(() => {})
      if (stamp === past.at(-1)) setDirty(false)
      notify('Saved to ' + path + ownSong())
    } catch (e) {
      notify('Not saved · ' + e.message)
    }
  }
  $('save').onclick = async () => {
    if (studio.draft.world) return saveFile()
    const id = studio.level,
      stamp = past.at(-1),
      level = session.mode
    const saved = level ? 'Saved to the game' + ownSong() : 'Saved in this browser'
    let text,
      skipped = []
    try {
      if (level) ({ text, skipped } = levelText(native, studio.draft, level, route.at(-1)))
      // This one can be refused, so it goes before the others.
      if (level) await studio.files.saveLevel(level, text)
      await studio.files.saveMusic(originalKey(session, region), studio.draft)
      if (level) await studio.files.savePlayer(level, studio.draft.player)
    } catch (e) {
      return notify('Not saved · ' + e.message)
    }
    try {
      await store.set('scene:' + id, { draft: studio.draft, music: studio.music, was: text })
      if (studio.level === id && stamp === past.at(-1)) {
        setDirty(false)
        notify(saved)
      }
    } catch {
      // The game has the level itself by now.
      if (!level) return notify('Not saved. Use Export to keep a copy instead')
      if (stamp === past.at(-1)) setDirty(false)
      notify(saved)
    }
    if (skipped.length)
      report(
        'Saved, apart from this',
        'Everything else you changed is in the game.',
        skipped.map(({ name, reason }) => name + '. ' + reason + '.'),
      )
  }
  window.addEventListener('beforeunload', (e) => {
    if (studio.dirty) {
      e.preventDefault()
      e.returnValue = true
    }
  })
  $('export').onclick = async () => {
    if (studio.draft.world) {
      nameParts()
      const url = URL.createObjectURL(
        new Blob([studio.files.text(studio.draft)], { type: 'application/json' }),
      )
      download(studio.draft.world.id + '.json', url)
      setTimeout(() => URL.revokeObjectURL(url), 30000)
      return
    }
    const url = URL.createObjectURL(
      new Blob(
        [JSON.stringify({ level: studio.level, draft: studio.draft, music: studio.music })],
        {
          type: 'application/json',
        },
      ),
    )
    download('skybound-' + studio.level + '.json', url)
    setTimeout(() => URL.revokeObjectURL(url), 30000)
  }
  function report(title, info, lines, note = '') {
    $('publishedTitle').textContent = title
    $('publishedInfo').textContent = info
    $('publishedNote').textContent = note
    $('publishedSkips').replaceChildren(
      ...lines.map((text) => {
        const li = document.createElement('li')
        li.textContent = text
        return li
      }),
    )
    $('published').showModal()
  }
  const sentNote = $('publishedNote').textContent
  $('publish').onclick = async () => {
    try {
      const { edits, skipped, dropped } = await publish(native, studio.draft, studio.level),
        lines = [
          ...skipped.map(({ name, reason }) => 'Not sent: ' + name + '. ' + reason + '.'),
          ...dropped.map((e) => 'No longer in the game: ' + (e.name ?? e.type) + '.'),
        ]
      report(
        'Edits sent',
        edits.length +
          (edits.length === 1 ? ' edit is' : ' edits are') +
          ' now in src/worlds/edits/' +
          worlds[studio.level].id +
          '.json.',
        lines,
        sentNote,
      )
    } catch (e) {
      notify('Edits were not sent · ' + e.message)
    }
  }
  $('publishedClose').onclick = () => $('published').close()
  $('import').onclick = () => $('file').click()
  $('file').onchange = async () => {
    const file = $('file').files[0]
    $('file').value = ''
    if (!file) return
    try {
      if (file.size > 50 * 1024 * 1024) throw Error('Project exceeds 50 MB.')
      const data = JSON.parse(await file.text())
      if (data.format) return await load(await studio.files.add(data))
      const next = validate(data)
      if (data.level !== studio.level) {
        if (!sceneInfo(data.level)) throw Error('That project is for a scene that isn’t here.')
        if (studio.dirty) throw Error('Save your changes before importing another scene.')
        return await load(data.level, true, { ...next, dirty: true })
      }
      change()
      if (beforeMusic(next.draft)) gameMusic(next.draft)
      if (!next.draft.player) gamePlayer(next.draft)
      studio.draft = next.draft
      studio.music = next.music
      studio.selected = null
      refresh(true)
      notify('Imported. Save to keep it')
    } catch (e) {
      notify(e.message)
    }
  }
  Object.assign(studio, { load })
}
