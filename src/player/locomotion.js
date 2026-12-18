import {RAMP_SECONDS,JOG,RUN,WALK,SURF_SPEED} from './speeds.js'
import {curves,contactCurve,slideCurve} from '../core/curves.js'
import {atLava,lavaY} from '../worlds/solara-isles/isles.js'
import {HARD_FALL} from './flight-limits.js'
import {toast,showFlow} from '../ui/hud.js'
import {waterline} from '../worlds/highland-park/valley.js'
import {tuning} from '../core/tuning.js'
import * as T from 'three'

export function createLocomotion({
 keys,player,controls,autoAdvancing,race,session,effects,recovery,mountain,pos,region,trials,
 pickups,abilities,powerState,charging,dashStep,flightGearControls,swim,collectRings,
 rideRamp,seaFloor,fieldFloor,landing,turn,park,collision,feedback,superWallKick,surface,
 runs,airSchool,route,water,gates,splash,avatar
}){
 const {tumble,requestRespawn,wreck}=recovery
 const {mountainPath,highlandDetail}=mountain
 const {hoverStep,releasePower}=charging
 const {openQuickChute,fly}=flightGearControls
 const {mantle,finishLanding}=landing
 const {
  edgeReady,nearbyWall,HEAD_HEIGHT,STEP_HEIGHT,move,localPlatforms,inside,canStep
 }=collision
 const {height}=surface
 const {wet,waterAt,deepWater}=water
 const {gateLanding}=gates
 const {runner,body,limbs}=avatar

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
  const target=(sprint?T.MathUtils.lerp(JOG,RUN,player.pace):WALK)*tuning.speedScale*Math.min(1,input)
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
   speed=SURF_SPEED*tuning.surfSpeedScale*(1+.18*T.MathUtils.clamp(powerState.grade,0,1))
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
   if(sprint&&Math.abs(tangent)>4.2&&Math.abs(tangent)>=speed*.55&&along*Math.sign(tangent)>.55&&player.runTime<1.3*tuning.wallRunDurationScale){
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
   if(sprint&&Math.abs(tangent)>4.2&&along*Math.sign(tangent)>.55&&Math.abs(tangent)>=speed*.55&&player.wall.inward<.84&&player.runTime<1.3*tuning.wallRunDurationScale){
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
   const fast=player.contact<(speed>11?.32:.18)*tuning.chainWindowScale&&speed>6.6&&alignment>.65
   const edge=player.edgeTime>0&&alignment>.3
   const v=Math.hypot(player.vx,player.vz)
   if(!powerState.surfTime&&v>0&&(fast||edge)){
    const gain=Math.min(19,v+(fast?1.55:0)+(edge?1.9:0))/v
    player.vx*=gain;player.vz*=gain
   }
   player.chain=fast?player.chain+1:0
   if(player.chain){showFlow(player.chain);if(!session.mode)abilities.link(player.chain)}
   player.vy=(T.MathUtils.lerp(10.3,8.65,T.MathUtils.smoothstep(speed,WALK,RUN))+(edge?2.3:0))*tuning.jumpPowerScale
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
  if(player.contact>.34*tuning.chainWindowScale||speed<4)player.chain=0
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
  player.vy-=24*tuning.gravityScale*dt;pos.y+=player.vy*dt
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
  if(grip&&rise>0&&!tuning.infiniteSurf)powerState.surfTime=Math.max(.001,powerState.surfTime-rise*.085*tuning.surfDrainScale)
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
  if(region.isles&&!tuning.noLavaBurn&&atLava(pos.x,pos.z)&&pos.y<=lavaY)return
  if(!floor&&!player.ground)floor=gateLanding(lastY)
  if(player.vy<=0&&(pos.y<=level||grip)&&(!floor||floor.y<level)&&overWater){
   if(powerState.surfTime>0){seaFloor.y=level;floor=seaFloor}
   else if(deepWater(pos.x,pos.z)){splash(player.apex-level);return}
  }
  if(!floor&&(grip||pos.y<=fieldFloor.y||player.ground===fieldFloor&&player.vy<=0&&lastY-fieldFloor.y<.19))floor=fieldFloor
  if(floor){
   if(park.flying)park.reset()
   if(!tuning.noCrash&&!player.ground&&floor!==seaFloor&&player.apex-floor.y>=HARD_FALL){pos.y=floor.y;wreck();return}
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
 return {movePlayer}
}
