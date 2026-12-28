import { read, tokens } from '../worlds/format/format.js'
import { legacyCount, worlds } from '../worlds/registry.js'
import { problemsIn } from './checks.js'
import { fileKey, testWorld } from './files.js'
import { node } from './dom.js'

const powerNames = { jump: 'Super Jump', dash: 'Super Dash', surf: 'Super Run' }

// The level above a single world: which worlds players see, in what order,
// what opens the next one and what each gives.
export function createOrder($, files, tools) {
  const dialog = $('orderDialog')
  let list = [],
    goals = new Map(),
    changed = false
  const find = (id) => worlds.findIndex((w) => w.id === id)
  const draftOf = (i) => {
    const open = tools.getDraft()
    return open.world?.id === worlds[i].id ? open : read(worlds[i].file)
  }
  const goalOf = (entry) =>
    goals.get(entry.id) ??
    (find(entry.id) < legacyCount ? entry.goal : draftOf(find(entry.id)).world.goal)
  function touch() {
    changed = true
    render()
  }
  const plural = (i) => tokens[worlds[i].token].toLowerCase() + 's'
  const totalOf = (i) =>
    i < legacyCount
      ? worlds[i].total
      : draftOf(i).objects.filter((o) => o.kind === 'Collectible').length

  function field(label, value, max, set) {
    return node(
      'label',
      {},
      label,
      node('input', {
        type: 'number',
        min: 1,
        max,
        value,
        onchange: (e) => {
          set(Math.max(1, Math.min(max, Math.round(Number(e.target.value)) || 1)))
          touch()
        },
      }),
    )
  }
  function rewards(entry, i) {
    if (i < legacyCount)
      return node(
        'details',
        { className: 'fold', open: opened.has(entry.id), ontoggle: (e) => keep(e, entry.id) },
        node('summary', {}, 'Rewards · ' + Object.keys(entry.rewards ?? {}).length),
        ...Object.entries(entry.rewards ?? {}).map(([name, cost]) =>
          field(name, cost, worlds[i].total, (n) => (entry.rewards[name] = n)),
        ),
      )
    const { puzzle, objects } = draftOf(i),
      count = objects.filter((o) => o.kind === 'Puzzle piece').length
    return node('p', {
      className: 'note',
      textContent: count
        ? 'Puzzle of ' + count + ' · ' + (powerNames[puzzle.reward] ?? 'No power')
        : 'No puzzle',
    })
  }
  const opened = new Set()
  const keep = (e, id) => (e.target.open ? opened.add(id) : opened.delete(id))

  function card(entry, at) {
    const i = find(entry.id)
    if (i < 0) return node('div', { className: 'orderCard' }, entry.id + ' has no file')
    const world = worlds[i],
      before = list[at - 1],
      legacy = i < legacyCount,
      goal = goalOf(entry),
      total = totalOf(i),
      problems = legacy ? [] : problemsIn(draftOf(i))
    const button = (text, title, onclick, disabled) =>
      node('button', { textContent: text, title, ariaLabel: title, onclick, disabled })
    const swap = (to) => () => {
      list.splice(to, 0, ...list.splice(at, 1))
      touch()
    }
    const root = node(
      'div',
      { className: 'orderCard' },
      node('i', { textContent: at + 1 }),
      node(
        'div',
        { className: 'orderMain' },
        node('b', { textContent: world.name }),
        node('small', {
          textContent: (legacy ? 'Legacy world' : 'World file') + ' · ' + total + ' ' + plural(i),
        }),
        node('p', {
          textContent: before
            ? 'Opens after ' +
              goalOf(before) +
              ' ' +
              plural(find(before.id)) +
              ' in ' +
              worlds[find(before.id)].name
            : 'Opens after the first levels',
        }),
        ...problems.map((text) => node('p', { className: 'warn', textContent: text })),
        goal > total &&
          legacy &&
          node('p', {
            className: 'warn',
            textContent: 'The goal is higher than the number of collectibles.',
          }),
      ),
      node(
        'div',
        { className: 'orderEdit' },
        field(
          at === list.length - 1 ? 'Goal' : 'Goal to open the next',
          goal,
          legacy ? total : world.quota,
          (n) => (legacy ? (entry.goal = n) : goals.set(entry.id, n)),
        ),
        rewards(entry, i),
      ),
      node(
        'div',
        { className: 'orderMove' },
        // The first levels lead into Highland Park, so it stays first.
        button('↑', 'Move earlier', swap(at - 1), at < 2),
        button('↓', 'Move later', swap(at + 1), !at || at === list.length - 1),
        button('Open', 'Open ' + world.name, () => go(legacy ? i : fileKey(entry.id))),
        !legacy &&
          button('Remove', 'Take this world out of the game. The file stays.', () => {
            list.splice(at, 1)
            touch()
          }),
      ),
    )
    root.dataset.world = entry.id
    return root
  }
  function draftCard(world) {
    const problems = problemsIn(draftOf(find(world.id))),
      root = node(
        'div',
        { className: 'orderCard' },
        node('i', { textContent: '–' }),
        node(
          'div',
          { className: 'orderMain' },
          node('b', { textContent: world.name }),
          node('small', { textContent: 'Only in development' }),
          ...problems.map((text) => node('p', { className: 'warn', textContent: text })),
        ),
        node(
          'div',
          { className: 'orderMove' },
          node('button', { textContent: 'Open', onclick: () => go(fileKey(world.id)) }),
          node('button', {
            textContent: 'Add to game',
            disabled: problems.length > 0,
            title: problems.length ? 'Fix the problems first' : '',
            onclick: () => {
              list.push({ id: world.id })
              touch()
            },
          }),
        ),
      )
    root.dataset.world = world.id
    return root
  }
  function render() {
    // The test world stays in Studio, so it can't be added.
    const drafts = worlds
      .slice(legacyCount)
      .filter((w) => !w.level && fileKey(w.id) !== testWorld && !list.some((e) => e.id === w.id))
    $('orderList').replaceChildren(...list.map(card))
    $('orderDrafts').replaceChildren(...drafts.map(draftCard))
    $('draftHead').hidden = !drafts.length
    $('orderSave').disabled = !changed
    $('orderState').textContent = changed ? 'Not saved yet' : ''
  }
  function go(key) {
    dialog.close()
    if (key !== tools.level()) tools.load(key)
  }
  async function save() {
    try {
      // A goal belongs to its world file, so it plays the same in any order.
      for (const [id, goal] of goals) {
        if (tools.getDraft().world?.id === id) {
          tools.setGoal(goal)
          continue
        }
        const draft = await files.open(id)
        draft.world.goal = goal
        await files.save(draft)
      }
      goals = new Map()
      await files.saveOrder({ ...(await files.order()), worlds: list })
      changed = false
      render()
      $('orderState').textContent = 'Saved. The game uses it from the next load'
    } catch (e) {
      $('orderState').textContent = 'Not saved · ' + e.message
    }
  }
  $('worldOrder').onclick = async () => {
    try {
      list = (await files.order()).worlds
      goals = new Map()
      changed = false
      render()
      dialog.showModal()
    } catch (e) {
      tools.notify(e.message)
    }
  }
  $('orderSave').onclick = save
  $('orderClose').onclick = () => dialog.close()
}
