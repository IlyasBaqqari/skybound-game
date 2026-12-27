export const node = (tag, props = {}, ...children) => {
  const element = Object.assign(document.createElement(tag), props)
  element.append(...children.filter(Boolean))
  return element
}

// Studio's icons, drawn like the game's: a 24 unit square with round lines.
const paths = {
  world: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M3 12h18M12 3q-8 9 0 18 8-9 0-18',
  scene: 'M3 8l9-5 9 5-9 5zM3 12.5l9 5 9-5M3 17l9 5 9-5',
  assets: 'M3 7.5 12 3l9 4.5v9L12 21l-9-4.5zM3 7.5l9 4.5 9-4.5M12 12v9',
  terrain: 'M2 20 9 6l5 8 3-5 5 11zM7 10l2 2 2-2',
  water: 'M12 3q7 8 7 11.5a7 7 0 0 1-14 0Q5 11 12 3M8.5 15a3.5 3.5 0 0 0 3 3.3',
  paths: 'M7 21c-2-7 12-5 10-11C16 6 8 8 9 3M12 21c0-3 6-3 8-6',
  areas: 'M4 8V4h4M16 4h4v4M20 16v4h-4M8 20H4v-4M12 8.5v7M8.5 12h7',
  select: 'M5 3l14 8-6.5 1.5L9 19z',
  translate:
    'M12 3v18M3 12h18M9.5 5.5 12 3l2.5 2.5M9.5 18.5 12 21l2.5-2.5M5.5 9.5 3 12l2.5 2.5M18.5 9.5 21 12l-2.5 2.5',
  rotate: 'M20 12a8 8 0 1 1-2.5-5.8M20 3v4.5h-4.5',
  scale: 'M4 20 20 4M13 4h7v7M4 13v7h7',
  extrude: 'M5 13h14v7H5zM12 13V3M8.5 6.5 12 3l3.5 3.5',
  snap: 'M5 4v7a7 7 0 0 0 14 0V4h-4.5v7a2.5 2.5 0 0 1-5 0V4zM5 8h4.5M14.5 8H19',
  undo: 'M9 5 4 10l5 5M4.5 10H14a5.5 5.5 0 0 1 0 11h-3',
  redo: 'M15 5l5 5-5 5M19.5 10H10a5.5 5.5 0 0 0 0 11h3',
  play: 'M8 5v14l11-7z',
  flag: 'M6 21V4h12l-3 4 3 4H6',
  down: 'M6 9l6 6 6-6',
  left: 'M15 5l-7 7 7 7',
  right: 'M9 5l7 7-7 7',
  close: 'M6 6l12 12M18 6 6 18',
  menu: 'M4 7h16M4 12h16M4 17h16',
  more: 'M5 12h.1M12 12h.1M19 12h.1',
  expand: 'M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7',
  help: 'M8.5 9a3.5 3.5 0 1 1 5 3.2Q12 13 12 15M12 19h.1',
  pin: 'M12 3.5l2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.9l-5.2 2.8 1-5.9L3.5 9.7l5.9-.8z',
  search: 'M17 10.5a6.5 6.5 0 1 1-13 0 6.5 6.5 0 1 1 13 0M20.5 20.5l-5-5',
  add: 'M12 5v14M5 12h14',
  order: 'M8 5h12M8 12h12M8 19h12M3.5 5h.1M3.5 12h.1M3.5 19h.1',
  box: 'M4 5h16v14H4z',
  circle: 'M21 12a9 9 0 1 1-18 0 9 9 0 1 1 18 0M12 12h9',
  polygon: 'M5 17q-4-9 5-11 3-4 8-1 5 5 1 10-4 6-14 2',
  restart: 'M4 12a8 8 0 1 0 2.5-5.8M4 3v4.5h4.5',
  tools: 'M14.5 6.5a4 4 0 0 0-5.3 5.3L4 17l3 3 5.2-5.2a4 4 0 0 0 5.3-5.3L15 12l-3-3z',
  save: 'M5 4h11l3 3v13H5zM8 4v5h7V4M8 20v-6h8v6',
}
export const icon = (name) =>
  `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${paths[name]}"/></svg>`
export const iconNode = (name) => {
  const holder = document.createElement('template')
  holder.innerHTML = icon(name)
  return holder.content.firstChild
}
