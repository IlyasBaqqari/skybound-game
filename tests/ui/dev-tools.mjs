// Developer tools: every switch, preset and landing, save protection, layouts,
// and proof that ordinary play and builds contain none of it. Starts its own servers.
import assert from 'node:assert/strict'
import {mkdirSync,readFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {promisify} from 'node:util'
import {execFile} from 'node:child_process'
import {createServer} from 'vite'
import {injectMain,launchBrowser} from '../helpers/browser.mjs'
import {existingPlayer} from '../helpers/existing-player.mjs'

const shots=process.env.SHOTS&&'test-artifacts/dev-tools/'
if(shots)mkdirSync(shots,{recursive:true})
const only=process.argv.slice(2)
const run=promisify(execFile),servers=[],errors=[]
async function serve(mode){
 const server=await createServer({mode,cacheDir:join(tmpdir(),'skybound-dev-tools-'+mode),logLevel:'error',server:{port:0,hmr:false,watch:null}})
 await server.listen();servers.push(server)
 return 'http://localhost:'+server.httpServer.address().port
}
const [toolsURL,playURL]=[await serve('devtools'),await serve('development')]
const browser=await launchBrowser()

// Frames run only when asked, so results do not depend on machine speed.
const manualFrames=()=>{
 let queue=[],clock=0
 window.requestAnimationFrame=f=>queue.push(f)
 window.cancelAnimationFrame=()=>{}
 window.frames_=(n=1,ms=1000/60)=>{while(n--){const now=queue;queue=[];clock+=ms;for(const f of now)f(performance.now()+clock)}}
}
const probe=`
window.game={player,pos,powerState,session,region,race,rings,platforms,abilities,keys,controls,surface,water,tide,closet,journey,tour,recovery,charging,surf,flightGearControls,mechanics,build,step,resume}
window.ticks=n=>{while(n--)step(1/120)}
`
async function open(url,{save=existingPlayer,arg,size=[900,640]}={}){
 const context=await browser.newContext({viewport:{width:size[0],height:size[1]}})
 const page=await context.newPage()
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>m.type()==='error'&&errors.push(m.text()))
 await page.addInitScript(manualFrames)
 // Seed the save once. Later reloads must read what the tools wrote.
 await page.addInitScript(`if(!sessionStorage.seeded){sessionStorage.seeded=1;(${save})(${JSON.stringify(arg)})}`)
 await injectMain(page,probe)
 await page.goto(url)
 await page.waitForFunction(()=>window.game)
 return page
}
const ready=page=>page.waitForSelector('body[data-dev-tools=ready]')
// Small pages keep software drawing cheap. Parts that click the menus ask for a real size.
async function tools(options={}){options={size:[320,240],...options};const page=await open(toolsURL,options);await ready(page);return page}
const saveOf=page=>page.evaluate(()=>Object.fromEntries(Object.entries(localStorage).filter(([k])=>!k.startsWith('skybound-dev-')).sort()))
// Actions that refresh the page.
async function refreshing(page,action){
 await Promise.all([page.waitForEvent('load'),action()])
 await page.waitForFunction(()=>window.game);await ready(page)
}
const showTools=async page=>{await page.evaluate(()=>frames_(2));await page.click('#pause');await page.evaluate(()=>frames_(2));await page.click('#devToolsTrigger');await page.waitForSelector('#devTools[open]')}
const tab=(page,name)=>page.getByRole('tab',{name}).click()

