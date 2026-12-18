import {celebrate,victorySeconds} from './effects/finish.js'
import {waterSpray} from './effects/spray.js'
import {hasLesson,newLesson,teach} from './levels/lessons.js'
import {curves,inCurve,contactCurve,slideCurve} from './core/curves.js'
import {waterPark,lakeLevel} from './worlds/solara-isles/wave-park.js'
import {names,levelKey,canEnter,finish,best,clearTimes,courseInfo,completed} from './levels/campaign.js'
import '../styles/progression.css'
import {createTide} from './progression/tide.js'
import {isleSites,islandEffects,islandFlights,atLava,lavaY} from './worlds/solara-isles/isles.js'
import {threshold,worlds} from './worlds/shared/portal.js'
import {riftFlights} from './worlds/saffron-rift/rift.js'
import {flightGear} from './cosmetics/flight-gear.js'
import {chargeEffect} from './effects/charge.js'
import {HARD_FALL,MIN_FLIGHT,OPEN_SUIT,OPEN_CHUTE} from './player/flight-limits.js'
import {toast,formatTime,drawProgress,showFlow,hideFlow} from './ui/hud.js'
import {Abilities} from './player/abilities.js'
import {courses} from './worlds/highland-park/speedways.js'
import {FollowCamera,baseFov} from './core/camera.js'
import {outside,drawWipe} from './core/boundaries.js'
import {roads as routes,nearRoad,riverX,waterline,bankDistance,lakeRadius} from './worlds/highland-park/valley.js'
import * as T from 'three'
import {createSession} from './progression/session.js'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import '../styles/style.css'
import '../styles/tide.css'
import {createRenderer} from './core/renderer.js'
import {createLighting} from './core/lighting.js'
import {createGeometry} from './core/geometry.js'
import {createSky} from './worlds/shared/sky.js'
import {createAvatar} from './cosmetics/avatar.js'
import {createCollections} from './worlds/shared/collections.js'
import {createHighlandTerrain} from './worlds/highland-park/terrain.js'
import {createGrid} from './worlds/shared/grid.js'
import {createWater} from './worlds/shared/water.js'
import {createPaving} from './worlds/shared/paving.js'
import {createVegetation} from './worlds/shared/vegetation.js'
import {createPlatforms} from './worlds/shared/platforms.js'
import {createRoads} from './worlds/highland-park/roads.js'
import {createSettlements} from './worlds/highland-park/settlements.js'
import {createMountain} from './worlds/highland-park/mountain.js'
import {createLandmarks} from './worlds/highland-park/landmarks.js'
import {createMarkers} from './levels/markers.js'
import {createSkyRaces} from './levels/sky-races.js'
import {createRelays} from './levels/relays.js'
import {createFlightSchool} from './levels/flight-school.js'
import {createCourses} from './levels/layout.js'
import {createLandscape} from './worlds/shared/landscape.js'
import {createControls} from './core/controls.js'
import {createMenu} from './ui/menu.js'
import {bindInput} from './core/input.js'
import {createAim} from './effects/aim.js'
import {createSpeedEffects} from './effects/speed.js'
import {createInstruments} from './ui/instruments.js'
import {createRender} from './core/render.js'
import {createWorldBuilder} from './worlds/shared/build.js'

const session={mode:0,paused:false}
const player={vx:undefined,vy:undefined,vz:undefined,yaw:undefined,pitch:undefined,ground:undefined,grace:undefined,buffer:undefined,phase:0,camY:undefined,wallTime:0,kicked:false,chain:0,impact:0,contact:1,flight:'',deploy:0,apex:0,safe:null,crash:null,swimming:false,cutAway:false,pace:0,edgeTime:0,wall:null,runTime:0,kickLock:0,climb:null,pivot:null}
const controls={stickX:0,stickZ:0,drag:undefined,stickId:undefined,touchSprint:false,sprintKey:'',lastForward:null,autoRun:false}
const powerState={surfTime:0,surfYaw:0,surfSpan:20,grade:0,superKicked:false,hover:null,dash:null,powerHold:null,boostJump:false,autoChute:false,deferredRelease:false}
const effects={action:'',actionTime:0,runMessage:false,flowFlash:0,approach:0,victoryLeft:0,airflow:0,drift:0}
const airSchool=()=>session.mode===11||session.mode===27||session.mode===28
const $=id=>document.getElementById(id)
const {scene,camera,renderer}=createRenderer()

function resize(){
 camera.aspect=innerWidth/innerHeight
 camera.fov=baseFov(camera.aspect)
 camera.updateProjectionMatrix()
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
 renderer.setSize(innerWidth,innerHeight)
}
window.onresize=resize;resize()
const {sky,sun}=createLighting({scene,renderer})

const random={seed:11}

const {rand,orange,navy,white,mint,mesh,group,box,rock,batch}=createGeometry({random})

const {scenery,clouds,cloudBatch,tradeClouds}=createSky({group,scene,rand,mesh,white,rock,box,navy,orange,batch,getFocus:()=>runner.position})

const {runner,body,limbs,wear,paint,guide,motionTrail,shadow,shadowCenter}=createAvatar({group,scene})

const world=group(scene),blocks=group(world),rings=[],platforms=[]
const {ringGeometry,gold,regions,areas,trails,coinGeometry,coinAreas,sliceAreas}=createCollections()

const grass=0x91c650,wood=0x99542c,plank=0xd58944,stone=0x9c9991,cream=0xffedca

const region={area:trails,rift:false,isles:false,selectedWorld:0,worldIndex:0,limit:320,islandRoutes:[]}

const drawEruption=islandEffects(scene)
function nearSummit(x,z){return region.isles?Math.hypot(x+276,z+278)<136:region.rift?Math.hypot(x,z)<116:Math.hypot(x-peakX,z-peakZ)<144}

const {
 peakX,peakZ,highland,pathLength,traverse,stationDistances,stations,breaks,mountainPath,
 highlandDetail,alpineHeight
}=createHighlandTerrain()

const {wideGrid,localX,localZ,grid,heights,flooded,axisIndex,height}=createGrid({region})

const park=waterPark()
const fieldFloor={kind:'field',y:0}
const route=[]

const {waterMaterial,waterMesh,waterAt,fillWater,wet,deepWater}=createWater({scene,session,region,flooded,grid,heights,axisIndex,wideGrid,height})

const spray=waterSpray(scene)

function splash(drop){
 spray.impact(pos,waterAt(pos.x,pos.z),drop)
 powerState.hover=powerState.powerHold=null;powerState.dash=null;powerState.boostJump=powerState.autoChute=false;abilities.charge=null;abilities.auto=null
 clearFlight();player.swimming=true;player.cutAway=false;player.ground=player.climb=player.pivot=null
 player.buffer=player.grace=player.edgeTime=player.wallTime=player.runTime=0
 player.pace=player.chain=0;hideFlow();player.vy=-Math.min(17,Math.sqrt(Math.max(0,drop))*1.9)
 pos.y=player.apex=waterAt(pos.x,pos.z)
 effects.actionTime=0
}
function swim(dt,dx,dz){
 if(player.buffer>0&&pos.y>=waterline-1){
 player.swimming=false;player.buffer=0;player.vy=8;player.apex=pos.y;body.position.y=body.rotation.x=0;return
 }
 player.buffer=0
 player.vx=dx*WALK;player.vz=dz*WALK
 move('x',player.vx*dt);move('z',player.vz*dt)
 const bed=height(pos.x,pos.z)
 if(!deepWater(pos.x,pos.z)){
 player.swimming=false;fieldFloor.y=bed;finishLanding(fieldFloor);player.apex=bed
 body.rotation.x=body.position.y=0
 return
 }
 const surface=waterline-.92
 player.vy=Math.min(3.8,player.vy+dt*22)
 pos.y=Math.max(bed,pos.y+player.vy*dt)
 if(pos.y<=bed)player.vy=Math.max(0,player.vy)
 if(player.vy>=0&&pos.y>=surface){pos.y=Math.max(surface,bed);player.vy=0}
 player.camY=T.MathUtils.damp(player.camY,Math.max(pos.y,waterline-1.6),7,dt)
 if(dx||dz)runner.rotation.y=Math.atan2(-dx,-dz)
 player.phase+=dt*5
 body.rotation.x=-.58;body.position.y=.17+.07*Math.sin(player.phase)
 for(const {leg,arm,k} of limbs){
 leg.rotation.x=k*.38*Math.sin(player.phase)
 arm.rotation.z=k*(.98+.42*Math.sin(player.phase));arm.rotation.x=.9*Math.cos(player.phase)
 }
}

const {paving,roads}=createPaving({region,session,traverse,breaks,pathLength,regions})

const {vegetation}=createVegetation({
 group,box,rand,mesh,rock,scene,platforms,session,route,height,wet,region,highlandDetail,
 airSchool,batch,runner
})

// Optional local runs. Start at either mint gate. Each direction has its own record.
// Leaving the area clears the attempt without interrupting exploration.
const riftAir=riftFlights(scene),isleAir=islandFlights(scene)
const trials={descent:riftAir,attempt:null,practiceGate:null}

const runs=[]
// Keep the exact record keys even when a level unloads the playground.
const practiceRecords=new Set()
const practiceKey=(name,dir)=>(region.isles?'skybound-isles-run-':region.rift?'skybound-rift-run-':'valley-')+name+(dir<0?'-reverse':'')

const gateCount=()=>session.mode?(route.at(-1)?.order||0)/4:0
const checkpoints=()=>gateCount()/2-1

