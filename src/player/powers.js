export const types = {
  jump: {
    name: 'Super Jump',
    color: '#3dbaff',
  },
  surf: { name: 'Super Run', color: '#ffda1f' },
  dash: { name: 'Super Dash', color: '#b875ff' },
}
// Front faces of the pickups. Two chevrons or three angular wake stripes.
export const glyphs = {
  jump: 'M4.5 10.6 12 4.5l7.5 6.1M4.5 19.5l7.5-6.1 7.5 6.1',
  dash: 'M4.5 4.5l6.1 7.5-6.1 7.5M13.4 4.5l6.1 7.5-6.1 7.5',
  surf: 'M3 5l6 3.4 6-3.4 6 3.4M3 10.3l6 3.4 6-3.4 6 3.4M3 15.6l6 3.4 6-3.4 6 3.4',
}
export function powerIcon(kind) {
  return (
    '<svg class="actionMark" viewBox="0 0 24 24" aria-hidden="true"><path d="' +
    glyphs[kind] +
    '"/></svg>'
  )
}
