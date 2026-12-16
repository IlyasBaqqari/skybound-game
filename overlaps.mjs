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
 await page.goto('http://localhost:3000')
 console.log(await page.evaluate(()=>window.test()))
}finally{await browser.close()}
