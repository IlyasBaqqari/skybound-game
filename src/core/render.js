import {drawCelebration} from '../effects/finish.js'
import {drawWipe} from './boundaries.js'
import * as T from 'three'

export function createRender({
 fieldFloor,height,pos,localPlatforms,inside,player,seaFloor,shadow,powerState,park,
 $,speedEffects,session,portal,camera,chase,runner,tour,drawEruption,region,motionTrail,
 tide,scene,waterMaterial,sky,shadowCenter,sun,renderer,hud,dashTrail,guide,effects,
 transition
}){
function render(now,dt){
 fieldFloor.y=height(pos.x,pos.z)
 let floor=fieldFloor
 for(const p of localPlatforms())if(inside(p)&&p.y<=pos.y&&p.y>floor.y)floor=p
 if(player.ground===seaFloor)floor=seaFloor
 shadow.visible=!!floor
 if(floor){
 shadow.position.set(pos.x+.1,floor.y+.065,pos.z+.08)
 shadow.scale.set(.55,.39,1)
 }
 const speed=powerState.dash?43:park.riding?24:Math.hypot(player.vx,player.vz)
 $('speed').textContent=speed.toFixed(1)
 speedEffects(speed,session.paused||portal.cinematic?0:dt)
 const normalFov=camera.fov
 const aim=chase.follow(session.paused?0:dt,{
  pos,camY:player.camY,yaw:player.yaw,pitch:player.pitch,impact:player.impact,flight:player.flight,pull:portal.pull,
  incline:powerState.surfTime?(park.riding?park.tilt:Math.atan(powerState.grade)):0
 })
 runner.visible=camera.position.distanceTo(aim)>1.18
 portal.draw(session.paused?0:dt,runner,shadow,camera)
 if(tour.active)tour.frame(camera,aim,runner,shadow)
 else if(portal.cutaway)portal.frameCamera(camera)
 else if(portal.pull){camera.fov+=14*portal.pull;camera.updateProjectionMatrix()}
 drawEruption(region.isles,now*.001)
 motionTrail(session.paused?0:dt,powerState.surfTime>0&&!player.crash&&!powerState.hover&&!powerState.dash)
 tide.draw(now*.001,pos,player.yaw,powerState.surfTime,player.crash?.burning?player.crash.time:null)
 const altitude=tour.active?camera.position.y:pos.y
 scene.fog.density=session.mode?T.MathUtils.lerp(session.mode<=3?.0062:.0045,.00245,T.MathUtils.smoothstep(pos.y,40,220)):region.isles?T.MathUtils.lerp(.0068,.00152,T.MathUtils.smoothstep(altitude,60,176)):(region.rift?.00285:.0034)-.0021*T.MathUtils.smoothstep(altitude,60,150)
 waterMaterial.uniforms.mist.value=scene.fog.density
 sky.position.copy(camera.position)
 const focus=tour.active?camera.position:portal.cutaway?portal.root.position:pos
 if(shadowCenter.distanceTo(focus)>24){
 shadowCenter.copy(focus);sun.target.position.copy(focus);sun.position.copy(focus).add(new T.Vector3(-32,65,30));renderer.shadowMap.needsUpdate=true
 }
 hud()
 if(portal.cutaway)dashTrail.visible=guide.visible=false
 drawCelebration(effects.victoryLeft)
 drawWipe(tour.active?tour.wipe:portal.wipe||transition.wipe)
 renderer.render(scene,camera)
 // Obstructions and cinematics only override the lens for this render.
 camera.fov=normalFov
}
 return {render}
}
