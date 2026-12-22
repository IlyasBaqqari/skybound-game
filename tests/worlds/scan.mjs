import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
const browser=await launchBrowser()
const page=await browser.newPage()
await page.addInitScript(existingPlayer)
page.on('pageerror',console.error)
await injectMain(page,'window.test='+run.toString())
function run(){
 return lines.map(([name,kind,...pts])=>[name,pts.map(([x,z])=>Math.round(height(x,z))).join(' '),pts.map(([x,z],i)=>nearRoad(x,z)||platforms.some(p=>p.kind!=='tree'&&Math.abs(x-p.x)<p.w/2+5&&Math.abs(z-p.z)<p.d/2+5)?i:'').join(' ')])
}
try{
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.goto(baseURL)
 console.log(await page.evaluate(()=>window.test()))
}finally{await browser.close()}
