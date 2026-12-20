// The avatar owns the position vector used by physics and rendering.
export function createPlayer(avatar,abilities){
const player={
 vx:undefined,vy:undefined,vz:undefined,yaw:undefined,pitch:undefined,ground:undefined,
 grace:undefined,buffer:undefined,phase:0,camY:undefined,wallTime:0,kicked:false,chain:0,
 impact:0,contact:1,flight:'',deploy:0,apex:0,safe:null,crash:null,swimming:false,
 cutAway:false,pace:0,edgeTime:0,wall:null,runTime:0,kickLock:0,climb:null,pivot:null
}
const powerState={
 surfTime:0,surfYaw:0,surfSpan:20,grade:0,superKicked:false,hover:null,dash:null,
 powerHold:null,boostJump:false,autoChute:false,deferredRelease:false
}
 return {avatar,abilities,player,powerState,pos:avatar.runner.position}
}