function practice(name,skill,points){
 for(const dir of [1,-1])practiceRecords.add(practiceKey(name,dir))
 const run={name,skill,points}
 runs.push(run)
 for(let i=0;i<points.length;i++){
 const p=points[i],end=i===points.length-1
 p.practice=runs.length;p.stage=i
 if(!i||end){
 const neighbor=points[end?i-1:1]
 gate(p,mint,Math.abs(neighbor.x-p.x)>Math.abs(neighbor.z-p.z))
 }
 for(const dir of [1,-1]){
 const q=points[i+dir]
 if(!q)continue
 const g=group(blocks,p.x,p.y+.065,p.z)
 g.rotation.y=Math.atan2(p.x-q.x,p.z-q.z)
 for(const k of [-1,1])box(g,mint,k*.3,0,-.52,.78,.05,.21).rotation.y=-k*.54
 }
 }
}
// Trigger both ends on entry, without restarting the timer every tick.
function checkPracticeGates(){
 if(region.isles&&powerState.surfTime>0){
 const point=trials.attempt?.run.points[trials.attempt.next]
 if(point?.wave&&nearDeck(point)){practiceLanding(point);return}
 }

 if(trials.practiceGate&&withinDeck(trials.practiceGate))return
 trials.practiceGate=null
 for(const run of runs){
 for(const p of [run.points[0],run.points.at(-1)]){
 if((!p.wave||powerState.surfTime>0)&&nearDeck(p)){practiceLanding(p);return}
 }
 }
}
function practiceLanding(p){
 const run=runs[p.practice-1]
 if(!run)return
 const last=run.points.length-1
 if(p.stage===0||p.stage===last){
 if(p===trials.practiceGate)return
 trials.practiceGate=p
 }
 if(trials.attempt?.run===run&&trials.attempt.next===p.stage){
 const {dir,time}=trials.attempt
 trials.attempt.next+=dir
 if(trials.attempt.next<0||trials.attempt.next>last){
 const key=practiceKey(run.name,dir)
 let best=time
 try{best=Math.min(Number(localStorage.getItem(key))||Infinity,best);localStorage.setItem(key,best)}catch{}
 toast(run.name+(dir<0?' ←':' →')+' · '+time.toFixed(2)+'s · Best '+best.toFixed(2)+'s')
 trials.attempt=null
 }
 return
 }
 if(p.stage===0||p.stage===last){
 const dir=p.stage===0?1:-1
 trials.attempt={run,dir,next:p.stage+dir,time:0}
 toast(run.skill)
 }
}

const lowClouds=group(scene)

// Route order determines which gate is active. Only geometry determines
// whether the player is in it, even during a dash, vault or flight.
function gateAt(order=race.nextGate){
 return route.find(p=>p.order===order)
}
function withinDeck(p){
 const dx=Math.max(0,Math.abs(pos.x-p.x)-p.w/2)
 const dz=Math.max(0,Math.abs(pos.z-p.z)-p.d/2)
 return Math.hypot(dx,dz)<=(p.aerial?4:p.kind==='check'||p.kind==='finish'?2.4:1.75)
}
function nearDeck(p){
 // Allow a sprint jump to clear the lintel. Never pick up a gate from below.
 return pos.y>=p.y-1.25&&pos.y<=p.y+4.75&&withinDeck(p)
}
function gateLanding(from){
 if(!session.mode||player.vy>0)return null
 // The proximity trigger may have already fired just above this deck.
 for(const order of [race.nextGate,race.nextGate-4]){
 const p=gateAt(order)
 // A gate below a departing wingsuit is no longer a landing candidate.
 if(order<race.nextGate&&p?.takeoff&&player.flight)continue
 if(!p||p.kind==='finish'||p.pool||p.wave||p.hoop||from<p.y||pos.y>p.y||inside(p)||!withinDeck(p))continue
 pos.x=T.MathUtils.clamp(pos.x,p.x-p.w/2+.38,p.x+p.w/2-.38)
 pos.z=T.MathUtils.clamp(pos.z,p.z-p.d/2+.38,p.z+p.d/2-.38)
 return p
 }
 return null
}
function reachGate(p){
 if(!p||p!==gateAt()||race.won)return
 if(p.kind==='finish'){
 // Foot contact, not the expanded gate box or a flight over the deck.
 if(p.pool){
 if(!player.swimming||Math.hypot(pos.x-p.x,pos.z-p.z)>p.poolRadius)return
 }else if(player.ground!==p||player.climb||powerState.hover||powerState.dash||player.flight||Math.abs(pos.y-p.y)>.05||
 Math.abs(pos.x-p.x)>p.w/2||Math.abs(pos.z-p.z)>p.d/2)return
 }
 race.nextGate+=4
 if(p.kind==='check'){
 race.checkpoint=p;race.passed++;update()
 toast((p.hoop?'Air checkpoint ':'Checkpoint ')+race.passed+' / '+checkpoints())
 }else if(p.kind==='finish'){
 collectRings()
 race.won=true;effects.victoryLeft=victorySeconds
 hideFlow();toast('')
 $('status').textContent='Finished'
 celebrate()
 const firstClear=!best(session.mode)
 finish(session.mode,race.elapsed)
 if(!journey.ready&&session.mode===journey.last)journey.record(race.score)
 closet.levelReward(courseInfo(session.mode),firstClear)
 }else toast('Gate '+p.order/4+' / '+gateCount())
}
function checkProgress(){
 const p=gateAt()
 if(!p||race.won)return
 const turn=p.airLine?.[p.airIndex]
 if(turn&&player.flight){
 if(nearHoop(turn))p.airIndex++
 else if((pos.x-turn.x)*turn.nx+(pos.z-turn.z)*turn.nz>3){
 requestRespawn()
 }
 return
 }
 if(p.kind==='finish'){reachGate(p);return}
 if(p.hoop){
 if(nearHoop(p))reachGate(p)
 return
 }
 if((!p.wave||powerState.surfTime>0)&&(player.ground===p||nearDeck(p)))reachGate(p)
}

function nearHoop(p){
 // The wingsuit remains deployed while the parachute opens.
 if(player.flight!=='glide'&&!(player.flight==='chute'&&suit.visible)&&player.flight!=='land')return false
 const dx=pos.x-p.x,dz=pos.z-p.z
 if(Math.abs(dx*p.nx+dz*p.nz)>1.5)return false
 const side=dx*p.nz-dz*p.nx,vertical=pos.y+1-p.y
 if(Math.hypot(side,vertical>0?Math.max(0,vertical-2.75):vertical)>p.radius+(session.mode===27||session.mode===28?2:1))return false
 if(p.bonus)takeRing(p.bonus)
 return true
}

const race={nextGate:4,summitStage:0,summitSave:null,start:undefined,checkpoint:undefined,passed:0,score:0,elapsed:0,started:false,won:false}

const transition={wipe:0,returning:false,pendingLevel:null,pendingGuide:false}
const navigation={portalPad:undefined,atlas:undefined}

const pos=runner.position,keys=new Set()

function update(){drawProgress(race.score,race.elapsed,race.passed,checkpoints())}

const gear=flightGear(body,runner,paint)
const {suit,canopy}=gear,bolts=[]
function clearFlight(){
 player.flight='';player.deploy=0;suit.visible=canopy.visible=false
 body.position.set(0,0,0);body.rotation.set(0,0,0);body.scale.setScalar(1)
 for(const {leg,arm} of limbs){leg.rotation.set(0,0,0);arm.rotation.set(0,0,0)}
}
// Static island colliders are shared by the runner, camera and dash preview.
// Preserve insertion order when several decks overlap the same cell.
const cells=new Map(),emptyCell=[]
const cellIndex=(x,z)=>Math.floor(x/16)+128*Math.floor(z/16)
function indexIsles(){
 cells.clear()
 if(!region.isles)return
 for(const p of platforms){
 const w=p.w*.5+1,d=p.d*.5+1
 for(let x=Math.floor((p.x-w)/16);x<=Math.floor((p.x+w)/16);x++){
 for(let z=Math.floor((p.z-d)/16);z<=Math.floor((p.z+d)/16);z++){
 const key=x+128*z
 if(!cells.has(key))cells.set(key,[])
 cells.get(key).push(p)
 }
 }
 }
}
function localPlatforms(point=pos){
 return region.isles?cells.get(cellIndex(point.x,point.z))||emptyCell:platforms
}
function below(){
 let top=region.isles&&atLava(pos.x,pos.z)?lavaY:wet(pos.x,pos.z)?waterAt(pos.x,pos.z):height(pos.x,pos.z)
 for(const p of localPlatforms())if(p.y<=pos.y&&p.y>top&&inside(p))top=p.y
 return top
}
// Flow is banked separately from the current chain and from pickup cooldowns.
const abilities=new Abilities(world)
const tide=createTide(scene,()=>{session.paused=true;resetInput()},()=>abilities.capacity)
const seaFloor={kind:'surf',y:waterline}

abilities.has=kind=>tide.has(kind)
abilities.sliceCount=()=>closet.slices
// Trial pads loan the required move in levels. World pads instead demonstrate
// a locked power without changing the player's inventory.
abilities.trial=item=>{
 // Only the marked fuel gates on Tidal Lift refill a run in progress.
 if(item.refill&&powerState.surfTime>0){
 powerState.surfTime=Math.min(powerState.surfSpan,powerState.surfTime+7)
 chargeFX.fire('surf',.6)
 feedback('Run refilled',.55,true)
 return true
 }
 if(session.mode||tide.has(item.kind))return false
 if(item.kind==='jump'){
 player.ground=null;player.grace=player.wallTime=player.buffer=0;player.apex=pos.y;powerState.boostJump=true
 player.vy=Math.sqrt(48*(item.pad?35:13))
 abilities.burst('jump');chargeFX.fire('jump',.51)
 return true
 }
 const target=item.pad?.dashTo
 const angle=target?Math.atan2(pos.x-target.x,pos.z-target.z):player.yaw
 const amount=target?Math.min(30,Math.hypot(target.x-pos.x,target.z-pos.z)):17
 abilities.auto={kind:'dash',amount,angle,target}
 powerState.powerHold='auto';abilities.charge=0
 holdPower();hoverStep(0)
 return true
}
function startSurf(seconds){
 powerState.surfTime=powerState.surfSpan=Math.max(powerState.surfTime,seconds)
 powerState.surfYaw=Math.hypot(player.vx,player.vz)>2?Math.atan2(-player.vx,-player.vz):player.yaw
 if(player.swimming){
 player.swimming=false;body.rotation.x=body.position.y=0
 pos.y=player.apex=seaFloor.y=waterAt(pos.x,pos.z);player.vy=0;player.ground=seaFloor
 }
 chargeFX.fire('surf',.75)
}
function collectRun(seconds){
 if(!tide.unlocked){startSurf(seconds);return}
 abilities.store('surf')
 feedback('Super Run stored',.65,true)
}
function endSurf(){
 powerState.surfTime=powerState.grade=0;park.reset()
 if(player.ground===seaFloor)player.ground=null
 const slow=Math.min(1,RUN/Math.max(.001,Math.hypot(player.vx,player.vz)))
 player.vx*=slow;player.vz*=slow
}

