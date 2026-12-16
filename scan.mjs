import {existingPlayer} from './existing-player.mjs'
import {chromium} from 'playwright'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
const page=await browser.newPage()
await page.addInitScript(existingPlayer)
page.on('pageerror',console.error)
await page.route('**/main.js*',async route=>{
const response=await route.fetch()
const source=await response.text()
await route.fulfill({response,body:source+'\nwindow.test='+run.toString()})
})
function run(){
 return lines.map(([name,kind,...pts])=>[name,pts.map(([x,z])=>Math.round(height(x,z))).join(' '),pts.map(([x,z],i)=>nearRoad(x,z)||platforms.some(p=>p.kind!=='tree'&&Math.abs(x-p.x)<p.w/2+5&&Math.abs(z-p.z)<p.d/2+5)?i:'').join(' ')])
}
try{
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.goto('http://localhost:3000')
 console.log(await page.evaluate(()=>window.test()))
}finally{await browser.close()}
