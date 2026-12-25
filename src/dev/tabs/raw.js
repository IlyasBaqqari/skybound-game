import { el } from '../elements.js'

let wipeArmed = false
export const disarmWipe = () => (wipeArmed = false)

export function renderRaw(ui) {
  const { body, render, setStatus, save } = ui
  const area = el('textarea', {
    class: 'dtTextarea',
    spellcheck: 'false',
    'aria-label': 'Save data',
  })
  area.value = save.exportJson()
  const button = (text, style, onclick) =>
    el('button', { class: 'dtBtn sm ' + style, type: 'button', text, onclick })

  async function copy() {
    try {
      await navigator.clipboard.writeText(area.value)
      setStatus('Copied the save')
    } catch {
      area.select()
      setStatus('Selected the save. Press Ctrl/Cmd+C to copy')
    }
  }
  function load() {
    try {
      save.importJson(area.value)
    } catch (error) {
      setStatus('Invalid save: ' + error.message)
      return
    }
    ui.apply()
  }
  function wipe() {
    if (wipeArmed) {
      save.wipe()
      ui.apply({})
      return
    }
    wipeArmed = true
    render()
    setStatus('Click again to erase this save and reload. Your backup is kept')
  }

  body.replaceChildren(
    el('div', { class: 'dtCard' }, [
      el('div', { class: 'dtCardHead' }, [
        el('h3', { text: 'Raw Save Data' }),
        el('span', { class: 'dtCardSub', text: 'Includes changes you haven’t applied' }),
      ]),
      el('div', { class: 'dtBtnRow', style: { marginBottom: '10px' } }, [
        button('Copy JSON', 'mint', copy),
        button('Apply JSON & Reload', 'primary', load),
        button('Refresh', '', () => {
          render()
          setStatus('Showing the current save')
        }),
        button('Clear Local Run Records', '', () => {
          save.clearRecords()
          setStatus('Practice and flight records will be cleared when you apply')
          render()
        }),
        button(wipeArmed ? 'Click again to confirm wipe' : 'Wipe All Save Keys', 'danger', wipe),
      ]),
      area,
      el('p', {
        class: 'dtNote',
        text: 'Attach a copied save to a bug report, or paste one in and apply it to start from that exact point. Dev Tools settings and your backup are never included.',
      }),
    ]),
  )
}