const chargeFX=chargeEffect(runner)

const JUMP_HEIGHT=2.1675
// Starting a charge arrests a fall. Upward velocity finishes its arc.
function holdPower(){
 park.reset()
 powerState.hover={x:pos.x,z:pos.z,base:pos.y,rise:Math.max(0,player.vy),vx:player.vx,vz:player.vz,from:player.ground}
 player.ground=null
 player.vx=player.vy=player.vz=player.wallTime=player.grace=player.buffer=player.edgeTime=player.kickLock=0
 player.pivot=null
 powerState.autoChute=powerState.boostJump=false
 body.rotation.x=body.rotation.z=0
}
function hoverStep(dt){
 const h=powerState.hover
 h.rise=Math.max(0,h.rise-24*dt)
 h.base+=h.rise*dt
 const lift=abilities.armed==='dash'?(h.from?.85:0)+(h.from?3.35:JUMP_HEIGHT)*T.MathUtils.smoothstep(abilities.charge,0,abilities.duration):0
 let nextY=h.base+lift
 // A charged rise must respect the same overhead arches as a normal jump.
 for(const p of localPlatforms()){
 if(p.bottom===undefined||!inside(p)||pos.y+HEAD_HEIGHT>p.bottom+.001)continue
 if(nextY+HEAD_HEIGHT>=p.bottom){
 nextY=p.bottom-HEAD_HEIGHT
 h.rise=0
 }
 }
 pos.set(h.x,nextY,h.z)
 player.apex=Math.max(player.apex,pos.y)
 runner.rotation.y=player.yaw
 player.camY=T.MathUtils.damp(player.camY,pos.y,9,dt)
 for(const {arm,leg,k} of limbs){
 arm.rotation.set(-.25,0,k*(.68+.38*abilities.fraction))
 leg.rotation.x=k*.26
 }
 collectRings()
}
function choose(kind){
 if(!tide.has(kind))return
 if(!session.paused&&!transition.wipe&&!player.crash&&!portal.busy&&!powerState.powerHold)abilities.choose(kind)
}
function pressJump(){
 if(powerState.hover&&!abilities.auto&&!session.paused&&!transition.wipe&&!portal.busy){
 cancelHold();feedback('Cancelled',.42);return
 }
 if(!session.paused&&!transition.wipe&&!player.crash&&!player.flight&&!powerState.hover&&!portal.busy&&!powerState.dash)player.buffer=.19
}
function pressPower(source='keyboard'){
 if(park.riding||!abilities.armed||session.paused||transition.wipe||player.crash||player.climb||player.flight||powerState.dash||powerState.hover||portal.busy)return
 if(abilities.armed==='surf'){
 const capacity=session.mode===16?10.5:20
 if(powerState.surfTime>=capacity)return
 abilities.stack.pop();race.started=true
 startSurf(capacity)
 return
 }
 if(player.swimming)return
 powerState.powerHold=source
 abilities.charge=0
 holdPower()
 hoverStep(0)
}
function releasePower(source=powerState.powerHold){
 if(!powerState.hover||source!==powerState.powerHold||abilities.charge===null)return
 if(portal.cinematic){powerState.deferredRelease=true;return}
 if(session.paused||transition.wipe)return
 powerState.powerHold=null
 const kind=abilities.armed,amount=abilities.distance,fraction=abilities.fraction
 const h=powerState.hover
 powerState.hover=null
 abilities.charge=null
 chargeFX.fire(kind,fraction);abilities.burst(kind)
 const assisted=abilities.auto
 if(session.mode===13&&powerState.surfTime)endSurf()
 if(!assisted)abilities.stack.pop()
 else{
 player.yaw=assisted.angle
 for(const other of abilities.items)if(other.pad&&other.pad===assisted.target)other.receive=true
 abilities.auto=null
 }
 player.buffer=player.grace=player.edgeTime=player.wallTime=0
 // Each fired move owns a new fall, even during a long drop.
 player.apex=pos.y
 if(kind==='jump'){
 // Quick releases carry approach momentum. After a long hover take a fresh line.
 const carry=1-T.MathUtils.smoothstep(fraction,0,.65)
 player.vx=h.vx*carry;player.vz=h.vz*carry
 player.vy=Math.sqrt(48*amount)+.1
 powerState.boostJump=true
 }else{
 powerState.dash=plotDash(amount,player.yaw)
 runner.rotation.y=player.yaw
 player.vy=0
 }
 collectRings()
}
// Static terrain and platforms let us replay the exact path shown on release.
// Reuse the samples while aiming, then leave them untouched until arrival.
const dashPath=[new T.Vector3()]
function plotDash(amount,heading){
 const ticks=Math.ceil(amount*120/43)
 const dx=-Math.sin(heading)*amount/ticks,dz=-Math.cos(heading)*amount/ticks
 dashPath[0].copy(pos)
 let count=0
 while(count<ticks){
 const from=dashPath[count]
 const point=dashPath[count+1]??=new T.Vector3()
 point.copy(from)
 shiftAxis(point,'x',dx,false)
 shiftAxis(point,'z',dz,false)
 const bed=height(point.x,point.z)
 if(bed>point.y+.5)break
 point.y=Math.max(point.y,bed)
 count++
 if(Math.hypot(point.x-from.x,point.z-from.z)<.01)break
 }
 return {heading,count,index:0}
}
function dashStep(){
 if(powerState.dash.index<powerState.dash.count)pos.copy(dashPath[++powerState.dash.index])
 body.rotation.x=-.65
 for(const {arm,k} of limbs){arm.rotation.z=k*.45;arm.rotation.x=-1}
 collectRings()
 if(powerState.dash.index===powerState.dash.count){
 powerState.dash=null
 }
}
function enoughHeight(){
 if(pos.y-below()>MIN_FLIGHT)return true
 feedback('Need over 10 m')
 return false
}
function openQuickChute(){
 powerState.autoChute=false
 if(!enoughHeight())return
 if(powerState.surfTime)endSurf()
 powerState.boostJump=powerState.autoChute=false
 player.flight='land';player.deploy=OPEN_CHUTE;player.vy=-3
 canopy.visible=true;suit.visible=false;canopy.scale.setScalar(1)
}

function canFly(){
 return !player.ground&&!player.swimming&&!player.climb&&!powerState.hover&&!powerState.dash&&!player.crash&&!session.paused&&!portal.busy&&!transition.wipe
}
function releaseGear(){
 // Only a fully opened glider brakes a lethal fall.
 if(player.flight==='land')player.apex=pos.y
 clearFlight();player.cutAway=true;player.grace=player.wallTime=player.buffer=0
}
function toggleSuit(){
 if(session.mode===27)return
 if(!canFly())return
 if(player.flight==='glide'||player.flight==='opening'){
 releaseGear();feedback('Suit closed');return
 }
 if(!enoughHeight())return
 if(player.flight)releaseGear()
 if(powerState.surfTime)endSurf()
 powerState.boostJump=powerState.autoChute=player.cutAway=false
 player.flight='opening';player.deploy=0;suit.visible=true
 canopy.visible=false
 if(Math.hypot(player.vx,player.vz)>2)player.yaw=Math.atan2(-player.vx,-player.vz)
}
function toggleGlider(){
 if(session.mode===28)return
 if(!canFly())return
 if(player.flight==='land'||player.flight==='chute'){
 releaseGear();feedback('Glider closed');return
 }
 if(powerState.boostJump&&player.vy>0){
 if(powerState.autoChute){powerState.autoChute=false;return}
 // A queued glider still checks the actual surface at the apex.
 if(pos.y-below()+player.vy*player.vy/48>MIN_FLIGHT)powerState.autoChute=true
 else feedback('Need over 10 m')
 return
 }
 if(!enoughHeight())return
 if(powerState.boostJump){openQuickChute();return}
 if(powerState.surfTime)endSurf()
 // Q can open the canopy from free fall as well as from the suit.
 player.cutAway=false;player.flight='chute';player.deploy=0;canopy.scale.setScalar(.01);canopy.visible=true
}

