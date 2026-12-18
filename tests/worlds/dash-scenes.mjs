import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
const browser=await launchBrowser()
try{
const page=await browser.newPage({viewport:{width:980,height:620}})
await page.addInitScript(existingPlayer)
const errors=[]
page.on('pageerror',e=>errors.push(e))
await page.addInitScript(()=>window.requestAnimationFrame=f=>window.frame=f)
await injectMain(page,`
window.shot=level=>{
 if(!level){
 abilities.store('dash');pressPower()
 for(let i=0;i<460;i++)step(1/120)
 speedEffects(0,1);return
}
 build(level)
 if(level===9||level===10){
 const p=route[2];pos.set(p.x,p.y,p.z);player.camY=p.y;player.ground=p;step(1/120)
 if(level===9){
 pressPower()
 for(let i=0;i<229;i++)step(1/120)
 }
 }
 if(level===11)player.pitch=.34
}
`)
await page.goto(baseURL)
for(const i of [0,9]){
 await page.evaluate(i=>{window.shot(i);window.frame(performance.now())},i)
 
 await page.screenshot({path:'test-artifacts/dash-shot-'+i+'.jpg'})
 console.log('scene',i)
}
if(errors.length)throw errors[0]
}finally{await browser.close()}
