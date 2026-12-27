import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
import assert from 'node:assert/strict'
const browser=await launchBrowser()
try{
 const page=await browser.newPage({viewport:{width:880,height:520}})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.error(e.stack)})
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.nextFrame=f)
 await injectMain(page,'window.qa=('+harness.toString()+')()')
 await page.goto(baseURL)
 const run=(key,arg)=>page.evaluate(([key,arg])=>window.qa[key](arg),[key,arg])
 const click=async selector=>page.locator(selector).click({timeout:15000})
 const shot=async id=>{
 if(!process.env.SHOTS)return
 await run('paint')
 await page.screenshot({path:'test-artifacts/training-'+id+'.jpg',quality:90})
 }
 const card=async title=>{
 await page.locator('#lesson[open]').waitFor({timeout:2000})
 assert.equal(await page.textContent('#lessonName'),title)
 await click('#lesson button')
 await page.waitForTimeout(80)
 }
 const hidden=async()=>{
 for(const id of ['outfits','progress','levels','free','levelLoot','wardrobe','progressView'])assert(!await page.isVisible('#'+id),id)
 }
 async function watch(index,n){
 assert.equal(await run('tour'),index)
 for(let i=0;i<n;i++){
 await run('frames',i?22:11)
 await shot(index+'-'+i)
 }
 await run('frames',18)
 await shot(index+'-end')
 await run('frames',13)
 assert.equal(await run('tour'),-1)
 console.log('Finished tour',index)
 }
 await hidden()
 await shot('welcome')
 await card('Welcome to Skybound')
 for(const [id,title] of [[1,'Find your rhythm'],[2,'Jump from the edge'],[14,'Run the wall']]){
 await card(title)
 assert.deepEqual(await run('state'),[id,false,false])
 await page.keyboard.press('o')
 await page.keyboard.press('Escape')
 await hidden()
 assert(await page.isVisible('#resume'))
 // Settings open before training is done, and lead back to the pause menu.
 await click('#settings')
 assert(await page.isVisible('#settingsView'))
 await click('#back')
 assert(await page.isVisible('#resume'))
 await page.keyboard.press('Escape')
 if(id===2){
 await page.reload()
 assert.deepEqual(await run('state'),[2,false,false])
 }
 await run('finish')
 await hidden()
 await shot('finish-'+id)
 assert.equal(await page.textContent('#resume'),id===14?'Continue':'Next level')
 if(id===14){
 assert.deepEqual(await page.locator('#overlay button:visible').allTextContents(),['Continue'])
 await page.reload()
 assert.deepEqual(await page.locator('#overlay button:visible').allTextContents(),['Continue'])
 }
 await click('#resume')
 await run('frames',id===14?6:13)
 }
 await watch(0,4)
 await hidden()
 await card('Playground')
 await hidden()
 await card('Switch modes')
 assert.deepEqual(await run('state'),[0,false,true])
 await page.reload()
 assert.equal(await run('tour'),-1)
 assert(await page.isVisible('#outfits'))
 await click('#pause')
 await click('#progress')
 assert.match(await page.textContent('#progressView'),/0 \/ 28 wraps/)
 await click('#back')
 await click('#levels')
 await page.locator('#board .pinned').first().click()
 assert(await page.isEnabled('[data-level="3"]'))
 await click('[data-level="3"]')
 await run('frames',12)
 await run('finish')
 assert.match(await page.textContent('#levelLoot'),/Street Rebel.*4 Stripe wraps/s)
 await shot('rewards')
 await click('#free')
 await run('frames',12)
 assert(await page.isVisible('#outfits'),'gear button')
 const watched=[]
 for(const i of [1,2,0,2,1]){
 const fresh=i>0&&!watched.includes(i)
 const outfit=i===1?'Dune Scout':'Island Skipper'
 const world=i===1?'Saffron Rift':'Solara Isles'
 if(fresh){
 await run('earn')
 assert(!await page.isVisible('#unlocked'))
 await click('#outfits');await click('#lookTab')
 assert(!(await page.textContent('#looks')).includes(world),'no hint of a world before the first visit')
 await click('#closeLooks')
 await page.waitForFunction(()=>!window.qa.state()[1],null,{polling:30})
 }
 await run('travel',i)
 if(await run('tour')!==-1){
 watched.push(i)
 assert(!await page.isVisible('#unlocked'))
 await watch(i,5)
 assert.equal(await page.textContent('#reward b'),outfit)
 await click('#unlocked')
 assert.equal(await page.textContent('#lookName'),outfit)
 assert.equal(await page.textContent('#lookNote'),'Visit '+world)
 assert((await page.textContent('#looks')).includes(world))
 await click('#wardrobe :is(#looks,#patterns) button[aria-pressed=true]:visible')
 await click('#closeLooks')
 await page.waitForFunction(()=>!window.qa.state()[1],null,{polling:30})
 }else{
 await run('frames',9)
 assert(!await page.isVisible('#unlocked'))
 }
 assert.deepEqual(await run('state'),[0,false,true])
 }
 assert.deepEqual(watched,[1,2])
 assert.equal(await run('seen'),7)
 assert.deepEqual(errors,[])
 console.log('Onboarding, locks, reloads, all rewards, first and repeat portal arrivals passed')
}finally{await browser.close()}
function harness(){
 const render=renderer.render
 renderer.render=()=>{}
 return {
 state:()=>[session.mode,session.paused,journey.ready],
 tour(){
 if(tour.active&&tide.items.some(o=>o.piece&&o.root.visible))throw Error('Puzzle spoiler')
 if(!tour.active&&!session.mode&&!tide.items.some(o=>o.piece&&o.root.visible))throw Error('Missing puzzle pieces')
 return tour.active?region.worldIndex:-1
 },
 seen:()=>JSON.parse(localStorage.getItem('skybound-onboarding-v1')).seen,
 paint(){
 renderer.render=render
 frame(previous)
 renderer.render=()=>{}
 },
 frames(n){for(let i=0;i<n;i++)frame(previous+100)},
 finish(){
 race.elapsed=34
 for(let n=0;n<gateCount();n++){
 const p=gateAt()
 pos.set(p.x,p.y,p.z);player.ground=p;checkProgress()
 }
 for(let i=0;i<210&&!session.paused;i++)step(1/120)
 if(!race.won||!session.paused)throw Error('No win '+session.mode+' '+race.nextGate)
 },
 earn(){
 for(const r of rings){
 if(r.area.found+1<r.area.total)takeRing(r)
 if(race.score===200)break
 }
 if(!portal.cinematic)throw Error('No portal reveal')
 for(let j=0;j<950;j++)step(1/120)
 },
 travel(i){
 const counts=closet.counts
 portal.update(counts)
 portal.tick(.1,{x:100,y:0,z:100},false,counts)
 portal.tick(5,navigation.portalPad,true,counts)
 portal.tick(1,navigation.portalPad,true,counts)
 document.querySelector('[data-world="'+i+'"]').click()
 if(region.worldIndex!==i)throw Error('No travel')
 }
 }
}