function fly(dt,x,z){
 player.deploy+=dt
 if(player.flight==='opening'&&player.deploy>=OPEN_SUIT-1e-8)player.flight='glide'
 if(player.flight==='chute'&&player.deploy>=OPEN_CHUTE-1e-8){player.flight='land';suit.visible=false}
 const open=player.flight==='opening'?player.deploy/OPEN_SUIT:1
 const brake=player.flight==='land'?1:0
 const falling=player.flight==='chute'&&!suit.visible
 const roll=T.MathUtils.clamp(x,-1,1)
 player.yaw-=roll*dt*(1.65-brake*.45)
 const fromSuit=suit.visible
 const speed=fromSuit?(25-5*z)*(1-brake)+(7-5*z)*brake:7-5*z
 if(!falling){
 player.vx=T.MathUtils.damp(player.vx,-Math.sin(player.yaw)*speed,5,dt)
 player.vz=T.MathUtils.damp(player.vz,-Math.cos(player.yaw)*speed,5,dt)
 }
 // Reduce sink on low approaches so a late opening or a wide turn
 // doesn't compound into a missed final landing. Never gain altitude.
 let sink=(-7+2*z)*(1-brake)-3*brake

 const airTarget=session.mode&&gateAt()
 if(airTarget&&(airSchool()||airTarget.dive)&&player.flight!=='opening'){
 const distance=Math.hypot(airTarget.x-pos.x,airTarget.z-pos.z)
 const deficit=airTarget.y+distance*.29-pos.y
 const relief=T.MathUtils.smoothstep(deficit,2,13)
 sink*=1-.5*relief
 }
 player.vy=falling?player.vy-24*dt:player.flight==='opening'?player.vy-22*dt:T.MathUtils.damp(player.vy,sink,5,dt)
 const from=pos.y
 move('x',player.vx*dt);move('z',player.vz*dt);pos.y+=player.vy*dt
 fieldFloor.y=height(pos.x,pos.z)
 let surface=fieldFloor
 for(const p of localPlatforms())if(inside(p)&&from>=p.y&&p.y>surface.y)surface=p
 runner.rotation.y=player.yaw;body.rotation.x=fromSuit?-1.33*open*(1-brake):0
 body.position.y=fromSuit?1.05*open*(1-brake):0;body.rotation.z=-roll*.35
 for(const {leg,arm,k} of limbs){arm.rotation.set(0,0,k*(1.62+brake*.92));leg.rotation.set(.2,0,k*.18)}
 suit.scale.setScalar(Math.max(.001,open*(1-brake)))
 // The gathered canopy stays visibly narrow until the landing check switches.
 if(player.flight==='land')canopy.scale.setScalar(1)
 else if(player.flight==='chute'){
 const t=player.deploy/OPEN_CHUTE,spread=.07+.52*t*t
 canopy.scale.set(spread,.34+.63*Math.sqrt(t),spread)
 }
 player.camY=T.MathUtils.damp(player.camY,pos.y,12,dt)
 if(surface.y<pos.y)surface=gateLanding(from)||surface
 const level=waterAt(pos.x,pos.z)
 if(pos.y<=level&&surface.y<level&&deepWater(pos.x,pos.z)){
 splash(Math.max(player.apex-level,player.vy*player.vy/48));return
 }
 if(region.isles&&atLava(pos.x,pos.z)&&pos.y<=lavaY)return
 if(pos.y<=surface.y){
 pos.y=surface.y
 if(player.flight!=='land'){wreck();return}
 clearFlight();player.apex=pos.y;finishLanding(surface)
 }
}
// Verlet particles for pelvis, head, hands and feet, constrained to the torso.
function wreck(burning=false){
 if(race.won)return
 player.chain=0;powerState.hover=powerState.powerHold=null
 powerState.dash=null;powerState.boostJump=powerState.autoChute=false
 hideFlow()
 const speed=Math.hypot(player.vx,player.vz)
 clearFlight();resetInput();player.ground=null
 const nodes=[[0,.7,0],[0,1.75,0],[-.65,1,0],[.65,1,0],[-.23,.12,0],[.23,.12,0]].map(([x,y,z],i)=>{
 const p=new T.Vector3(x,y,z)
 const v=new T.Vector3((i%2?1:-1)*1.5,1.5+i*.3,-(speed*.14+y*2))
 return {p,old:p.clone().addScaledVector(v,-1/120)}
 })
 player.crash={nodes,time:0,burning};player.vx=player.vy=player.vz=0;effects.flowFlash=powerState.surfTime=0
 feedback(burning?'Lava':'Hard landing',1.45)
}
function tumble(dt){
 const {nodes}=player.crash
 for(const {p,old} of nodes){
 const delta=p.clone().sub(old).multiplyScalar(.99);old.copy(p)
 p.add(delta);p.y-=24*dt*dt
 }
 for(let i=0;i<6;i++){
 for(const [a,b,length] of [[0,1,1.05],[1,2,.94],[1,3,.94],[0,2,.84],[0,3,.84],[0,4,.68],[0,5,.68],[4,5,.52],[2,3,1.28]]){
 const u=nodes[a].p,v=nodes[b].p,d=v.clone().sub(u)
 d.multiplyScalar(.5*(1-length/Math.max(.001,d.length())))
 u.add(d);v.sub(d)
 }
 nodes.forEach(({p,old},j)=>{
 const min=j<2?.32:.12
 if(p.y<min){p.y=min;old.x+=(p.x-old.x)*.18;old.z+=(p.z-old.z)*.18}
 })
 }
 const up=nodes[1].p.clone().sub(nodes[0].p).normalize()
 body.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),up)
 body.position.copy(nodes[0].p).addScaledVector(up,-.7)
 const inv=body.quaternion.clone().invert()
 limbs.forEach(({arm,leg},i)=>{
 for(const [joint,end] of [[arm,i+2],[leg,i+4]]){
 const dir=nodes[end].p.clone().sub(body.position).applyQuaternion(inv).sub(joint.position).normalize()
 joint.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),dir)
 }
 })
 player.camY=T.MathUtils.damp(player.camY,pos.y,10,dt)
 player.crash.time+=dt
 if(player.crash.burning)body.position.y-=1.58*T.MathUtils.smoothstep(player.crash.time,.12,1.91)
 if(player.crash.time>(player.crash.burning?2.02:.95))transition.wipe=dt
}
const boltShape=new T.Shape()
boltShape.moveTo(.3,.87);for(const [x,y] of [[-.52,-.06],[-.08,-.06],[-.3,-.87],[.54,.15],[.12,.15]])boltShape.lineTo(x,y)
boltShape.closePath()
const boltGeo=new T.ExtrudeGeometry(boltShape,{depth:.09,bevelThickness:.035,bevelSize:.035,bevelSegments:1})
const boltMat=new T.MeshBasicMaterial({color:0x9dff45})
function lightning(x,y,z){
 const o=new T.Mesh(boltGeo,boltMat);o.position.set(x,y+1.15,z);world.add(o)
 bolts.push({o,y:y+1.15,cooldown:0})
}
const WALK=9, JOG=11, RUN=15, SURF_SPEED=RUN*1.5, RAMP_SECONDS=1.65

function runIncline(){
 return park.riding?Math.sin(park.tilt):powerState.grade/Math.hypot(1,powerState.grade)
}
function pickups(dt){
 effects.flowFlash=Math.max(0,effects.flowFlash-dt)
 if(powerState.surfTime>0){
 const downhill=Math.max(0,-runIncline())
 powerState.surfTime-=dt*(1-.2*downhill)
 if(powerState.surfTime<=1e-8){
 if(session.mode===16&&race.nextGate>24&&!park.flying&&!powerState.superKicked)requestRespawn()
 endSurf()
 }
 }
 tide.step(dt,pos,player.ground===seaFloor,powerState.surfTime>0,!session.mode&&!player.flight&&!powerState.dash&&!powerState.hover,collectRun)
 for(const b of bolts){
 b.cooldown-=dt
 if(b.cooldown<=0&&Math.abs(pos.y+1-b.y)<1.7&&Math.hypot(pos.x-b.o.position.x,pos.z-b.o.position.z)<1.6){
 abilities.gain(6);tide.reveal();effects.flowFlash=.78;b.cooldown=24
 }
 b.o.visible=b.cooldown<=0
 }
}

function requestRespawn(){
 if(!transition.wipe&&!player.crash&&!race.won)transition.wipe=1/120
}
function spawn(afterCrash=false){
 effects.victoryLeft=0; spray.clear()
 powerState.superKicked=false;chase.bankPitch=0
 park.reset();powerState.grade=0;abilities.flash=0
 chargeFX.reset();powerState.hover=powerState.powerHold=null;powerState.deferredRelease=false
 powerState.dash=null;powerState.boostJump=powerState.autoChute=false;abilities.charge=null;abilities.auto=null
 if(session.mode){abilities.stack.length=0;for(const p of abilities.items){p.cooldown=0;p.claimed=false}}
 transition.wipe=0;transition.returning=false
 player.pivot=null;controls.lastForward=null;controls.sprintKey=''
 trials.attempt=trials.practiceGate=null;player.swimming=player.cutAway=false;clearFlight();player.crash=null;effects.flowFlash=effects.approach=powerState.surfTime=0;tide.clearTrail()

 player.pace=0;hideFlow();player.climb=player.wall=null;player.runTime=player.edgeTime=player.kickLock=effects.actionTime=0
 player.chain=player.impact=player.wallTime=0;player.contact=1;player.kicked=false
 const p=afterCrash&&!session.mode&&race.summitSave&&nearSummit(pos.x,pos.z)?race.summitSave:afterCrash&&!session.mode&&player.safe?player.safe:race.checkpoint
 if(session.mode){race.nextGate=(race.checkpoint.order||0)+4;for(const p of route)if(p.airLine)p.airIndex=0}
 if(p.kind==='portal'||p.surface?.kind==='portal')portal.suppressUntilExit()
 for(const item of abilities.items)item.receive=false
 const heading=session.mode||p.kind==='portal'?p.heading||0:p===race.start?0:player.yaw
 pos.set(p.x,p.y,p.z+(p===race.start&&!region.worldIndex?1.25:0));player.camY=p.y
 player.apex=pos.y
 player.ground=p.surface||p
 player.safe={x:pos.x,y:pos.y,z:pos.z,surface:player.ground}
 player.vx=player.vz=player.vy=player.buffer=0;player.yaw=runner.rotation.y=heading;player.pitch=.225;player.grace=.11
 if(p.hoop){
 player.ground=null;player.grace=0
 if(session.mode===27){canopy.visible=true;canopy.scale.setScalar(1);player.flight='land';player.deploy=OPEN_CHUTE;player.vy=-3;player.vx=-7*Math.sin(player.yaw);player.vz=-7*Math.cos(player.yaw);return}
 player.flight='glide';player.deploy=OPEN_SUIT
 suit.visible=true;suit.scale.setScalar(1)
 player.vx=-25*Math.sin(player.yaw);player.vz=-25*Math.cos(player.yaw);player.vy=-7
 }
}
function cancelHold(){
 powerState.powerHold=null
 if(powerState.hover){
 // Cancelling a charge must not keep the extra height of a dash.
 player.ground=powerState.hover.from
 pos.y=powerState.hover.base
 player.vx=powerState.hover.vx;player.vz=powerState.hover.vz;player.vy=powerState.hover.rise;powerState.hover=null
 }
 abilities.charge=null;abilities.auto=null
}

