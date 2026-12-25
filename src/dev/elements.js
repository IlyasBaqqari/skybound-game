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

export function toggleCard(ui, { key, title, hint, checked, onChange }) {
  const isOn = checked !== undefined ? checked : !!switches.get(key)
  const box = el('input', {
    type: 'checkbox',
    checked: isOn,
    onchange: () => {
      if (onChange) onChange(box.checked)
      else {
        ui.setSwitch(key, box.checked, title + (box.checked ? ' enabled' : ' disabled'))
      }
    },
  })
  return el('label', { class: 'dtToggleCard' + (isOn ? ' on' : '') }, [
    box,
    el('div', {}, [el('b', { text: title }), el('small', { text: hint })]),
  ])
}

export function sliderControl(
  ui,
  { key, label, hint, min, max, step, unit = 'x', accent = '#ff7628' },
) {
  const val = switches.get(key)
  const def = DEFAULTS[key]
  const modified = val !== def
  const format = (v) =>
    unit === 'x'
      ? Number(v)
          .toFixed(step < 0.1 ? 2 : step < 1 ? 2 : 0)
          .replace(/\.?0+$/, '') + 'x'
      : unit === 's'
        ? v + 's'
        : unit
          ? v + ' ' + unit
          : String(v)

  const valSpan = el('span', { class: 'dtTweakVal', text: format(val) })
  const range = el('input', {
    type: 'range',
    min,
    max,
    step,
    value: val,
    oninput: (e) => {
      const next = Number(e.target.value)
      ui.setSwitch(key, next)
      valSpan.textContent = format(next)
    },
    onchange: (e) => {
      const next = Number(e.target.value)
      ui.setSwitch(key, next, label + ' set to ' + format(next))
    },
  })
  const resetOne = el('button', {
    class: 'dtBtn sm',
    type: 'button',
    text: 'Reset',
    disabled: !modified,
    onclick: () => {
      ui.setSwitch(key, def, label + ' reset to ' + format(def))
    },
  })

  return el(
    'div',
    { class: 'dtTweakRow' + (modified ? ' modified' : ''), style: { '--ink': accent } },
    [
      el('div', { class: 'dtTweakTop' }, [el('label', { text: label }), valSpan]),
      hint ? el('span', { class: 'dtTweakHint', text: hint }) : null,
      el('div', { class: 'dtTweakCtrl' }, [range, resetOne]),
    ],
  )
}
