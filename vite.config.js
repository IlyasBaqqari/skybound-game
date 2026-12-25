import { viteSingleFile } from 'vite-plugin-singlefile'
// Isolate the playtest profile before even the campaign imports read storage.
export default ({ mode }) => ({
  plugins: [
    viteSingleFile(),
    mode === 'studio' && {
      name: 'studio-profile',
      apply: 'serve',
      transformIndexHtml() {
        return [
          {
            tag: 'script',
            injectTo: 'head-prepend',
            children: "Object.defineProperty(window,'localStorage',{value:window.sessionStorage})",
          },
        ]
      },
    },
  ],
  server: { allowedHosts: ['.preview.chatgpt.site'] },
})
