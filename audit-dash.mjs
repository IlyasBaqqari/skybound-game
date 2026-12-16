import {existingPlayer} from './existing-player.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1200,height:830}})
 await page.addInitScript(existingPlayer)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='log')console.log(m.text());if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,340))}})
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.nextFrame=f)
 await page.route('**/main.js*',async route=>{
 const res=await route.fetch()
 await route.fulfill({response:res,body:await res.text()+'\nwindow.qa=('+harness.toString()+')()'})
 })
 await page.goto('http://localhost:3000')
 await page.evaluate(()=>window.qa())
 assert.deepEqual(errors,[])
}finally{await browser.close()}
function harness(){
 return ()=>{
 for(const l of [1,2]){
 selectedWorld=l;build(0)
 const pads=abilities.items.filter(i=>i.kind==='dash')
 if(!pads.length)throw Error('Missing pads')
 for(const i of pads){
 const a=i.pad,b=a?.dashTo
 if(!b)throw Error('Untargeted pad '+i.x+' '+i.z)
 const d=Math.hypot(b.x-a.x,b.z-a.z)
 const edge=p=>Math.min(p.w*d/Math.abs(b.x-a.x),p.d*d/Math.abs(b.z-a.z))/2
 const gap=d-edge(a)-edge(b)
 if(!(gap>16&&d<=30))throw Error('Check dash from '+a.x+','+a.z+' gap '+gap+' m, centre distance '+d)
 }
 console.log(l===1?'Rift':'Isles',pads.length,'dash pads, all gaps over 16 m and targets within 30 m')
 }
 }
}
