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
window.game={camera,scene,fieldFloor,canvas:renderer.domElement,runner:avatar.runner,player,pos,powerState,session,region,race,rings,bolts,platforms,abilities,keys,controls,surface,collision,water,tide,closet,journey,tour,recovery,charging,surf,flightGearControls,mechanics,equipment,build,step,resume}
if(window.skipDrawing)renderer.render=()=>{}
window.ticks=n=>{while(n--)step(1/120)}
`
async function open(url,{save=existingPlayer,arg,size=[900,640],touch=false,draw=true}={}){
 const context=await browser.newContext({viewport:{width:size[0],height:size[1]},hasTouch:touch,isMobile:touch})
 const page=await context.newPage()
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>m.type()==='error'&&errors.push(m.text()))
 await page.addInitScript(manualFrames)
 // Software drawing is most of the cost. Only parts that look at the game need it.
 if(!draw)await page.addInitScript('window.skipDrawing=true')
 // Seed the save once. Later reloads must read what the tools wrote.
 await page.addInitScript(`if(!sessionStorage.seeded){sessionStorage.seeded=1;(${save})(${JSON.stringify(arg)})}`)
 await injectMain(page,probe)
 await page.goto(url)
 await page.waitForFunction(()=>window.game)
 return page
}
const ready=page=>page.waitForSelector('body[data-dev-tools=ready]')
// Parts that click the menus ask for a real size.
async function tools(options={}){options={size:[320,240],draw:false,...options,arg:{gear:true,...options.arg}};const page=await open(toolsURL,options);await ready(page);return page}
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
   const {player,pos,powerState,session,race,rings,bolts,platforms,abilities,keys,controls,surface,water,charging,surf,flightGearControls,mechanics,recovery,step}=game
   const {switches,warp}=skyboundDev,dt=1/120,out={}
   const original=JSON.stringify(mechanics)
   for(const kind of ['jump','dash','surf'])abilities.badges.set(kind,2)
   // A wide deck high above the park, so nothing but the switch affects a measurement.
   const spot={x:0,y:300,z:250}
   platforms.push({x:0,y:300,z:0,w:600,d:600});game.collision.indexPlatforms()
   const at=(h=0)=>{keys.clear();controls.touchSprint=false;player.crash=null;warp.place(spot.x,spot.y+h,spot.z,0);if(!h)for(let i=0;i<30;i++)step(dt)}
   const both=(key,value,measure)=>{switches.reset();const before=measure();switches.set(key,value);const after=measure();switches.reset();out[key]=[before,after]}
   const drop=h=>{at(h);let n=0;while(!player.ground&&!player.crash&&n<2400){step(dt);n++}return {time:n*dt,crash:!!player.crash}}
   const rise=start=>{start();const from=pos.y;let top=from;for(let i=0;i<900&&(player.vy>0||i<3);i++){step(dt);top=Math.max(top,pos.y)}return top-from}
   const power=(kind,hold=9)=>{at();abilities.stack.length=0;abilities.stack.push(kind);charging.pressPower();abilities.charge=Math.min(hold,abilities.duration);charging.releasePower()}
   const run=s=>{at();surf.startSurf(s)}

   const glide=h=>{game.equipment.find('wingsuit');game.equipment.select('wingsuit');at(h);player.grace=0;player.prepared=true;for(let i=0;i<9&&!player.flight;i++)step(dt)}
   both('gravityScale',1.5,()=>drop(8).time)
   both('oldGravity',true,()=>drop(8).time)
   both('noCrash',true,()=>{const fall=drop(30).crash;glide(40);for(let i=0;i<1800&&player.flight;i++)step(dt);return fall||!!player.crash})
   // Super Run counts down one second per second. Long frames always hit the game's own limit.
   both('timeScale',.5,()=>{run(20);session.paused=false;frames_(1,1000);const from=powerState.surfTime;frames_(10,1000);return from-powerState.surfTime})
   both('jumpPowerScale',1.5,()=>rise(()=>{at();charging.pressJump()}))
   both('speedScale',1.5,()=>{at();keys.add('KeyW');controls.touchSprint=true;for(let i=0;i<360;i++)step(dt);const v=Math.hypot(player.vx,player.vz);keys.clear();return v})
   both('chainWindowScale',2,()=>{at();player.vz=-14;player.airTime=1;player.contact=.4;player.chain=0;keys.add('KeyW');controls.touchSprint=true;charging.pressJump();step(dt);keys.clear();return player.chain})
   both('chainAirTime',.1,()=>{at();player.vz=-14;player.airTime=.2;player.contact=.05;player.chain=0;keys.add('KeyW');controls.touchSprint=true;charging.pressJump();step(dt);keys.clear();return player.chain})
   both('jumpHeightScale',.5,()=>rise(()=>power('jump')))
   both('dashDistanceScale',.5,()=>{power('dash');const z=pos.z;for(let i=0;i<240&&powerState.dash;i++)step(dt);return Math.abs(pos.z-z)})
   for(const [key,kind] of [['jumpChargeScale','jump'],['dashChargeScale','dash']])both(key,.5,()=>{at();abilities.stack.push(kind);charging.pressPower();let n=0;while(abilities.fraction<1&&n<400){step(dt);n++}charging.releasePower();return n*dt})
   // Gravity under the powers.
   const flowJump=()=>{at();powerState.flowTime=4;abilities.stack.length=0;abilities.stack.push('jump');charging.pressPower();abilities.charge=abilities.duration;charging.releasePower()}
   const calm=()=>{powerState.flowTime=powerState.surfTime=0;powerState.floating=false}
   const lightDrop=(h,key)=>{at(h);powerState[key]=20;let n=0;while(!player.ground&&!player.crash&&n<2400){step(dt);n++}const crash=!!player.crash;calm();return {time:n*dt,crash}}
   both('flowLiftsJump',false,()=>{const top=rise(flowJump);calm();return top})
   both('flowGravityScale',.5,()=>lightDrop(8,'flowTime').time)
   both('surfGravityScale',.5,()=>lightDrop(8,'surfTime').time)
   both('lightFall',16,()=>lightDrop(20,'flowTime').crash)
   both('infinitePowers',true,()=>{abilities.stack.length=0;power('dash');const dash=abilities.stack.length;abilities.stack.length=0;at();abilities.stack.push('surf');charging.pressPower();return dash+abilities.stack.length})
   both('infiniteSurf',true,()=>{run(20);for(let i=0;i<240;i++)step(dt);return 20-powerState.surfTime})
   both('surfDrainScale',.5,()=>{run(20);for(let i=0;i<240;i++)step(dt);return 20-powerState.surfTime})
   both('surfDuration',40,()=>{at();abilities.stack.length=0;abilities.stack.push('surf');charging.pressPower();return powerState.surfTime})
   both('surfSpeedScale',.5,()=>{run(20);keys.add('KeyW');for(let i=0;i<60;i++)step(dt);const v=Math.hypot(player.vx,player.vz);keys.clear();return v})
   both('flightSpeedScale',.5,()=>{glide(90);for(let i=0;i<300;i++)step(dt);return Math.hypot(player.vx,player.vz)})
   both('flightSinkScale',.5,()=>{glide(90);for(let i=0;i<300;i++)step(dt);return -player.vy})
   both('anyAltitudeFlight',true,()=>{at(6);player.grace=0;game.equipment.find('glider');game.equipment.select('glider');flightGearControls.useEquipment();return !!player.flight})
   both('pickupRadiusScale',2,()=>{at();const ring={visible:true,area:rings[0].area,position:pos.clone()};ring.position.x+=3.6;ring.position.y++;rings.push(ring);step(dt);rings.pop();return !ring.visible})
   both('wallRunDurationScale',.5,()=>{at(14);const wall={x:pos.x+1,z:pos.z,w:1,d:400,y:pos.y+40,striped:true};platforms.push(wall);game.collision.indexPlatforms();player.yaw=-.2;player.vx=2;player.vz=-14;keys.add('KeyW');controls.touchSprint=true;let longest=0;for(let i=0;i<300&&!player.ground;i++){step(dt);longest=Math.max(longest,player.runTime)}keys.clear();platforms.splice(platforms.indexOf(wall),1);game.collision.indexPlatforms();return longest})
   const flow=()=>{at();abilities.points=0;abilities.stack.length=0}
   both('flowGainScale',2,()=>{flow();abilities.link(3);abilities.link(4);return abilities.points})
   both('flowBoltGain',9,()=>{flow();const bolt={o:{position:pos.clone(),visible:true},y:pos.y+1,cooldown:0};bolts.push(bolt);step(dt);bolts.splice(bolts.indexOf(bolt),1);return abilities.points})
   both('flowMax',6,()=>{flow();abilities.gain(6);return +abilities.full})
   both('alwaysFullFlow',true,()=>{flow();step(dt);return abilities.points})
   both('extraSlots',1,()=>abilities.capacity)
   const has=abilities.has;abilities.has=()=>false
   both('flowAlwaysEnabled',true,()=>{flow();abilities.store('surf');return abilities.stack.length})
   abilities.has=has
   // Camera. A paused frame draws the camera without moving the game.
   const {camera,scene,canvas}=game
   const look=(run=0)=>{at();player.pitch=.15;player.camY=pos.y;if(run){keys.add('KeyW');controls.touchSprint=true}for(let i=0;i<240;i++)step(dt);session.paused=false;frames_(12,1000);const fov=camera.fov;keys.clear();session.paused=true;frames_(1);session.paused=false;return {fov,x:camera.position.x-pos.x,y:camera.position.y-pos.y,z:camera.position.z-pos.z}}
   both('cameraFov',20,()=>look().fov)
   both('cameraSpeedZoom',0,()=>look(1).fov)
   both('cameraDistance',2,()=>look().z)
   both('cameraHeight',4,()=>look().y)
   both('cameraSide',2,()=>look().x)
   both('cameraThroughWalls',true,()=>{const wall={x:spot.x,z:spot.z+6,w:20,d:2,y:spot.y+20};platforms.push(wall);game.collision.indexPlatforms();const z=look().z;platforms.splice(platforms.indexOf(wall),1);game.collision.indexPlatforms();return z})
   both('lookSpeed',2,()=>{at();controls.drag=1;const from=player.yaw;canvas.onpointermove({pointerId:1,movementX:-100,movementY:0});controls.drag=null;return player.yaw-from})
   both('haze',0,()=>{look();return scene.fog.density})
   // Sliding, on one even hill at each end of the range.
   const {height}=surface,{fieldFloor}=game
   const slopeAt=(x,z,r)=>[(height(x+r,z)-height(x-r,z))/2/r,(height(x,z+r)-height(x,z-r))/2/r]
   const hill=(lo,hi,size=3)=>{for(let i=1;i<150000;i++){const x=(i*.754877%1*2-1)*300,z=(i*.569841%1*2-1)*300;if(!water.wet(x,z)&&[.3,1,2,size].every(r=>{const g=Math.hypot(...slopeAt(x,z,r));return g>lo&&g<hi})&&!platforms.some(p=>p.y<300&&Math.abs(p.x-x)<p.w/2+5&&Math.abs(p.z-z)<p.d/2+5))return [x,z]}throw Error('no hill')}
   const easy=hill(1.3,1.6),steep=hill(1.7,2.7,7)
   // The third argument steers straight across the hill.
   const slide=([x,z],n,across)=>{keys.clear();player.crash=null;const [a,b]=slopeAt(x,z,1);fieldFloor.y=height(x,z);warp.place(x,fieldFloor.y,z,Math.atan2(-b,a),fieldFloor);player.slopeKick=null;player.loose=0;if(across)keys.add('KeyW');for(let i=0;i<n;i++)step(dt);keys.clear()}
   const pace=spot=>{let top=0;slide(spot,0);for(let n=0;n<150;n++){step(dt);if(player.sliding)top=Math.max(top,Math.hypot(player.vx,player.vz)*Math.hypot(1,player.fall.grade))}return top}
   both('noSliding',true,()=>{slide(easy,40);return player.sliding})
   both('slideGrade',2,()=>{slide(easy,40);return player.sliding})
   both('fallGrade',1.3,()=>{slide(easy,5);return player.slipping})
   both('slideSlowest',18,()=>pace(easy))
   both('slideFastest',52,()=>pace(steep))
   both('slideDrift',10,()=>{slide(easy,40,true);const {fall}=player;return Math.abs(player.vz*fall.x-player.vx*fall.z)})
   both('slideFoothold',.4,()=>{let n=1;for(;n<100;n++){slide(easy,n);if(player.sliding)break}return n*dt})
   both('slideKickScale',1.5,()=>{slide(easy,30);player.buffer=.15;step(dt);return player.vy})
   out.restored=JSON.stringify(mechanics)===original
   out.names=Object.keys(out).filter(k=>k!=='restored').length
   return out
  })
  if(process.env.DETAIL)console.log(result)
  const near=(key,a,b,slack=.06)=>{const [x,y]=result[key];assert(Math.abs(x-a)<=a*slack+.02&&Math.abs(y-b)<=b*slack+.02,key+' '+x+' '+y+' expected '+a+' '+b)}
  near('gravityScale',Math.sqrt(16/36),Math.sqrt(16/54));near('oldGravity',Math.sqrt(16/36),Math.sqrt(16/24))
  assert.deepEqual(result.noCrash,[true,false])
  near('speedScale',15,22.5)
  near('jumpHeightScale',30,15)
  near('flowLiftsJump',30*36/25.2,30);assert.deepEqual(result.lightFall,[false,true])
  near('flowGravityScale',Math.sqrt(16/25.2),Math.sqrt(16/12.6));near('surfGravityScale',Math.sqrt(16/24),Math.sqrt(16/12))
  near('jumpPowerScale',10.3**2/72,10.3**2*2.25/72,.09)
  near('dashDistanceScale',27,13.5,.12)
  near('jumpChargeScale',1.25,.625);near('dashChargeScale',.9,.45)
  assert.deepEqual(result.infinitePowers,[0,2])
  assert.equal(await page.evaluate(()=>{const {switches}=skyboundDev,{superRun}=game.mechanics;switches.set('infiniteSurf',true);const cost=superRun.hillDrain+superRun.climbDrain+superRun.slopeJumpCost;switches.reset();return cost}),0,'hills are free too')
  near('surfDrainScale',2,1);assert(result.infiniteSurf[0]>1.8&&result.infiniteSurf[1]===0)
  assert.deepEqual(result.surfDuration,[20,40]);near('surfSpeedScale',22.5,11.25)
  near('flightSpeedScale',25,12.5);near('flightSinkScale',7,3.5)
  near('wallRunDurationScale',1.3,.65)
  assert(result.timeScale[0]>.3);near('timeScale',result.timeScale[0],result.timeScale[0]/2)
  for(const key of ['anyAltitudeFlight','pickupRadiusScale'])assert.deepEqual(result[key],[false,true],key)
  assert.deepEqual(result.chainWindowScale,[0,1]);assert.deepEqual(result.chainAirTime,[0,1])
  assert.deepEqual(result.flowGainScale,[4,8]);assert.deepEqual(result.flowBoltGain,[4,9]);assert.deepEqual(result.flowMax,[0,1])
  assert.deepEqual(result.alwaysFullFlow,[0,9]);assert.deepEqual(result.extraSlots,[2,3]);assert.deepEqual(result.flowAlwaysEnabled,[0,1])
  near('cameraFov',56,76);near('cameraSpeedZoom',74,56);near('cameraDistance',result.cameraDistance[0],result.cameraDistance[0]*2)
  near('cameraHeight',result.cameraHeight[0],result.cameraHeight[0]+2.27);near('cameraSide',0,2);near('lookSpeed',.6,1.2)
  assert(result.cameraThroughWalls[0]<5.1&&result.cameraThroughWalls[1]>6,'camera walls '+result.cameraThroughWalls)
  assert(result.haze[0]>0&&result.haze[1]===0)
  for(const key of ['noSliding','slideGrade'])assert.deepEqual(result[key],[true,false],key)
  assert.deepEqual(result.fallGrade,[false,true])
  for(const key of ['slideSlowest','slideFastest','slideDrift'])assert(result[key][0]>1&&result[key][1]>result[key][0]*1.15,key+' '+result[key])
  near('slideFoothold',.125,.4);near('slideKickScale',7.2,10.95)
  assert(result.restored,'reset returns every value')
  // Lava needs the volcano.
  const lava=await page.evaluate(()=>{const {warp,switches}=skyboundDev;warp.toWorld(2);const dip=on=>{switches.set('noLavaBurn',on);game.player.crash=null;warp.place(-276,6,-278);for(let i=0;i<600&&!game.player.crash;i++)game.step(1/120);return !!game.player.crash?.burning};const r=[dip(false),dip(true)];switches.reset();return r})
  assert.deepEqual(lava,[true,false],'lava')
  const total=await page.evaluate(()=>{const bad=[];for(const [k,v] of [['nope',1],['gravityScale','2'],['gravityScale',NaN]])try{skyboundDev.switches.set(k,v);bad.push(k)}catch{}return bad})
  assert.deepEqual(total,[],'invalid switches are refused')
  assert.equal(result.names+1,49,'every switch is covered')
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
   // Empty heights over a volcano and a lake find the nearest safe ground instead.
   warp.toWorld(2);check('volcano',()=>warp.toCoords(-276,NaN,-278))
   warp.toWorld(0);let lake=null
   for(let x=-300;x<300&&!lake;x+=6)for(let z=-300;z<300&&!lake;z+=6)if(game.water.deepWater(x,z))lake=[x,z]
   if(!lake)failures.push('no lake to test');else check('lake',()=>warp.toCoords(lake[0],NaN,lake[1]))
   const was=pos.clone();for(const y of [NaN,5]){let said='';try{warp.toCoords(900,y,900)}catch(e){said=e.message}if(!/outside/.test(said))failures.push('left the world')}
   if(was.distanceTo(pos))failures.push('moved anyway')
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
    const state=await page.evaluate(()=>({mode:game.session.mode,world:game.region.worldIndex,counts:game.closet.counts.slice(0,3),tour:!!game.tour.active,lesson:!!document.querySelector('#lesson[open]'),crash:!!game.player.crash}))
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
  await page.reload();await ready(page)
  // A ring earned since the page loaded is part of the real save.
  await page.evaluate(()=>{const r=game.rings.find(r=>r.visible).position;game.pos.set(r.x,r.y-1,r.z);ticks(2)})
  const real=await saveOf(page);assert(await page.evaluate(()=>game.closet.counts[0])>0)
  assert.equal(await page.evaluate(()=>skyboundDev.backup.testing),false)
  await page.evaluate(()=>{const {warp}=skyboundDev;warp.toLandmark(0,3);ticks(30);window.was=[game.pos.x,game.pos.y,game.pos.z]})
  await showTools(page)
  const was=await page.evaluate(()=>was)
  await tab(page,'Collectibles')
  await page.getByRole('button',{name:'One before Portal, 199 rings'}).first().click()
  assert.match(await page.textContent('.dtStats'),/Rings 199\/300/)
  assert.deepEqual(await saveOf(page),real,'edits wait for Apply')
  await page.getByRole('button',{name:'Discard'}).click()
  assert.match(await page.textContent('.dtStats'),/Rings [1-9]\/300/)
  await page.getByRole('button',{name:'One before Portal, 199 rings'}).first().click()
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
  for(const bad of ['nope','[]','{}','{"other":"1"}','{"skybound-onboarding-v1":"{"}','{"skybound-highland-outfits-v1":"\\"x\\""}','{"skybound-highland-outfits-v1":"{\\"rings\\":5}"}','{"skybound-lessons-1":"{}"}','{"skybound-auto-run":"on"}','{"skybound-save-version":"0"}']){
   await raw.fill(bad);await page.getByRole('button',{name:'Apply JSON & Reload'}).click()
   assert.match(await page.textContent('.dtStatus'),/Invalid save/,bad)
   assert.deepEqual(await saveOf(page),edited,'bad save changed nothing: '+bad)
  }
  await page.getByRole('button',{name:'Wipe All Save Keys'}).click()
  await refreshing(page,()=>page.getByRole('button',{name:'Click again to confirm wipe'}).click())
  assert.equal(await page.evaluate(()=>game.journey.phase),'welcome')
  // Training has to build Highland to list its rings, and says so.
  await page.evaluate(()=>{if(!document.querySelector('#devTools').open)skyboundDev.open()});await tab(page,'Collectibles')
  assert.match(await page.textContent('.dtStatus'),/Restarted your level/);assert(await page.evaluate(()=>game.session.mode)>0)
  await refreshing(page,()=>page.evaluate(()=>skyboundDev.restore()))
  assert.deepEqual(await saveOf(page),real,'restore returns the exact save')
  assert.deepEqual(await page.evaluate(()=>[skyboundDev.backup.testing,skyboundDev.switches.get('noCrash')]),[false,false])
  // Keeping a save with a setting still on protects what was just kept.
  await page.evaluate(()=>skyboundDev.save.setCount(0,40));await refreshing(page,()=>page.evaluate(()=>skyboundDev.apply()))
  await tab(page,/Physics/);await page.locator('.dtToggleCard',{hasText:'No Fall'}).click()
  await page.getByRole('button',{name:'Keep This Save'}).click();await page.getByRole('button',{name:'Replace my real save?'}).click()
  const kept=await saveOf(page);assert.equal(await page.evaluate(()=>skyboundDev.backup.testing),true)
  await page.evaluate(()=>localStorage.setItem('skybound-auto-run','on'))
  // Restoring reloads other tabs, so an old test save can't be written back.
  const other=await page.context().newPage();await other.goto(page.url());await ready(other)
  await Promise.all([other.waitForEvent('load'),refreshing(page,()=>page.evaluate(()=>skyboundDev.restore()))])
  assert.deepEqual(await saveOf(page),kept);await ready(other);await other.close()
  await page.evaluate(s=>{for(const k of Object.keys(localStorage))if(/^skybound-(?!dev-)|^valley-/.test(k))localStorage.removeItem(k);for(const [k,v] of Object.entries(s))localStorage.setItem(k,v)},real)
  await page.reload();await ready(page)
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
  for(const [text,want] of [['gravity',/36 m\/s²/],['saffron amber',/Amber Gate/],['wall garden',/Play/],['seafoam',/Before Seafoam Outfit/],['json',/Raw Save/],['zzzz',/Nothing matches/]])
   assert.match(await find(text),want,text)
  await page.keyboard.press('Escape');assert.equal(await page.inputValue('.dtSearch'),'');assert((await state()).open,'Escape clears the search first')
  // Real values, exact numbers, and arrow keys that keep working.
  await find('gravity');await page.getByLabel('Gravity amount',{exact:true}).fill('1.5');await page.keyboard.press('Enter')
  assert.equal(await page.evaluate(()=>game.mechanics.gravity.normal),54)
  assert.match(await page.textContent('.dtBody'),/54 m\/s².*normally 36 m\/s²/s)
  await page.getByLabel('Gravity amount',{exact:true}).fill('99');await page.keyboard.press('Enter')
  assert.equal(await page.evaluate(()=>skyboundDev.switches.get('gravityScale')),2,'kept in range')
  await page.getByRole('slider',{name:'Gravity',exact:true}).focus()
  for(let i=0;i<4;i++)await page.keyboard.press('ArrowLeft')
  assert.equal(await page.evaluate(()=>skyboundDev.switches.get('gravityScale')),1.8);assert.equal(await focused(),'Gravity')
  await page.getByRole('button',{name:'Reset Gravity 64.8 m/s²'}).click()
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

 async tuning(){
  const page=await tools({arg:{puzzles:'all'},size:[1280,820]})
  await page.evaluate(()=>{window.copied='';Object.defineProperty(navigator,'clipboard',{value:{writeText:async t=>{copied=t}}});frames_(2)})
  // The bar fills in real time, so give it two seconds.
  const flow=()=>page.evaluate(async()=>{for(let i=0;i<20;i++){await new Promise(r=>setTimeout(r,100));frames_(1)}return {blocks:document.querySelectorAll('#cells>i').length,on:document.querySelectorAll('#lit .set').length,wide:document.querySelector('#points').offsetWidth}})
  // The Flow bar has one block a point, and shrinking it drops the extra points.
  const normal=await flow();assert.equal(normal.blocks,9)
  await page.evaluate(()=>{skyboundDev.switches.set('flowMax',20);game.abilities.points=20});const big=await flow()
  assert.deepEqual([big.blocks,big.on],[20,20]);assert(big.wide>normal.wide)
  await page.evaluate(()=>{skyboundDev.switches.set('flowMax',5);ticks(1)});const small=await flow()
  assert.deepEqual([small.blocks,small.on],[5,5]);assert(small.wide<normal.wide)
  // C flips between the normal game and your settings, and changes nothing you set.
  await page.evaluate(()=>{const s=skyboundDev.switches;s.reset();s.set('gravityScale',1.5);s.set('noCrash',true);s.set('alwaysFullFlow',true)})
  const feel=()=>page.evaluate(()=>({g:game.mechanics.gravity.normal,crash:game.mechanics.falling.canCrash,kept:skyboundDev.switches.get('gravityScale'),pill:document.querySelector('#devCompare').textContent}))
  const mine={g:54,crash:false,kept:1.5,pill:'Your settingsC'}
  await page.keyboard.press('`');await page.keyboard.press('`')
  assert.deepEqual(await feel(),mine)
  await page.keyboard.press('c');assert.deepEqual(await feel(),{g:36,crash:true,kept:1.5,pill:'Normal gameC'})
  await page.evaluate(()=>{game.abilities.points=0;ticks(1)});assert.equal(await page.evaluate(()=>game.abilities.points),0,'cheats pause too')
  await page.click('#devCompare');assert.deepEqual(await feel(),mine)
  // Copying lists your settings and the real numbers, even while comparing.
  await page.keyboard.press('c');await page.keyboard.press('`')
  await page.getByRole('button',{name:'Copy Changes'}).click()
  assert.equal(await page.evaluate(()=>copied),['Skybound settings','- Always Full Flow: on','- No Fall / Impact Crash: on','- Gravity: 54 m/s² (normally 36 m/s²)','','src/core/mechanics.js','gravity.normal: 36 → 54','gravity.flowCharge: 25.2 → 37.8','gravity.superRun: 24 → 36','gravity.wingsuitOpening: 22 → 33','falling.canCrash: true → false'].join('\n'))
  await page.getByRole('button',{name:'Use My Settings'}).click();assert.deepEqual(await feel(),mine)
  await page.getByRole('button',{name:'Compare With Normal'}).click()
  await page.getByRole('button',{name:'Reset All'}).click();assert(!(await page.isVisible('#devCompare')))
  await page.context().close()
 },

 async camera(){
  const page=await tools({size:[1280,820],draw:true})
  await page.evaluate(()=>{skyboundDev.warp.toLandmark(0,3);ticks(60);frames_(2)})
  const look=()=>page.evaluate(()=>{frames_(2);const {camera:c,pos,player,session,runner}=game;return {x:c.position.x-pos.x,y:c.position.y-pos.y,z:c.position.z-pos.z,cam:c.position.toArray(),at:pos.toArray(),yaw:player.yaw,paused:session.paused,runner:runner.visible}})
  // Six views, each where it says it is.
  await page.evaluate(()=>{game.player.yaw=0})
  const views=[];for(let i=0;i<6;i++){views.push(await look());await page.keyboard.press('v')}
  const [normal,first,front,left,right,above]=views
  assert(normal.z>3&&normal.runner,'behind');assert(Math.hypot(first.x,first.z)<.1&&!first.runner,'first person hides the runner')
  assert(front.z<-3,'front');assert(left.x<-3&&right.x>3,'sides');assert(above.y>10,'above')
  assert(Math.abs((await look()).z-normal.z)<.5,'back to normal')
  // The free camera flies while the game stands still.
  const before=await look()
  await page.keyboard.press('f');await page.keyboard.down('w')
  for(let i=0;i<12;i++){await page.evaluate(()=>frames_(1));await page.waitForTimeout(30)}
  await page.keyboard.up('w');const flown=await look()
  assert(flown.paused);assert.deepEqual(flown.at,before.at,'the runner stays put')
  assert(Math.hypot(...flown.cam.map((v,i)=>v-before.cam[i]))>1.5,'the camera moved')
  await page.mouse.move(640,400);await page.mouse.down();await page.mouse.move(840,430,{steps:4});await page.mouse.up()
  const turned=await page.evaluate(()=>({free:skyboundDev.view.free.yaw,yaw:game.player.yaw}))
  assert(Math.abs(turned.free)>.5&&turned.yaw===before.yaw,'dragging turns only the camera')
  // It survives the menu, and Escape leaves without opening the pause menu.
  await page.keyboard.press('`');assert(await page.isVisible('#devTools'));await page.keyboard.press('`')
  assert((await look()).paused,'still frozen after the menu')
  await page.keyboard.press('Escape');const back=await look();assert(!back.paused);assert(!(await page.isVisible('#overlay')))
  // G lands the runner on safe ground under the camera.
  await page.keyboard.press('f');await page.evaluate(()=>{const {free}=skyboundDev.view;free.spot.x+=12;free.spot.z+=12;window.spot=free.spot.clone()})
  await page.keyboard.press('g')
  const landed=await page.evaluate(()=>{ticks(180);const {pos,player,session}=game;return {far:Math.hypot(pos.x-spot.x,pos.z-spot.z),crash:!!player.crash,paused:session.paused,open:[...document.querySelectorAll('dialog[open]')].map(d=>d.id)}})
  assert(landed.far<12&&!landed.crash&&!landed.paused&&!landed.open.length,'landed '+JSON.stringify(landed))
  // A clear screen, with menus still there, and a real picture.
  await page.keyboard.press('h');assert(!(await page.isVisible('#pause')));await page.keyboard.press('`');assert(await page.isVisible('#devTools'));await page.keyboard.press('`')
  await look()
  const [file]=await Promise.all([page.waitForEvent('download'),page.keyboard.press('p')])
  assert.match(file.suggestedFilename(),/^skybound-highland-park-\d+\.png$/)
  const png=readFileSync(await file.path());assert(png.length>100000,'picture is blank: '+png.length)
  if(shots)await file.saveAs(shots+'picture.png')
  await page.keyboard.press('h');assert(await page.isVisible('#pause'))
  await page.context().close()
 },

 async shapes(){
  const page=await tools({size:[1280,820],draw:true})
  const shown=()=>page.evaluate(()=>({in:!!skyboundDev.shapes.group.parent,lines:skyboundDev.shapes.size.lines}))
  assert.equal((await shown()).in,false,'off to start with')
  await page.evaluate(()=>frames_(2));await page.keyboard.press('b');assert((await shown()).in);assert((await shown()).lines>100)
  await page.keyboard.press('b');assert.equal((await shown()).in,false)
  // Walk the runner into real boxes. They must stop exactly at the drawn face.
  const result=await page.evaluate(async()=>{
   const {shapes,warp}=skyboundDev,{pos,player,platforms,keys,mechanics,rings}=game,out={gaps:[],pickup:[]}
   shapes.set({solid:true,pickup:true,gate:true})
   const box={x:0,z:244,y:305,w:4,d:4,kind:'house'},floor={x:0,y:300,z:250,w:80,d:80}
   platforms.push(floor,box);game.collision.indexPlatforms()
   for(const [x,z,yaw,axis] of [[0,250,0,'z'],[-6,244,-Math.PI/2,'x']]){
    warp.place(x,300,z,yaw);keys.add('KeyW');for(let i=0;i<240;i++)step1();keys.clear()
    const face=axis==='z'?box.z+box.d/2:box.x-box.w/2
    out.gaps.push(Math.abs(pos[axis]-face)-.23)
   }
   function step1(){ticks(1)}
   // A drawn corner of the box is where the box really is.
   shapes.set({pickup:false,gate:false})
   const spots=()=>{const a=shapes.group.children[2].geometry.attributes.position,l=[];for(let i=0;i<a.count;i++)l.push([a.getX(i),a.getY(i),a.getZ(i)]);return l}
   out.corner=spots().some(([x,y,z])=>Math.hypot(x-2,y-305,z-246)<.001)
   platforms.splice(platforms.indexOf(floor),2);game.collision.indexPlatforms()
   // The drawn pickup ring is the distance that collects.
   shapes.set({solid:false,pickup:true})
   const r=rings.find(r=>r.visible).position;warp.place(r.x+30,r.y+20,r.z)
   shapes.set({pickup:true})
   out.pickup=spots().filter(([x,,z])=>Math.abs(Math.hypot(x-r.x,z-r.z)-mechanics.pickups.reach)<.001).length
   // Bolts, jigsaw pieces and powers are collected just inside their drawn edge, not outside.
   const edge=(p,top)=>Math.max(...spots().filter(s=>Math.abs(s[1]-top)<.001).map(([x,,z])=>Math.hypot(x-p.x,z-p.z)).filter(d=>d<3))
   const {bolts,tide,abilities}=game,bolt=bolts.find(b=>b.cooldown<=0)
   out.reach={}
   const probe=(name,p,y,top,taken,again)=>{warp.place(p.x,y,p.z);shapes.set({pickup:true});const r=edge(p,top);out.reach[name]=[r+.03,r-.03].map(d=>{again();pos.set(p.x+d,y,p.z);player.vx=player.vz=player.vy=0;ticks(1);return taken()})}
   if(bolt)probe('bolt',bolt.o.position,bolt.y-1,bolt.y+1.7,()=>bolt.cooldown>1,()=>{bolt.cooldown=0})
   const power=abilities.items.find(i=>i.root.visible&&!i.pad&&!i.refill)
   if(power)probe('power',power,power.y-1.55,power.y+1.15,()=>abilities.stack.includes(power.kind)||power.cooldown>1,()=>{power.cooldown=0;power.taken=false;abilities.stack.length=0})
   const piece=tide.items.find(i=>i.root.visible)
   if(piece)probe('piece',piece.root.position,piece.root.position.y-1,piece.root.position.y+1.86,()=>!piece.root.visible,()=>{})
   // Every world and a level with gates and hoops.
   out.worlds=[]
   for(let w=0;w<3;w++){warp.toWorld(w);shapes.set({solid:true,pickup:true,gate:true});frames_(2);out.worlds.push(shapes.size.lines)}
   for(const id of [1,14,28]){warp.toLevel(id);shapes.set({solid:false,pickup:false,gate:true});frames_(2);out.worlds.push(shapes.size.lines)}
   out.bad=spots().some(p=>p.some(n=>!Number.isFinite(n)))
   shapes.set({solid:true,pickup:true})
   const t=performance.now();for(let i=0;i<20;i++)shapes.set({});out.ms=(performance.now()-t)/20
   return out
  })
  if(process.env.DETAIL)console.log(result)
  for(const gap of result.gaps)assert(Math.abs(gap)<.02,'stopped '+gap+' m from the drawn face')
  for(const [name,hit] of Object.entries(result.reach))assert.deepEqual(hit,[false,true],name+' reach')
  assert(Object.keys(result.reach).length>=2,'only checked '+Object.keys(result.reach));assert(result.corner);assert(result.pickup>=40);assert(!result.bad)
  result.worlds.forEach((n,i)=>assert(n>30,'place '+i+' drew '+n+' lines'))
  assert(result.ms<20,'redraw takes '+result.ms+' ms')
  await page.context().close()
 },

 // What an agent has: the console and nothing injected by the tests.
 // Gear and badge levels work from the search results.
 async finding(){
  const page=await tools({size:[1280,820]});await showTools(page)
  const find=page.locator('.dtSearch'),owns=()=>page.evaluate(()=>game.equipment.owns('wingsuit')),had=await owns()
  await find.fill('wingsuit gear');await page.locator('.dtToggleCard',{hasText:'Wingsuit'}).click()
  assert.equal(await owns(),!had,'wingsuit switch in search')
  for(const [query,label] of [['jump spam','Shortest Chain Jump'],['flow uphill','Shortest Chain Jump'],['flow gravity','Flow Charge Gravity'],['super run gravity','Super Run Gravity'],['fall damage','Light Gravity Fall Limit'],['flow super jump','Flow Charge Lifts Super Jump']]){
   await find.fill(query);assert(await page.locator('#devTools').getByText(label,{exact:true}).count(),query+' finds '+label)
  }
  const lift=page.locator('.dtToggleCard',{hasText:'Flow Charge Lifts Super Jump'});await lift.click()
  assert.equal(await page.evaluate(()=>game.mechanics.flow.liftsSuperJump),false,'switch in search')
  await find.fill('dash badge');await page.click('[aria-label="Super Dash level 3"]')
  assert.equal(await page.evaluate(()=>game.abilities.badges.level('dash')),3)
  assert.equal(await page.getAttribute('[aria-label="Super Dash level 3"]','aria-pressed'),'true')
  assert.equal(await page.locator('.dtBadgeRow').count(),1,'only the matching badge')
  await page.context().close()
 },

 async console(){
  const page=await tools()
  assert.equal(await page.evaluate(()=>skyboundDev.backup.testing),false)
  const result=await page.evaluate(()=>{
   const dev=skyboundDev,out={},said=f=>{try{f();return ''}catch(e){return e.message}}
   out.start=dev.state();dev.warp.toLandmark(0,'pine ridge');out.warped=dev.backup.testing
   const a=dev.warp.landmarks[0].find(a=>a.name==='Pine Ridge');out.pine=Math.hypot(game.pos.x-a.x,game.pos.z-a.z)<=(a.radius||55)
   out.errors=[()=>dev.warp.toLandmark(0,'Nowhere'),()=>dev.warp.toLandmark(999,0),()=>dev.switches.set('gravity',2)].map(said)
   dev.switches.set('gravityScale',2);out.gravity=[game.mechanics.gravity.normal,dev.settings().gravityScale];out.names=Object.keys(dev.settings()).length
   game.player.vx=3;game.player.vz=4;game.player.ground=null;out.moving=dev.state()
   dev.warp.toLevel(14);out.level=dev.state();return out
  })
  if(process.env.DETAIL)console.log(result)
  assert(result.warped,'a warp backs up the save');assert(result.pine)
  assert.match(result.errors[0],/Unknown landmark: Nowhere.*Pine Ridge/);assert.match(result.errors[1],/Unknown world/);assert.match(result.errors[2],/Unknown setting/)
  assert.deepEqual(result.gravity,[72,2]);assert(result.names>=30)
  assert.deepEqual([result.start.testSave,result.start.level,result.start.race],[false,null,null])
  assert.deepEqual([result.moving.speed,result.moving.onGround,result.moving.changed],[5,false,{gravityScale:2}])
  assert.deepEqual([result.level.world,result.level.level.id],[null,14]);assert(result.level.level.name);assert.equal(result.level.race.won,false)
  assert(JSON.stringify(result.level).length<700,'state stays short')
  // Gear can be locked and unlocked, and its crate comes back with the lock.
  assert.deepEqual(await page.evaluate(()=>{const {gear}=skyboundDev;skyboundDev.warp.toWorld?.(0);return [[...gear('wingsuit',false)],[...gear('glider',false)],[...gear('wingsuit')],game.equipment.selected]}),[['glider'],[],['wingsuit'],'wingsuit'])
  // Badge levels, and the extra pickups that follow the unlock switch.
  assert.deepEqual(await page.evaluate(()=>{const {badge,switches}=skyboundDev,count=()=>game.abilities.items.filter(i=>i.kind==='jump').length;badge('jump',3);let error='';try{badge('jump',4)}catch(e){error=e.message}
   const locked=count();switches.set('flowAlwaysEnabled',true);const open=count();switches.set('flowAlwaysEnabled',false);return [game.abilities.badges.level('jump'),error,open-locked>=12,count()===locked]}),[3,'Badge levels are 1, 2 and 3',true,true])
  await page.evaluate(()=>skyboundDev.badge('jump',1))
  // A setting on its own is enough to protect the save.
  await refreshing(page,()=>page.evaluate(()=>skyboundDev.restore()))
  assert.deepEqual(await page.evaluate(()=>{const was=skyboundDev.backup.testing;skyboundDev.switches.set('noCrash',true);return [was,skyboundDev.backup.testing]}),[false,true])
  await page.context().close()
 },

 async edges(){
  const page=await tools()
  const result=await page.evaluate(()=>{
   const {shapes,warp}=skyboundDev,{pos,player,platforms,charging,collision,session}=game,out={}
   const read=(child,n)=>{const a=shapes.group.children[child].geometry.attributes.position,l=[];for(let i=0;i<a.count;i++)l.push([a.getX(i),a.getY(i),a.getZ(i)]);return l}
   // Real jumps either side of the drawn line, straight on and at an angle.
   const deck={x:0,y:300,z:0,w:30,d:20,kind:'deck'};platforms.push(deck);collision.indexPlatforms()
   const jump=(x,z,vx,vz)=>{warp.place(x,300,z,Math.atan2(-vx,-vz));ticks(2);pos.set(x,300,z);player.vx=vx;player.vz=vz;player.edgeTime=0;player.contact=1;game.keys.add('KeyW');ticks(1);const armed=player.edgeTime>0;charging.pressJump();ticks(1);game.keys.clear();return [armed,player.vy]}
   shapes.set({edge:true});const line=15-1.18
   out.line=read(0).some(([x,y])=>Math.abs(x-line)<.001&&Math.abs(y-300.04)<.001)
   out.outside=jump(line-.15,0,8,0);out.inside=jump(line+.05,0,8,0)
   out.away=jump(line+.05,0,-8,0);out.slow=jump(line+.05,0,2,0)
   const s=8*Math.SQRT1_2;out.angled=[jump(line+.05,0,s,s)[0],jump(15-1.18*Math.SQRT1_2+.05,0,s,s)[0]]
   // A start deck never arms, so it has no band.
   const bands=()=>read(0).filter(([,y])=>Math.abs(y-300.04)<.001).length
   deck.kind='start';shapes.set({});out.start=[bands(),jump(line+.05,0,8,0)[0]]
   platforms.splice(platforms.indexOf(deck),1);collision.indexPlatforms()
   // Each arrow on open ground is somewhere the game agrees with.
   warp.toLandmark(0,3);shapes.set({});const arrows=read(2);out.arrows=arrows.length/6;out.wrong=0
   const floor=(()=>{warp.toCoords(-8,NaN,-247);ticks(90);return player.ground})();out.floor=floor.kind
   warp.toLandmark(0,3);shapes.set({})
   const lines=read(2).slice(-6*40);out.tried=0
   for(let i=0;i<lines.length;i+=6){const [a,b]=[lines[i],lines[i+1]];if(Math.hypot(b[0]-a[0],b[2]-a[2])<.99)continue
    pos.set(a[0],a[1]-.12,a[2]);player.ground=floor;player.vx=(b[0]-a[0])*5;player.vz=(b[2]-a[2])*5;out.tried++;if(!collision.edgeReady(5))out.wrong++}
   warp.toLandmark(0,3);const t=performance.now();for(let i=0;i<20;i++)shapes.set({});out.ms=(performance.now()-t)/20
   shapes.toggle();out.off=Object.values(shapes.config);shapes.toggle();out.back=shapes.config.edge
   return out
  })
  if(process.env.DETAIL)console.log(result)
  assert(result.line,'band drawn at the trigger line')
  assert.deepEqual([result.outside[0],result.inside[0],result.away[0],result.slow[0]],[false,true,false,false])
  assert(result.inside[1]-result.outside[1]>1.2,'edge jumps are higher')
  assert.deepEqual(result.angled,[false,true]);assert.deepEqual(result.start,[0,false])
  assert.equal(result.floor,'field');assert(result.tried>=20);assert.equal(result.wrong,0)
  assert(result.ms<20,'redraw takes '+result.ms+' ms')
  assert(!result.off.includes(true)&&result.back)
  await page.context().close()
 },

 async layouts(){
  for(const [width,height,label,touch] of [[1280,820,'desktop',false],[390,844,'portrait',true],[812,375,'landscape',true]]){
   const page=await tools({size:[width,height],touch,draw:!!shots})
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
   assert.equal(await page.evaluate(()=>matchMedia('(pointer: coarse)').matches),touch,label+' touch')
   assert.equal(await page.getByRole('tab').count(),11)
   for(let i=0;i<11;i++){
    await page.getByRole('tab').nth(i).click();await check(String(i))
    const seen=await page.evaluate(()=>{const n=document.querySelector('.dtSide').getBoundingClientRect(),b=document.querySelector('[role=tab][aria-selected=true]').getBoundingClientRect();return b.left>=n.left-1&&b.right<=n.right+1})
    assert(seen,label+' tab '+i+' is cut off')
   }
   await page.locator('.dtSearch').fill('jump');await check('search')
   await page.context().close()
  }
 },

 async menu(){
  const page=await tools({size:[1280,820],draw:true})
  assert(!(await page.isVisible('#devToolsTrigger')),'hidden while playing')
  await page.evaluate(()=>frames_(2));await page.click('#pause');await page.evaluate(()=>frames_(2))
  const gap=await page.evaluate(()=>{const b=document.getElementById('devToolsTrigger').getBoundingClientRect(),c=document.querySelector('#overlay section').getBoundingClientRect();return {top:b.top,above:c.top-b.bottom,centre:Math.abs(b.left+b.width/2-c.left-c.width/2)}})
  assert(gap.top>=4&&gap.above>=-2&&gap.centre<3,'button sits above the pause card')
  await page.click('#devToolsTrigger')
  await page.keyboard.press('Escape')
  assert(await page.isVisible('#overlay'),'still paused after closing')
  await page.evaluate(()=>frames_(2));await page.click('#devToolsTrigger')
  await tab(page,/HUD & Shapes/)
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
