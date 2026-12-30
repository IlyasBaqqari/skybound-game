// Short messages in one place on the screen. Each has its own element, so the last one can leave
// while the next arrives. How they move is in the styles: `kind` is their class, and `going` is
// added on the way out.
export function createPopup(box) {
  let now = null,
    text = '',
    kind = ''
  function leave() {
    const old = now
    old.classList.add('going')
    old.onanimationend = ({ target }) => target === old && old.remove()
    now = null
  }
  function clear() {
    box.replaceChildren()
    now = null
    text = ''
  }
  // Safe to call every frame. The same words only start again once they've gone.
  function show(next, look = kind) {
    if (next === text && look === kind) return
    if (now) {
      box.replaceChildren(now)
      leave()
    }
    text = next
    kind = look
    if (!text) return
    now = box.appendChild(document.createElement('div'))
    now.className = kind
    text.split(' ').forEach((word, i) => {
      const part = document.createElement('span')
      part.className = 'word'
      part.style.setProperty('--word', i)
      part.textContent = word
      now.append(i ? ' ' : '', part)
    })
  }
  return { show, clear }
}
