import { read } from '../worlds/format/format.js'
import { legacyCount, order, worlds } from '../worlds/registry.js'
import { problemsIn } from './checks.js'
import { iconNode, node } from './dom.js'
import { fileId, fileKey } from './files.js'
import { setWith } from './level-sets.js'

// The menu on each world, and on each level made in Studio: rename it, copy it, put it in
// the game or take it out, and delete it.
export function createSceneMenu($, tools) {
  const { files, manage, notify } = tools,
    menu = $('sceneMenu')
  const inGame = (id) => order.some((i) => worlds[i].id === id)
  // Every change says so when it fails, and leaves things as they were.
  const attempt = (act) => async () => {
    try {
      await act()
    } catch (e) {
      notify(e.message)
    }
  }
  function item(text, act, { why = '', danger = false } = {}) {
    const b = node(
      'button',
      {
        disabled: !!why,
        className: danger ? 'danger' : '',
        onclick() {
          menu.hidePopover()
          act()
        },
      },
      text,
      why && node('small', { textContent: why }),
    )
    b.setAttribute('role', 'menuitem')
    return b
  }

  function items(id) {
    const own = fileId(id)
    if (own === null)
      return [
        item('Open', () => tools.open(id)),
        item('Goals and rewards', () => $('worldOrder').click()),
        node('p', {
          className: 'note',
          textContent: 'Part of the game’s code, so it can’t be renamed, copied or deleted here.',
        }),
      ]
    const world = worlds.find((w) => w.id === own),
      playing = inGame(own),
      problems = world.level || playing ? 0 : problemsIn(read(world.file)).length
    return [
      item('Open', () => tools.open(id)),
      item('Rename', () => askName(own, world)),
      item(
        'Duplicate',
        attempt(async () => {
          const copy = await files.duplicate(own, tools.draft(id)),
            place = setWith(own)
          await tools.copyKept(id, copy)
          if (place) await manage.place(fileId(copy), place.set.id, place.at + 1)
          manage.note('Made ' + worlds.find((w) => w.id === fileId(copy)).name)
        }),
      ),
      !world.level &&
        (playing
          ? item('Remove from the game', () => manage.leaveGame(own))
          : item('Add to the game', () => manage.joinGame(own), {
              why: problems
                ? problems + (problems === 1 ? ' thing' : ' things') + ' to fix first'
                : '',
            })),
      node('hr'),
      item('Delete', () => askDelete(own, world), {
        danger: true,
        why: playing ? 'Remove it from the game first' : '',
      }),
    ]
  }

  // ---- Renaming
  function askName(own, { name, level }) {
    $('renameTitle').textContent = 'Rename ' + (level ? 'level' : 'world')
    $('sceneName').value = name
    $('renameStatus').textContent = ''
    $('renameForm').onsubmit = async (e) => {
      e.preventDefault()
      const next = $('sceneName').value.trim()
      if (!next) return
      try {
        if (next !== name) {
          await files.rename(own, next)
          tools.renamed(fileKey(own), next)
          manage.note('Renamed to ' + next)
        }
        $('renameDialog').close()
      } catch (error) {
        $('renameStatus').textContent = error.message
      }
    }
    $('renameDialog').showModal()
    $('sceneName').select()
  }
  $('renameCancel').onclick = () => $('renameDialog').close()

  // ---- Deleting
  function askDelete(own, { name }) {
    const id = fileKey(own)
    $('deleteTitle').textContent = 'Delete ' + name + '?'
    $('deleteInfo').textContent =
      'This deletes its file, src/worlds/files/' +
      own +
      '.json' +
      (tools.unsaved(id) ? ', and the changes you haven’t saved' : '') +
      '. You can undo it at the bottom of the menu, but only until your next change there or until Studio closes.'
    $('deleteConfirm').onclick = attempt(async () => {
      $('deleteDialog').close()
      const place = setWith(own),
        restoreFile = await files.remove(own),
        restoreKept = await tools.forget(id)
      if (place) await manage.place(own, null)
      manage.note('Deleted ' + name, async () => {
        await restoreFile()
        await restoreKept()
        if (place) await manage.place(own, place.set.id, place.at)
      })
    })
    $('deleteDialog').showModal()
  }
  $('deleteCancel').onclick = () => $('deleteDialog').close()

  // It belongs to its button, so it goes when the list moves under it.
  let from = null
  $('catalogue').addEventListener('scroll', () => {
    if (from && Math.abs(from.b.getBoundingClientRect().top - from.top) > 4) menu.hidePopover()
  })
  // The button that opens it.
  return (id) => {
    if (fileId(id) === null && id >= legacyCount) return null
    const name = worlds.find((w, i) => (fileId(id) === null ? i === id : w.id === fileId(id))).name,
      b = node(
        'button',
        {
          className: 'pin more',
          title: 'Manage',
          ariaLabel: 'Manage ' + name,
          onclick() {
            menu.replaceChildren(...items(id).filter(Boolean))
            menu.showPopover()
            const at = b.getBoundingClientRect(),
              { width, height } = menu.getBoundingClientRect()
            from = { b, top: at.top }
            menu.style.left = Math.max(8, at.right - width) + 'px'
            menu.style.top = Math.min(innerHeight - height - 8, at.bottom + 6) + 'px'
          },
        },
        iconNode('more'),
      )
    b.ariaHasPopup = 'menu'
    return b
  }
}