// A turn at the playable boundary also turns the input frame inland.
function turn(dt){
 const p=player.pivot
 p.t=Math.min(1,p.t+dt/.165)
 const f=T.MathUtils.smoothstep(p.t,0,1)
 player.yaw=p.yawStart+f*p.angle
 const angle=p.from+f*p.angle
 const v=Math.min(19,p.speed*(1-.26*Math.sin(f*Math.PI))+1.3*f)
 player.vx=Math.sin(angle)*v;player.vz=Math.cos(angle)*v;runner.rotation.y=angle+Math.PI
 if(p.t===1){player.pivot=null;player.contact=0}
}

function feedback(text,duration=.55,duringRun=false){effects.action=text;effects.actionTime=duration;effects.runMessage=duringRun}
function inside(p,point=pos){if(p.kind==='bend')return inCurve(p,point);if(p.radius)return Math.hypot(point.x-p.x,point.z-p.z)<p.radius;return Math.abs(point.x-p.x)<p.w/2+.23&&Math.abs(point.z-p.z)<p.d/2+.23}
const STEP_HEIGHT=.8, HEAD_HEIGHT=1.96
function canStep(p,feet=pos.y){
 return player.ground&&player.vy<=0&&p.kind!=='tree'&&p.y>=feet&&p.y<=feet+(p.autoStep?1.1:STEP_HEIGHT)+.0001
}
function underDeck(p,y){
 return p.bottom!==undefined?y+HEAD_HEIGHT<p.bottom:p.kind==='bridge'&&p.y-y>2.6
}
function shiftAxis(point,axis,delta,allowStep){
 if(!delta)return false
 const old=point[axis]
 point[axis]=T.MathUtils.clamp(old+delta,-region.limit,region.limit)
 let blocked=false
 for(const p of localPlatforms(point)){
 if(p.kind==='bend'||p.y<=point.y+.001||allowStep&&canStep(p)||!inside(p,point)||underDeck(p,point.y))continue
 const cross=axis==='x'?'z':'x'
 const extent=p.radius?Math.sqrt(Math.max(0,p.radius**2-(point[cross]-p[cross])**2))+.001:(axis==='x'?p.w:p.d)/2+.231
 const edge=p[axis]-Math.sign(delta)*extent
 if((edge-old)*Math.sign(delta)>=-.002){
 point[axis]=edge
 blocked=true
 }
 }
 return blocked
}
function move(axis,delta){
 if(!shiftAxis(pos,axis,delta,true))return
 effects.approach=Math.max(effects.approach,Math.hypot(player.vx,player.vz))
 if(axis==='x')player.vx=0
 else player.vz=0
}
function nearbyWall(dx,dz,sprinting=false){
 let best=Infinity,hit=null
 for(const p of localPlatforms()){
 if(p.kind==='bend'||p.kind==='tree'||p.y<pos.y+.025||underDeck(p,pos.y))continue
 const x=pos.x-p.x,z=pos.z-p.z
 const ex=Math.abs(x)-p.w/2,ez=Math.abs(z)-p.d/2
 const axis=ex>ez?'x':'z',gap=Math.max(ex,ez)
 const n=Math.sign(axis==='x'?x:z)
 if(gap<.18||gap>.92||Math.min(ex,ez)>.18)continue
 const inward=-n*(axis==='x'?dx:dz)
 // Extend the catch slightly for a parallel sprint on a high wall.
 // Never extend vault reach or pull a head-on approach onto a wall.
 const assist=sprinting&&p.striped&&p.y-pos.y>HEAD_HEIGHT&&Math.abs(inward)<.55&&Math.abs(axis==='x'?player.vz:player.vx)>4.2
 if(inward<-.2||!assist&&(gap>.56||gap>.42&&inward<.2))continue
 // At a corner prefer a reachable lip to a closer sheer wall.
 const reachable=p.y-pos.y<=HEAD_HEIGHT&&player.apex-pos.y<HARD_FALL
 const rank=gap+(reachable?0:1)
 if(rank>=best)continue
 best=rank;hit={p,axis,n,inward,reachable,gap}
 }
 return hit
}
function edgeReady(speed){
 if(speed<3||!player.ground)return false
 const x=pos.x+player.vx/speed*1.18,z=pos.z+player.vz/speed*1.18
 if(player.ground===seaFloor)return false
 if(player.ground===fieldFloor){
 const ahead=height(x+player.vx/speed*2,z+player.vz/speed*2)
 return ahead<pos.y-.7
 }
 if(player.ground.kind==='start')return false
 return Math.abs(x-player.ground.x)>player.ground.w/2||Math.abs(z-player.ground.z)>player.ground.d/2
}
function finishLanding(floor){
 pos.y=floor.y
 if(powerState.boostJump)collectRings()
 powerState.hover=null
 powerState.boostJump=powerState.autoChute=false
 if(!player.ground&&!session.mode&&floor.kind!=='ramp'&&floor!==seaFloor&&floor.kind!=='tree'&&floor.kind!=='pad'&&floor.kind!=='field'&&player.crash===null){
 player.safe={x:floor.x,y:floor.y,z:floor.z,surface:floor}
 }
 if(!player.ground){player.wallTime=player.runTime=0;player.kicked=false;player.contact=0;player.impact=Math.min(1,Math.abs(player.vy)/14)}
 player.vy=0
 const landed=player.ground!==floor;player.ground=floor
 if(powerState.superKicked){powerState.superKicked=false;player.kickLock=0}
 if(landed){
 if(floor.launch){
 // Grant the course move before the next input event.
 abilities.tick(0,pos,floor,true)
 }
 land(floor)
 player.cutAway=false
 }
}
function mantle(dt){
 const c=player.climb
 c.t=Math.min(1,c.t+dt/c.duration)
 const f=T.MathUtils.smoothstep(c.t,0,1)
 pos.y=T.MathUtils.lerp(c.y,c.p.y,f)
 pos[c.axis]=c.from-c.n*c.travel*(.3*c.t+.7*f)
 player.camY=T.MathUtils.damp(player.camY,pos.y,14,dt)
 body.rotation.x=-.55*(1-f)
 for(const l of limbs)l.arm.rotation.x=2.7*(1-f)
 if(c.t===1){player.climb=null;finishLanding(c.p);player.apex=pos.y;effects.approach=0}
}
function land(p){
 if(race.won)return
 if(airSchool()&&p!==race.start&&p.kind!=='finish'&&!p.takeoff){requestRespawn();return}
 if(p.waveLanding){
 endSurf();player.vx=player.vz=0
 if(p.waterStart)player.yaw=runner.rotation.y=p.heading
 }
 if(!session.mode){
 if(p===seaFloor||p===fieldFloor||p.kind==='tree')return
 if(region.isles&&p.climbRoute){
 if(p.station&&p!==race.summitSave){
 race.summitStage=p.station;race.summitSave=race.checkpoint=p
 toast(isleSites[p.climbRoute][0]+' · Checkpoint '+p.station)
 }
 return
 }
 practiceLanding(p)
 if(p.kind==='pad'){player.vy=15;player.contact=1;player.ground=null;player.grace=player.buffer=0;return}
 race.checkpoint=p.summit?race.summitSave||p:race.summitSave&&nearSummit(p.x,p.z)?race.summitSave:p
 }else reachGate(p)
}
function boundaries(dt){
 if(race.won)return false
 const hoop=session.mode&&gateAt()
 const missed=hoop?.hoop&&(pos.y<hoop.y-hoop.radius-5||
 hoop.dive&&(pos.x-hoop.x)*hoop.nx+(pos.z-hoop.z)*hoop.nz>8)
 const missedFloor=session.mode&&player.ground===fieldFloor&&session.mode!==16&&pos.distanceToSquared(race.start)>64
 if(transition.wipe||session.mode&&!player.crash&&(missed||missedFloor||outside(pos,race.start,route,session.mode))){
 const before=transition.wipe
 transition.wipe+=dt
 if(before<.47&&transition.wipe>=.47){
 const time=transition.wipe
 spawn(!!player.crash)
 transition.wipe=time
 }
 if(transition.wipe>=.95){
 transition.wipe=0
 if(transition.pendingGuide){
 transition.pendingGuide=false;beginGuide()
 }
 }
 return true
 }
 if(powerState.hover)return false
 const edge=Math.max(Math.abs(pos.x),Math.abs(pos.z))
 if(edge<region.limit-9)transition.returning=false
 if(edge<region.limit-7||player.pivot?.edge||player.crash||player.climb)return false
 if(transition.returning&&edge<region.limit-4)return false
 if(!(Math.abs(pos.x)>=region.limit-7&&pos.x*player.vx>0||Math.abs(pos.z)>=region.limit-7&&pos.z*player.vz>0))return false
 transition.returning=true
 const speed=Math.hypot(player.vx,player.vz)
 // Rotate the input frame too, so holding forward continues back inland.
 if(player.flight||player.swimming){
 player.yaw+=Math.PI;player.vx=-player.vx;player.vz=-player.vz
 }else{
 player.pivot={from:Math.atan2(player.vx,player.vz),angle:Math.PI,speed,t:0,edge:true,yawStart:player.yaw}
 feedback('Turn back',.65)
 }
 return false
}

