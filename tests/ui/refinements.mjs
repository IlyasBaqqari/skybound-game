import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
import assert from 'node:assert/strict'
const browser=await launchBrowser()
try{
 const page=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:1200,height:830}})
 await page.addInitScript(existingPlayer)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='log')console.log(m.text());if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,340))}})
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.nextFrame=f)
 await injectMain(page,'window.qa=('+harness.toString()+')()')
 await page.goto(baseURL)
 const run=(m,arg)=>page.evaluate(([m,arg])=>window.qa[m](arg),[m,arg])
 await run('settings')
 for(const [width,height] of [[1200,830],[360,740],[320,568],[740,360],[844,390]]){
 await page.setViewportSize({width,height})
 for(const k of [0,1,2,3])await run('storage',k)
 await run('layout',false)
 if(process.env.SHOTS)await page.screenshot({path:'test-artifacts/slots-'+width+'.jpg'})
 await run('menuCheck',true)
 if(process.env.SHOTS)await page.screenshot({path:'test-artifacts/pause-'+width+'.jpg'})
 await run('menuCheck',false)
 }
 await run('water')
 await run('bounds',25)
 for(const [width,height] of [[320,568],[375,680],[540,780],[650,400],[668,390],[768,1024],[844,390],[1024,768]]){
 await page.setViewportSize({width,height})
 await run('layout',true)
 if(process.env.SHOTS)await page.screenshot({path:'test-artifacts/levelhud-'+width+'.jpg'})
 }
 for(const id of [27,28,11,4,5,18,23,24,25,13,26])await run('bounds',id)
 assert.deepEqual(errors,[])
 console.log('Auto-run, storage, spray and level bounds passed')
}finally{await browser.close()}
function harness(){
 const check=(b,m)=>{if(!b)throw Error(m)}
 const tick=n=>{while(n--)step(1/120)}
 return {
 layout(level){
 if(level){abilities.stack=['jump','surf'];hud()}
 const rect=id=>$(id).getBoundingClientRect()
 const order=(level?['clock','outfits','score','pause']:['puzzleButton','outfits','score','pause']).filter(id=>rect(id).width)
 order.forEach((id,i)=>check(rect(id).left>=(i?rect(order[i-1]).right:0)&&rect(id).right<=innerWidth,'header '+id+' '+innerWidth))
 check(rect('map').top>rect('pause').bottom,'header overlaps the map '+innerWidth)
 if(level){
 // The power display and the checkpoint tracker each get their own space.
 const a=rect('meter'),b=rect('route')
 check(a.bottom<=b.top||b.bottom<=a.top||a.right<=b.left||b.right<=a.left,'level tracker '+innerWidth)
 }
 check(rect('outfits').height===rect('outfits').width,'square')
 // Powers grow into their slots, so measure them once they're there.
 for(const orb of document.querySelectorAll('#stack .orb'))for(const motion of orb.getAnimations())motion.finish()
 for(const icon of document.querySelectorAll('#stack .orb:not(.going) svg,#jump svg,#activate svg')){
 const width=icon.getBoundingClientRect().width
 const parent=icon.parentElement.getBoundingClientRect().width
 check(width>.46*parent&&width<.87*parent,'svg '+width+'/'+parent+' '+innerWidth)
 }
 },
 menuCheck(open){
 if(open){
 $('pause').click();check(session.paused&&$('modes').offsetWidth>0,'modes shown')
 }else{
 $('levels').click();check(!$('modes').offsetWidth&&$('choices').childElementCount,'level menu')
 $('back').click();check(session.paused&&$('modes').offsetWidth>0,'back to pause')
 $('resume').click();check(!session.paused&&$('modes').offsetWidth===0,'resumed')
 }
 },
 settings(){
 menu()
 check(!$('autorun').hidden&&!controls.autoRun,'default off')
 $('autorun').click();resume();const z=pos.z;tick(25)
 check(pos.z<z-.5&&controls.autoRun,'moving')
 keys.add('KeyS');tick(80)
 check(Math.hypot(player.vx,player.vz)<.2,'brake')
 menu();$('autorun').click();resume()
 check(!controls.autoRun,'off')
 },
 storage(n){
 abilities.has=k=>['jump','dash','surf'].indexOf(k)<n
 abilities.points=n===3?9:0
 abilities.sliceCount=()=>n===3?450:0
 abilities.stack=n===3?['jump','surf','dash']:n>1?['dash']:[]
 hud()
 const visible=document.querySelectorAll('#stack i:not([hidden])').length
 check(n?visible===[0,1,1,3][n]:$('ready').hidden,'slots '+n)
 if(n===3){
 const top=$('stack').firstElementChild
 check(!$('stack').textContent.trim()&&top.dataset.power==='jump'&&top.querySelector('svg'),'icon only')
 const tint=el=>getComputedStyle(el).getPropertyValue('--tint')
 check(tint(top)==='#3dbaff'&&tint(top.nextElementSibling)==='#ffda1f','orbs in their own colours')
 check(top.offsetWidth>top.nextElementSibling.offsetWidth,'the next one is larger')
 // The charge fills the case behind the orbs, so it can't cover them.
 const rect=id=>$(id).getBoundingClientRect()
 const fill=()=>$('charge').firstChild.style.transform
 abilities.charge=0;hud();const empty=fill()
 abilities.charge=.45;hud()
 check(fill()!==empty&&getComputedStyle($('charge')).zIndex==='-1','charge behind the orbs')
 check(rect('charge').width===rect('ready').width,'charge fills the case')
 abilities.charge=null;hud()
 }
 },
 water(){
 const pool=scene.children.find(q=>q.geometry?.attributes.spot?.count===520).geometry
 let count=0
 for(const height of [2,90]){
 spawn();pos.set(-220,5,12);splash(height);tick(2)
 check(pool.instanceCount>count,'impact size')
 count=pool.instanceCount
 }
 tick(340);keys.add('KeyW');tick(40)
 check(player.swimming&&pool.instanceCount>0,'swim wake')
 spray.clear();spray.step(.01,pos,5,true,false,0,4)
 check(pool.instanceCount>0&&pool.instanceCount<40,'shallow splash '+pool.instanceCount)
 },
 bounds(id){
 build(id)
 const range=Math.max(...route.map(p=>Math.max(Math.abs(p.x),Math.abs(p.z))))
 console.log(id,'extent',Math.round(range),'dash',route.filter(p=>p.required==='dash'||p.sequence?.includes('dash')).length)
 check(range<390,'off map '+id)
 }
 }
}
