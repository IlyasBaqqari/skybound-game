import { setVolume, volume, VOLUME } from '../effects/volume.js'

// The volume sliders in Settings. The range input is see-through, over a track drawn to match the
// switches.
export function createVolumeSliders($) {
  for (const kind of ['sound', 'music']) {
    const slider = $(kind + 'Volume'),
      input = slider.querySelector('input')
    const show = () => {
      slider.style.setProperty('--at', volume(kind) / VOLUME.most)
      slider.classList.toggle('off', !volume(kind))
      slider.querySelector('output').textContent = volume(kind)
    }
    input.max = VOLUME.most
    slider.style.setProperty('--steps', VOLUME.most)
    input.value = volume(kind)
    input.oninput = () => {
      setVolume(kind, input.valueAsNumber)
      show()
    }
    show()
  }
}
