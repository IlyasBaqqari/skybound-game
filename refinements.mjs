import {existingPlayer} from './existing-player.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:1200,height:830}})
 await page.addInitScript(existingPlayer)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='log')console.log(m.text());if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,340))}})
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.nextFrame=f)
 await page.route('**/main.js*',async route=>{
 const res=await route.fetch()
 await route.fulfill({response:res,body:await res.text()+'\nwindow.qa=('+harness.toString()+')()'})
 })
 await page.goto('http://localhost:3000')
 const run=(m,arg)=>page.evaluate(([m,arg])=>window.qa[m](arg),[m,arg])
 await run('settings')
 for(const [width,height] of [[1200,830],[360,740],[320,568],[740,360],[844,390]]){
 await page.setViewportSize({width,height})
 for(const k of [0,1,2,3])await run('storage',k)
 await run('layout',false)
 if(process.env.SHOTS)await page.screenshot({path:'/tmp/slots-'+width+'.jpg'})
 await run('menuCheck',true)
 if(process.env.SHOTS)await page.screenshot({path:'/tmp/pause-'+width+'.jpg'})
 await run('menuCheck',false)
 }
 await run('water')
 await run('bounds',25)
 for(const [width,height] of [[320,568],[375,680],[540,780],[650,400],[668,390],[768,1024],[844,390],[1024,768]]){
 await page.setViewportSize({width,height})
 await run('layout',true)
 if(process.env.SHOTS)await page.screenshot({path:'/tmp/levelhud-'+width+'.jpg'})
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
 const first=level?'clock':'brand'
 check(rect(first).left>=0&&rect(first).right<=rect('outfits').left&&rect('pause').right<=innerWidth,'header '+innerWidth)
 for(const id of ['map','puzzleButton']){
 if(rect(id).width)check(rect(id).top>rect('pause').bottom,'header overlaps '+id+' '+innerWidth)
 }
 if(level&&innerWidth<=innerHeight)check(rect('meter').bottom<rect('route').top,'level tracker')
 check(rect('outfits').height===rect('outfits').width,'square')
 for(const icon of document.querySelectorAll('#stack svg,#jump svg,#activate svg')){
 const width=icon.getBoundingClientRect().width
 const parent=icon.parentElement.getBoundingClientRect().width
 check(width>.46*parent&&width<.87*parent,'svg '+width+'/'+parent+' '+innerWidth)
 }
 },
 menuCheck(open){
 if(open){
 $('pause').click();check(paused&&$('modes').offsetWidth>0,'modes shown')
 }else{
 $('levels').click();check($('modes').hidden&&$('choices').childElementCount,'level menu')
 $('resume').click();check(paused&&!$('modes').hidden,'back to pause')
 $('resume').click();check(!paused&&$('modes').offsetWidth===0,'resumed')
 }
 },
 settings(){
 menu()
 check(!$('autorun').hidden&&!autoRun,'default off')
 $('autorun').click();resume();const z=pos.z;tick(25)
 check(pos.z<z-.5&&autoRun,'moving')
 keys.add('KeyS');tick(80)
 check(Math.hypot(vx,vz)<.2,'brake')
 menu();$('autorun').click();resume()
 check(!autoRun,'off')
 },
 storage(n){
 abilities.has=k=>['jump','dash','surf'].indexOf(k)<n
 abilities.points=n===3?12:0
 abilities.sliceCount=()=>n===3?450:0
 abilities.stack=n===3?['jump','surf','dash']:n>1?['dash']:[]
 hud()
 const visible=document.querySelectorAll('#stack i:not([hidden])').length
 check(n?visible===[0,1,1,3][n]:$('ready').hidden,'slots '+n)
 if(n===3){
 const top=$('stack').firstElementChild
 check(!$('ready').textContent.trim()&&top.dataset.power==='dash'&&top.querySelector('svg'),'icon only')
 check(getComputedStyle(top).backgroundColor==='rgb(184, 117, 255)','filled next icon')
 check(getComputedStyle(top.nextElementSibling).color==='rgb(255, 218, 31)','queued icon')
 const rect=id=>$(id).getBoundingClientRect()
 check(rect('pick').bottom<=rect('ready').top,'selection overlap '+innerWidth)
 check(rect('pick').left>=0&&rect('pick').right<=innerWidth,'selection bounds')
 abilities.charge=.45;hud()
 check(rect('charge').bottom<=rect('stack').top,'charge overlap')
 abilities.charge=null;hud()
 }
 },
 water(){
 const droplets=scene.children.find(q=>q.isInstancedMesh&&q.instanceMatrix.count===164)
 let count=0
 for(const height of [2,90]){
 spawn();pos.set(-220,5,12);splash(height);tick(2)
 check(droplets.count>count,'impact size')
 count=droplets.count
 }
 tick(340);keys.add('KeyW');tick(40)
 check(swimming&&droplets.count>0,'swim wake')
 spray.clear();spray.step(.01,pos,5,true,false,0,4)
 check(droplets.count>0&&droplets.count<10,'shallow splash')
 },
 bounds(id){
 build(id)
 const range=Math.max(...route.map(p=>Math.max(Math.abs(p.x),Math.abs(p.z))))
 console.log(id,'extent',Math.round(range),'dash',route.filter(p=>p.required==='dash'||p.sequence?.includes('dash')).length)
 check(range<390,'off map '+id)
 }
 }
}
