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
 const shot=async n=>{
 if(!process.env.SHOTS)return
 await page.waitForTimeout(760)
 await page.screenshot({path:'/tmp/sky-'+n+'.jpg',quality:88})
 }
 await page.goto('http://localhost:3000')
 await page.evaluate(()=>window.qa.outfit())
 assert.match(await page.textContent('#reward'),/Seafoam.*30 rings/s)
 assert(await page.locator('#reward b').first().evaluate(b=>b.getBoundingClientRect().bottom<=b.nextSibling.getBoundingClientRect().top))
 await shot('reward-outfit')
 await page.evaluate(()=>window.qa.kit())
 assert.match(await page.textContent('#reward'),/Pine Ridge.*All \d+ rings/s)
 await shot('reward-gear')
 await page.evaluate(()=>window.qa.master())
 assert.equal(await page.locator('#levelLoot canvas').count(),2)
 await shot('reward-master')
 for(const [index,name] of [[0,'Street Rebel'],[1,'Cherry Stripe']]){
 await page.locator('#levelLoot button').nth(index).click()
 assert.equal(await page.textContent('#lookName'),name)
 await page.click('#equip')
 await page.click('#closeLooks')
 await page.waitForTimeout(120)
 assert(await page.isVisible('#levelLoot'))
 }
 for(const [width,height] of [[360,640],[740,360]]){
 await page.setViewportSize({width,height})
 await shot('reward-'+width)
 }
 await page.evaluate(()=>window.qa.master())
 assert(!/Unlocked/.test(await page.textContent('#levelLoot')))
 assert.deepEqual(errors,[])
 console.log('Outfit, gear, both master rewards and repeat completion passed')
}finally{await browser.close()}
function harness(){
 return {
 outfit(){
 frame(previous)
 for(const r of rings.slice(0,30))takeRing(r)
 },
 kit(){for(const r of rings.filter(r=>r.area.name==='Pine Ridge'))takeRing(r)},
 master(){
 for(const id of [1,2,14])finish(id,35)
 build(3);frame(previous);elapsed=56.67
 for(let n=0;n<gateCount();n++){
 const p=gateAt()
 pos.set(p.x,p.y,p.z);ground=p;checkProgress()
 }
 for(let n=0;n<200&&!paused;n++)step(1/120)
 }
 }
}
