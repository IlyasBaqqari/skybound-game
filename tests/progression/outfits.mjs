import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
import assert from 'node:assert/strict'
const browser=await launchBrowser()
try{
 const page=await browser.newPage({viewport:{width:1150,height:750}})
 await page.addInitScript(existingPlayer)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,140))})
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.frame=f)
 await injectMain(page,`
 window.stats=()=>[session.mode,race.score,rings.length,rings.filter(r=>!r.visible).length,paint.shell.color.getHex(),session.paused]
 window.earn=n=>{for(const r of rings.slice(0,n)){takeRing(r);takeRing(r)}while(portal.cinematic)step(1/120)}
 window.change=level=>build(level)
 window.draw=()=>frame(previous)
 window.checkWorld=()=>[new Set(rings.map(r=>r.ringId)).size,[...areas,trails].reduce((a,r)=>a+r.found,0)]
 `)
 const stats=()=>page.evaluate(()=>window.stats())
 const shot=async id=>{
 if(process.env.SHOTS)await page.screenshot({path:'test-artifacts/look-'+id+'.png'})
 }
 const draw=()=>page.evaluate(()=>window.draw())
 const earn=n=>page.evaluate(n=>window.earn(n),n)
 const option=i=>page.locator('#looks button').nth(i)
 const open=async()=>{await page.click('#outfits');await page.waitForSelector('#wardrobe[open]');await page.click('#lookTab')}
 const close=async()=>{await page.click('#closeLooks');await page.waitForFunction(()=>!window.stats()[5],null,{polling:25})}
 await page.goto(baseURL)
 await draw()
 assert.deepEqual(await stats(),[0,0,300,0,0xff570d,false])
 assert.deepEqual(await page.evaluate(()=>window.checkWorld()),[300,0])
 await open();await shot('start');await close()
 for(const [i,milestone,color] of [[1,30,0x00baa7],[2,80,0xec2481],[3,150,0x253269],[4,300,0xfff6db]]){
 await earn(milestone-1)
 await open();await option(i).click()
 assert(await page.textContent('#lookNote'),'says what is missing')
 await close();await earn(milestone)
 assert(await page.isVisible('#unlocked'))
 await page.click('#unlocked')
 assert.equal(await option(i).getAttribute('aria-pressed'),'true')
 await page.click('#wardrobe :is(#looks,#patterns) button[aria-pressed=true]:visible')
 assert.deepEqual(await stats(),[0,milestone,300,milestone,color,true])
 if(i>=3)await shot(i)
 await close()
 console.log('Equipped',i,'at',milestone)
 if(i===2){
 await page.evaluate(()=>window.change(1))
 await earn(10);await open()
 assert.equal(await page.textContent('#worldCount'),'80')
 assert.equal((await stats())[4],color)
 await close()
 await page.evaluate(()=>window.change(0))
 assert.deepEqual(await stats(),[0,80,300,80,color,false])
 }
 }
 await page.reload()
 assert.equal((await stats())[4],0xfff6db,'Solar Crown after reload')
 assert.deepEqual(await stats(),[0,300,300,300,0xfff6db,false])
 assert.deepEqual(await page.evaluate(()=>window.checkWorld()),[300,300])
 // Two rings have moved. A save from before that still counts them.
 const old={'-236.70,10.13,39.30':'-236.00,10.13,40.00','110.20,37.13,-203.30':'111.00,37.13,-204.00'}
 assert.equal(await page.evaluate(old=>{const key='skybound-highland-outfits-v1',data=JSON.parse(localStorage.getItem(key));let n=0
 data.rings=data.rings.map(id=>old[id]?(n++,old[id]):id);localStorage.setItem(key,JSON.stringify(data));return n},old),2)
 await page.reload()
 assert.deepEqual(await stats(),[0,300,300,300,0xfff6db,false],'an older save keeps all 300 rings and Solar Crown')
 await draw();await shot('game')
 await page.keyboard.press('o')
 assert.equal(await page.getAttribute('#kitTab','aria-pressed'),'true','O opens Gear')
 await page.click('#lookTab')
 for(const [width,height] of [[390,844],[812,375],[360,640]]){
 await page.setViewportSize({width,height})
 await page.waitForTimeout(200);await shot(width)
 const fits=await page.evaluate(()=>{
 const dialog=document.querySelector('#wardrobe')
 return [dialog.scrollWidth-dialog.clientWidth,dialog.scrollHeight-dialog.clientHeight]
 })
 console.log(width,'overflow',fits)
 assert(fits.every(n=>n<=1))
 }
 await option(0).click()
 assert.equal((await stats())[4],0xff570d)
 await page.keyboard.press('Escape')
 assert(!await page.isVisible('#wardrobe'))
 assert.deepEqual(errors,[])
 console.log('Wardrobe and persistence OK')
}finally{await browser.close()}