const parts={
 async isolation(){
  const page=await open(playURL)
  await page.waitForTimeout(500)
  await page.click('#pause')
  assert.equal(await page.locator('#devToolsTrigger,#devTools,#devHud').count(),0,'normal dev has no tools')
  assert.equal(await page.evaluate(()=>typeof window.skyboundDev),'undefined')
  assert.deepEqual(await page.evaluate(()=>[...Object.keys(localStorage)].filter(k=>k.includes('-dev-'))),[])
  assert(!(await page.evaluate(()=>performance.getEntriesByType('resource').some(r=>r.name.includes('/src/dev/')))),'normal dev loads no tools modules')
  await page.context().close()
  // Asking for tools mode must still build a clean game.
  await Promise.all(['production','devtools'].map(async mode=>{
   const outDir=join(tmpdir(),'skybound-dev-tools-build-'+mode)
   // A separate process, because a running dev server marks this one as development.
   const {NODE_ENV,...env}=process.env
   await run(process.execPath,['node_modules/vite/bin/vite.js','build','--mode',mode,'--outDir',outDir,'--emptyOutDir'],{env})
   const html=readFileSync(join(outDir,'index.html'),'utf8')
   for(const text of ['skyboundDev','devToolsTrigger','skybound-dev-','dtBtn','Before Bonus Power Slot','infinitePowers'])
    assert(!html.includes(text),mode+' build contains '+text)
  }))
 },

 async switches(){
  const page=await tools({arg:{puzzles:'all'}})
  const result=await page.evaluate(()=>{
   const {player,pos,powerState,session,race,rings,platforms,abilities,keys,controls,surface,water,charging,surf,flightGearControls,mechanics,recovery,step}=game
   const {switches,warp}=skyboundDev,dt=1/120,out={}
   const original=JSON.stringify(mechanics)
   // A wide deck high above the park, so nothing but the switch affects a measurement.
   const spot={x:0,y:300,z:250}
   platforms.push({x:0,y:300,z:0,w:600,d:600})
   const at=(h=0)=>{keys.clear();controls.touchSprint=false;player.crash=null;warp.place(spot.x,spot.y+h,spot.z,0);if(!h)for(let i=0;i<30;i++)step(dt)}
   const both=(key,value,measure)=>{switches.reset();const before=measure();switches.set(key,value);const after=measure();switches.reset();out[key]=[before,after]}
   const drop=h=>{at(h);let n=0;while(!player.ground&&!player.crash&&n<2400){step(dt);n++}return {time:n*dt,crash:!!player.crash}}
   const rise=start=>{start();const from=pos.y;let top=from;for(let i=0;i<900&&(player.vy>0||i<3);i++){step(dt);top=Math.max(top,pos.y)}return top-from}
   const power=(kind,hold=9)=>{at();abilities.stack.length=0;abilities.stack.push(kind);charging.pressPower();abilities.charge=Math.min(hold,abilities.duration);charging.releasePower()}
   const run=s=>{at();surf.startSurf(s)}

   both('gravityScale',1.5,()=>drop(8).time)
   both('noCrash',true,()=>{const fall=drop(30).crash;at(40);flightGearControls.toggleSuit();for(let i=0;i<1800&&player.flight;i++)step(dt);return fall||!!player.crash})
   // Super Run counts down one second per second. Long frames always hit the game's own limit.
   both('timeScale',.5,()=>{run(20);session.paused=false;frames_(1,1000);const from=powerState.surfTime;frames_(10,1000);return from-powerState.surfTime})
   both('jumpPowerScale',1.5,()=>rise(()=>{at();charging.pressJump()}))
   both('speedScale',1.5,()=>{at();keys.add('KeyW');controls.touchSprint=true;for(let i=0;i<360;i++)step(dt);const v=Math.hypot(player.vx,player.vz);keys.clear();return v})
   both('chainWindowScale',2,()=>{at();player.vz=-14;player.contact=.4;player.chain=0;keys.add('KeyW');controls.touchSprint=true;charging.pressJump();step(dt);keys.clear();return player.chain})
   both('jumpHeightScale',.5,()=>rise(()=>power('jump')))
   both('dashDistanceScale',.5,()=>{power('dash');const z=pos.z;for(let i=0;i<240&&powerState.dash;i++)step(dt);return Math.abs(pos.z-z)})
   for(const [key,kind] of [['jumpChargeScale','jump'],['dashChargeScale','dash']])both(key,.5,()=>{at();abilities.stack.push(kind);charging.pressPower();let n=0;while(abilities.fraction<1&&n<400){step(dt);n++}charging.releasePower();return n*dt})
   both('infinitePowers',true,()=>{abilities.stack.length=0;power('dash');const dash=abilities.stack.length;abilities.stack.length=0;at();abilities.stack.push('surf');charging.pressPower();return dash+abilities.stack.length})
   both('infiniteSurf',true,()=>{run(20);for(let i=0;i<240;i++)step(dt);return 20-powerState.surfTime})
   both('surfDrainScale',.5,()=>{run(20);for(let i=0;i<240;i++)step(dt);return 20-powerState.surfTime})
   both('surfDuration',40,()=>{at();abilities.stack.length=0;abilities.stack.push('surf');charging.pressPower();return powerState.surfTime})
   both('surfSpeedScale',.5,()=>{run(20);keys.add('KeyW');for(let i=0;i<60;i++)step(dt);const v=Math.hypot(player.vx,player.vz);keys.clear();return v})
   both('flightSpeedScale',.5,()=>{at(90);flightGearControls.toggleSuit();for(let i=0;i<300;i++)step(dt);return Math.hypot(player.vx,player.vz)})
   both('flightSinkScale',.5,()=>{at(90);flightGearControls.toggleSuit();for(let i=0;i<300;i++)step(dt);return -player.vy})
   both('anyAltitudeFlight',true,()=>{at(6);flightGearControls.toggleSuit();return !!player.flight})
   both('pickupRadiusScale',2,()=>{at();const ring={visible:true,area:rings[0].area,position:pos.clone()};ring.position.x+=3.6;ring.position.y++;rings.push(ring);step(dt);rings.pop();return !ring.visible})
   both('wallRunDurationScale',.5,()=>{at(14);const wall={x:pos.x+1,z:pos.z,w:1,d:400,y:pos.y+40,striped:true};platforms.push(wall);player.yaw=-.2;player.vx=2;player.vz=-14;keys.add('KeyW');controls.touchSprint=true;let longest=0;for(let i=0;i<300&&!player.ground;i++){step(dt);longest=Math.max(longest,player.runTime)}keys.clear();platforms.splice(platforms.indexOf(wall),1);return longest})
   const flow=()=>{at();abilities.points=0;abilities.stack.length=0}
   both('flowGainScale',2,()=>{flow();abilities.link(3);abilities.link(4);return abilities.points})
   both('flowBoltGain',9,()=>mechanics.flow.boltPoints)
   both('flowMax',6,()=>{flow();abilities.gain(6);abilities.choose('dash');return abilities.stack.length})
   both('alwaysFullFlow',true,()=>{flow();step(dt);return abilities.points})
   both('extraSlots',1,()=>abilities.capacity)
   const has=abilities.has;abilities.has=()=>false
   both('flowAlwaysEnabled',true,()=>{flow();abilities.gain(12);charging.choose('surf');return abilities.stack.length})
   abilities.has=has
   out.restored=JSON.stringify(mechanics)===original
   out.names=Object.keys(out).filter(k=>k!=='restored').length
   return out
  })
  if(process.env.DETAIL)console.log(result)
  const near=(key,a,b,slack=.06)=>{const [x,y]=result[key];assert(Math.abs(x-a)<=a*slack+.02&&Math.abs(y-b)<=b*slack+.02,key+' '+x+' '+y+' expected '+a+' '+b)}
  near('gravityScale',Math.sqrt(16/24),Math.sqrt(16/36))
  assert.deepEqual(result.noCrash,[true,false])
  near('speedScale',15,22.5)
  near('jumpHeightScale',35,17.5)
  near('jumpPowerScale',10.3**2/48,10.3**2*2.25/48,.09)
  near('dashDistanceScale',30,15,.12)
  near('jumpChargeScale',1.25,.625);near('dashChargeScale',.75,.375)
  assert.deepEqual(result.infinitePowers,[0,2])
  near('surfDrainScale',2,1);assert(result.infiniteSurf[0]>1.8&&result.infiniteSurf[1]===0)
  assert.deepEqual(result.surfDuration,[20,40]);near('surfSpeedScale',22.5,11.25)
  near('flightSpeedScale',25,12.5);near('flightSinkScale',7,3.5)
  near('wallRunDurationScale',1.3,.65)
  assert(result.timeScale[0]>.3);near('timeScale',result.timeScale[0],result.timeScale[0]/2)
  for(const key of ['anyAltitudeFlight','pickupRadiusScale'])assert.deepEqual(result[key],[false,true],key)
  assert.deepEqual(result.chainWindowScale,[0,1])
  assert.deepEqual(result.flowGainScale,[4,8]);assert.deepEqual(result.flowBoltGain,[6,9]);assert.deepEqual(result.flowMax,[0,1])
  assert.deepEqual(result.alwaysFullFlow,[0,12]);assert.deepEqual(result.extraSlots,[2,3]);assert.deepEqual(result.flowAlwaysEnabled,[0,1])
  assert(result.restored,'reset returns every value')
  // Lava needs the volcano.
  const lava=await page.evaluate(()=>{const {warp,switches}=skyboundDev;warp.toWorld(2);const dip=on=>{switches.set('noLavaBurn',on);game.player.crash=null;warp.place(-276,6,-278);for(let i=0;i<600&&!game.player.crash;i++)game.step(1/120);return !!game.player.crash?.burning};const r=[dip(false),dip(true)];switches.reset();return r})
  assert.deepEqual(lava,[true,false],'lava')
  const total=await page.evaluate(()=>{const bad=[];for(const [k,v] of [['nope',1],['gravityScale','2'],['gravityScale',NaN]])try{skyboundDev.switches.set(k,v);bad.push(k)}catch{}return bad})
  assert.deepEqual(total,[],'invalid switches are refused')
  assert.equal(result.names+1,27,'every switch is covered')
  await page.context().close()
 },

 async landings(){
  const page=await tools()
  const {failures,count}=await page.evaluate(()=>{
   const {warp}=skyboundDev,{player,pos,region}=game,failures=[];let count=0
   const check=(label,action)=>{
    // Arrive from the messiest state possible. None of it may survive the trip.
    Object.assign(player,{vx:20,vy:-30,vz:9,flight:'glide',swimming:true,kicked:true,kickLock:1,chain:5,buffer:.19})
    if(action()===false)return failures.push(label+': no spot')
    count++
    if(player.flight||player.kickLock||player.chain||player.buffer||player.vy)failures.push(label+': old movement kept')
    const y=pos.y;ticks(180)
    if(player.crash||player.swimming||y-pos.y>5)failures.push(label+': unsafe')
   }
   for(let w=0;w<3;w++){
    // The first landmark in each world is reached from a different one.
    warp.landmarks[w].forEach((a,i)=>check(a.name,()=>warp.toLandmark(w,i)))
    if(region.worldIndex!==w)failures.push('world '+w)
    for(const name of ['toPortal','toCollectible','toPiece'])check(w+' '+name,warp[name])
   }
   return {failures,count}
  })
  assert.deepEqual(failures,[]);assert(count>=50,'only '+count+' landings')
  console.log(count+' landings safe')
  // Levels, checkpoints and coordinates.
  const level=await page.evaluate(()=>{const {warp}=skyboundDev,{race,pos,player,session}=game;warp.toLevel(14);const n=warp.checkpoints().length;warp.toCheckpoint(1);const c=warp.checkpoints()[0];const at=Math.hypot(pos.x-c.x,pos.z-c.z);ticks(60);const r={mode:session.mode,n,at,passed:race.passed,gate:race.nextGate,order:c.order,crash:!!player.crash};warp.toWorld(0);warp.toCoords(40,120,-30);r.coords=[pos.x,pos.y,pos.z];r.bad=warp.toCoords(NaN,1,2);return r})
  assert.equal(level.mode,14);assert.equal(level.n,1);assert(level.at<.1&&!level.crash);assert.equal(level.passed,1);assert.equal(level.gate,level.order+4)
  assert.deepEqual(level.coords,[40,120,-30]);assert.equal(level.bad,false)
  await page.context().close()
 },

 async presets(){
  // Three pages share the list, because each preset reloads the game.
  const first=await tools(),ids=await first.evaluate(()=>skyboundDev.presets);await first.context().close()
  assert.equal(ids.length,18)
  const expected={
   'fresh-save':{mode:1,lesson:true},'mid-training-wall-garden':{mode:14,lesson:true},'just-finished-training':{tour:true},
   'before-first-outfit':{counts:[29,0,0]},'before-rift-portal':{counts:[199,0,0]},'before-isles-portal':{world:1,counts:[200,199,0]},
   'isles-first-arrival':{world:2,tour:true},'before-third-power':{world:2},'before-bonus-slot':{world:2,counts:[220,220,449]},
   'before-frostline':{mode:3},'before-flight-school':{mode:27,lesson:true},'before-super-powers-campaign':{mode:6,lesson:true},
   'before-grandmaster':{mode:26},'completionist-100':{counts:[300,300,500]},
  }
  await Promise.all([0,1,2].map(async n=>{
   const page=await tools()
   for(const id of ids.filter((_,i)=>i%3===n)){
    await refreshing(page,()=>page.evaluate(id=>skyboundDev.loadPreset(id),id))
    const state=await page.evaluate(()=>({mode:game.session.mode,world:game.region.worldIndex,counts:[...game.closet.counts],tour:!!game.tour.active,lesson:!!document.querySelector('#lesson[open]'),crash:!!game.player.crash}))
    const want={mode:0,world:0,tour:false,...expected[id]}
    for(const key of Object.keys(want))assert.deepEqual(state[key],want[key],id+' '+key)
    assert(!state.crash,id)
   }
   await page.context().close()
  }))
  // The setup is quick, but the reward itself must come from normal play.
  const page=await tools()
  await refreshing(page,()=>page.evaluate(()=>skyboundDev.loadPreset('before-bonus-slot')))
  const slots=await page.evaluate(()=>{const {abilities,rings,pos}=game;const before=abilities.capacity;const r=rings.filter(r=>r.visible).sort((a,b)=>pos.distanceTo(a.position)-pos.distanceTo(b.position))[0];skyboundDev.warp.place(r.position.x,r.position.y-1,r.position.z);ticks(3);return [before,abilities.capacity]})
  assert.deepEqual(slots,[2,3],'the 450th slice adds a slot')
  await page.reload();await page.waitForFunction(()=>window.game)
  assert.equal(await page.evaluate(()=>game.closet.slices),450,'and it is saved')
  await page.context().close()
 },

 async saves(){
  const page=await tools({arg:{puzzles:'jumpDash'},size:[900,640]})
  await page.evaluate(()=>localStorage.setItem('unrelated','keep'))
  // A real save, including a ring earned in play after the first backup.
  await page.reload();await ready(page)
  const real=await saveOf(page)
  assert.equal(await page.evaluate(()=>skyboundDev.backup.testing),false)
  await page.evaluate(()=>{const {warp}=skyboundDev;warp.toLandmark(0,3);ticks(30);window.was=[game.pos.x,game.pos.y,game.pos.z]})
  await showTools(page)
  const was=await page.evaluate(()=>was)
  await tab(page,'Collectibles')
  await page.getByRole('button',{name:'One before Portal, 199 rings'}).click()
  assert.match(await page.textContent('.dtStats'),/Rings 199\/300/)
  assert.deepEqual(await saveOf(page),real,'edits wait for Apply')
  await page.getByRole('button',{name:'Discard'}).click()
  assert.match(await page.textContent('.dtStats'),/Rings 0\/300/)
  await page.getByRole('button',{name:'One before Portal, 199 rings'}).click()
  await tab(page,'Campaign & Jigsaws')
  await page.getByRole('button',{name:'Complete All 28'}).click()
  assert.match(await page.textContent('.dtStats'),/Levels 28\/28/)
  await tab(page,/Physics/);await page.locator('.dtToggleCard',{hasText:'No Fall'}).click()
  await tab(page,'Collectibles')
  await refreshing(page,()=>page.getByRole('button',{name:'Apply Save Changes'}).click())
  // Same place, same tab, same switches, new save.
  const back=await page.evaluate(()=>({at:[game.pos.x,game.pos.y,game.pos.z],open:document.querySelector('#devTools').open,tab:document.querySelector('[role=tab][aria-selected=true]').textContent,crash:skyboundDev.switches.get('noCrash'),rings:game.closet.counts[0],testing:skyboundDev.backup.testing}))
  assert(Math.hypot(...back.at.map((v,i)=>v-was[i]))<.5,'returned to '+back.at+' from '+was)
  assert.deepEqual([back.open,back.tab,back.crash,back.rings,back.testing],[true,'Collectibles',true,199,true])
  // Reloading or playing on the test save must not replace the backup.
  await page.reload();await ready(page)
  await showTools(page);await tab(page,'Raw Save')
  const raw=page.locator('.dtTextarea')
  assert(!(await raw.inputValue()).includes('skybound-dev-'))
  const edited=await saveOf(page)
  for(const bad of ['nope','[]','{}','{"other":"1"}','{"skybound-onboarding-v1":"{"}']){
   await raw.fill(bad);await page.getByRole('button',{name:'Apply JSON & Reload'}).click()
   assert.match(await page.textContent('.dtStatus'),/Invalid save/,bad)
   assert.deepEqual(await saveOf(page),edited,'bad save changed nothing: '+bad)
  }
  await page.getByRole('button',{name:'Wipe All Save Keys'}).click()
  await refreshing(page,()=>page.getByRole('button',{name:'Click again to confirm wipe'}).click())
  assert.equal(await page.evaluate(()=>game.journey.phase),'welcome')
  await refreshing(page,()=>page.evaluate(()=>skyboundDev.restore()))
  assert.deepEqual(await saveOf(page),real,'restore returns the exact save')
  assert.deepEqual(await page.evaluate(()=>[skyboundDev.backup.testing,skyboundDev.switches.get('noCrash')]),[false,false])
  // With nowhere to put a backup, nothing may change.
  await page.evaluate(()=>{const set=Storage.prototype.setItem;Storage.prototype.setItem=function(k,v){if(k==='skybound-dev-backup')throw Error('full');return set.call(this,k,v)};skyboundDev.save.setCount(0,50);skyboundDev.apply()})
  assert.deepEqual(await saveOf(page),real,'no backup, no edit')
  await page.context().close()
  // A save that fails halfway goes back to how it was.
  const full=await tools();const before=await saveOf(full)
  await full.evaluate(()=>{const set=Storage.prototype.setItem;let block=true;Storage.prototype.setItem=function(k,v){if(block&&k==='skybound-lessons-1'){block=false;throw Error('full')}return set.call(this,k,v)};skyboundDev.save.setCount(0,50);skyboundDev.save.setLessons([1]);skyboundDev.apply()})
  assert.deepEqual(await saveOf(full),before,'failed write is undone')
  await full.context().close()
 },

 async usability(){
  const page=await tools({size:[1280,820]})
  await page.evaluate(()=>frames_(2))
  const state=()=>page.evaluate(()=>({open:document.querySelector('#devTools').open,paused:game.session.paused}))
  const focused=()=>page.evaluate(()=>document.activeElement.getAttribute('aria-label')||document.activeElement.textContent)
  // One key goes from play to the tools and back.
  await page.keyboard.press('`');assert.deepEqual(await state(),{open:true,paused:true})
  await page.keyboard.press('`');assert.deepEqual(await state(),{open:false,paused:false})
  await page.click('#pause');await page.keyboard.press('`');await page.keyboard.press('`')
  assert.deepEqual(await state(),{open:false,paused:true},'from the pause menu it goes back there')
  await page.keyboard.press('`')
  // Search finds each kind of thing. It has the focus on opening.
  const find=async text=>{await page.locator('.dtSearch').fill(text);return page.textContent('.dtBody')}
  assert.match(await focused(),/^Search/)
  for(const [text,want] of [['gravity',/24 m\/s²/],['saffron amber',/Amber Gate/],['wall garden',/Play/],['seafoam',/Before Seafoam Outfit/],['json',/Raw Save/],['zzzz',/Nothing matches/]])
   assert.match(await find(text),want,text)
  await page.keyboard.press('Escape');assert.equal(await page.inputValue('.dtSearch'),'');assert((await state()).open,'Escape clears the search first')
  // Real values, exact numbers, and arrow keys that keep working.
  await find('gravity');await page.getByLabel('Gravity amount').fill('1.5');await page.keyboard.press('Enter')
  assert.equal(await page.evaluate(()=>game.mechanics.gravity.normal),36)
  assert.match(await page.textContent('.dtBody'),/36 m\/s².*normally 24 m\/s²/s)
  await page.getByLabel('Gravity amount').fill('99');await page.keyboard.press('Enter')
  assert.equal(await page.evaluate(()=>skyboundDev.switches.get('gravityScale')),2,'kept in range')
  await page.getByRole('slider',{name:'Gravity'}).focus()
  for(let i=0;i<4;i++)await page.keyboard.press('ArrowLeft')
  assert.equal(await page.evaluate(()=>skyboundDev.switches.get('gravityScale')),1.8);assert.equal(await focused(),'Gravity')
  await page.getByRole('button',{name:'Reset Gravity 43.2 m/s²'}).click()
  assert(!(await page.isVisible('.dtTweaks')),'nothing left to reset')
  // Replacing the real save takes two clicks.
  await page.getByRole('button',{name:'Keep This Save'}).click()
  assert(await page.evaluate(()=>skyboundDev.backup.testing))
  await page.getByRole('button',{name:'Replace my real save?'}).click()
  assert(!(await page.evaluate(()=>skyboundDev.backup.testing)));assert(!(await page.isVisible('.dtSaveBar')))
  // Search results act, and the last preset is one click away.
  await find('amber gate');await page.getByRole('button',{name:'Go Amber Gate'}).click()
  assert.deepEqual([await state(),await page.evaluate(()=>game.region.worldIndex)],[{open:false,paused:false},1])
  await refreshing(page,()=>page.evaluate(()=>skyboundDev.loadPreset('before-first-outfit')))
  await page.evaluate(()=>frames_(2));await page.keyboard.press('`')
  assert.equal(await page.inputValue('.dtSearch'),'','the shortcut is not typed')
  await refreshing(page,()=>page.getByRole('button',{name:'↺ Before Seafoam Outfit'}).click())
  await page.context().close()
 },

 async layouts(){
  for(const [width,height,label,touch] of [[1280,820,'desktop',false],[390,844,'portrait',true],[812,375,'landscape',true]]){
   const page=await tools({size:[width,height],touch})
   // The fullest state: a test save, changed settings and changes to apply.
   await page.evaluate(()=>{frames_(2);skyboundDev.backup.protect();for(const [k,v] of [['gravityScale',1.5],['speedScale',1.2],['noCrash',true],['jumpHeightScale',2],['flowMax',8]])skyboundDev.switches.set(k,v);skyboundDev.save.setCount(0,199);skyboundDev.open()})
   const check=async name=>{
    const {over,room,small}=await page.evaluate(()=>{const b=document.querySelector('.dtBody');return {over:['#devTools','.dtBody','.dtFoot','.dtHead'].map(s=>{const d=document.querySelector(s);return d.scrollWidth-d.clientWidth}),room:b.clientHeight,small:[...document.querySelectorAll('#devTools button')].filter(n=>n.checkVisibility()&&n.offsetHeight<30).map(n=>n.textContent)}})
    assert(Math.max(...over)<=1,label+' '+name+' overflows by '+over)
    assert(room>=height*.3,label+' '+name+' has only '+room+'px for content')
    const squashed=await page.evaluate(()=>{const width=document.querySelector('.dtBody').clientWidth,wide=n=>n.getBoundingClientRect().width
     return [...document.querySelectorAll('.dtStack>*')].filter(n=>wide(n)<width-50).map(n=>n.className)
      .concat([...document.querySelectorAll('.dtTrack')].filter(n=>wide(n)<70).map(()=>'slider'),[...document.querySelectorAll('#devTools button')].filter(n=>n.checkVisibility()&&n.scrollWidth>n.clientWidth+1).map(n=>n.textContent),document.querySelector('.dtStatus').offsetHeight>48?'footer':[])})
    assert.deepEqual(squashed,[],label+' '+name+' is squashed')
    if(touch)assert.deepEqual(small,[],label+' '+name+' has small buttons')
    if(shots)await page.screenshot({path:shots+label+'-'+name+'.png'})
   }
   assert.equal(await page.getByRole('tab').count(),9)
   for(let i=0;i<9;i++){
    await page.getByRole('tab').nth(i).click();await check(String(i))
    const seen=await page.evaluate(()=>{const n=document.querySelector('.dtSide').getBoundingClientRect(),b=document.querySelector('[role=tab][aria-selected=true]').getBoundingClientRect();return b.left>=n.left-1&&b.right<=n.right+1})
    assert(seen,label+' tab '+i+' is cut off')
   }
   await page.locator('.dtSearch').fill('jump');await check('search')
   await page.context().close()
  }
 },

 async menu(){
  const page=await tools({size:[1280,820]})
  assert(!(await page.isVisible('#devToolsTrigger')),'hidden while playing')
  await page.evaluate(()=>frames_(2));await page.click('#pause');await page.evaluate(()=>frames_(2))
  const gap=await page.evaluate(()=>{const b=document.getElementById('devToolsTrigger').getBoundingClientRect(),c=document.querySelector('#overlay section').getBoundingClientRect();return {top:b.top,above:c.top-b.bottom,centre:Math.abs(b.left+b.width/2-c.left-c.width/2)}})
  assert(gap.top>=4&&gap.above>=-2&&gap.centre<3,'button sits above the pause card')
  await page.click('#devToolsTrigger')
  await page.keyboard.press('Escape')
  assert(await page.isVisible('#overlay'),'still paused after closing')
  await page.evaluate(()=>frames_(2));await page.click('#devToolsTrigger')
  await tab(page,/Dev HUD/)
  await page.locator('.dtToggleCard',{hasText:'Show Dev HUD Overlay'}).click()
  await page.locator('.dtToggleCard',{hasText:'Flow & Power Stack'}).click()
  await page.getByRole('button',{name:'Bottom-Left'}).click()
  await tab(page,/Powers/);await page.locator('.dtToggleCard',{hasText:'Infinite Stored Powers'}).click()
  assert.match(await page.textContent('#devHud'),/FPS.*POS.*FLOW.*Inf Powers/s)
  assert.equal(await page.getAttribute('#devHud','data-pos'),'bottom-left')
  assert.match(await page.textContent('.dtTweaks'),/Infinite Stored Powers/)
  await page.getByRole('button',{name:'Reset All'}).click()
  assert.equal(await page.evaluate(()=>skyboundDev.switches.get('infinitePowers')),false)
  await tab(page,'Cosmetics')
  await page.locator('.dtSelect').first().selectOption({label:'Seafoam (30)'})
  assert.match(await page.textContent('.dtStatus'),/Trying on Seafoam/)
  await page.getByRole('button',{name:'Resume Game'}).click()
  assert(!(await page.isVisible('#overlay')),'resume returns to play')
  await page.context().close()
 },
}

try{
 const names=only.length?only:Object.keys(parts)
 // Three at a time. More only fight over the processor.
 const waiting=[...names],results=[]
 await Promise.all([1,2,3].map(async()=>{
  for(let name;(name=waiting.shift());){
   const start=Date.now()
   try{await parts[name]();console.log('OK '+name+' '+((Date.now()-start)/1000).toFixed(1)+'s')}
   catch(error){results.push([name,error])}
  }
 }))
 for(const [name,error] of results){process.exitCode=1;console.error('FAILED '+name+'\n'+error.stack)}
 if(errors.length){process.exitCode=1;console.error('Page errors',[...new Set(errors)])}
}finally{await browser.close();await Promise.all(servers.map(s=>s.close()))}
