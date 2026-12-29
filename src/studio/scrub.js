// Every number in Studio can be scrolled, dragged sideways, or clicked and typed.
// Scroll over it to change it, with Shift for bigger steps and Alt for finer.
// One gesture is one undo step, however many values it passes through.
const wait = 420
const native = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')

const places = (step) => (String(step).split('.')[1] ?? '').length
const tidy = (value, step) => {
  const digits = Math.min(4, Math.max(places(step), 0))
  return +(+value).toFixed(digits)
}

// A slider that covers a huge range, so small sizes are as easy to set as big
// ones. It reads and writes the real value. Only its handle moves unevenly.
function wide(input) {
  let min = +input.dataset.min,
    max = +input.dataset.max
  const start = +input.dataset.value
  input.min = 0
  input.max = 1000
  input.step = 1
  let kept = start
  const place = () =>
    native.set.call(input, Math.round((1000 * Math.log(kept / min)) / Math.log(max / min)))
  const fine = (v) => (v < 1 ? 0.05 : v < 10 ? 0.1 : v < 40 ? 0.5 : 1)
  Object.defineProperty(input, 'value', {
    get: () => String(kept),
    set(value) {
      const v = Math.max(min, Math.min(max, +value || min))
      kept = tidy(v, 0.01)
      place()
    },
  })
  input.addEventListener(
    'input',
    (e) => {
      if (!e.isTrusted) return
      const v = min * (max / min) ** (native.get.call(input) / 1000),
        step = fine(v)
      kept = tidy(Math.max(min, Math.min(max, Math.round(v / step) * step)), step)
    },
    true,
  )
  input.range = () => [min, max]
  input.unit = () => fine(kept)
  input.limit = (from, to) => {
    ;[min, max] = [from, to]
    input.value = kept
  }
  place()
}