function step(dt){
 if(portal.cinematic){
 portal.tick(dt,pos,false,closet.counts)
 if(!portal.cinematic){
 closet.afterReveal()
 if(powerState.deferredRelease){powerState.deferredRelease=false;releasePower()}
 }
 return
 }
 if(boundaries(dt))return
 if(race.won){
 effects.victoryLeft=Math.max(0,effects.victoryLeft-dt)
 if(!effects.victoryLeft){menu();return}
 }
 if(!session.mode){
 const still=player.ground===navigation.portalPad&&!player.crash&&!powerState.hover&&!player.climb&&!player.pivot&&!player.buffer&&Math.hypot(player.vx,player.vz)<.08&&
 !controls.stickX&&!['KeyA','KeyD','ArrowLeft','ArrowRight'].some(k=>keys.has(k))&&
 (controls.autoRun?keys.has('KeyS')||keys.has('ArrowDown')||controls.stickZ>.3:!controls.stickZ&&!['KeyW','KeyS','ArrowUp','ArrowDown'].some(k=>keys.has(k)))
 portal.tick(dt,pos,still,closet.counts)
 if(portal.busy){resetInput();return}
 }
 movePlayer(dt)
 const water=waterAt(pos.x,pos.z)
 spray.step(dt,pos,water,player.ground===fieldFloor&&pos.y<water-.015&&wet(pos.x,pos.z),player.swimming&&pos.y>=water-1.1,player.vx,player.vz)
 if(region.isles&&atLava(pos.x,pos.z)&&pos.y<=lavaY&&!transition.wipe&&!player.crash){
 pos.y=lavaY;player.camY=pos.y;wreck(true)
 }
 if(!transition.wipe&&!player.crash&&!race.won){
 if(region.worldIndex)trials.descent.step(dt,pos,player.flight==='glide'||player.flight==='land'||player.flight==='chute'&&suit.visible,toast)
 if(session.mode)checkProgress()
 else checkPracticeGates()
 }
}
// Take the contact normal as the new forward direction. Preserve the
// outbound arc even with forward held, until the runner is clear of the wall.
function superWallKick(nx,nz){
 park.reset()
 const up=Math.min(26.4,Math.max(24,Math.hypot(player.vx,player.vy,player.vz)*1.18))
 player.yaw=powerState.surfYaw=runner.rotation.y=Math.atan2(-nx,-nz)
 player.vx=18*nx;player.vz=18*nz;player.vy=up
 player.apex=pos.y;player.ground=player.wall=null
 powerState.grade=player.wallTime=player.runTime=player.buffer=player.edgeTime=player.grace=0
 powerState.superKicked=player.kicked=true;player.kickLock=1.18
 chargeFX.fire('surf',1)
 feedback('Super wall kick',.82,true)
}
// Ride a continuous tangent. A jump or a head-on impact never starts a climb.
function rideRamp(dt,dx,dz){
 if(!powerState.surfTime)return false
 if(park.flying&&park.catchReturn(pos,player.vy))player.yaw+=Math.PI
 if(!park.riding&&(!player.ground||player.ground!==seaFloor||!park.enter(pos,player.vx,player.vz)))return false
 const v=park.advance(pos,dt,dx,dz,player.buffer>0)
 powerState.surfTime=Math.max(.001,powerState.surfTime-dt*Math.max(0,Math.sin(v.tilt))*1.65)
 player.ground=null;player.grace=player.wallTime=player.edgeTime=player.buffer=0
 player.apex=pos.y;player.camY=T.MathUtils.damp(player.camY,pos.y,18,dt)
 if(v.kick){
 superWallKick(v.nx,v.nz)
 body.rotation.x=0
 return true
 }
 player.vx=v.x;player.vz=v.z;player.vy=v.y;powerState.surfYaw=runner.rotation.y=Math.atan2(-player.vx,-player.vz)
 player.phase+=dt*32
 body.rotation.x=v.launch?0:v.tilt-.18
 for(const {leg,arm,k} of limbs){leg.rotation.x=k*Math.sin(player.phase);arm.rotation.x=-k*Math.sin(player.phase)}
 collectRings()
 return true
}
function movePlayer(dt){
 const down=(a,b)=>Number(keys.has(a)||keys.has(b))
 player.yaw+=(down('KeyZ')-down('KeyX'))*dt*2.5
 const x=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')+controls.stickX
 const back=down('KeyS','ArrowDown')+controls.stickZ
 const z=autoAdvancing()?(back>.3?0:-1):back-down('KeyW','ArrowUp')
 const input=Math.hypot(x,z)
 const dx=input?(x*Math.cos(player.yaw)+z*Math.sin(player.yaw))/input:0
 const dz=input?(z*Math.cos(player.yaw)-x*Math.sin(player.yaw))/input:0
 if(input||player.buffer>0)race.started=true
 if(race.started&&session.mode&&!race.won)race.elapsed+=dt
 effects.actionTime-=dt;player.kickLock-=dt
 if(player.crash){tumble(dt);return}
 if(!session.mode&&race.summitStage<mountainPath.length){
 const p=mountainPath[race.summitStage]
 if(pos.distanceTo(new T.Vector3(p.x,p.y,p.z))<(region.rift?5.4:7.5)){
 race.summitStage++;race.summitSave=race.checkpoint=p
 toast(p.name+'  '+race.summitStage+' / 5')
 }
 }
 if(trials.attempt){
 const q=trials.attempt.run.points[trials.attempt.next]
 if(Math.hypot(pos.x-q.x,pos.z-q.z)>(q.wave?60:47))trials.attempt=null
 else trials.attempt.time+=dt
 }
 pickups(dt)
 abilities.tick(dt,pos,player.ground,!player.swimming&&!player.flight&&!powerState.hover)
 if(powerState.hover){
 if(abilities.auto)player.yaw=abilities.auto.angle
 hoverStep(dt)
 if(abilities.auto&&abilities.charge>=abilities.duration-1e-8)releasePower('auto')
 return
 }
 if(powerState.dash){dashStep();return}
 if(powerState.autoChute&&player.vy<=0)openQuickChute()
 if(player.swimming){
 if(session.mode&&!race.won){requestRespawn();return}
 swim(dt,dx,dz)
 if(race.won)player.camY=Math.max(player.camY,waterline)
 collectRings();return
 }
 if(player.flight){fly(dt,x,z);if(!player.crash)collectRings();return}
 if(rideRamp(dt,dx,dz))return
 if(player.ground){
 player.apex=pos.y
 if(!session.mode&&player.ground.kind!=='ramp'&&player.ground!==seaFloor&&player.ground.kind!=='tree'&&player.ground.kind!=='pad'){
 const p=player.ground
 if(p===fieldFloor||Math.abs(pos.x-p.x)<p.w/2-.14&&Math.abs(pos.z-p.z)<p.d/2-.14)player.safe={x:pos.x,y:pos.y,z:pos.z,surface:p}
 }
 }else player.apex=Math.max(player.apex,pos.y)
 effects.approach=Math.max(0,effects.approach-dt*9)
 if(player.climb){mantle(dt);return}
 let speed=Math.hypot(player.vx,player.vz)
 const alignment=speed?(player.vx*dx+player.vz*dz)/speed:1
 // Hold the pace through jumps. Letting go, a
 // reversal or getting blocked sheds the run-up for precision movement.
 const sprint=controls.touchSprint||keys.has(controls.sprintKey)
 if(!sprint)player.pace=0
 else if(powerState.surfTime>0)player.pace=1
 else if(!player.pivot){
 if(!input||alignment<0||player.ground&&speed<2)player.pace=Math.max(0,player.pace-5*dt)
 else if(speed>6&&alignment>.55)player.pace=Math.min(1,player.pace+dt/RAMP_SECONDS)
 }
 const target=(sprint?T.MathUtils.lerp(JOG,RUN,player.pace):WALK)*Math.min(1,input)
 if(player.pivot)turn(dt)
 else if(powerState.surfTime>0&&park.flying){
 // Keep the launch vector. Steering only adds a small correction in the air.
 if(input&&(!park.vertical||x||z>0)){player.vx+=dx*dt*2.4;player.vz+=dz*dt*2.4}
 }
 else if(powerState.surfTime>0&&player.kickLock<=0){
 const heading=input?Math.atan2(-dx,-dz):player.yaw
 const angle=heading-powerState.surfYaw
 const turnLimit=(player.ground?4.7:3.65)*dt
 powerState.surfYaw+=T.MathUtils.clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-turnLimit,turnLimit)
 speed=SURF_SPEED*(1+.18*T.MathUtils.clamp(powerState.grade,0,1))
 player.vx=-Math.sin(powerState.surfYaw)*speed;player.vz=-Math.cos(powerState.surfYaw)*speed
 }
 else if(player.kickLock<=0&&!player.ground){
 // Steering is a bounded acceleration perpendicular to travel. Opposing
 // input brakes along the existing heading before any reversal.
 const strength=Math.min(1,input)
 if(speed<7){
 const blend=1-Math.exp(-6.4*dt)
 player.vx+=(dx*target-player.vx)*blend;player.vz+=(dz*target-player.vz)*blend
 }else{
 const lateral=(player.vx*dz-player.vz*dx)/speed
 const angle=lateral*strength*dt*(speed>11?12:26)/speed
 const gain=Math.max(0,alignment)*Math.min(32,Math.max(0,target-speed)*6.4)
 const carry=speed+dt*(strength*(gain+Math.min(0,alignment)*12)-(1-strength)*speed*.85)
 const heading=Math.atan2(player.vz,player.vx)+angle
 player.vx=Math.cos(heading)*carry;player.vz=Math.sin(heading)*carry
 }
 }else if(input&&player.kickLock<=0){
 const blend=1-Math.exp(-16*dt)
 const carry=!sprint||player.contact>.18||input<.7?target:Math.max(speed,target)
 player.vx+=(dx*carry-player.vx)*blend
 player.vz+=(dz*carry-player.vz)*blend
 if(speed>target&&alignment<.55){
 const brake=Math.exp(-dt*4)
 player.vx*=brake;player.vz*=brake
 }
 }else if(player.kickLock<=0){
 const drag=Math.exp(-17*dt)
 player.vx*=drag;player.vz*=drag
 }
 if(player.ground){player.grace=.14;player.contact+=dt}
 player.edgeTime=Math.max(0,player.edgeTime-dt)
 if(edgeReady(speed))player.edgeTime=.15
 const bend=!player.ground&&curves.length?contactCurve(pos,sprint):null
 const hit=!player.ground?nearbyWall(dx,dz,sprint):null
 // Do not let the wall-kick grace period steal a buffered vault.
 if(player.wall&&player.wall.p.y-pos.y<=HEAD_HEIGHT)player.wallTime=0
 if(hit?.reachable){
 player.wallTime=0
 const into=-hit.n*(hit.axis==='x'?player.vx:player.vz)
 const rise=hit.p.y-pos.y
 // A rising jump which already clears the lip keeps its natural arc.
 if(player.vy<=3&&(hit.inward>.2||into>1||player.buffer>0&&!input)){
 const carry=Math.max(speed,effects.approach,5)*.97
 const duration=.09+.038*rise
 const travel=Math.min(2.3,Math.max(.85,carry*duration*.9),hit.axis==='x'?hit.p.w:hit.p.d)
 player.climb={...hit,t:0,y:pos.y,from:pos[hit.axis],duration,travel}
 const forward=Math.max(.45,hit.inward)
 const side=hit.axis==='x'?dz:dx
 const scale=carry/Math.hypot(forward,side)
 player.vx=(hit.axis==='x'?-hit.n*forward:side)*scale
 player.vz=(hit.axis==='z'?-hit.n*forward:side)*scale
 player.vy=player.buffer=player.grace=player.edgeTime=0
 feedback('Vault',.25);return
 }
 }else if(bend&&!player.kicked){
 player.wall=bend;player.wallTime=.16
 const {tx,tz,nx,nz,p}=bend
 const tangent=player.vx*tx+player.vz*tz,along=dx*tx+dz*tz
 if(sprint&&Math.abs(tangent)>4.2&&Math.abs(tangent)>=speed*.55&&along*Math.sign(tangent)>.55&&player.runTime<1.3){
 const carry=Math.sign(tangent)*Math.max(9,Math.abs(tangent))
 // Keep the camera and the runner tangent to the inside of the arc.
 player.yaw-=p.side*carry*dt/(p.r-.27)
 player.vx=carry*tx;player.vz=carry*tz
 player.runTime+=dt;player.vy=Math.max(player.vy,2.4-3.4*player.runTime)
 feedback('Wall run',.14)
 }
 }else if(hit&&!player.kicked){
 player.wall=hit;player.wallTime=.16
 const tangent=player.wall.axis==='x'?player.vz:player.vx
 const along=player.wall.axis==='x'?dz:dx
 if(sprint&&Math.abs(tangent)>4.2&&along*Math.sign(tangent)>.55&&Math.abs(tangent)>=speed*.55&&player.wall.inward<.84&&player.runTime<1.3){
 player.runTime+=dt
 player.vy=Math.max(player.vy,2.4-3.4*player.runTime)
 const pull=player.wall.p.striped?-player.wall.n*Math.max(0,player.wall.gap-.31)*10:0
 if(player.wall.axis==='x'){player.vx=pull;player.vz=Math.sign(along)*Math.max(9,Math.abs(tangent))}
 else{player.vz=pull;player.vx=Math.sign(along)*Math.max(9,Math.abs(tangent))}
 feedback('Wall run',.14)
 }else if(player.vy<0&&player.apex-pos.y<3)player.vy=Math.max(player.vy,-6)
 }
 if(player.buffer>0&&powerState.surfTime&&!player.kicked){
 const face=player.ground?nearbyWall(player.vx/speed,player.vz/speed):hit
 if(face&&!face.reachable&&face.p.kind!=='ramp'&&(player.ground||player.runTime>0||face.inward>.35)){
 superWallKick(face.axis==='x'?face.n:0,face.axis==='z'?face.n:0)
 }else if(player.ground===fieldFloor&&powerState.grade>1.5){
 const nx=height(pos.x-.26,pos.z)-height(pos.x+.26,pos.z)
 const nz=height(pos.x,pos.z-.26)-height(pos.x,pos.z+.26)
 const n=Math.hypot(nx,nz)
 if(n>.65)superWallKick(nx/n,nz/n)
 }
 }
 if(player.buffer>0&&player.grace>0){
 const fast=player.contact<(speed>11?.32:.18)&&speed>6.6&&alignment>.65
 const edge=player.edgeTime>0&&alignment>.3
 const v=Math.hypot(player.vx,player.vz)
 if(!powerState.surfTime&&v>0&&(fast||edge)){
 const gain=Math.min(19,v+(fast?1.55:0)+(edge?1.9:0))/v
 player.vx*=gain;player.vz*=gain
 }
 player.chain=fast?player.chain+1:0
 if(player.chain){showFlow(player.chain);if(!session.mode)abilities.link(player.chain)}
 player.vy=T.MathUtils.lerp(10.3,8.65,T.MathUtils.smoothstep(speed,WALK,RUN))+(edge?2.3:0)
 // Flatten a high-speed jump onto the next close landing. Aiming
 // across the inside of a bend still leaves the player a free jump.
 const line=player.ground?.fastLine&&runs[player.ground.practice-1]
 const dir=line&&trials.attempt?.run===line?trials.attempt.dir:1
 const next=line?line.points[player.ground.stage+dir]:
 session.mode&&player.ground&&!player.ground.rail&&!player.ground.railSide&&!player.ground.launch&&!player.ground.takeoff&&!airSchool()?route[player.ground.order||0]:null
 if(next&&alignment>.8&&speed>(session.mode?10:8)){
 const range=Math.hypot(next.x-pos.x,next.z-pos.z)
 const along=((next.x-pos.x)*dx+(next.z-pos.z)*dz)/range
 if(along>.72&&(!session.mode||!next.aerial&&!next.wave&&range<15.6)){
 const seconds=T.MathUtils.clamp(range/Math.hypot(player.vx,player.vz),.57,.93)
 player.vy=T.MathUtils.clamp(12*seconds+(next.y-pos.y)/seconds,5.6,dir<0?14.9:11.2)
 }
 }
 if(edge)feedback('Edge jump')
 player.ground=null;player.grace=player.buffer=player.edgeTime=0
 }else if(player.buffer>0&&player.wallTime>0&&!player.kicked){
 if(player.wall.p.kind==='bend'){player.vx+=player.wall.nx*9;player.vz+=player.wall.nz*9}
 else if(player.wall.axis==='x')player.vx=player.wall.n*9
 else player.vz=player.wall.n*9
 player.vy=11.4;player.kicked=true;player.kickLock=.19;player.wallTime=player.buffer=0
 feedback(player.runTime?'Wall leap':'Wall kick')
 }
 player.wallTime=Math.max(0,player.wallTime-dt)
 if(player.contact>.34||speed<4)player.chain=0
 player.impact=Math.max(0,player.impact-dt*5)
 player.buffer=Math.max(0,player.buffer-dt);player.grace-=dt
 const lastY=pos.y,lastX=pos.x,lastZ=pos.z
 // Project a grounded stride onto the terrain, including the descent.
 // The speed budget is measured along the slope, not in map coordinates.
 // Use the next triangle's grade directly so changes of mesh resolution
 // can't make a traversable face suddenly block the run.
 const follow=powerState.surfTime>0&&player.ground&&(
 player.ground===fieldFloor||player.ground===seaFloor||Math.abs(lastY-height(lastX,lastZ))<=STEP_HEIGHT)
 let stride=dt
 const distance=Math.hypot(player.vx,player.vz)*dt
 if(follow&&distance>.001){
 const x=lastX+player.vx*dt,z=lastZ+player.vz*dt
 const y=wet(x,z)?waterAt(x,z):height(x,z)
 const startY=player.ground===seaFloor?player.ground.y:height(lastX,lastZ)
 const slope=(y-startY)/distance
 if(Math.abs(slope)<=9)stride/=Math.hypot(1,slope)
 }
 move('x',player.vx*stride);move('z',player.vz*stride)
 if(curves.length)slideCurve(pos,lastX,lastZ)
 player.vy-=24*dt;pos.y+=player.vy*dt
 fieldFloor.y=height(pos.x,pos.z)
 const strideDistance=Math.hypot(pos.x-lastX,pos.z-lastZ)
 const level=waterAt(pos.x,pos.z)
 const overWater=fieldFloor.y<level&&wet(pos.x,pos.z)
 const rise=(overWater?level:fieldFloor.y)-lastY
 const slope=rise/Math.max(.001,strideDistance)
 // True wall faces still collide in shiftAxis. A near-vertical cliff or an
 // airborne approach never enters ground grip. Water ramps have their own arc.
 const grip=follow&&strideDistance>.001&&Math.abs(slope)<=9
 powerState.grade=grip?T.MathUtils.damp(powerState.grade,slope,19,dt):0
 if(grip&&rise>0)powerState.surfTime=Math.max(.001,powerState.surfTime-rise*.085)
 if(!grip&&(!session.mode||session.mode>3)&&fieldFloor.y>Math.max(lastY,pos.y)+1.15*strideDistance+.001&&(session.mode||region.worldIndex||highlandDetail(pos.x,pos.z).distance>3.2)){
 // Check beyond this physics tick so a steep hillside cannot become
 // an endless succession of tiny steps.
 const dist=Math.max(.001,Math.hypot(pos.x-lastX,pos.z-lastZ))
 const lowLip=player.ground&&player.vy<=0&&fieldFloor.y-lastY<=STEP_HEIGHT&&
 height(pos.x+(pos.x-lastX)*.85/dist,pos.z+(pos.z-lastZ)*.85/dist)<=lastY+STEP_HEIGHT
 if(!lowLip){
 pos.x=lastX;pos.z=lastZ;player.vx=player.vz=0
 fieldFloor.y=height(lastX,lastZ)
 }
 }
 let floor=null
 for(const p of localPlatforms()){
 if(!inside(p))continue
 if(p.bottom!==undefined&&lastY+HEAD_HEIGHT<=p.bottom&&pos.y+HEAD_HEIGHT>p.bottom){
 pos.y=p.bottom-HEAD_HEIGHT;player.vy=0
 }
 const walking=player.ground&&player.vy<=0&&(p.road&&Math.abs(lastY-p.y)<.55||p.y>lastY&&canStep(p,lastY))&&fieldFloor.y<=p.y+.02
 if((walking||lastY>=p.y&&pos.y<=p.y)&&(!floor||p.y>floor.y))floor=p
 }
 if(region.isles&&atLava(pos.x,pos.z)&&pos.y<=lavaY)return
 if(!floor&&!player.ground)floor=gateLanding(lastY)
 if(player.vy<=0&&(pos.y<=level||grip)&&(!floor||floor.y<level)&&overWater){
 if(powerState.surfTime>0){seaFloor.y=level;floor=seaFloor}
 else if(deepWater(pos.x,pos.z)){splash(player.apex-level);return}
 }
 if(!floor&&(grip||pos.y<=fieldFloor.y||player.ground===fieldFloor&&player.vy<=0&&lastY-fieldFloor.y<.19))floor=fieldFloor
 if(floor){
 if(park.flying)park.reset()
 if(!player.ground&&floor!==seaFloor&&player.apex-floor.y>=HARD_FALL){pos.y=floor.y;wreck();return}
 finishLanding(floor)
 }else player.ground=null
 const velocity=Math.hypot(player.vx,player.vz)
 if(velocity>.2){
 const angle=Math.atan2(-player.vx,-player.vz)-runner.rotation.y
 runner.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*dt*18
 }
 player.phase+=velocity*dt*1.65
 const swing=player.ground?Math.sin(player.phase)*Math.min(velocity*.09,.92):.68+player.vy*.018
 body.position.y=player.ground?Math.abs(swing)*.095:0
 body.scale.y=1-.16*player.impact
 body.rotation.x=Math.atan(powerState.grade)*.81-velocity*.015
 body.rotation.z=player.pivot?.angle?Math.sign(player.pivot.angle)*Math.sin(player.pivot.t*Math.PI)*.27:0
 for(const {leg,arm,k} of limbs){
 leg.rotation.x=swing*k;arm.rotation.x=-swing*k
 arm.rotation.z=k*(player.ground?.1:.86)
 }
 collectRings()
 player.camY=T.MathUtils.damp(player.camY,player.ground?pos.y:Math.max(pos.y-1,Math.min(player.camY,pos.y+.6)),9,dt)
}
function takeRing(r){
 if(!r.visible)return
 r.visible=false;race.score++;update()
 if(r.area)r.area.found++
 if(race.score===rings.length)toast(region.isles?'All slices collected!':region.rift?'All coins collected!':'All rings collected!')
 if(!session.mode){
 if(!region.isles&&race.score===threshold){portal.reveal();controls.drag=null}
 closet.collect(r);portal.update(closet.counts)
 if(region.isles&&race.score===worlds[2].goal)toast('350 slices · Outer ring charged')
 }
}
function collectRings(){
 if(race.won)return
 const landed=player.ground&&player.contact<.36
 const radius=powerState.boostJump&&!powerState.dash?4:landed?2.85:2.25
 const vertical=powerState.dash?4:2.12
 for(const r of rings){
 if(!r.visible||Math.abs(pos.y+1-r.position.y)>vertical)continue
 if((pos.x-r.position.x)**2+(pos.z-r.position.z)**2<=radius*radius)takeRing(r)
 }
}
const chart=document.createElement('canvas')

