import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
import assert from 'node:assert/strict'
const browser=await launchBrowser()
try{
 const page=await browser.newPage({viewport:{width:1150,height:750}})
 await page.addInitScript(existingPlayer,{gear:true})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,140))})
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.frame=f)
 await injectMain(page,`
 window.complete=(name,partial=false)=>{
 const set=rings.filter(r=>r.area?.name===name)
 for(const r of set.slice(0,partial?-1:set.length))takeRing(r)
 while(portal.cinematic)step(1/120)
 }
 window.change=level=>build(level)
 window.places=()=>[...new Set(rings.map(r=>r.area.name))]
 window.applied=()=>{
 const wing=suit.children[0].material,dome=gear.dome.children[0].material
 return [wing.map?.uuid||null,canopy.children.at(-1).material===wing&&(!wing.map||dome===wing),paint.shell.color.getHex()]
 }
 window.air=state=>{
 pos.set(0,223,-57);player.camY=pos.y;player.ground=null
 player.flight=state;player.deploy=3;suit.visible=true;canopy.visible=state==='land';fly(.001,0,0);if(player.crash||!player.flight)throw Error("flight preview interrupted")
 frame(previous)
 }
 window.clearGear=()=>{clearFlight();spawn()}
 window.progress=()=>[race.score,areas[2].found,areas[2].total]
 `)
 const shot=async n=>{if(process.env.SHOTS)await page.screenshot({path:'test-artifacts/gear-'+n+'.png'})}
 const patterns=page.locator('#patterns button')
 const applied=()=>page.evaluate(()=>window.applied())
 const open=async()=>{await page.click('#outfits');await page.click('#gearTab')}
 const close=async()=>{await page.click('#closeLooks');await page.waitForFunction(()=>!document.querySelector('#wardrobe').open,null,{polling:25})}
 await page.goto(baseURL)
 await page.evaluate(()=>{window.complete('Pine Ridge',true);window.clearGear()})
 await open()
 assert.equal(await patterns.count(),16)
 await patterns.nth(3).click()
 assert(await page.textContent('#lookNote'),'says what is missing')
 assert.match(await page.textContent('#lookNote'),/1 more Pine Ridge ring/)
 await close()
 await page.evaluate(()=>window.complete('Pine Ridge'))
 assert.match(await page.textContent('#reward'),/Pine Ridge/)
 await page.click('#unlocked')
 assert.equal(await patterns.nth(3).getAttribute('aria-pressed'),'true')
 // The wrap comes on its roll first, then the icons try it on the gear.
 const models=page.locator('#gearViews button')
 assert.equal(await models.count(),3)
 assert.equal(await models.first().getAttribute('data-model'),'roll')
 for(const id of ['wingsuit','glider']){await page.click('#gearViews [data-model='+id+']');await shot(id)}
 await page.click('#wardrobe :is(#looks,#patterns) button[aria-pressed=true]:visible')
 const [texture,both]=await applied()
 assert(texture&&both)
 await close()
 await page.reload()
 await page.evaluate(()=>window.change(11))
 const [restored,paired]=await applied()
 assert(restored&&paired)
 assert.deepEqual(await page.evaluate(()=>window.progress()),[0,11,11])
 await page.evaluate(()=>window.air('glide'))
 await shot('air')
 await page.evaluate(()=>window.air('land'))
 await shot('chute')
 await open()
 assert(await patterns.nth(3).getAttribute('data-worn')!==null)
 await patterns.nth(0).click()
 assert.equal((await applied())[0],null)
 await close()
 await page.evaluate(()=>{window.change(0);for(const name of ['Basecamp','Trails'])window.complete(name)})
 await open()
 await patterns.last().click()
 const gold=(await applied())[0]
 assert(gold&&gold!==restored)
 await page.click('#lookTab')
 await page.locator('#looks button').nth(1).click()
 assert.deepEqual(await applied(),[gold,true,0x00baa7])
 await page.click('#gearTab')
 for(const [width,height] of [[390,844],[812,375],[360,640]]){
 await page.setViewportSize({width,height})
 await page.waitForTimeout(200);await shot(width)
 const fits=await page.evaluate(()=>{
 const d=document.querySelector('#wardrobe')
 return [d.scrollWidth-d.clientWidth,d.scrollHeight-d.clientHeight]
 })
 assert(fits.every(n=>n<=1),JSON.stringify(fits))
 assert(await patterns.last().evaluate(row=>{
 const view=row.parentElement.getBoundingClientRect(),box=row.getBoundingClientRect()
 return box.top>=view.top-1&&box.bottom<=view.bottom+1
 }),'equipped set visible after resize')
 }
 await close()
 await page.evaluate(()=>window.change(0))
 assert.equal((await applied())[0],gold)
 // A save created before flight gear existed still grants all earned prints.
 await page.evaluate(()=>{
 const data=JSON.parse(localStorage.getItem('skybound-highland-outfits-v1'))
 delete data.gear
 localStorage.setItem('skybound-highland-outfits-v1',JSON.stringify(data))
 })
 await page.reload();await open()
 assert.equal((await applied())[0],null)
 await patterns.last().click()
 assert(!await page.textContent('#lookNote'))
 await close()
 await page.evaluate(()=>{for(const name of window.places())window.complete(name)})
 assert.deepEqual(await page.evaluate(()=>window.progress()),[300,11,11])
 await open()
 const designs=await page.evaluate(()=>[...document.querySelectorAll('#patterns canvas')].map(canvas=>canvas.toDataURL()))
 assert.equal(new Set(designs).size,16)
 assert.equal(await page.locator('#patterns button:not([data-worn]) .lock svg').count(),0)
 // Escape during a crate's reveal shows the instructions. The game stays paused behind them.
 const finder=await browser.newPage({viewport:{width:900,height:600}})
 await finder.addInitScript(existingPlayer)
 await injectMain(finder,`window.openCrate=()=>{pos.copy(mountain.mountainPath.at(-1));finds.step(pos,true)};window.isPaused=()=>session.paused`)
 await finder.goto(baseURL)
 // Browsers only let a page keep a dialog open once the player has done something.
 await finder.keyboard.press('KeyW');await finder.evaluate(()=>window.openCrate())
 // Hold the reveal still, so a slow machine can't finish it before Escape.
 await finder.evaluate(()=>{window.frames=window.requestAnimationFrame;window.requestAnimationFrame=()=>0})
 assert.equal(await finder.locator('#guideCard.revealing[open]').count(),1,'reveal starts')
 await finder.keyboard.press('Escape')
 assert.equal(await finder.locator('#guideCard.revealing').count(),0,'Escape skips the reveal')
 assert.deepEqual(await finder.evaluate(()=>[document.querySelector('#guideCard').open,window.isPaused()]),[true,true],'paused behind the card')
 await finder.evaluate(()=>{window.requestAnimationFrame=window.frames})
 await finder.click('#guideCard button')
 // Closing the card resumes.
 await finder.waitForFunction(()=>!window.isPaused(),null,{timeout:10000})
 await finder.close()
 assert.deepEqual(errors,[])
 console.log('Flight gear pairing, locks, saves, level carryover, Trails, mobile OK')
}finally{await browser.close()}
