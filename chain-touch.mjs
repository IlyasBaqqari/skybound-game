import {existingPlayer} from './existing-player.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:740,height:360}})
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
 const qa=(key,arg)=>page.evaluate(([m,a])=>window.qa[m](a),[key,arg])
 await qa('retry')
 const cdp=await page.context().newCDPSession(page)
 for(const [index,power] of ['jump','dash','dash'].entries()){
 const btn=page.locator('#activate')
 assert.ok(await btn.isVisible())
 assert.equal(await btn.getAttribute('aria-label'),power==='jump'?'Super Jump':'Super Dash')
 const b=await btn.boundingBox(),x=b.x+b.width/2,y=b.y+b.height/2
 assert.ok(x>0&&x<740&&y>0&&y<360)
 await cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
 await qa('hold',power)
 await cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
 await qa('fly',index)
 }
 assert.deepEqual(errors,[])
 console.log('All trial stacks and retries passed. Grandmaster triple landed using the touch button.')
}finally{await browser.close()}
function harness(){
 const tick=n=>{for(let i=0;i<n;i++)step(1/120)}
 const ok=(v,m)=>{if(!v)throw Error(mode+' '+m+' '+JSON.stringify({pos,nextGate,stack:abilities.stack,hover:!!hover,wipe,vy}))}
 let target
 function bank(t){
 for(const p of route.filter(p=>p.relay===t)){
 pos.set(p.x,p.y,p.z)
 ground=null;apex=p.y;finishLanding(p)
 }
 hud()
 ok(t.sequence.join()===abilities.stack.slice().reverse().join(),'stack order')
 ok(abilities.trialSlots===Array.from($('stack').children).filter(el=>!el.hidden).length,'visible slots')
 }
 return {
 retry(){
 for(const [id,n] of [[24,1],[25,2],[13,2],[26,3]]){
 build(id)
 const goals=route.filter(p=>p.sequence)
 ok(goals.length+route.filter(p=>p.relayLaunch).length===n,'number of chains')
 for(const g of goals){
 target=g
 ok(g.order>route.length*.5,'late section')
 checkpoint=route.slice(0,g.order-1).findLast(p=>p.kind==='check')
 spawn()
 bank(g)
 requestRespawn();tick(120)
 ok(!wipe&&ground===checkpoint&&!abilities.armed,'checkpoint retry')
 bank(g)
 }
 if(id===13){
 checkpoint=route.find(p=>p.relayLaunch)
 spawn();tick(2)
 ok(abilities.armed==='dash','dash after water retry')
 }
 }
 const p=ground
 yaw=p.heading;pos.x-=4*Math.sin(yaw);pos.z-=4*Math.cos(yaw);hud()
 },
 hold(power){
 tick(power==='jump'?155:95)
 ok(hover&&abilities.fraction===1,'charging')
 },
 fly(index){
 ok(!hover&&abilities.stack.length===2-index,'release')
 tick([116,110,179][index]);hud()
 if(index===2)ok(!wipe&&ground===target&&nextGate===target.order+4,'land')
 }
 }
}
