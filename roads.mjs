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
 return routes.map((road,i)=>{
 const collisions=new Set()
 let steep=0
 for(const [j,p] of road.entries()){
 const y=height(p.x,p.z)
 const deck=platforms.find(q=>q.kind==='bridge'&&Math.abs(p.x-q.x)<q.w/2&&Math.abs(p.z-q.z)<4)
 if(deck)continue
 if(j&&Math.abs(y-height(road[j-1].x,road[j-1].z))>1.6)collisions.add([p.x,p.z,y].map(Math.round).join(','));if(j)steep=Math.max(steep,Math.abs(y-height(road[j-1].x,road[j-1].z))/1.6)
 if(wet(p.x,p.z))collisions.add('wet '+Math.round(p.x)+','+Math.round(p.z))
 for(const q of platforms)if(q.kind!=='bridge'&&q.kind!=='tree'&&Math.abs(p.x-q.x)<q.w/2+3&&Math.abs(p.z-q.z)<q.d/2+3)collisions.add(q.kind+' '+Math.round(q.x)+' '+Math.round(q.z))
 }
 return [i,steep.toFixed(2),...collisions]
 })
}
try{
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.goto('http://localhost:3000')
 console.log(await page.evaluate(()=>window.test()))
}finally{await browser.close()}
