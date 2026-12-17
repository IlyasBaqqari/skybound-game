import {resolve} from 'node:path'

// Playwright reads this when its modules first load. Share the path with the installer.
process.env.PLAYWRIGHT_BROWSERS_PATH=resolve(import.meta.dirname,'../../.playwright')
