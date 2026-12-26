import { writeFile } from 'node:fs/promises'
import { format, resolveConfig } from 'prettier'
import { viteSingleFile } from 'vite-plugin-singlefile'
import { studioLoading } from './src/studio/loading-screen.js'

const editFiles = /\/src\/worlds\/edits\/(highland-park|saffron-rift|solara-isles)\.json$/
// Lets Studio write its world edit files, and nothing else. It exists only on
// the Studio server and accepts requests from the Studio page alone.
const saveEdits = (root) => async (req, res) => {
  function reply(status, text = '') {
    res.statusCode = status
    res.end(text)
  }
  const { origin, host, 'content-type': type } = req.headers
  if (req.method !== 'POST' || type !== 'application/json') return reply(405)
  if (origin !== 'http://' + host) return reply(403)
  try {
    let body = ''
    for await (const chunk of req) {
      body += chunk
      if (body.length > 5_000_000) return reply(413, 'Too many edits')
    }
    const { file, edits } = JSON.parse(body),
      path = root + '/src/worlds/edits/' + file + '.json'
    if (!editFiles.test(path) || !Array.isArray(edits)) return reply(400, 'Unknown world')
    const text = JSON.stringify({ edits })
    await writeFile(path, await format(text, { ...(await resolveConfig(path)), filepath: path }))
    reply(204)
  } catch (e) {
    reply(500, e.message)
  }
}
// Isolate the playtest profile before even the campaign imports read storage.
export default ({ mode }) => ({
  plugins: [
    viteSingleFile(),
    mode === 'studio' && {
      name: 'studio-profile',
      apply: 'serve',
      configureServer(server) {
        server.middlewares.use('/__studio/edits', saveEdits(server.config.root))
      },
      // Studio already has these edits. Reloading would lose the open draft.
      handleHotUpdate({ file }) {
        if (editFiles.test(file)) return []
      },
      transformIndexHtml(html) {
        return {
          html: studioLoading(html),
          tags: [
            {
              tag: 'script',
              injectTo: 'head-prepend',
              children:
                "Object.defineProperty(window,'localStorage',{value:window.sessionStorage})",
            },
          ],
        }
      },
    },
  ],
  server: { allowedHosts: ['.preview.chatgpt.site'] },
})
