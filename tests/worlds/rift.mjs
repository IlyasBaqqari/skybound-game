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
 window.sim={
 tick(n){for(let i=0;i<n;i++)step(1/120)},
 pad(offset=0){
 player.ground=navigation.portalPad
 pos.set(navigation.portalPad.x+offset,navigation.portalPad.y,navigation.portalPad.z)
 player.camY=player.apex=pos.y;player.vx=player.vz=player.vy=0
 },
 passThrough(){
 this.pad(4.6)
 player.yaw=0;keys.add('KeyA');setTouchSprint(true)
 for(let i=0;i<95;i++){
 step(1/120)
 if(portal.zoom>0||portal.busy)throw Error('Running through charged the portal')
 }
 if(pos.x>navigation.portalPad.x-4)throw Error('Could not run across the portal')
 resetInput()
 },
 earn(n){for(const r of rings.slice(0,n))takeRing(r)},
 reveal(){return [portal.cinematic,portal.cutaway,portal.active,portal.wipe>0,...pos.toArray(),player.vx,player.vy,player.vz]},
 stats(){return [region.rift,race.score,rings.length,new Set(rings.map(r=>r.ringId)).size,portal.active,...closet.counts.slice(0,2)]},
 view(x,y,z,a,b){if(x!=null){pos.set(x,y,z);player.camY=y;player.yaw=a;player.pitch=b}frame(previous)},
 inspectTerrain(){
 const clear=platforms.filter(p=>p.summit)
 const issues=[]
 if(clear.length!==56||mountainPath.length!==5)return false
 for(const [i,p] of clear.entries()){
 const next=clear[i+1]
 if(!next)break
 const length=Math.hypot(next.x-p.x,next.z-p.z)
 if(next.y-p.y>2&&!p.launch||length>16&&!p.launch)issues.push(i)
 for(let j=1;j<20;j++){
 const t=j/20,x=p.x+(next.x-p.x)*t,z=p.z+(next.z-p.z)*t
 if(height(x,z)>p.y+(next.y-p.y)*t+1.5){issues.push(i);break}
 }
 }
 console.log('Blocked Sunspire segments',JSON.stringify(issues))
 return !issues.length
 },
 inspect(){
 const buried=[]
 rings.forEach(({position,area},i)=>{
 const {x,y,z}=position
 const h=Math.max(height(x,z),5,...platforms.filter(p=>inside(p,position)&&!(p.kind==='bridge'&&p.y-y>2.6)).map(p=>p.y))
 if(y-h<.79)buried.push([i,area.name,x,y,z,h].map(v=>typeof v==='number'?Math.round(v*10)/10:v))
 })
 console.log('Buried',JSON.stringify(buried))
 console.log('Runs',JSON.stringify(runs.map(r=>[r.name,r.points.length])))
 console.log('coins',JSON.stringify(coinAreas.map(a=>[a.name,rings.filter(r=>r.area===a).length,a.total])))
 return !buried.length&&coinAreas.every(a=>rings.filter(r=>r.area===a).length===a.total)
 },
 level(i){build(i)},
 resetPending(){return transition.pendingLevel===1},
 resetFrames(){const render=renderer.render;renderer.render=()=>{};try{for(let j=0;j<12;j++)frame(previous+100)}finally{renderer.render=render}},
 appearance(){return [paint.shell.color.getHex(),!!suit.children[0].material.map]},
 }
 `)
 page.on('console',m=>{if(['log','error','warning'].includes(m.type()))console.log(m.text().slice(0,1600))})
 page.setDefaultTimeout(6500)
 const run=(method,...args)=>page.evaluate(([method,args])=>window.sim[method](...args),[method,args])
 const shot=async(name,...args)=>{
 if(!process.env.SHOTS)return
 await run('view',...args)
 await page.waitForTimeout(400)
 await page.screenshot({path:'test-artifacts/rift-'+name+'.jpg',quality:90})
 }
 await page.goto(baseURL)
 await run('earn',199)
 await run('pad')
 await run('tick',380)
 assert.deepEqual(await run('stats'),[false,199,300,300,false,199,0])
 await run('view',-21,14,13,0,.18)
 assert(await page.isVisible('#portalCount'))
 assert.equal(await page.textContent('#gateRings'),'199 / 200 rings')
 assert.equal(await page.textContent('#needed'),'1 more to open')
 await shot('progress')
 await run('pad')
 await run('earn',200)
 const snapshot=(await run('reveal')).slice(4)
 for(const [n,cut,active,wipe,name] of [[83,false,false,false,'pull'],[56,false,false,true],[75,true,false,false,'metal'],[300,true,true,false,'light'],[312,true,true,true],[110,false,true,false]]){
 await run('tick',n)
 const [playing,...state]=await run('reveal')
 assert.deepEqual(state,[cut,active,wipe,...snapshot])
 assert.equal(playing,n!==110)
 if(name==='light'){
 assert(await page.isVisible('#portalTitle'))
 assert.match(await page.textContent('#portalTitle'),/New world discovered.*Saffron Rift.*Portal now open/)
 }
 if(name)await shot(name)
 }
 assert(!await page.isVisible('#portalCount'))
 await run('passThrough');await run('pad')
 await run('tick',175)
 await run('pad',6)
 await run('tick',240)
 assert(!await page.isVisible('#worlds'))
 await run('pad')
 await run('tick',380)
 assert(await page.isVisible('#worlds'))
 await shot('menu')
 await page.click('#stay')
 await run('tick',460)
 assert(!await page.isVisible('#worlds'))
 await run('pad',6);await run('tick',3);await run('pad');await run('tick',380)
 await page.click('#travel')
 await run('tick',470)
 console.log('Arrival',await run('stats'))
 const counts=await run('inspect')
 assert(await page.evaluate(()=>window.sim.inspectTerrain()))
 await shot('spawn')
 await page.click('#map');await shot('map');await page.click('#map')
 await shot('vista',-158,102,162,-.785,.26)
 await shot('summit',-40,184,40,-.785,.6)
 await shot('mine',174,74,278,-.84,.6)
 await shot('town',-284,62,132,-.8,.45)
 assert.deepEqual(await run('stats'),[true,0,300,300,true,200,0])
 assert(counts)
 const open=async()=>{await page.click('#outfits');await page.click('#lookTab')},close=async()=>{await page.click('#closeLooks');await page.waitForTimeout(60)}
 const shelf=(id,world)=>page.locator('#'+id+' > div').filter({hasText:world})
 const looks=shelf('looks','Saffron Rift').locator('button')
 const look=i=>looks.nth(i)
 await open();await look(0).click()
 assert.equal(await page.textContent('#lookName'),'Dune Scout')
 await page.click('#wardrobe :is(#looks,#patterns) button[aria-pressed=true]:visible')
 await close()
 for(const [i,n] of [[1,30],[2,80],[3,150],[4,300]]){
 await run('earn',n-1)
 if(n===300)await run('tick',950)
 await open();assert.equal(await looks.count(),i,'locked outfits are not listed');await close()
 await run('earn',n)
 await page.click('#unlocked')
 assert.equal(await look(i).getAttribute('aria-pressed'),'true')
 await page.click('#wardrobe :is(#looks,#patterns) button[aria-pressed=true]:visible')
 if(i===4)await shot('wardrobe')
 await close()
 }
 await open();await page.click('#gearTab')
 const wraps=shelf('patterns','Saffron Rift').locator('button')
 assert.equal(await wraps.count(),15)
 assert.equal(await shelf('patterns','Saffron Rift').locator('[data-locked]').count(),0)
 await page.waitForFunction(()=>{window.frame?.(performance.now());return [...document.querySelectorAll('#patterns .kitPick:not([data-locked])')].every(b=>b.dataset.painted)},null,{polling:30})
 const designs=await wraps.locator('canvas').evaluateAll(all=>all.map(canvas=>canvas.toDataURL()))
 assert.equal(new Set(designs).size,15)
 await wraps.nth(3).click()
 await close()
 await run('pad',7);await run('tick',3);await run('pad');await run('tick',380)
 await page.click('#travel');await run('tick',110)
 assert.deepEqual(await run('stats'),[false,200,300,300,true,200,300])
 await run('level',2)
 assert.deepEqual(await run('appearance'),[0x391757,true])
 await page.reload()
 assert.deepEqual(await run('appearance'),[0x391757,true])
 await run('pad');await run('tick',380);await page.click('#travel');await run('tick',110)
 assert.deepEqual(await run('stats'),[true,300,300,300,true,200,300])
 await page.click('#pause');await page.click('#progress');await page.click('#resetProgress');await page.click('#confirmReset')
 await page.waitForFunction(()=>window.sim.resetPending(),null,{polling:25})
 await run('resetFrames')
 // Reset returns to Meadow Run. Check that first, then inspect Highland
 // with only onboarding skipped, as in the dedicated reset test.
 assert.equal(await page.textContent('#lessonName'),'Welcome to Skybound')
 assert.deepEqual((await run('stats')).slice(4),[false,0,0])
 await page.evaluate(()=>localStorage.removeItem('skybound-onboarding-v1'))
 await page.reload()
 assert.deepEqual(await run('stats'),[false,0,300,300,false,0,0])
 assert.deepEqual(errors,[])
 console.log('Both worlds, travel, coin milestones, shared wardrobe and reset passed')
}finally{await browser.close()}
