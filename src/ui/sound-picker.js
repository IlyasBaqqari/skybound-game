// Temporary: chooses between the sound banks while they're being compared. To remove it, delete
// this file and its styles, and give `useBank` the chosen name in main.js.
import '../../styles/sound-picker.css'
import { banks, useBank } from '../effects/sound.js'

// A new key, so everyone starts on the mix once.
const KEY = 'skybound-dev-sound-mix',
  FIRST = 'mix',
  OFF = 'off'
const choices = [FIRST, ...banks.filter((name) => name !== FIRST), OFF]
const title = (name) =>
  name.replace(/(^|_)(.)/g, (_, gap, letter) => (gap && ' ') + letter.toUpperCase())

let chosen = FIRST
try {
  const saved = localStorage.getItem(KEY)
  if (choices.includes(saved)) chosen = saved
} catch {}

export const chosenBank = () => chosen

export function createSoundPicker(overlay) {
  const box = document.createElement('div')
  box.id = 'soundPicker'
  box.dataset.quiet = ''
  box.innerHTML = '<b>Sounds</b><div></div>'
  const buttons = choices.map((name) => {
    const button = document.createElement('button')
    button.textContent = title(name)
    button.onclick = () => {
      chosen = name
      try {
        localStorage.setItem(KEY, name)
      } catch {}
      draw()
      useBank(name)
    }
    return button
  })
  const draw = () =>
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', choices[i] === chosen))
  box.lastChild.append(...buttons)
  draw()
  overlay.append(box)
}