export function createScrub(root) {
  for (const input of root.querySelectorAll('input[data-log]')) wide(input)
  let active = null,
    timer,
    // The gesture's first change makes the undo step. The rest join it.
    held = false,
    joined = false,
    elsewhere = 0
  const usable = (input) =>
    input?.matches?.('input[type=number],input[type=range]') && !input.disabled
  const range = (input) =>
    input.range?.() ?? [
      input.min === '' ? -Infinity : +input.min,
      input.max === '' ? Infinity : +input.max,
    ]
  function unit(input) {
    if (input.unit) return input.unit()
    const step = +input.step || 1,
      [min, max] = range(input)
    if (input.dataset.step) return +input.dataset.step
    // A slider with a hundred tiny steps moves by about one percent.
    return input.type === 'range' ? Math.max(step, tidy((max - min) / 100, step)) : step
  }
  const fire = (input, type) => input.dispatchEvent(new Event(type, { bubbles: true }))
  function begin(input) {
    if (active !== input) finish()
    if (!active) joined = false
    active = input
    held = true
  }
  function move(input, steps, e) {
    begin(input)
    const by = unit(input),
      step = by * (e.shiftKey ? 10 : e.altKey ? 0.1 : 1),
      [min, max] = range(input),
      smallest = Math.min(by, e.altKey ? by / 10 : by)
    const next = Math.max(min, Math.min(max, (+input.value || 0) + steps * step))
    // An angle carries on round past the end.
    input.value =
      input.dataset.round && (next >= max || next <= min)
        ? tidy(((((+input.value || 0) + steps * step) % 360) + 360) % 360, smallest)
        : tidy(next, smallest)
    fire(input, 'input')
    // Settings that build the whole scene again wait until you stop.
    if (!input.dataset.slow && input.type === 'number') fire(input, 'change')
    clearTimeout(timer)
    timer = setTimeout(finish, wait)
  }
  function finish() {
    clearTimeout(timer)
    if (!active) return
    const input = active
    active = null
    if (input.dataset.slow || input.type === 'range') fire(input, 'change')
    held = false
  }
  let sum = 0
  root.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.metaKey) return
      const target = e.composedPath()[0],
        input = usable(target) ? target : target.closest?.('.slide')?.querySelector('input'),
        now = performance.now()
      // Scrolling the panel past a number shouldn't change it on the way.
      if (!usable(input) || now - elsewhere < 260) {
        if (now - elsewhere < 260 || !input) elsewhere = now
        return
      }
      e.preventDefault()
      e.stopPropagation()
      // Shift turns a wheel sideways on some systems.
      const delta = Math.abs(e.deltaY) > Math.abs(e.deltaX) ? e.deltaY : e.deltaX
      if (active !== input) sum = 0
      sum -= e.deltaMode ? delta * 24 : delta
      const size = 14,
        steps = Math.trunc(sum / size)
      if (!steps) return
      sum -= steps * size
      // A mouse wheel sends one big jump. Count it as a single step.
      move(input, Math.abs(delta) >= 80 && !(delta % 1) ? Math.sign(steps) : steps, e)
    },
    { passive: false, capture: true },
  )
  // Drag a number or its label sideways, as design tools do. A click without a drag types in
  // it, and while you type the field works like any other.
  const typing = (input) => root.activeElement === input
  root.addEventListener('mousedown', (e) => {
    if (e.button || !e.target.matches?.('input[type=number]')) return
    if (usable(e.target) && !typing(e.target)) e.preventDefault()
  })
  root.addEventListener('pointerdown', (e) => {
    const own = e.target.matches?.('input[type=number]') && e.target,
      label = e.target.closest?.('label') ?? own,
      input = own || (label && label.querySelector('input[type=number]'))
    if (!usable(input) || (own && typing(own)) || e.button) return
    let last = e.clientX,
      sum = 0,
      moved = false
    const drag = (ev) => {
      sum += ev.clientX - last
      last = ev.clientX
      const steps = Math.trunc(sum / 4)
      if (!steps) return
      if (!moved) label.setPointerCapture(e.pointerId)
      moved = true
      sum -= steps * 4
      move(input, steps, ev)
    }
    const up = () => {
      label.removeEventListener('pointermove', drag)
      if (!moved) {
        if (own) {
          own.focus()
          own.select()
        }
        return
      }
      finish()
      // The click that ends a drag shouldn't put the cursor in the field.
      label.addEventListener('click', (ev) => ev.preventDefault(), { once: true, capture: true })
    }
    label.addEventListener('pointermove', drag)
    label.addEventListener('pointerup', up, { once: true })
    label.addEventListener('pointercancel', up, { once: true })
  })
  // Shift and the arrow keys move ten at a time.
  root.addEventListener('keydown', (e) => {
    if (!usable(e.target) || !e.shiftKey || !['ArrowUp', 'ArrowDown'].includes(e.key)) return
    e.preventDefault()
    move(e.target, e.key === 'ArrowUp' ? 1 : -1, e)
  })
  // Click a slider's value to type an exact one.
  root.addEventListener('click', (e) => {
    const out = e.target.closest?.('.slide output')
    if (!out) return
    const input = out.closest('.slide').querySelector('input'),
      box = document.createElement('input'),
      percent = /%$/.test(out.textContent) && Math.abs(range(input)[1]) <= 10
    e.preventDefault()
    box.type = 'number'
    box.className = 'exact'
    box.step = 'any'
    box.value = tidy(input.value * (percent ? 100 : 1), 0.001)
    out.hidden = true
    out.after(box)
    const close = (keep) => {
      if (!box.isConnected) return
      const value = box.value / (percent ? 100 : 1)
      box.remove()
      out.hidden = false
      if (!keep || !Number.isFinite(value)) return
      begin(input)
      input.value = value
      fire(input, 'input')
      finish()
    }
    box.onblur = () => close(true)
    box.onkeydown = (ev) => {
      ev.stopPropagation()
      if (ev.key === 'Enter') close(true)
      if (ev.key === 'Escape') close(false)
    }
    box.focus()
    box.select()
  })
  return {
    // Asked before each undo step. True when this change belongs to the last one.
    joins() {
      if (!held) return false
      if (joined) return true
      joined = true
      return false
    },
    finish,
  }
}