const radar=$('radar').getContext('2d')

let previous=performance.now(),acc=0
function frame(now){
 waterMaterial.uniforms.time.value=now*.001
 const dt=Math.min(.1,(now-previous)/1000);previous=now
 // Paint one fully covered frame before constructing the new scene.
 if(transition.pendingLevel!==null){
 if(transition.wipe<.47){
 transition.wipe=Math.min(.47,transition.wipe+dt)
 drawWipe(transition.wipe)
 requestAnimationFrame(frame)
 return
 }
 const level=transition.pendingLevel
 transition.pendingLevel=null
 build(level)
 transition.pendingGuide=newLesson(level)
 acc=0;transition.wipe=.48
 if(!level&&journey.phase==='tour')startTour()
 }else if(tour.active){advanceTour(dt)}else if(!session.paused){
 acc+=dt
 while(acc>=1/120&&!session.paused){step(1/120);acc-=1/120}
 if(session.mode)$('time').textContent=formatTime(race.elapsed)
 rings.forEach((r,i)=>r.rotation.y=region.isles?player.yaw+.61*Math.sin(now*.0024+i):region.rift?now*.002+i:Math.sin(now*.002+i)*.76)
 }

 render(now,dt)
 requestAnimationFrame(frame)
}
const {collectible,platform,flag}=createPlatforms({
 region,coinGeometry,ringGeometry,session,gold,world,rings,areas,platforms,group,blocks,
 box,white,mesh,wood,plank,stone,cream,rand,navy,orange,mint
})
const {roadBridge,smallSpans,speedways}=createRoads({
 platforms,box,blocks,cream,navy,orange,wood,mesh,group,plank,region,areas,trails,height,
 mint,rock,collectible,practice
})
const {castle,waterfront,village}=createSettlements({
 platform,box,blocks,rock,collectible,practice,platforms,flag,region,trails,group,mesh,
 wood,plank,navy,orange,cream,height
})
const {canyon,summit}=createMountain({
 collectible,height,platform,roadBridge,peakX,peakZ,mountainPath,stations,fieldFloor,
 group,blocks,highland,stationDistances,box,navy,mint,orange,breaks,pathLength,wood,
 lowClouds,rand,rock,white
})
const {playground}=createLandmarks({
 waterfront,speedways,smallSpans,region,areas,platform,box,blocks,mint,collectible,
 platforms,practice,flag,mesh,rock,height,wood,orange,trails,castle,canyon,white,regions,
 group,cream,village,summit
})
const {finishMark,gate,gateHoop}=createMarkers({mesh,blocks,white,navy,box,orange,group,mint})
const {slalom,skyRace,canyonBed}=createSkyRaces({
 session,gateHoop,collectible,rings,race,platform,route,box,blocks,orange,gate,mint,
 mesh,white,group,navy,flag
})
const {superCourse,airRelay}=createRelays({
 race,platform,route,group,blocks,box,navy,abilities,gate,orange,mint,white,collectible,
 mesh
})
const {flightSchool,cloudCircuit}=createFlightSchool({
 race,platform,box,blocks,orange,gateHoop,collectible,rings,flag,mesh,white,gate,route
})
const {course}=createCourses({
 platform,box,blocks,mint,collectible,race,platforms,group,orange,navy,mesh,white,gate,
 route,flightSchool,slalom,abilities,cloudCircuit,airRelay,superCourse,skyRace,flag
})
const {field}=createLandscape({
 session,platforms,airSchool,scene,grid,region,heights,rand,regions,peakX,peakZ,alpineHeight,
 canyonBed,fillWater,paving,waterMaterial
})
const {resetInput,resume,autoAdvancing,showAutoRun,setTouchSprint,forwardPress}=createControls({cancelHold,player,controls,keys,$,session,powerState})
const {
 portal,closet,journey,tour,beginGuide,enterPlayground,startTour,advanceTour,startGame
}=createSession({
 scene,region,build:value=>build(value),pos,navigation,player,runner,areas,trails,coinAreas,sliceAreas,
 wear,gear,guide,race,menu:value=>menu(value),resume,practiceRecords,$,tide,changeMode:value=>changeMode(value),session,resetInput,
 controls,transition,camera
})
const {changeMode,menu,openOutfits,openChart}=createMenu({
 tour,journey,session,transition,resume,$,controls,race,effects,resetInput,showAutoRun,
 closet,tide,abilities,rings,enterPlayground,requestRespawn,player,portal,region
})
bindInput({
 $,choose,toggleSuit,toggleGlider,session,race,transition,portal,menu,resetInput,tour,
 closet,openOutfits,resume,forwardPress,keys,pressJump,pressPower,openChart,requestRespawn,
 releasePower,controls,renderer,player,powerState,cancelHold
})
const {dashTrail,dashDots,showDashAim}=createAim({group,scene,guide,powerState,abilities,race,$,plotDash,player,dashPath,session,route})
const chase=new FollowCamera(camera,{height,localPlatforms,inside})
const {speedEffects}=createSpeedEffects({chargeFX,abilities,chase,powerState,portal,effects})
const {hud}=createInstruments({
 region,rings,pos,sliceAreas,coinAreas,areas,highlandDetail,trails,powerState,abilities,
 player,runIncline,session,gateAt,race,park,trials,showDashAim,camera,below,waterAt,
 fieldFloor,canFly,deepWater,height,wet,effects,bolts,radar,$,route,gateCount,navigation,
 portal
})
const {render}=createRender({
 fieldFloor,height,pos,localPlatforms,inside,player,seaFloor,shadow,powerState,park,
 $,speedEffects,session,portal,camera,chase,runner,tour,drawEruption,region,motionTrail,
 tide,scene,waterMaterial,sky,shadowCenter,sun,renderer,hud,dashTrail,guide,effects,
 transition
})
const {build}=createWorldBuilder({
 closet,trials,abilities,transition,region,grid,wideGrid,localX,localZ,isleAir,riftAir,
 drawEruption,scenery,clouds,tradeClouds,sky,scene,sun,session,$,blocks,bolts,world,
 rings,platforms,areas,trails,sliceAreas,coinAreas,runs,race,route,random,field,lowClouds,
 platform,mountainPath,box,mesh,rock,group,height,practice,rand,collectible,flag,playground,
 cloudBatch,course,park,gate,tide,finishMark,mint,gateCount,navigation,roads,vegetation,
 indexIsles,lightning,chart,wet,traverse,batch,shadowCenter,renderer,portal,update,
 spawn,resume
})

startGame()
requestAnimationFrame(frame)

