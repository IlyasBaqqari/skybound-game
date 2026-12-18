import {waterSpray} from './effects/spray.js'
import {hasLesson,newLesson,teach} from './levels/lessons.js'
import {waterPark,lakeLevel} from './worlds/solara-isles/wave-park.js'
import {names,levelKey,canEnter,finish,best,clearTimes,completed} from './levels/campaign.js'
import '../styles/progression.css'
import {createTide} from './progression/tide.js'
import {islandEffects,islandFlights,lavaY} from './worlds/solara-isles/isles.js'
import {riftFlights} from './worlds/saffron-rift/rift.js'
import {flightGear} from './cosmetics/flight-gear.js'
import {chargeEffect} from './effects/charge.js'
import {OPEN_SUIT,OPEN_CHUTE} from './player/flight-limits.js'
import {toast,formatTime} from './ui/hud.js'
import {Abilities} from './player/abilities.js'
import {courses} from './worlds/highland-park/speedways.js'
import {FollowCamera,baseFov} from './core/camera.js'
import {drawWipe} from './core/boundaries.js'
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

const {paving,roads}=createPaving({region,session,traverse,breaks,pathLength,regions})

const {vegetation}=createVegetation({
 group,box,rand,mesh,rock,scene,platforms,session,route,height,wet,region,highlandDetail,
 airSchool,batch,runner
})

// Optional local runs. Start at either mint gate. Each direction has its own record.
// Leaving the area clears the attempt without interrupting exploration.
const riftAir=riftFlights(scene),isleAir=islandFlights(scene)
const trials={descent:riftAir,attempt:null,practiceGate:null}

const lowClouds=group(scene)

const race={nextGate:4,summitStage:0,summitSave:null,start:undefined,checkpoint:undefined,passed:0,score:0,elapsed:0,started:false,won:false}

const transition={wipe:0,returning:false,pendingLevel:null,pendingGuide:false}
const navigation={portalPad:undefined,atlas:undefined}

const pos=runner.position,keys=new Set()

const gear=flightGear(body,runner,paint)
const {suit,canopy}=gear,bolts=[]

// Flow is banked separately from the current chain and from pickup cooldowns.
const abilities=new Abilities(world)
const tide=createTide(scene,()=>{session.paused=true;resetInput()},()=>abilities.capacity)
const seaFloor={kind:'surf',y:waterline}

const chargeFX=chargeEffect(runner)

const WALK=9, JOG=11, RUN=15, SURF_SPEED=RUN*1.5, RAMP_SECONDS=1.65

