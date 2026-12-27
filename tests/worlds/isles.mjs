import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
import assert from 'node:assert/strict'
const browser=await launchBrowser()
try{
 const page=await browser.newPage({viewport:{width:1010,height:656}})
 await page.addInitScript(existingPlayer,{gear:true})
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='error'){errors.push(m.text().slice(0,240));console.log(errors.at(-1))}})
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.frame=f)
 await injectMain(page,`
 window.atlas={
 tick(n){for(let i=0;i<n;i++)step(1/120)},
 pad(offset=0){
 resetInput();player.ground=navigation.portalPad;pos.set(player.ground.x+offset,player.ground.y,player.ground.z)
 player.camY=player.apex=pos.y;player.vx=player.vz=player.vy=0
 },
 travel(){
 this.pad(7);this.tick(5);this.pad();this.tick(380)
 },
 earn(n){for(const r of rings){if(race.score>=n)break;takeRing(r)}},
 fast(){
 this.earn(200);this.tick(950)
 region.selectedWorld=1;build(0);this.earn(199)
 },
 clearance(){
 // Gear stays packed until the portal has finished setting them down.
 this.tick(120)
 const roof=region.islandRoutes[2][9]
 for(const [x,y,z] of [[roof.x,roof.y,roof.z],[464,waterline,445],[-276,lavaY,-278]]){
 for(const h of [10,10.01]){
 clearFlight();player.ground=null;player.grace=0;pos.set(x,y+h,z)
 if(Math.abs(below()-y)>.001)throw Error('Incorrect surface height '+below()+' '+y)
 openGlider()
 if(!!player.flight!==(h>10))throw Error('Incorrect flight threshold '+JSON.stringify([y,h,player.flight,!!player.crash,session.paused,portal.busy,transition.wipe,player.swimming,powerState.dash,powerState.hover]))
 }
 }
 clearFlight();this.pad()
 },
 view(x,y,z,a,b){if(x!=null){pos.set(x,y,z);player.camY=y;player.yaw=a;runner.rotation.y=a;player.pitch=b;player.ground=null}frame(previous)},
 // The three original worlds. World files add their own totals after them.
 stats(){return [region.worldIndex,race.score,rings.length,new Set(rings.map(r=>r.ringId)).size,...closet.counts.slice(0,3)]},
 check(){
 const issues=[]
 let bankSlices=0
 for(const r of rings){
 const {x,y,z}=r.position
 // A ramp collider uses the high edge of each panel. Riders follow the
 // circular surface, so measure clearance at the slice's actual position.
 for(const bank of park.ramps){
 const u=(x-bank.x)*bank.dx+(z-bank.z)*bank.dz
 const side=(z-bank.z)*bank.dx-(x-bank.x)*bank.dz
 if(u<0||u>bank.r*Math.sin(bank.max)||Math.abs(side)>bank.w/2)continue
 const surface=bank.y+bank.r-Math.sqrt(bank.r**2-u**2)
 if(Math.abs(y-surface-1.13)>.001)issues.push([r.area.name,x,z,'ramp clearance'])
 bankSlices++
 }
 if(height(x,z)>y-.83||platforms.some(p=>p.kind!=='ramp'&&p.y>y-1&&p.y<y+1.5&&Math.abs(p.x-x)<p.w/2&&Math.abs(p.z-z)<p.d/2))
 issues.push([r.area.name,x|0,z|0])
 }
 if(bankSlices!==2)issues.push(['Expected two ramp slices',bankSlices])
 return {issues,n:platforms.length,sites:sliceAreas.filter(a=>rings.filter(r=>r.area===a).length!==a.total).map(a=>a.name)}
 },
 lava(){
 const p=region.islandRoutes[1][4];land(p)
 pos.set(-276,15,-278);player.apex=31;player.ground=null;player.vy=-10
 this.tick(20)
 if(!player.crash?.burning||player.swimming)throw Error('lava')
 this.tick(380)
 if(transition.wipe||player.crash||player.ground!==p)throw Error('checkpoint')
 },
 level(){build(2);return [paint.shell.color.getHex(),!!suit.children[0].material.map]}
 }`)
 await page.goto(baseURL)
 const run=(key,...args)=>page.evaluate(([key,a])=>window.atlas[key](...a),[key,args])
 const shot=async(name,...args)=>{
 if(process.env.QUICK&&name!=='volcano'&&name!=='inside')return
 await run('view',...args)
 await page.waitForTimeout(220)
 await page.screenshot({path:(process.env.SKYBOUND_ARTIFACTS||'test-artifacts')+'/isle-'+name+'.jpg',quality:90})
 }
 await run('fast');await run('travel')
 assert(await page.isVisible('#worlds'))
 assert(await page.isDisabled('#islandCard'))
 await page.click('#stay');await run('tick',100)
 await run('earn',200);await run('tick',500)
 assert(await page.isVisible('#portalTitle'))
 assert((await page.textContent('#portalTitle')).includes('Solara Isles'))
 await run('tick',450);await run('travel')
 assert(!(await page.isDisabled('#islandCard')))
 await shot('portal')
 await page.click('#islandCard');await run('tick',100)
 const stats=await run('stats')
 console.log('arrival',stats)
 assert.deepEqual(stats,[2,0,500,500,200,200,0])
 const check=await run('check')
 console.log('terrain',JSON.stringify(check))
 await shot('spawn')
 await page.click('#map');await shot('map');await page.click('#map')
 await shot('town',-228,63,-30,.33,.285)
 await shot('volcano',-90,174,-113,.84,.27)
 await shot('inside',-279,88,-290,2.31,.81)
 await shot('sea',168,42,280,.1,.22)
 await shot('summit',-218,205,-278,-1.57,.38)
 await run('clearance')
 await run('lava')
 console.log('lava respawn passed')
 const open=async()=>{await page.click('#outfits');await page.click('#lookTab')},close=async()=>{await page.click('#closeLooks');await page.waitForTimeout(65)}
 const shelf=(id,world)=>page.locator('#'+id+' > div').filter({hasText:world})
 const looks=shelf('looks','Solara Isles').locator('button')
 const choose=i=>looks.nth(i).click()
 for(const [i,n] of [0,50,100,150,200,250,300,400,500].entries()){
 if(n){await run('earn',n-1);await open();assert.equal(await looks.count(),i,'locked outfits are not listed');await close()}
 await run('earn',n);await open();await choose(i)
 assert.equal(await page.textContent('#lookNote'),n?'Collect '+n+' slices in Solara Isles':'Visit Solara Isles')
 console.log(n,await page.textContent('#lookName'))
 await page.click('#wardrobe :is(#looks,#patterns) button[aria-pressed=true]:visible')
 if(i===8)await shot('suit')
 await close()
 }
 await open();await page.click('#gearTab')
 const wraps=shelf('patterns','Solara Isles').locator('button')
 assert.equal(await wraps.count(),23)
 assert.equal(await shelf('patterns','Solara Isles').locator('[data-locked]').count(),0)
 await page.waitForFunction(()=>{window.frame?.(performance.now());return [...document.querySelectorAll('#patterns .kitPick:not([data-locked])')].every(b=>b.dataset.painted)},null,{polling:30})
 const designs=await wraps.locator('canvas').evaluateAll(all=>all.map(canvas=>canvas.toDataURL()))
 assert.equal(new Set(designs).size,23)
 await wraps.nth(4).click()
await shot('gear');await close()
 await run('travel');await page.click('[data-world="0"]');await run('tick',105)
 assert.deepEqual(await run('stats'),[0,200,300,300,200,200,500])
 await page.reload()
 await run('travel');await page.click('#islandCard');await run('tick',105)
 assert.deepEqual(await run('stats'),[2,500,500,500,200,200,500])
 assert.deepEqual(await run('level'),[0xfff4dc,true])
 assert.deepEqual(errors,[])
 assert.deepEqual(check.issues,[])
 assert.deepEqual(check.sites,[])
 console.log('Completed Solara travel, slices, reload, all rewards')
}finally{await browser.close()}
