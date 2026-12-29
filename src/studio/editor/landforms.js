import * as T from 'three'

// Land shapes that belong together, and a coloured line round each lot while land is selected.
const colours = ['#82e2bf', '#ffb35c', '#8fc7ff', '#f39bd0', '#e6e36b', '#b9a2ff']

const near = (p, q) =>
  Math.hypot(p.x - q.x, p.z - q.z) < (Math.max(p.w, p.d) + Math.max(q.w, q.d)) * 0.47 &&
  p.y < q.y + q.h + 1 &&
  q.y < p.y + p.h + 1

// The smallest outline round some points on screen.
function around(points) {
  points.sort((a, b) => a[0] - b[0] || a[1] - b[1])
  const turns = (o, a, b) => (a[0] - o[0]) * (b[1] - o[1]) - (a[1] - o[1]) * (b[0] - o[0]) > 0,
    side = (list) => {
      const out = []
      for (const p of list) {
        while (out.length > 1 && !turns(out.at(-2), out.at(-1), p)) out.pop()
        out.push(p)
      }
      return out.slice(0, -1)
    }
  return [...side(points), ...side([...points].reverse())]
}

export function createLandforms(studio) {
  const { camera, everyone } = studio
  const svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg')
  svg.id = 'landforms'
  studio.$('pieceHandles').prepend(svg)
  // Shapes in a group are one landform. The rest are together where they touch.
  function landforms() {
    const land = studio.draft.objects.filter((o) => o.kind === 'Land'),
      forms = new Map()
    for (const o of land)
      if (o.group) {
        if (!forms.has(o.group)) forms.set(o.group, { group: o.group, members: [] })
        forms.get(o.group).members.push(o)
      }
    const loose = new Set(land.filter((o) => !o.group)),
      lots = []
    for (const first of loose) {
      loose.delete(first)
      const members = [first]
      for (const p of members)
        for (const q of loose)
          if (near(p, q)) {
            loose.delete(q)
            members.push(q)
          }
      lots.push({ group: null, members })
    }
    return [...forms.values(), ...lots]
  }
  const at = new T.Vector3()
  function outline({ members }) {
    const solid = members.filter((o) => !o.hollow),
      points = []
    for (const { x, y, z, w, h, d, yaw = 0, shape } of solid.length ? solid : members) {
      const turn = T.MathUtils.degToRad(yaw),
        [cos, sin] = [Math.cos(turn), Math.sin(turn)],
        level = shape === 'island' ? y + h : y
      for (let i = 0; i < 28; i++) {
        const [a, b] = [
          Math.cos((i * Math.PI) / 14) * w * 0.5,
          Math.sin((i * Math.PI) / 14) * d * 0.5,
        ]
        at.set(x + a * cos + b * sin, level, z - a * sin + b * cos).project(camera)
        // Part of it is behind you, so a line round it would cross the view.
        if (at.z > 1) return ''
        points.push([((1 + at.x) * innerWidth) / 2, ((1 - at.y) * innerHeight) / 2])
      }
    }
    return (
      'M' +
      around(points)
        .map((p) => p.map((n) => n.toFixed(1)))
        .join('L') +
      'Z'
    )
  }
  // The selected ones first, then any close enough to be worth joining.
  function drawLandforms() {
    const held = new Set(everyone()),
      forms = landforms(),
      mine = forms.filter((form) => form.members.some((o) => held.has(o))),
      by = mine.flatMap((form) => form.members),
      others = forms.filter(
        (form) =>
          !mine.includes(form) &&
          form.members.some((o) =>
            by.some(
              (p) =>
                Math.hypot(o.x - p.x, o.z - p.z) <
                (Math.max(o.w, o.d) + Math.max(p.w, p.d)) / 2 + 30,
            ),
          ),
      ),
      list = [...mine, ...others.slice(0, 8)]
    while (svg.childElementCount < list.length)
      svg.append(document.createElementNS('http://www.w3.org/2000/svg', 'path'))
    ;[...svg.children].forEach((path, i) => {
      path.setAttribute('d', list[i] ? outline(list[i]) : '')
      path.style.color = colours[i % colours.length]
      path.classList.toggle('near', i >= mine.length)
    })
  }
  Object.assign(studio, { landforms, drawLandforms })
}
