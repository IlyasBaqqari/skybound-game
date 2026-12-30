// Studio's own loading screen: an empty scene, the name and a wheel. vite.config.js
// swaps it in for the game's, for Studio only. The word is drawn as shapes, so it
// never waits for a font.
const s =
  'M8.1 0.3Q4.8 0.3 2.9-1.4Q1-3.2 1-6Q1-6.4 1.1-7.1L1.2-8.4Q1.3-8.6 1.4-8.7Q1.6-8.8 1.8-8.8L7.2-8.8Q7.6-8.8 7.6-8.4L7.5-7.4L7.5-7Q7.5-6.3 7.9-5.8Q8.2-5.4 8.8-5.4Q9.6-5.4 10.1-6Q10.7-6.6 10.7-7.6Q10.7-8.4 10.1-9.1Q9.4-9.8 7.7-11.2Q6-12.6 5-13.6Q4-14.6 3.3-16.1Q2.5-17.5 2.5-19.4Q2.5-22 3.7-24Q4.8-26.1 6.9-27.2Q8.9-28.3 11.5-28.3Q14.7-28.3 16.6-26.5Q18.6-24.7 18.6-21.6Q18.6-21.3 18.5-20.5L18.4-19.5Q18.3-19.3 18.2-19.2Q18-19 17.8-19L12.4-19Q12-19 12-19.5L12.2-20.6Q12.2-21.5 11.9-22.1Q11.5-22.6 10.8-22.6Q10-22.6 9.5-22Q8.9-21.3 8.9-20.2Q8.9-19.4 9.5-18.6Q10.2-17.8 11.8-16.5Q13.8-14.8 14.9-13.7Q15.9-12.6 16.5-11.4Q17.1-10.2 17.1-8.6Q17.1-8.3 17-7.5Q16.6-3.9 14.1-1.8Q11.7 0.3 8.1 0.3'
const t = 'M3.4 0 6.1-22.3H.9L1.6-28H17.9L17.2-22.3H12L9.3 0z'
const u =
  'M7.7 0.3Q4.4 0.3 2.5-1.6Q0.6-3.5 0.6-6.8Q0.6-7.7 0.7-8.2L3.1-28L9.5-28L7.1-7.5L7-7.1Q7-6.3 7.4-5.8Q7.8-5.4 8.4-5.4Q9.2-5.4 9.7-6Q10.2-6.6 10.3-7.5L12.8-28L19.2-28L16.8-8.2Q16.4-4.3 13.9-2Q11.4 0.3 7.7 0.3'
const d =
  'M0 0 3.4-28H11.3Q14.7-28 16.7-26.2Q18.6-24.4 18.6-21.3Q18.6-20.9 18.6-20.1L17-7.9Q16.6-4.3 14.1-2.2Q11.6 0 7.8 0zM7.1-5.7H8.4Q9.2-5.8 9.9-6.5Q10.5-7.2 10.7-8.3L12-19.7Q12.1-22.3 10.4-22.3H9.2z'
const i = 'M0 0 3.4-28H9.8L6.4 0z'
const o =
  'M7.7 0.3Q4.3 0.3 2.4-1.5Q0.4-3.4 0.4-6.6Q0.4-7.1 0.5-8L2-20Q2.5-23.8 5-26.1Q7.500-28.3 11.2-28.3Q14.6-28.3 16.6-26.4Q18.6-24.6 18.6-21.3Q18.6-20.9 18.5-20L17-8Q16.6-4.2 14-1.9Q11.5 0.3 7.7 0.3M8.4-5.4Q9.3-5.4 9.8-6Q10.4-6.6 10.6-7.7L12.1-20.3Q12.1-22.6 10.600-22.6Q9.7-22.6 9.2-22Q8.6-21.4 8.5-20.3L6.900-7.7Q6.9-5.4 8.4-5.4'
const word = [
  [s, 0],
  [t, 18.6],
  [u, 35.4],
  [d, 54.6],
  [i, 73.6],
  [o, 83.4],
]
  .map(([path, x]) => `<path transform="translate(${x})" d="${path}"/>`)
  .join('')
const wordmark = `<g fill="#f6c46a" transform="translate(227.5 34) scale(1.12)">${word}</g>`

const css = `
html{background:#14292f}
#loading{justify-content:center;gap:44px;padding:20px;background:radial-gradient(circle at 50% 42%,#2c5560,#14292f 60%,#0e2227)}
#loading.covered{background:none}
#loading svg.grid{position:absolute;inset:0;width:100%;height:100%;fill:none;stroke:#f6c46a;stroke-width:1;opacity:.16}
#loading svg.logo{width:clamp(280px,56vw,760px);filter:none}
#loading .tip{min-height:0;padding:0;background:none;box-shadow:none}
#loading #loadingTip{position:absolute;width:1px;height:1px;overflow:hidden;clip-path:inset(50%)}
#loading.failed .tip{padding:14px 24px;background:#1c363d}
#loading .error small{display:block;margin-top:6px;color:#f28a6b;font-size:15px}
#overlay .logo svg{width:min(330px,88%)}`

// Lines that meet at the horizon, like the ground of an empty scene.
const grid = () => {
  const lines = []
  for (let n = -14; n <= 14; n++) lines.push(`M${800 + n * 22} 560 ${800 + n * 190} 900`)
  for (let n = 0; n < 9; n++) lines.push(`M0 ${560 + 4 * n + 4.2 * n * n}H1600`)
  return lines.join('')
}

// Says what went wrong, if Studio can't start. loading.js clears these.
const watch = `<script>
const blocked = 'A file didn’t load. An ad blocker may have stopped it.'
window.onerror = window.onunhandledrejection = (event) => {
  const screen = document.getElementById('loading')
  screen?.classList.add('failed')
  const detail = screen?.querySelector('.error small')
  if (!detail) return
  const message = event.reason?.message ?? event.message ?? String(event)
  // Studio's own files are asked for by the game, and each browser words their loss its own way.
  detail.textContent ||= /imported module|importing a module/i.test(message) ? blocked : message
}
// A file that never arrives, as when an ad blocker dislikes its name, only shows up here.
addEventListener('error', ({ target }) => {
  if (target.tagName === 'SCRIPT') window.onerror?.({ message: blocked })
}, true)
</script>`

export function studioLoading(html) {
  const start = html.indexOf('<dialog id="loading"'),
    end = html.indexOf('</script>', start) + '</script>'.length,
    [, skybound] = html.match(/<svg class="logo" viewBox="0 0 222 38"[^>]*>(.*?)<\/svg>/s)
  const named = (tag) =>
    `<svg ${tag} viewBox="0 0 344 38" ${tag ? 'aria-hidden="true"' : 'role="img" aria-label="Skybound Studio"'}>${skybound}${wordmark}</svg>`
  // Playtests show the same name, in the corner and in the pause menu.
  const rest = html
    .slice(end)
    .replace(/(<div id="brand">)<svg.*?<\/svg>/s, (_, div) => div + named(''))
  return (
    html.slice(0, start).replace('Skybound — Highland Park', 'Skybound Studio') +
    `<style>${css}</style>
<dialog id="loading" aria-label="Skybound Studio" open closedby="none">
<svg class="grid" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><path d="${grid()}"/></svg>
${named('class="logo"')}
<div class="tip" role="status"><span class="spinner"></span><span id="loadingTip">Loading</span><span class="error">Studio couldn’t start. Try reloading, or check that your browser supports WebGL 2.<small></small></span></div>
</dialog>
${watch}` +
    rest
  )
}
