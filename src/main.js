import {waterSpray} from './effects/spray.js'
import {createFeedback} from './effects/feedback.js'
import {waterPark} from './worlds/solara-isles/wave-park.js'
import './worlds/shared/portal.js'
import '../styles/progression.css'
import {createTide} from './progression/tide.js'
import {islandEffects,islandFlights} from './worlds/solara-isles/isles.js'
import {riftFlights} from './worlds/saffron-rift/rift.js'
import {flightGear} from './cosmetics/flight-gear.js'
import {chargeEffect} from './effects/charge.js'
import {Abilities} from './player/abilities.js'
import {FollowCamera,baseFov} from './core/camera.js'
import {waterline} from './worlds/highland-park/valley.js'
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
import {createCollision} from './player/collision.js'
import {createBolts} from './progression/bolts.js'
import {createProgress} from './levels/progress.js'
import {createMarkers} from './levels/markers.js'
import {createPractice} from './worlds/shared/practice.js'
import {createControls} from './core/controls.js'
import {createRecovery} from './player/recovery.js'
import {createMenu} from './ui/menu.js'
import {createPickups} from './progression/collectibles.js'
import {createGates} from './levels/gates.js'
import {createDash} from './player/dash.js'
import {createSurf} from './player/surf.js'
import {createCharging} from './player/charging.js'
import {createLanding} from './player/landing.js'
import {createSwimming} from './player/swimming.js'
import {createFlight} from './player/flight.js'
import {createEdges} from './player/edges.js'
import {createLocomotion} from './player/locomotion.js'
import {createSimulation} from './core/simulation.js'
import {createRoads} from './worlds/highland-park/roads.js'
import {createSettlements} from './worlds/highland-park/settlements.js'
import {createMountain} from './worlds/highland-park/mountain.js'
import {createLandmarks} from './worlds/highland-park/landmarks.js'
import {createSkyRaces} from './levels/sky-races.js'
import {createRelays} from './levels/relays.js'
import {createFlightSchool} from './levels/flight-school.js'
import {createCourses} from './levels/layout.js'
import {createLandscape} from './worlds/shared/landscape.js'
import {bindInput} from './core/input.js'
import {createAim} from './effects/aim.js'
import {createSpeedEffects} from './effects/speed.js'
import {createInstruments} from './ui/instruments.js'
import {createRender} from './core/render.js'
import {createWorldBuilder} from './worlds/shared/build.js'
import {tuning} from './core/tuning.js'

// Live state is shared by reference. Position stays on the runner.
const session={mode:0,paused:false}
const player={
 vx:undefined,vy:undefined,vz:undefined,yaw:undefined,pitch:undefined,ground:undefined,
 grace:undefined,buffer:undefined,phase:0,camY:undefined,wallTime:0,kicked:false,chain:0,
 impact:0,contact:1,flight:'',deploy:0,apex:0,safe:null,crash:null,swimming:false,
 cutAway:false,pace:0,edgeTime:0,wall:null,runTime:0,kickLock:0,climb:null,pivot:null
}
const controls={
 stickX:0,stickZ:0,drag:undefined,stickId:undefined,touchSprint:false,sprintKey:'',
 lastForward:null,autoRun:false
}
const powerState={
 surfTime:0,surfYaw:0,surfSpan:20,grade:0,superKicked:false,hover:null,dash:null,
 powerHold:null,boostJump:false,autoChute:false,deferredRelease:false
}
const {effects,feedback}=createFeedback()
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
const lighting=createLighting({scene,renderer})

const random={seed:11}

const geometry=createGeometry({random})
const {group}=geometry

const skyLayers=createSky({geometry,scene,getFocus:()=>runner.position})

const avatar=createAvatar({geometry,scene})
const {runner,body,paint}=avatar

const world=group(scene),blocks=group(world),rings=[],platforms=[]
const collections=createCollections()
const {trails}=collections

const wood=0x99542c,plank=0xd58944,stone=0x9c9991,cream=0xffedca

const region={
 area:trails,rift:false,isles:false,selectedWorld:0,worldIndex:0,limit:320,
 islandRoutes:[]
}

const drawEruption=islandEffects(scene)

const mountain=createHighlandTerrain()

const surface=createGrid({region})
const {height}=surface

const park=waterPark()
const fieldFloor={kind:'field',y:0}
const route=[]
const race={
 nextGate:4,summitStage:0,summitSave:null,start:undefined,checkpoint:undefined,passed:0,
 score:0,elapsed:0,started:false,won:false
}
const {airSchool,gateCount,checkpoints,update}=createProgress({session,route,race})

const water=createWater({scene,session,region,surface})
const {waterMaterial}=water

const spray=waterSpray(scene)

const {paving,roads}=createPaving({region,session,mountain,collections})

const {vegetation}=createVegetation({
 geometry,scene,platforms,session,route,surface,water,region,mountain,airSchool,avatar
})

