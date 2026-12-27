import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
import assert from 'node:assert/strict'
const browser=await launchBrowser()
try{
 const page=await browser.newPage({viewport:{width:1200,height:830}})
 await page.addInitScript(existingPlayer)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='log')console.log(m.text());if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,340))}})
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.nextFrame=f)
 await injectMain(page,'window.qa=('+harness.toString()+')()')
 await page.goto(baseURL)
 const qa=(m,a)=>page.evaluate(([method,arg])=>window.qa[method](arg),[m,a])
 const shot=async name=>{if(process.env.SHOTS)await page.screenshot({path:'test-artifacts/course-'+name+'.jpg',quality:85})}
 await qa('enter',1)
 assert.equal(await page.locator('#lesson[open] img').count(),1)
 assert.match(await page.locator('#lesson').innerText(),/WASD/)
 const portrait=async()=>assert.ok(await page.locator('#lesson').evaluate(el=>{
 const pic=el.querySelector('img').getBoundingClientRect()
 const article=el.querySelector('article').getBoundingClientRect()
 const rect=el.getBoundingClientRect()
 return pic.bottom<=article.top+1&&rect.height>rect.width&&rect.height<=innerHeight&&el.scrollHeight<=el.clientHeight+1&&el.scrollWidth===el.clientWidth
 }), 'stacked card fits '+JSON.stringify(page.viewportSize()))
 await portrait()
 assert.ok(await page.locator('#lesson img').evaluate(async pic=>{await pic.decode();return pic.getBoundingClientRect().width>400&&pic.getBoundingClientRect().height>145}))
 await shot('desktop')
 const dismiss=async()=>{
 await page.locator('#lesson button').evaluate(b=>b.click())
 await page.waitForTimeout(120)
 }
 await dismiss()
 assert.deepEqual(await qa('status'),[false,0,false])
 await qa('pause')
 await page.locator('#review').evaluate(b=>b.click())
 await dismiss()
 assert.deepEqual(await qa('status'),[true,0,false])
 await qa('enter',1)
 assert.deepEqual(await qa('status'),[false,0,false])
 await shot(1)
 await qa('gate')
 if(process.env.SHOTS){
 for(const i of [2,3,14,19,23,26]){
 await qa('preview',i)
 await shot(i)
 }
 }
 const cdp=await page.context().newCDPSession(page)
 await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:true,maxTouchPoints:5})
 for(const [width,height,id] of [[360,740,14],[740,360,16]]){
 await page.setViewportSize({width,height})
 await qa('enter',id)
 const dialog=page.locator('#lesson')
 assert.match(await dialog.innerText(),/sprint|Tap |ramp/i)
 assert.ok(await dialog.evaluate(e=>e.scrollWidth===e.clientWidth&&e.getBoundingClientRect().height<=innerHeight))
 await portrait()
 await shot(width)
 await dismiss()
 }
 for(const [width,height] of [[844,390],[640,320],[1280,480],[1024,650]]){
 await page.setViewportSize({width,height})
 const issues=await qa('layouts')
 assert.deepEqual(issues,[],width+'x'+height)
 }
 console.log('Campaign unlocks, first visit, timer pause, review and touch guides passed')
 assert.deepEqual(errors,[])
}finally{await browser.close()}
function harness(){
 function check(v,label){if(!v)throw Error(label)}
 return {
 enter(id){
 changeMode(id);transition.wipe=.47;frame(previous);transition.wipe=.949;step(1/120);frame(previous)
 },
 layouts(){
 const issues=[]
 for(let id=1;id<=28;id++)if(hasLesson(id)){
 teach(id,names[id-1],()=>{})
 const el=$('lesson'),pic=el.querySelector('img').getBoundingClientRect(),a=el.querySelector('article').getBoundingClientRect()
 if(pic.bottom>a.top+1||el.scrollHeight>el.clientHeight+1||el.clientWidth>el.clientHeight)issues.push([id,el.clientWidth,el.clientHeight,el.scrollHeight])
 el.close()
 }
 return issues
 },
 pause(){menu()},
 status(){return [session.paused,race.elapsed,newLesson(session.mode)]},
 preview(i){
 build(i);frame(previous)
 },
 gate(){
 const groups=[[1,2,14,3],[27,28,15,4,11,5],[6,10,17,18],[7,9,19,12],[20,21,16,8]],trials=[22,23,24,25,13]
 for(const [i,group] of groups.entries()){
 for(const id of group){
 check(canEnter(id)&&!canEnter(trials[i])&&!canEnter(26),'premature unlock at '+id)
 finish(id,45)
 }
 check(canEnter(trials[i]),'missing trial '+i)
 }
 for(const id of trials){
 check(!canEnter(26),'early grandmaster')
 finish(id,45)
 }
 check(canEnter(26),'missing final')
 }
 }
}
