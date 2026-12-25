import { DEFAULTS, switches } from './switches.js'

export function el(tag, attrs = {}, children = []) {
  const node = document.createElement(tag)
  for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') node.className = v
    else if (k === 'text') node.textContent = v
    else if (k === 'html') node.innerHTML = v
    else if (k === 'style' && typeof v === 'object') {
      for (const [sk, sv] of Object.entries(v)) {
        if (sk.startsWith('--')) node.style.setProperty(sk, String(sv))
        else node.style[sk] = sv
      }
    } else if (k.startsWith('on') && typeof v === 'function') node[k] = v
    else if (v !== null && v !== undefined && v !== false) node.setAttribute(k, String(v))
  }
  for (const child of Array.isArray(children) ? children : [children]) {
    if (child !== null && child !== undefined && child !== false) node.append(child)
  }
  return node
}

export const button = (text, style, onclick, attrs = {}) =>
  el('button', { class: 'dtBtn ' + style, type: 'button', text, onclick, ...attrs })

// Falls back to the older copy command where the clipboard is blocked.
export async function copyText(text, host) {
  try {
    await navigator.clipboard.writeText(text)
    return true
  } catch {
    const box = el('textarea', { class: 'dtOffscreen', 'aria-hidden': 'true' })
    box.value = text
    host.append(box)
    box.select()
    const copied = document.execCommand('copy')
    box.remove()
    return copied
  }
}

export function toggleCard({ title, hint, checked, onChange }) {
  const box = el('input', { type: 'checkbox', checked, onchange: () => onChange(box.checked) })
  return el('label', { class: 'dtToggleCard' + (checked ? ' on' : '') }, [
    box,
    el('div', {}, [el('b', { text: title }), el('small', { text: hint })]),
  ])
}

// A slider or switch from controls.js.
export function settingCard(ui, { key, label, hint, min, max, step, unit, accent, value }) {
  const now = switches.get(key)
  if (typeof now === 'boolean')
    return toggleCard({
      title: label,
      hint,
      checked: now,
      onChange: (on) => ui.setSwitch(key, on, label + (on ? ' on' : ' off')),
    })

  const normal = DEFAULTS[key]
  const result = el('b', { class: 'dtTweakVal', text: value(now) })
  const commit = (next) => ui.setSwitch(key, next, label + ' set to ' + value(next))
  const slider = el('input', {
    type: 'range',
    min,
    max,
    step,
    value: now,
    'aria-label': label,
    'aria-valuetext': value(now),
    oninput: () => {
      const next = Number(slider.value)
      ui.setSwitch(key, next)
      number.value = next
      result.textContent = value(next)
    },
    onchange: () => commit(Number(slider.value)),
  })
  const number = el('input', {
    class: 'dtNumInput',
    type: 'number',
    min,
    max,
    step,
    value: now,
    'aria-label': label + ' amount',
    onchange: () => {
      const typed = number.value === '' ? normal : Number(number.value)
      commit(Math.min(max, Math.max(min, typed)))
    },
  })
  const changed = now !== normal
  return el(
    'div',
    { class: 'dtTweakRow' + (changed ? ' modified' : ''), style: { '--ink': accent } },
    [
      el('div', { class: 'dtTweakTop' }, [el('span', { text: label }), result]),
      el('span', {
        class: 'dtTweakHint',
        text: hint + (changed ? ' · normally ' + value(normal) : ''),
      }),
      el('div', { class: 'dtTweakCtrl' }, [
        el(
          'div',
          { class: 'dtTrack', style: { '--normal': (normal - min) / (max - min) } },
          slider,
        ),
        number,
        el('span', { class: 'dtUnit', text: unit }),
        button('↺', 'sm dtUndo', () => commit(normal), {
          'aria-label': 'Reset ' + label,
          title: 'Back to normal',
          disabled: !changed,
        }),
      ]),
    ],
  )
}

// A titled group of settings with its own reset.
export function settingsCard(ui, title, controls) {
  const keys = controls.map((c) => c.key)
  const on = controls.filter((c) => typeof DEFAULTS[c.key] === 'boolean')
  const sliders = controls.filter((c) => !on.includes(c))
  return el('div', { class: 'dtCard', 'data-section': title }, [
    el('div', { class: 'dtCardHead' }, [
      el('h3', { text: title }),
      switches.changed(keys) > 0 &&
        button('Reset ' + title, 'sm', () => ui.resetSwitches(keys, 'Reset ' + title)),
    ]),
    on.length > 0 &&
      el(
        'div',
        { class: 'dtToggleGrid' },
        on.map((c) => settingCard(ui, c)),
      ),
    el(
      'div',
      { class: 'dtTweakGrid' },
      sliders.map((c) => settingCard(ui, c)),
    ),
  ])
}

// Jump links for long tabs. Nothing is hidden, so scrolling still works.
export function sectionBar(names) {
  const go = (e, name) =>
    e.target
      .closest('.dtBody')
      .querySelector('[data-section="' + name + '"]')
      .scrollIntoView({ block: 'start' })
  return el(
    'nav',
    { class: 'dtSections', 'aria-label': 'Jump to section' },
    names.map((name) => el('button', { type: 'button', text: name, onclick: (e) => go(e, name) })),
  )
}