// Optional local runs. Start at either mint gate. Each direction has its own record.
// Leaving the area clears the attempt without interrupting exploration.
const riftAir=riftFlights(scene),isleAir=islandFlights(scene)
const trials={descent:riftAir,attempt:null,practiceGate:null}

const lowClouds=group(scene)

const transition={wipe:0,returning:false,pendingLevel:null,pendingGuide:false}
const navigation={portalPad:undefined,atlas:undefined}

const pos=runner.position,keys=new Set()

const gear=flightGear(body,runner,paint)
const {suit,canopy}=gear
const bolts=[]

// Flow is banked separately from the current chain and from pickup cooldowns.
const abilities=new Abilities(world)
const tide=createTide(scene,()=>{session.paused=true;resetInput()},()=>abilities.capacity)
const seaFloor={kind:'surf',y:waterline}

const chargeFX=chargeEffect(runner)

const chart=document.createElement('canvas')

const radar=$('radar').getContext('2d')

const decks=createPlatforms({
 region,collections,session,world,rings,platforms,geometry,blocks,wood,plank,stone,cream
})

const collision=createCollision({
 region,platforms,pos,water,surface,player,effects,seaFloor,fieldFloor
})
const {localPlatforms,inside}=collision
const {lightning}=createBolts({world,bolts})


// Callback dependencies are resolved on use, after construction.
const markers=createMarkers({geometry,blocks})

const {
 runs,practiceRecords,practiceKey,practice,checkPracticeGates,practiceLanding
}=createPractice({
 region,markers,geometry,blocks,powerState,trials,nearDeck:value=>nearDeck(value),
 withinDeck:value=>withinDeck(value)
})
const {
 cancelHold,resetInput,resume,autoAdvancing,showAutoRun,setTouchSprint,forwardPress
}=createControls({powerState,player,pos,abilities,controls,keys,$,session})
const {
 portal,closet,journey,tour,updateAccess,startTour,playgroundCards,beginGuide,enterPlayground,advanceTransition,advanceTour,startGame
}=createSession({
 scene,region,build:value=>build(value),pos,navigation,player,avatar,collections,gear,race,
 menu:value=>menu(value),resume,practiceRecords,$,tide,changeMode:value=>changeMode(value),
 session,resetInput,controls,transition,camera
})

// Simulation and recovery share the same platform and floor objects.
const chase=new FollowCamera(camera,{height,localPlatforms,inside})
const recovery=createRecovery({
 player,suit,canopy,avatar,region,mountain,race,powerState,resetInput,effects,feedback,pos,
 transition,spray,chase,park,abilities,chargeFX,session,controls,trials,tide,route,portal
})

const {changeMode,menu,openOutfits,openChart}=createMenu({
 tour,journey,session,transition,resume,$,controls,race,effects,resetInput,showAutoRun,
 closet,tide,abilities,rings,enterPlayground,recovery,player,portal,region
})
const {pickups,takeRing,collectRings}=createPickups({
 effects,powerState,runIncline:()=>runIncline(),session,race,park,recovery,
 endSurf:()=>endSurf(),tide,pos,player,seaFloor,collectRun:value=>collectRun(value),
 bolts,abilities,update,rings,region,portal,controls,closet
})
const gates=createGates({
 race,route,pos,session,player,collision,powerState,update,checkpoints,collectRings,effects,
 $,journey,closet,gateCount,recovery,suit,takeRing
})
const {withinDeck,nearDeck}=gates
const {dashPath,plotDash,dashStep}=createDash({pos,collision,surface,powerState,avatar,collectRings})
const {startSurf,collectRun,endSurf,runIncline,superWallKick,rideRamp}=createSurf({
 abilities,tide,closet,powerState,chargeFX,feedback,session,player,pos,
 holdPower:()=>holdPower(),hoverStep:value=>hoverStep(value),avatar,seaFloor,water,
 park,collectRings
})
const charging=createCharging({
 park,powerState,pos,player,avatar,abilities,collision,collectRings,tide,session,transition,
 portal,cancelHold,feedback,race,startSurf,chargeFX,endSurf,plotDash
})
const {holdPower,hoverStep}=charging
const landing=createLanding({
 pos,powerState,collectRings,player,session,seaFloor,abilities,avatar,effects,race,airSchool,
 recovery,endSurf,fieldFloor,region,practiceLanding,gates
})

const {splash,swim}=createSwimming({
 spray,pos,water,powerState,abilities,recovery,player,effects,avatar,collision,surface,
 fieldFloor,landing
})
const flightGearControls=createFlight({
 pos,collision,feedback,powerState,endSurf,player,canopy,suit,session,portal,transition,
 recovery,gates,airSchool,fieldFloor,surface,avatar,water,splash,region,landing
})

