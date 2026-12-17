import './playwright-path.mjs'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright'

const port=Number(process.env.SKYBOUND_PORT??3000)
if(!Number.isInteger(port)||port<1||port>65535)throw Error('Invalid SKYBOUND_PORT')
export const baseURL='http://localhost:'+port

export function launchBrowser({webgl=true}={}){
 // Leave executablePath unset to use Playwright's installed headless shell.
 const system='/usr/bin/chromium'
 const executablePath=process.env.SKYBOUND_CHROMIUM||(existsSync(system)?system:undefined)
 const args=['--no-sandbox']
 if(webgl)args.push('--enable-unsafe-swiftshader')
 return chromium.launch({executablePath,args})
}

// Append inside the served module so probes share its lexical scope.
// Only the requesting Playwright page sees the extra code.
export async function injectMain(page,script){
 await page.route('**/src/main.js*',async route=>{
  const response=await route.fetch()
  await route.fulfill({response,body:await response.text()+'\n'+script})
 })
}
