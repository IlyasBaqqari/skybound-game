import { MathUtils, Vector3 } from 'three'
import { order, worlds } from '../registry.js'

// Each shot moves between two camera positions while tracking a landmark.
// Start close to the arrival point, then open out to the wider landscape.
const routes = [
  [
    [
      [19, 20, 25],
      [9, 22, 20],
      [0, 16, -12],
    ],
    [
      [-36, 27, -20],
      [-28, 24, -31],
      [-5, 14, -8],
    ],
    [
      [110, 43, -37],
      [122, 39, -31],
      [164, 18, -80],
    ],
    [
      [52, 122, -53],
      [16, 140, -66],
      [-38, 97, -214],
    ],
  ],
  [
    [
      [-274, 59, 276],
      [-267, 61, 269],
      [-253, 53, 247],
    ],
    [
      [-213, 80, 285],
      [-197, 87, 271],
      [-234, 41, 198],
    ],
    [
      [-281, 60, 112],
      [-269, 54, 124],
      [-235, 36, 85],
    ],
    [
      [10, 195, -161],
      [38, 202, -151],
      [83, 167, -246],
    ],
    [
      [79, 210, 90],
      [49, 222, 97],
      [0, 177, 0],
    ],
  ],
  [
    [
      [395, 26, 416],
      [388, 22, 413],
      [388, 16, 388],
    ],
    [
      [353, 62, 413],
      [341, 67, 400],
      [263, 16, 388],
    ],
    [
      [313, 62, 68],
      [293, 53, 84],
      [360, 21, 95],
    ],
    [
      [-211, 68, -63],
      [-237, 61, -55],
      [-249, 39, -122],
    ],
    [
      [-123, 210, -165],
      [-158, 226, -150],
      [-276, 146, -278],
    ],
  ],
].map((route) => route.map((shot) => shot.map((v) => new Vector3(...v))))

const { smoothstep, lerp } = MathUtils
const shotLength = 2.2,
  panLength = 1.85
export function worldTour() {
  const caption = document.createElement('div')
  caption.id = 'worldIntro'
  caption.hidden = true
  document.body.append(caption)
  let route,
    time = 0,
    end = 0
  return {
    get active() {
      return !!route
    },
    get returning() {
      return time >= end
    },
    get wipe() {
      if (time < 0.47) return 0.48 + time
      const t = time - end + 0.47
      return t > 0 && t < 0.95 ? t : 0
    },
    start(index, shots) {
      route = shots ?? routes[index]
      time = 0
      end = route.length * shotLength
      caption.innerHTML = '<span>World 0' + (order.indexOf(index) + 1) + '</span><b></b>'
      caption.lastChild.replaceWith(worlds[index].name)
      caption.hidden = false
      caption.style.opacity = '0'
      document.body.classList.add('touring')
    },
    // With `cut` it stops at the end of the last shot, instead of moving in on the runner.
    advance(dt, cut) {
      time += dt
      if (time < end + (cut ? 0 : panLength)) return
      route = null
      caption.hidden = true
      document.body.classList.remove('touring')
    },
    frame(camera, aim, runner, shadow) {
      const t = time - end
      caption.style.opacity = smoothstep(time, 0.39, 0.98) * (1 - smoothstep(time, 3.25, 4.05))
      if (t < 0) {
        runner.visible = shadow.visible = false
        const [from, to, target] = route[Math.floor(time / shotLength)]
        camera.position.lerpVectors(from, to, (time % shotLength) / shotLength)
        camera.lookAt(target)
        camera.fov = camera.aspect < 1 ? 67 : 53
      } else {
        // Blend into the actual chase camera, including portrait distance.
        const mix = smoothstep(t, 0.08, panLength)
        const rotation = camera.quaternion.clone()
        const offset = camera.position.clone().sub(aim)
        offset.y = 0
        offset.normalize().multiplyScalar(9)
        offset.y = 6
        camera.position.addScaledVector(offset, 1 - mix)
        camera.lookAt(aim)
        camera.quaternion.slerp(rotation, mix)
        camera.fov = lerp(53, camera.fov, mix)
      }
      camera.updateProjectionMatrix()
    },
  }
}