const {turn,boundaries}=createEdges({
 player,avatar,race,session,gates,pos,fieldFloor,transition,route,recovery,beginGuide,
 powerState,region,feedback
})
const {movePlayer}=createLocomotion({
 keys,player,controls,autoAdvancing,race,session,effects,recovery,mountain,pos,region,trials,
 pickups,abilities,powerState,charging,dashStep,flightGearControls,swim,collectRings,
 rideRamp,seaFloor,fieldFloor,landing,turn,park,collision,feedback,superWallKick,surface,
 runs,airSchool,route,water,gates,splash,avatar
})
const {step}=createSimulation({
 portal,pos,closet,powerState,charging,boundaries,race,effects,menu,session,player,
 navigation,controls,keys,resetInput,movePlayer,water,spray,fieldFloor,region,transition,
 recovery,trials,suit,gates,checkPracticeGates
})

// Layouts supply geometry. Gate and practice checks run in the simulation.
const {roadBridge,smallSpans,speedways}=createRoads({
 platforms,geometry,blocks,cream,wood,plank,region,collections,surface,decks,practice
})
const {castle,waterfront,village}=createSettlements({
 decks,geometry,blocks,practice,platforms,region,collections,wood,plank,cream,surface
})
const {canyon,summit}=createMountain({
 decks,surface,roadBridge,mountain,fieldFloor,geometry,blocks,wood,lowClouds
})
const {playground}=createLandmarks({
 waterfront,speedways,smallSpans,region,collections,decks,geometry,blocks,platforms,practice,
 surface,wood,castle,canyon,cream,village,summit
})
const {slalom,skyRace,canyonBed}=createSkyRaces({session,markers,decks,rings,race,route,geometry,blocks})
const {superCourse,airRelay}=createRelays({race,decks,route,geometry,blocks,abilities,markers})
const {flightSchool,cloudCircuit}=createFlightSchool({race,decks,geometry,blocks,markers,rings,route})
const {course}=createCourses({
 decks,geometry,blocks,race,platforms,markers,route,flightSchool,slalom,abilities,
 cloudCircuit,airRelay,superCourse,skyRace
})
const {field}=createLandscape({
 session,platforms,airSchool,scene,surface,region,geometry,collections,mountain,canyonBed,
 water,paving
})

bindInput({
 $,charging,flightGearControls,session,race,transition,portal,menu,resetInput,tour,closet,
 openOutfits,resume,forwardPress,keys,openChart,recovery,controls,renderer,player,powerState,
 cancelHold
})
const {dashTrail,dashDots,showDashAim}=createAim({
 geometry,scene,avatar,powerState,abilities,race,$,plotDash,player,dashPath,session,route
})
const {speedEffects}=createSpeedEffects({chargeFX,abilities,chase,powerState,portal,effects})
const {hud}=createInstruments({
 region,rings,pos,collections,mountain,powerState,abilities,player,runIncline,session,gates,
 race,park,trials,showDashAim,camera,collision,water,fieldFloor,flightGearControls,surface,
 effects,bolts,radar,$,route,gateCount,navigation,portal
})
const {animate,render}=createRender({
 rings,race,
 fieldFloor,surface,pos,collision,player,seaFloor,avatar,powerState,park,$,speedEffects,
 session,portal,camera,chase,tour,drawEruption,region,tide,scene,water,lighting,renderer,hud,
 dashTrail,effects,transition
})
const {build}=createWorldBuilder({
 closet,trials,abilities,transition,region,surface,isleAir,riftAir,drawEruption,skyLayers,
 lighting,scene,session,$,blocks,bolts,world,rings,platforms,collections,runs,race,route,
 random,field,lowClouds,decks,mountain,geometry,practice,playground,course,park,markers,tide,
 gateCount,navigation,roads,vegetation,collision,lightning,chart,water,avatar,renderer,
 portal,update,recovery,resume
})

let previous=performance.now(),acc=0
function frame(now){
 waterMaterial.uniforms.time.value=now*.001
 const dt=Math.min(.1,(now-previous)/1000);previous=now
 // Paint one fully covered frame before constructing the new scene.
 if(transition.pendingLevel!==null){
  if(!advanceTransition(dt)){
   requestAnimationFrame(frame)
   return
  }
  acc=0
 }else if(tour.active){advanceTour(dt)}else if(!session.paused){
  acc+=dt*tuning.timeScale
  while(acc>=1/120&&!session.paused){step(1/120);acc-=1/120}
  animate(now)
 }

 render(now,dt)
 requestAnimationFrame(frame)
}

startGame()
if(import.meta.env.DEV&&import.meta.env.MODE==='devtools'){
 import('./dev/tools.js').then(({mountDevTools})=>mountDevTools({
  $,session,region,player,pos,powerState,controls,race,rings,platforms,collections,abilities,tide,
  closet,journey,portal,practiceRecords,surface,water,collision,build,menu,resume,showAutoRun,
  updateAccess,beginGuide,startTour,playgroundCards,startGame,update,hud,recovery
 }))
}
requestAnimationFrame(frame)
