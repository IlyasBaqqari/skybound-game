import {hasLagoon} from '../worlds/solara-isles/wave-park.js'
import {atLava} from '../worlds/solara-isles/isles.js'
import {drawPowerButton,drawPractice,drawTarget,drawFlight,drawFeedback} from './hud.js'
import {drawMap} from './map.js'
import {riverX,lakeRadius} from '../worlds/highland-park/valley.js'

export function createInstruments({
 region,rings,pos,collections,mountain,powerState,abilities,player,runIncline,session,gates,
 race,park,trials,showDashAim,camera,collision,water,fieldFloor,flightGearControls,surface,
 effects,bolts,radar,$,route,gateCount,navigation,portal
}){
 const {sliceAreas,coinAreas,areas,trails}=collections
 const {highlandDetail}=mountain
 const {gateAt}=gates
 const {below}=collision
 const {waterAt,deepWater,wet}=water
 const {canFly}=flightGearControls
 const {height}=surface

 function localArea(){
  if(region.isles){
   for(const r of rings)if(r.position.distanceToSquared(pos)<34)return r.area
   if(atLava(pos.x,pos.z))return sliceAreas[4]
   if(pos.z>430&&pos.x<340&&pos.x>-114)return sliceAreas[22]
   return sliceAreas.find(a=>Math.hypot(pos.x-a.x,pos.z-a.z)<a.radius)||sliceAreas[21]
  }
  if(region.rift){
   for(const r of rings)if(Math.hypot(pos.x-r.position.x,pos.z-r.position.z)<4)return r.area
   return coinAreas.find(a=>Math.hypot(pos.x-a.x,pos.z-a.z)<a.radius)||coinAreas.at(-1)
  }
  if(lakeRadius(pos.x,pos.z)<1.12)return areas[13]
  for(const r of rings)if(Math.abs(r.position.x-pos.x)<2&&Math.abs(r.position.z-pos.z)<2)return r.area
  if(pos.z<-99&&highlandDetail(pos.x,pos.z).distance<6)return areas[3]
  if(Math.abs(pos.z-120)<14&&pos.x>=4&&pos.x<=117)return areas[10]
  if(Math.abs(pos.z-135)<65&&Math.abs(pos.x-riverX(pos.z))<25)return areas[5]
  if(Math.hypot(pos.x-66,pos.z-181)<25)return areas[12]
  return areas.find(a=>Math.hypot(pos.x-a.x,pos.z-a.z)<a.radius)||trails
 }

 function hud(){
  document.body.classList.toggle('aiming',!!powerState.hover)
  abilities.draw(player.yaw,player.chain,powerState.surfTime,powerState.surfSpan,runIncline())
  drawPowerButton(abilities.armed,player.flight,abilities.auto)
  const gate=session.mode?gateAt():null
  const compact=matchMedia('(pointer:coarse),(max-width:650px)').matches
  const context={mode:session.mode,gate,won:race.won,ground:player.ground,flight:player.flight,boostJump:powerState.boostJump,compact,usingPower:!!(powerState.hover||powerState.dash)}
  drawPractice(context,{
   nextGate:race.nextGate,surfTime:powerState.surfTime,superKicked:powerState.superKicked,park,
   armed:abilities.armed,stack:abilities.stack,launch:!!player.ground?.waterStart&&hasLagoon(session.mode),
   attempt:trials.attempt,worldIndex:region.worldIndex,descentLabel:trials.descent.label,
   climbSite:region.isles&&player.ground?.climbRoute&&sliceAreas[player.ground.climbRoute]
  })
  showDashAim()
  const pull=drawTarget({gate,pos,yaw:player.yaw,camera,crash:player.crash,flight:player.flight})
  const floor=below()
  const surfaceLevel=waterAt(pos.x,pos.z)
  const elevated=player.ground&&player.ground!==fieldFloor
  drawFlight(context,{
   deploy:player.deploy,autoChute:powerState.autoChute,vy:player.vy,swimming:player.swimming,crash:player.crash,pull,canFly:canFly(),
   y:pos.y,clearance:pos.y-floor,surfaceLevel,
   afloat:deepWater(pos.x,pos.z)&&floor===surfaceLevel,
   terrain:elevated?Math.max(height(pos.x,pos.z),wet(pos.x,pos.z)?surfaceLevel:-Infinity):null
  })
  drawFeedback({crash:player.crash,flowFlash:effects.flowFlash,action:effects.action,actionTime:effects.actionTime,surfTime:powerState.surfTime,runMessage:effects.runMessage})
  for(const b of bolts){b.o.position.y=b.y+.17*Math.sin(performance.now()*.004);b.o.rotation.y=player.yaw+.4*Math.sin(performance.now()*.003)}

  drawMap(radar,$('place'),{pos,yaw:player.yaw,flight:player.flight,large:$('map').classList.contains('large')},
  session.mode?{mode:session.mode,start:race.start,route,nextGate:race.nextGate,total:gateCount()}:{
   atlas:navigation.atlas,here:localArea(),target:trials.descent.target,attempt:trials.attempt,summitStage:race.summitStage,items:abilities.items,
   rings,score:race.score,portalActive:portal.active
  })
 }
 return {hud}
}
