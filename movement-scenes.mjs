import {existingPlayer} from './existing-player.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1080,height:685},hasTouch:true})
 await page.addInitScript(existingPlayer)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,240));console.log(m.text().slice(0,270))}})
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.frame=f)
 await page.route('**/main.js*',async route=>{
 const response=await route.fetch()
 await route.fulfill({response,body:await response.text()+`
 abilities.sliceCount=()=>450
 window.test={
 tick(n){for(let i=0;i<n;i++)step(1/120)},
 render(){resize();speedEffects(0,.9);frame(previous);return this.state()},
 pose(x,y,z,a,b){
 if(!rift){selectedWorld=true;build(0)}
 pos.set(x,y,z);ground=null;camY=y;yaw=a;pitch=b;descent.step(.01,pos,false,toast)
 frame(previous)
 },
 load(kind){spawn();abilities.stack.length=0;for(const power of ['jump','dash',kind])abilities.store(power);abilities.points=12;hud()},
 state(){
 const screen=p=>p.clone().add(new T.Vector3(0,1,0)).project(camera).toArray()
 return {framing:screen(pos),ghost:guide.visible&&screen(guide.position),hover:!!hover,stack:abilities.stack,hasDash:!!dash,jump:boostJump,ground:!!ground,charge:abilities.charge,vy,touchSprint,flight}},
 flight(){spawn();pos.y=camY=78;ground=null;grace=0;frame(previous)}
 }`})
 })
 await page.addInitScript(()=>{
 localStorage.setItem('skybound-highland-jigsaw-v1','255')
 localStorage.setItem('skybound-rift-jigsaw-v1','255')
 localStorage.setItem('skybound-solara-jigsaw-v1','4095')
 })
 await page.goto('http://localhost:3000')
 const run=(method,...args)=>page.evaluate(([method,args])=>window.test[method](...args),[method,args])
 const shot=async n=>{
 await page.waitForTimeout(175)
 await page.screenshot({path:'/tmp/sky-'+n+'.jpg',quality:90})
 }
 for(const kind of ['dash','jump']){
 await run('load',kind)
 await page.keyboard.down('Shift')
 await run('tick',15);await run('render')
 assert.equal((await run('state')).hover,true)
 assert(await page.locator('#charge').isVisible())
 await run('tick',59);await run('render')
 await shot('early-'+kind)
 await run('tick',292)
 for(const viewport of [{width:1080,height:685},{width:390,height:810}]){
 await page.setViewportSize(viewport)
 // Read the projection in the rendered frame, before a delayed browser
 // resize event can reset the test camera while animation is frozen.
 const {framing,ghost}=await run('render')
 await shot((viewport.width<400?'small-':'')+kind)
 console.log(kind,viewport.width,framing,ghost)
 if(kind==='jump')assert(Math.abs(framing[0])<.001&&!ghost,'centred jump')
 else{
 assert(ghost&&ghost[0]-framing[0]>.46,'clear sightline to the ghost')
 assert(Math.abs(ghost[0])<.8&&Math.abs(ghost[1])<.73,'ghost inside frame')
 }
 }
 await page.setViewportSize({width:1080,height:685})
 await page.keyboard.up('Shift')
 }
 await page.setViewportSize({width:390,height:810})
 await run('load','dash');await run('render')
 await page.tap('#sprint')
 assert((await run('state')).touchSprint)
 await shot('mobile')
 for(let i=0;i<4;i++){
 await page.tap('#jump');await run('tick',8)
 const state=await run('state')
 assert(!state.hasDash&&!state.hover&&!state.ground&&state.stack.length===3,'touch taps keep powers')
 }
 const touch=await page.context().newCDPSession(page)
 const button=await page.locator('#activate').boundingBox()
 const point={x:button.x+button.width/2,y:button.y+button.height/2}
 const send=type=>touch.send('Input.dispatchTouchEvent',{type,touchPoints:type==='touchStart'?[point]:[]})
 await run('load','dash');await send('touchStart');await run('tick',45);await run('render')
 await shot('charging')
 assert((await run('state')).hover)
 await send('touchCancel')
 const canceled=await run('state')
 assert(!canceled.hover&&!canceled.hasDash&&canceled.stack.length===3,'touch cancellation')
 await run('load','dash');await send('touchStart');await run('tick',91)
 assert((await run('state')).hover)
 await send('touchEnd')
 const fired=await run('state')
 assert(fired.hasDash&&fired.stack.length===2,'touch hold spends one power')
 await run('flight');await shot('air')
 await page.tap('#fly');await run('tick',85)
 assert.equal((await run('state')).flight,'glide')
 await page.tap('#glider');await run('tick',240)
 assert.equal((await run('state')).flight,'land')
 await page.setViewportSize({width:1050,height:670})
 for(const [n,...args] of [['tower',-12,128,-118,-.63,.022],['roof',57,210,-216,-.61,.38],['water',-245,17,-50,.06,.55],['swim',-245,4.08,-50,.06,.42],['flight',56,194,-248,1.57,.27]]){
 await run('pose',...args);await shot(n)
 }
 assert.deepEqual(errors,[])
 console.log('Mobile taps, hold, cancel, independent flight and rendered views passed.')
}finally{await browser.close()}
