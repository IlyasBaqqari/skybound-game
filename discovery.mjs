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
 const run=(k,...params)=>page.evaluate(([key,args])=>window.qa[key](...args),[k,params])
 async function shot(n){
 if(!process.env.SHOTS)return
 await page.screenshot({path:'/tmp/sky-'+n+'.jpg',quality:90})
 }
 await page.goto('http://localhost:3000')
 await run('orders')
 for(const i of [2,1,0]){
 await run('landmarks',i)
 await shot('columns'+i)
 await page.click('#puzzleButton')
 assert(await page.locator('#puzzleTip').isVisible())
 assert.match(await page.textContent('#puzzleTip'),/Flow Charges/)
 await shot('hint'+i)
 await page.click('#closePuzzle')
 await page.waitForTimeout(100)
 await run('solve',i)
 await page.waitForSelector('#puzzle[open]')
 assert(!await page.locator('#puzzleTip').isVisible())
 if(i===2)await shot('before')
 await page.waitForTimeout(1480)
 await shot('prize'+i)
 if(i===2){
 for(const [width,height] of [[360,640],[740,360],[1200,830]]){
 await page.setViewportSize({width,height});await shot('prize'+width)
 }
 }
 await page.click('#puzzleDone')
 await page.waitForTimeout(100)
 await run('resumed')
 }
 await page.reload()
 await run('saved')
 assert.deepEqual(errors,[])
 console.log('Puzzle orders, beacons, landmarks, celebrations and reload passed')
}finally{await browser.close()}
function harness(){
 const ok=(v,m)=>{if(!v)throw Error(m)}
 return {
 orders(){
 for(const sequence of ['012','021','102','120','201','210']){
 for(const s of tide.stats)s.bits=0
 for(const [idx,id] of [...sequence].entries()){
 const p=tide.stats[id]
 p.bits=(1<<p.total)-1;abilities.stack=[];abilities.points=0
 ok(abilities.capacity===[1,1,2][idx],'slots '+sequence)
 abilities.gain(12);hud()
 ok(!$('points').hidden,'flow '+sequence)
 if(idx===0)ok(abilities.armed===p.kind&&$('pick').hidden,'auto '+sequence)
 else{
 ok(!$('pick').hidden,'choices')
 for(const a of tide.stats)ok($(a.kind+'Choice').hidden===!tide.has(a.kind),'choice '+a.kind)
 choose(p.kind)
 ok(abilities.armed===p.kind,'selected')
 }
 }
 }
 tide.reset();abilities.stack=[];abilities.points=0
 console.log('All six unlock orders passed')
 },
 landmarks(i){
 selectedWorld=i;build(0)
 const list=tide.items.filter(o=>o.piece&&o.root.visible)
 ok(list.length===tide.stats[i].total,'piece count')
 for(const o of list){
 const v=o.root.position
 ok(o.beam.isMesh&&o.beam.geometry.type==='CylinderGeometry'&&!o.beam.material.fog,'world beacon')
 const p=platforms.find(p=>p.y>v.y-1.35&&p.y<v.y+1.6&&inside(p,v))
 ok(height(v.x,v.z)<=v.y-1.3&&!p,'blocked piece '+i+' '+o.i+' '+JSON.stringify([v,p?.kind,p?.y]))
 }
 console.log('World',i,'pieces',list.length,'bolts',bolts.length)
 tide.reveal()
 const v=list[0].root.position
 ground=null;camY=apex=v.y+9;pos.set(v.x,camY,v.z+53);yaw=0;pitch=.07
 frame(previous)
 },
 solve(i){
 for(const o of tide.items.filter(o=>o.piece&&o.root.visible)){
 ok($('puzzleHint').textContent===tide.stats[i].sites[o.i].hint,'clue '+o.i)
 pos.copy(o.root.position);pos.y-=1.5
 tide.step(.01,pos,false,false,true,startSurf)
 ok(!o.root.visible,'piece '+o.i)
 }
 ok(paused&&$('puzzle').open&&$('puzzle').classList.contains('celebrate'),'puzzle reveal')
 const slots=[2,1,1][i]
 ok(abilities.capacity===slots&&$('puzzlePrize').textContent.includes(slots+' power slot'),'prize')
 },
 resumed(){ok(!paused,'resume')},
 saved(){ok(abilities.capacity===2&&!$('puzzle').open,'saved')}
 }
}
