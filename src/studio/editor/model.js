import * as T from 'three'
import { gameplay } from '../../worlds/format/assets.js'
import { markers, newId, rules } from '../../worlds/format/format.js'

const clamp = T.MathUtils.clamp

// Questions about the open scene and the piece in hand. Nothing here changes either.
export function createModel(studio) {
  const { $, race, region, session } = studio
  // Pickups and markers keep one size in a world file.
  // These only turn level.
  const upright = (o) => ['Area', 'Terrain', 'Group'].includes(o?.kind) || !!markers[o?.kind]
  const fixedSize = (o) =>
    (!!markers[o?.kind] && o.kind !== 'Route step') ||
    (!!studio.draft.world && gameplay.includes(o?.kind))
  // Original levels are built by code. New ones are files, like worlds.
  const isLevel = () => !!session.mode || studio.draft.world?.type === 'level'
  const current = () =>
    studio.sourceObject ?? studio.draft.objects.find((o) => o.id === studio.selected)
  // World files get short readable ids. Older drafts keep the long ones.
  function uid(kind, used = names()) {
    if (!studio.draft.world) return crypto.randomUUID()
    const id = newId(kind, used)
    used.add(id)
    return id
  }
  // Every id in the file. Ask once when adding many pieces.
  function names() {
    if (!studio.draft.world) return null
    const used = new Set(
      [
        'objects',
        'routes',
        'brushes',
        'volumes',
        'pools',
        'paths',
        'pois',
        'oob',
        'bookmarks',
      ].flatMap((key) => (studio.draft[key] ?? []).map((o) => o.id)),
    )
    for (const id of Object.keys(studio.draft.groups ?? {})) used.add(id)
    for (const o of studio.draft.objects) {
      if (o.group) used.add(o.group)
      for (const stroke of o.strokes ?? []) used.add(stroke.id)
    }
    return used
  }
  // A few lists only need ids in the file, so they are named as it is written.
  function nameParts() {
    const used = names()
    for (const [key, kind] of [
      ['brushes', (o) => o.mode],
      ['volumes', (o) => o.mode],
      ['pools', (o) => o.kind],
      ['bookmarks', () => 'View'],
    ])
      for (const o of studio.draft[key]) o.id ??= uid(kind(o), used)
    for (const land of studio.draft.objects)
      for (const stroke of land.strokes ?? []) stroke.id ??= uid(stroke.mode, used)
  }
  const quota = () => rules[studio.draft.world.rules]
  const lands = () => studio.draft.objects.filter((o) => o.kind === 'Terrain')
  const isArea = () => studio.sourceObject?.kind === 'Area'
  const isGroup = () => studio.sourceObject?.kind === 'Group'
  const everyone = () => (isGroup() ? studio.groups.members(studio.selected) : [current()])
  const number = (id, min, max) => clamp(Number($(id).value) || 0, min, max)
  const copyOf = (o) => (o.arrows ? { ...o, arrows: o.arrows.map((a) => ({ ...a })) } : { ...o })
  const beginning = () => studio.draft.objects.find((o) => o.kind === 'Start') ?? race.start
  const styled = (o) => ['Platform', 'Prop', 'Terrain', 'Land'].includes(o.kind)
  const randomSeed = () => Math.floor(Math.random() * 10000)
  const snap = () => Number($('snap').value) || 0
  // How many more of a kind this scene can hold.
  function room(kind) {
    const have = studio.draft.objects.filter((o) => o.kind === kind).length
    if (kind === 'Collectible' && !session.mode)
      return (
        (studio.draft.world ? rules[studio.draft.world.rules] : region.isles ? 500 : 300) - have
      )
    if (kind === 'Puzzle piece') return 12 - have
    return Infinity
  }
  Object.assign(studio, {
    upright,
    fixedSize,
    isLevel,
    current,
    uid,
    names,
    nameParts,
    quota,
    lands,
    isArea,
    isGroup,
    everyone,
    number,
    copyOf,
    beginning,
    styled,
    randomSeed,
    snap,
    room,
  })
}
