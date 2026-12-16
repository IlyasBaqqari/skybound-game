import {existingPlayer} from './existing-player.mjs'
import {chromium} from 'playwright'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
const page=await browser.newPage({viewport:{width:980,height:620}})
await page.addInitScript(existingPlayer)
const errors=[]
page.on('pageerror',e=>errors.push(e))
await page.addInitScript(()=>window.requestAnimationFrame=f=>window.frame=f)
await page.route('**/main.js*',async route=>{
const response=await route.fetch()
await route.fulfill({response,body:await response.text()+`
window.shot=level=>{
 if(!level){menu('levels');return}
 build(level)
 if(level===9||level===10){
 const p=route[2];pos.set(p.x,p.y,p.z);camY=p.y;ground=p;step(1/120)
 if(level===9){
 pressPower()
 for(let i=0;i<229;i++)step(1/120)
 }
 }
 if(level===11)pitch=.34
}
`})
})
await page.goto('http://localhost:3000')
for(const i of [0,9,10,11,12,13]){
 await page.evaluate(i=>{window.shot(i);window.frame(performance.now())},i)
 if(!i&&await page.locator('#choices button').count()!==13)throw Error('missing course')
 await page.screenshot({path:'/tmp/air-scene-'+i+'.jpg'})
 console.log('scene',i)
}
if(errors.length)throw errors[0]
}finally{await browser.close()}
