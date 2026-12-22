import { viteSingleFile } from 'vite-plugin-singlefile'
export default { plugins: [viteSingleFile()], server: { allowedHosts: ['.preview.chatgpt.site'] } }
