import assert from 'node:assert/strict'
import {PerspectiveCamera,Vector3} from 'three'
import {FollowCamera,baseFov} from '../../src/core/camera.js'

// A flat stretch with a tree and two overhead walkways behind the runner.
for(const aspect of [1.6,.48]){
 const camera=new PerspectiveCamera(baseFov(aspect),aspect,.17,940)
 const platforms=[{kind:'tree',y:10},{kind:'bridge',y:6},{kind:'deck',bottom:4,y:5}]
 const chase=new FollowCamera(camera,{
  height:()=>0,solid:()=>null,localPlatforms:()=>platforms,inside:(_,point)=>point.z>2
 })
 const pose={pos:new Vector3(),camY:0,yaw:0,pitch:0,impact:0,flight:'',pull:0,incline:0}
 chase.follow(0,pose)
 assert.equal(camera.position.z,aspect<1?7.8:6.4,'trees and overhead paths leave the view clear')

 const charge={speed:0,intensity:0,hover:true,armed:'dash',fraction:1,running:false,zoom:0}
 chase.updateLens(1,charge)
 chase.follow(0,pose)
 const tight=camera.fov
 assert.ok(Math.abs(tight-(aspect<1?30:21))<1e-6)
 assert.ok(camera.position.x>1.5&&camera.rotation.y>0,'aim past the runner')

 platforms.push({kind:'deck',bottom:0,y:3})
 // It eases in, so give it a moment to arrive.
 chase.follow(1/60,pose)
 assert.ok(camera.position.z>2.5,'no hop towards the runner')
 chase.follow(1,pose)
 assert.ok(camera.position.z<=2.01&&camera.position.z>1.5,'stop before the first obstruction')
 assert.ok(camera.fov>tight&&camera.fov<=85,'widen the charged view near a wall')

 platforms.pop()
 chase.updateLens(1,{...charge,armed:'jump'})
 chase.follow(4,pose)
 assert.equal(camera.position.x,0,'centre a jump chained from a dash')
 // A mid-air charge narrows the view less than one on the ground, and keeps the look angle.
 const lens=(options)=>{for(let i=0;i<4;i++)chase.updateLens(1,{...charge,armed:'jump',...options});return camera.fov}
 const open=lens({hover:false,fraction:0}),start=lens({hover:false,airCharge:true,fraction:0}),full=lens({hover:false,airCharge:true})
 assert.ok(open-start>8&&start-full>4&&full>tight+8,'mid-air charge '+[open,start,full])
 assert.ok(chase.zoomPose<.01,'free to look around')
 chase.updateLens(1,{...charge,hover:false,armed:null,fraction:0,running:true})
 chase.follow(.1,{...pose,incline:1})
 assert.ok(camera.rotation.x>0,'bank uphill')
 const bank=camera.rotation.x
 chase.follow(0,pose)
 assert.equal(camera.rotation.x,bank,'preserve bank while paused')
}
console.log('Landscape and portrait camera clearance, zoom, centring and banking passed')
