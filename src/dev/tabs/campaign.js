import { sliceSlotCost } from '../../player/abilities.js'
import { courseInfo, order, sets } from '../../levels/campaign.js'
import { worlds } from '../../worlds/registry.js'
import { button, el, sectionBar } from '../elements.js'
import { lessonIds } from '../save.js'

const POWER_ACCENTS = ['#3dbaff', '#b875ff', '#ffda1f']
const PHASES = {
  welcome: 'Welcome',
  training: 'Training',
  tour: 'First tour',
  explore: 'Explore card',
  modes: 'Levels card',
  ready: 'All done',
}

export function renderCampaign(ui, snap) {
  const { body, render, setStatus, save } = ui
  const { best } = save
  const solvedCount = snap.solved
  const slotBar = el('div', { class: 'dtSlotBar', 'data-section': 'Jigsaws' }, [
    el('strong', { text: 'Power slots: ' + snap.slots + ' / 3' }),
    el('span', {
      class: 'dtSlotPill' + (solvedCount >= 1 ? ' on' : ''),
      text: 'Slot 1 · Any 1 puzzle + Flow',
    }),
    el('span', {
      class: 'dtSlotPill' + (solvedCount >= 3 ? ' on' : ''),
      text: 'Slot 2 · All 3 puzzles',
    }),
    el('span', {
      class: 'dtSlotPill' + (snap.counts[2] >= sliceSlotCost ? ' on' : ''),
      text:
        'Slot 3 · ' +
        sliceSlotCost +
        ' Solara slices (' +
        snap.counts[2] +
        '/' +
        sliceSlotCost +
        ')',
    }),
  ])

  const puzzleGrid = el(
    'div',
    { class: 'dtPuzzleGrid' },
    snap.puzzles.map((p, worldIndex) => {
      const accent = POWER_ACCENTS[worldIndex] ?? '#5fe3c0'
      const card = el('div', { class: 'dtCard dtPuzzle', style: { '--ink': accent } })
      card.append(
        el('div', { class: 'dtCardHead' }, [
          el('h3', { text: p.power }),
          el('span', { class: 'dtCardSub', text: p.place + ' · ' + p.count + '/' + p.total }),
        ]),
      )
      const tiles = el('div', { class: 'dtPieceTiles' })
      for (let i = 0; i < p.total; i++) {
        const owned = !!(p.bits & (1 << i))
        tiles.append(
          el('button', {
            type: 'button',
            'aria-pressed': String(owned),
            text: String(i + 1),
            title: 'Toggle piece #' + (i + 1),
            onclick: () => {
              save.togglePiece(worldIndex, i)
              setStatus(p.power + ' piece #' + (i + 1) + ' toggled')
              render()
            },
          }),
        )
      }
      card.append(
        tiles,
        el('div', { class: 'dtBtnRow' }, [
          el('button', {
            class: 'dtBtn sm',
            type: 'button',
            text: '0/' + p.total,
            onclick: () => {
              save.setPuzzleCount(worldIndex, 0)
              setStatus('Cleared ' + p.power + ' jigsaw')
              render()
            },
          }),
          el('button', {
            class: 'dtBtn sm',
            type: 'button',
            text: p.total - 1 + '/' + p.total,
            title: '1 piece left to test completion celebration',
            onclick: () => {
              save.setPuzzleCount(worldIndex, p.total - 1)
              setStatus(p.power + ' set to 1 piece left')
              render()
            },
          }),
          el('button', {
            class: 'dtBtn sm mint',
            type: 'button',
            text: 'Solve',
            onclick: () => {
              save.setPuzzleCount(worldIndex, p.total)
              setStatus('Unlocked ' + p.power)
              render()
            },
          }),
        ]),
      )
      return card
    }),
  )

  const onboardingCard = el('div', { class: 'dtCard', 'data-section': 'Intro & lessons' }, [
    el('div', { class: 'dtCardHead' }, [
      el('h3', { text: 'Intro & lessons' }),
      el('span', {
        class: 'dtCardSub',
        text: 'Lessons read: ' + snap.lessons.length + '/' + lessonIds.length,
      }),
    ]),
    el(
      'div',
      { class: 'dtPhaseRow' },
      Object.entries(PHASES).map(([phase, label]) =>
        el('button', {
          class: 'dtBtn sm',
          type: 'button',
          'aria-pressed': String(snap.journey.phase === phase),
          text: label,
          onclick: () => {
            save.setJourney({ phase })
            setStatus('Intro progress set to: ' + label)
            render()
          },
        }),
      ),
    ),
    el('div', { class: 'dtCheckRow', style: { marginBottom: '10px' } }, [
      ...worlds.map((w, i) => {
        const bit = 1 << i
        const checked = !!(snap.journey.seen & bit)
        const box = el('input', {
          type: 'checkbox',
          checked,
          onchange: () => {
            const nextSeen = box.checked ? snap.journey.seen | bit : snap.journey.seen & ~bit
            save.setJourney({ seen: nextSeen })
            setStatus(w.name + ' tour marked ' + (box.checked ? 'seen' : 'unseen'))
            render()
          },
        })
        return el('label', { class: 'dtCheck' }, [box, w.name + ' tour seen'])
      }),
      (() => {
        const box = el('input', {
          type: 'checkbox',
          checked: snap.autoRun,
          onchange: () => {
            save.setAutoRun(box.checked)
            setStatus('Auto-run ' + (box.checked ? 'enabled' : 'disabled'))
            render()
          },
        })
        return el('label', { class: 'dtCheck' }, [box, 'Auto-run'])
      })(),
    ]),
    el('div', { class: 'dtBtnRow' }, [
      el('button', {
        class: 'dtBtn sm mint',
        type: 'button',
        text: 'Mark All Lessons Read',
        onclick: () => {
          save.setLessons(lessonIds)
          setStatus('Marked all ' + lessonIds.length + ' technique lessons read')
          render()
        },
      }),
      el('button', {
        class: 'dtBtn sm',
        type: 'button',
        text: 'Reset All Lessons',
        onclick: () => {
          save.setLessons([])
          setStatus('Reset all technique lessons')
          render()
        },
      }),
    ]),
  ])

  const setAll = (mode, message) => {
    sets.forEach((_, index) => save.setSetCleared(index, mode))
    setStatus(message)
    render()
  }
  const levelHead = el('div', { class: 'dtSlotBar', 'data-section': 'Levels' }, [
    el('strong', { text: 'Levels cleared: ' + snap.cleared + ' / ' + order.length }),
    button('Complete All ' + order.length, 'sm mint', () =>
      setAll('all', 'Marked every level cleared'),
    ),
    button('Clear All Times', 'sm danger', () => setAll('none', 'Removed every level time')),
  ])

  const setGrid = el(
    'div',
    { class: 'dtSetGrid' },
    sets.map((set, setIndex) => {
      const isTrials = setIndex === sets.length - 1
      const cleared = set.ids.filter((id) => best(id) > 0).length
      const card = el('div', {
        class: 'dtSetCard' + (isTrials ? ' trials' : ''),
        style: { '--ink': set.color },
      })
      card.append(
        el('div', { class: 'dtSetHead' }, [
          el('h4', { text: set.title + ' (' + cleared + '/' + set.ids.length + ')' }),
          el('button', {
            class: 'dtBtn sm',
            type: 'button',
            text: 'None',
            onclick: () => {
              save.setSetCleared(setIndex, 'none')
              setStatus('Cleared ' + set.title)
              render()
            },
          }),
          el('button', {
            class: 'dtBtn sm',
            type: 'button',
            text: 'To Final',
            title: 'Clear all except the skill check / finale',
            onclick: () => {
              save.setSetCleared(setIndex, 'exceptLast')
              setStatus(set.title + ' cleared up to final course')
              render()
            },
          }),
          el('button', {
            class: 'dtBtn sm mint',
            type: 'button',
            text: 'All',
            onclick: () => {
              save.setSetCleared(setIndex, 'all')
              setStatus('Mastered ' + set.title + ' (' + set.reward + ')')
              render()
            },
          }),
        ]),
      )

      for (const id of set.ids) {
        const info = courseInfo(id)
        const time = best(id)
        const check = el('input', {
          type: 'checkbox',
          checked: time > 0,
          onchange: () => {
            save.setCleared(id, check.checked)
            setStatus(info.title + (check.checked ? ' marked cleared' : ' cleared time removed'))
            render()
          },
        })
        const timeInput = el('input', {
          class: 'dtTimeInput',
          type: 'number',
          min: 0,
          step: 0.1,
          placeholder: '--',
          value: time > 0 ? Number(time.toFixed(2)) : '',
          title: 'Best time in seconds (0 or empty to clear)',
          onchange: () => {
            save.setTime(id, timeInput.value)
            setStatus('Updated ' + info.title + ' time')
            render()
          },
        })
        card.append(
          el('div', { class: 'dtCourseRow', style: { '--ink': info.color } }, [
            check,
            el('div', { class: 'dtCourseInfo' }, [
              el('b', {
                text: String(order.indexOf(id) + 1).padStart(2, '0') + ' · ' + info.title,
              }),
              el('small', { text: info.skill + (info.outfit ? ' · ' + info.outfit : '') }),
            ]),
            timeInput,
            el('button', {
              class: 'dtBtn sm',
              type: 'button',
              text: 'Play',
              title: 'Jump directly into ' + info.title,
              onclick: () => ui.play(() => ui.warp.toLevel(id), 'Launched ' + info.title),
            }),
          ]),
        )
      }
      return card
    }),
  )

  body.replaceChildren(
    sectionBar(['Jigsaws', 'Levels', 'Intro & lessons']),
    el('div', { class: 'dtStack' }, [slotBar, puzzleGrid, levelHead, setGrid, onboardingCard]),
  )
}
