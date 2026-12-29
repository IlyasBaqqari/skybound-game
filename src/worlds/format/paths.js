// Edge and surface colours for each kind of path.
const paints = {
  Gravel: ['#887461', '#d4be9c'],
  Road: ['#d4bc91', '#535f6c'],
  Dirt: ['#986b46', '#de9d55'],
  Stone: ['#645f5a', '#aba8a4'],
  Sand: ['#b4783e', '#f2cc80'],
  Trail: ['#795b42', '#bea677'],
}

// Paint onto the ground texture, which is drawn in metres.
export function drawPaths(ctx, paths) {
  ctx.lineJoin = ctx.lineCap = 'round'
  for (const p of paths) {
    if (p.hidden || p.points.length < 2) continue
    ctx.beginPath()
    for (const pt of p.points) ctx.lineTo(pt.x, pt.z)
    const [edge, base] = paints[p.style] ?? paints.Trail
    for (const [width, color, dash] of [
      [p.width, edge, []],
      [p.width * 0.86, base, []],
      ...(p.style === 'Road'
        ? [[0.2, '#ffedb0', [3, 4]]]
        : p.style === 'Gravel'
          ? [[p.width * 0.42, '#bdab94', [0.18, 1.7]]]
          : []),
    ]) {
      ctx.lineWidth = width
      ctx.strokeStyle = color
      ctx.setLineDash(dash)
      ctx.stroke()
    }
  }
}
