import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import {existingPlayer} from './existing-player.mjs'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1200,height:820}})
 await page.addInitScript(existingPlayer)
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.tick=f)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 await page.route('**/main.js*',async r=>{
 const response=await r.fetch()
 await r.fulfill({response,body:await response.text()+'\nwindow.qa=('+harness.toString()+')()'})
 })
 await page.goto('http://localhost:3000')
 const run=(key,...args)=>page.evaluate(([k,a])=>window.qa[k](...a),[key,args])
 const click=id=>page.locator('#'+id).click({timeout:6000})
 const close=async id=>{await click(id);await page.waitForFunction(()=>!window.qa.paused(),null,{polling:20})}
 const shot=async id=>{if(process.env.SHOTS)await page.screenshot({path:'/tmp/milestone-'+id+'.jpg',quality:90})}
 async function inspect(label,sizes){
 await click('score')
 assert(await run('paused'))
 assert.equal(await page.getAttribute('#rewardTrack','data-current'),await page.textContent('#count'))
 for(const [width,height] of sizes){
 await page.setViewportSize({width,height})
 await page.waitForTimeout(140)
 await shot(label+width)
 const info=await page.evaluate(()=>{
 const d=document.querySelector('#milestones'),t=document.querySelector('#trackWindow').getBoundingClientRect()
 const n=document.querySelector('#rewardTrack .upcoming')||document.querySelector('#rewardTrack li:last-child')
 const rail=document.getElementById('rewardTrack')
 const mark=getComputedStyle(rail,'::after'),box=rail.getBoundingClientRect()
 const vertical=innerWidth<=innerHeight
 const axis=vertical?parseFloat(mark.top):parseFloat(mark.left)
 const ratio=Number(rail.dataset.current)/(document.body.classList.contains('isles')?500:300)
 if(Math.abs(axis-ratio*(vertical?box.height:box.width))>1)throw Error('Incorrect progress position')
 if(vertical&&(axis+box.top<t.top||axis+box.top>t.bottom))throw Error('Marker offscreen')
 const a=n.getBoundingClientRect(),m=n.querySelector('.medallion').getBoundingClientRect()
 return [d.scrollHeight-d.clientHeight,Math.round(a.left-t.left),Math.round(a.right-t.right),Math.round(m.top-t.top),Math.round(m.bottom-t.bottom)]
 })
 console.log(label,width,info)
 assert(info[0]<=1&&info[1]>=-7&&info[2]<=7&&info[3]>=-1&&info[4]<=1)
 }
 await close('closeRewards')
 }
 const small=[[320,568],[568,320],[740,360],[390,844],[1200,820]]
 await inspect('park',small)
 await click('outfits')
 await page.locator('#looks button').nth(1).click()
 assert.equal(await page.locator('#looks [data-locked]').count(),4)
 assert(await page.isDisabled('#equip'))
 await shot('grey')
 await close('closeLooks')
 await run('earn',184)
 await inspect('portal',[[390,844],[1200,820]])
 await run('earn',200)
 await run('build',1)
 await run('earn',76)
 await inspect('rift',[[1200,820]])
 await run('earn',200)
 await run('build',2)
 assert.equal(await run('slots',0),0)
 if(process.env.SHOTS){await run('slice');await shot('slice')}
 await run('earn',449)
 assert.equal(await run('slots',3),2)
 await inspect('slot',small)
 await run('earn',450)
 assert(await page.isVisible('.slotPrize'))
 assert.equal(await run('slots',3),3)
 await shot('notification')
 await click('unlocked')
 assert.equal(await page.textContent('.upcoming b'),'500')
 await close('closeRewards')
 for(const n of [0,1,2,3])assert.equal(await run('slots',n),[1,2,2,3][n])
 await inspect('last',small)
 await run('picker')
 await shot('picker')
 await page.reload()
 assert.equal(await run('slots',0),1)
 await run('build',2)
 await run('earn',500)
 await inspect('complete',[[390,844],[1200,820]])
 assert.deepEqual(errors,[])
 console.log('Milestones, equipment, bonus slot, orientations and saved slices passed')
}finally{await browser.close()}
function harness(){
 return {
 paused:()=>paused,
 earn(total){
 for(const r of rings){
 if(score>=total)break
 takeRing(r)
 }
 if(portal.cinematic)portal.tick(5,pos,false,closet.counts)
 if(score!==total)throw Error('collection '+score)
 },
 build(i){selectedWorld=i;build(0)},
 slots(n){
 tide.stats.forEach((p,i)=>p.bits=i<n?(1<<p.total)-1:0)
 hud()
 return abilities.capacity
 },
 picker(){
 abilities.points=12;abilities.store('dash');abilities.store('surf');abilities.store('jump');hud()
 if($('pick').hidden)throw Error('no choices')
 },
 slice(){
 const r=rings[0]
 camera.position.copy(r.position).add(new T.Vector3(1.35,.85,2.4))
 camera.lookAt(r.position)
 sky.position.copy(camera.position)
 renderer.render(scene,camera)
 }
 }
}
