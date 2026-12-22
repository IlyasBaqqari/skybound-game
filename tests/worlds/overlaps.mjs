import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
const browser=await launchBrowser()
const page=await browser.newPage()
await page.addInitScript(existingPlayer)
page.on('pageerror',console.error)
await injectMain(page,'window.test='+run.toString())
function run(){
 const results=[]
 for(let i=0;i<=13;i++){
 build(i)
 const solids=platforms.filter(p=>!['tree','start'].includes(p.kind))
 const conflicts=solids.flatMap((p,j)=>solids.slice(j+1).filter(q=>Math.abs(q.x-p.x)<(p.w+q.w)/2-.01&&Math.abs(q.z-p.z)<(p.d+q.d)/2-.01).map(q=>[p.x,p.z,q.x,q.z]))
 results.push([i,conflicts.length,conflicts.slice(0,10)])
 }
 return JSON.stringify(results)
}
try{
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.goto(baseURL)
 console.log(await page.evaluate(()=>window.test()))
}finally{await browser.close()}
