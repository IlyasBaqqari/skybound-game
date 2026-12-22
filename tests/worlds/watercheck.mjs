import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
const browser=await launchBrowser()
const page=await browser.newPage()
await page.addInitScript(existingPlayer)
page.on('pageerror',console.error)
await injectMain(page,'window.test='+run.toString())
function run(){
 return [[-216,136],[-220,12],[60,100],[-111,268],[274,9],[-85,-108],[-287,-157],[97,-117],[-46,152],[280,128]].map(([x,z])=>[x,z,wet(x,z),height(x,z)])

}
try{
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.goto(baseURL)
 console.log(await page.evaluate(()=>window.test()))
}finally{await browser.close()}