function feedback(text,duration=.55,duringRun=false){effects.action=text;effects.actionTime=duration;effects.runMessage=duringRun}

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
const {
 indexIsles,localPlatforms,below,inside,STEP_HEIGHT,HEAD_HEIGHT,canStep,shiftAxis,move,
 nearbyWall,edgeReady
}=createCollision({region,platforms,pos,wet,waterAt,height,player,effects,seaFloor,fieldFloor})
const {lightning}=createBolts({world,bolts})
const {gateCount,checkpoints,update}=createProgress({session,route,race})
const {finishMark,gate,gateHoop}=createMarkers({mesh,blocks,white,navy,box,orange,group,mint})
const {runs,practiceRecords,practiceKey,practice,checkPracticeGates,practiceLanding}=createPractice({region,gate,mint,group,blocks,box,powerState,trials,nearDeck:value=>nearDeck(value),withinDeck:value=>withinDeck(value)})
const {cancelHold,resetInput,resume,autoAdvancing,showAutoRun,setTouchSprint,forwardPress}=createControls({powerState,player,pos,abilities,controls,keys,$,session})
const {
 portal,closet,journey,tour,beginGuide,enterPlayground,startTour,advanceTour,startGame
}=createSession({
 scene,region,build:value=>build(value),pos,navigation,player,runner,areas,trails,coinAreas,sliceAreas,
 wear,gear,guide,race,menu:value=>menu(value),resume,practiceRecords,$,tide,changeMode:value=>changeMode(value),session,resetInput,
 controls,transition,camera
})
const chase=new FollowCamera(camera,{height,localPlatforms,inside})
const {clearFlight,nearSummit,wreck,tumble,requestRespawn,spawn}=createRecovery({
 player,suit,canopy,body,limbs,region,peakX,peakZ,race,powerState,resetInput,effects,
 feedback,pos,transition,spray,chase,park,abilities,chargeFX,session,controls,trials,
 tide,route,portal,runner
})
const {changeMode,menu,openOutfits,openChart}=createMenu({
 tour,journey,session,transition,resume,$,controls,race,effects,resetInput,showAutoRun,
 closet,tide,abilities,rings,enterPlayground,requestRespawn,player,portal,region
})
const {pickups,takeRing,collectRings}=createPickups({
 effects,powerState,runIncline:value=>runIncline(value),session,race,park,requestRespawn,endSurf:value=>endSurf(value),tide,pos,player,
 seaFloor,collectRun:value=>collectRun(value),bolts,abilities,update,rings,region,portal,controls,closet
})
const {gateAt,withinDeck,nearDeck,gateLanding,reachGate,checkProgress}=createGates({
 race,route,pos,session,player,inside,powerState,update,checkpoints,collectRings,effects,
 $,journey,closet,gateCount,requestRespawn,suit,takeRing
})
const {dashPath,plotDash,dashStep}=createDash({pos,shiftAxis,height,powerState,body,limbs,collectRings})
const {startSurf,collectRun,endSurf,runIncline,superWallKick,rideRamp}=createSurf({
 abilities,tide,closet,powerState,chargeFX,feedback,session,player,pos,holdPower:value=>holdPower(value),hoverStep:value=>hoverStep(value),
 body,seaFloor,waterAt,park,RUN,runner,limbs,collectRings
})
const {holdPower,hoverStep,choose,pressJump,pressPower,releasePower}=createCharging({
 park,powerState,pos,player,body,abilities,localPlatforms,inside,HEAD_HEIGHT,runner,
 limbs,collectRings,tide,session,transition,portal,cancelHold,feedback,race,startSurf,
 chargeFX,endSurf,plotDash
})
const {finishLanding,mantle,land}=createLanding({
 pos,powerState,collectRings,player,session,seaFloor,abilities,body,limbs,effects,race,
 airSchool,requestRespawn,endSurf,runner,fieldFloor,region,practiceLanding,nearSummit,
 reachGate
})
const {splash,swim}=createSwimming({
 spray,pos,waterAt,powerState,abilities,clearFlight,player,effects,body,WALK,move,height,
 deepWater,fieldFloor,finishLanding,runner,limbs
})
const {openQuickChute,canFly,toggleSuit,toggleGlider,fly}=createFlight({
 pos,below,feedback,powerState,endSurf,player,canopy,suit,session,portal,transition,
 clearFlight,gateAt,airSchool,move,fieldFloor,height,localPlatforms,inside,runner,body,
 limbs,gateLanding,waterAt,deepWater,splash,region,wreck,finishLanding
})
const {turn,boundaries}=createEdges({
 player,runner,race,session,gateAt,pos,fieldFloor,transition,route,spawn,beginGuide,
 powerState,region,feedback
})
const {movePlayer}=createLocomotion({
 keys,player,controls,autoAdvancing,race,session,effects,tumble,mountainPath,pos,region,
 trials,pickups,abilities,powerState,hoverStep,releasePower,dashStep,openQuickChute,
 requestRespawn,swim,collectRings,fly,rideRamp,seaFloor,fieldFloor,mantle,RAMP_SECONDS,
 JOG,RUN,WALK,turn,park,SURF_SPEED,edgeReady,nearbyWall,HEAD_HEIGHT,feedback,superWallKick,
 height,runs,airSchool,route,STEP_HEIGHT,wet,waterAt,move,highlandDetail,localPlatforms,
 inside,canStep,gateLanding,deepWater,splash,wreck,finishLanding,runner,body,limbs
})
const {step}=createSimulation({
 portal,pos,closet,powerState,releasePower,boundaries,race,effects,menu,session,player,
 navigation,controls,keys,resetInput,movePlayer,waterAt,spray,fieldFloor,wet,region,
 transition,wreck,trials,suit,checkProgress,checkPracticeGates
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
bindInput({
 $,choose,toggleSuit,toggleGlider,session,race,transition,portal,menu,resetInput,tour,
 closet,openOutfits,resume,forwardPress,keys,pressJump,pressPower,openChart,requestRespawn,
 releasePower,controls,renderer,player,powerState,cancelHold
})
const {dashTrail,dashDots,showDashAim}=createAim({group,scene,guide,powerState,abilities,race,$,plotDash,player,dashPath,session,route})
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

