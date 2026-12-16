import * as T from 'three'
const {sin,cos,PI}=Math
const yellow=0xffd32b,aqua=0x2ff3e2,ink=0x182f51,cream=0xfffde6
export const hasLagoon=level=>level===8||level===16
// Every riding surface is a circular arc, measured from its tangent at sea level.
// Only a grounded crossing of this tangent starts a ride.
export function waterPark(){
 const ramps=[],tours=[],buoys=[]
 let ride=null,air=null
 function reset(){ride=air=null}
 function build(level,isles,kit){
 reset();ramps.length=tours.length=buoys.length=0
 if(!isles&&!hasLagoon(level))return
 const {blocks,group,box,mesh,platforms,route,platform,collectible,practice,gate,token,runPickup}=kit
 function ramp(x,z,dx,dz,degrees,w=15){
 const max=degrees*PI/180,r=16
 ramps.push({x,z,dx,dz,r,max,w})
 const g=group(blocks,x,5,z);g.rotation.y=Math.atan2(-dz,dx)
 const n=Math.ceil(degrees/3)
 for(let j=0;j<n;j++){
 const a=max*j/n,b=max*(j+1)/n
 const u=r*(sin(a)+sin(b))/2,v=r*(1-(cos(a)+cos(b))/2),len=2*r*sin((b-a)/2)
 const panel=group(g,u,v,0);panel.rotation.z=(a+b)/2
 box(panel,j%6<3?0x167e92:0x147088,0,-.18,0,len+.009,.36,w)
 for(const side of [-1,1]){
 box(panel,j%4>1?ink:yellow,0,.045,side*(w/2-.26),len,.11,.55)
 if(j%6===2)box(panel,cream,0,.02,side*.76,.26,.045,1.8).rotation.y=side*.55
 }
 const width=r*(sin(b)-sin(a))
 platforms.push({x:x+dx*u,z:z+dz*u,y:5+r*(1-cos(b)),w:dx?width:w,d:dz?width:w,kind:'ramp'})
 }
 for(const side of [-1,1])for(let j=1;j<=5;j++){
 const a=max*j/5,h=r*(1-cos(a))+.98
 box(g,ink,r*sin(a),h/2-1,side*(w/2-.65),.58,h,.58)
 }
 }
 function buoyGate(p,across,main){
 const g=group(blocks,p.x,5,p.z)
 if(across)g.rotation.y=Math.PI/2
 const c=main?yellow:aqua
 for(const k of [-1,1]){
 const u=k*5.6
 mesh(g,new T.CylinderGeometry(.93,.81,.86,10),ink,u,.17,0)
 mesh(g,new T.CylinderGeometry(.62,.89,.51,10),c,u,.79,0)
 box(g,cream,u,2.59,0,.19,3.44,.19)
 for(let j=0;j<3;j++)box(g,j===1?cream:c,u-k*.88,4.17-j*.36,0,1.66,.35,.14)
 }
 if(main)mesh(g,new T.TorusGeometry(5.41,.178,6,34,PI),yellow,0,1,0)
 }
 if(isles){
 // Two long slaloms through open sea. Keep the chargers on the racing
 // line, with less than eight seconds of running between successive ones.
 const strings=[
 ['Sunbreak',[[318,454],[285,449],[250,457],[215,465],[177,451],[140,444],[107,452],[71,461],[33,458],[-1,448],[-41,450],[-77,457]]],
 ['Outer Reef',[[-463,177],[-459,146],[-465,108],[-461,74],[-455,43],[-450,9],[-459,-24],[-463,-58],[-455,-92],[-453,-128]]]
 ]
 strings.forEach(([name,coords],i)=>{
 const points=coords.map(([x,z],j)=>{
 const p={x,z,y:5,w:9,d:9,kind:'waterGate',wave:true}
 const charger=j%3===0||j===coords.length-1
 if(charger)buoys.push(p)
 buoyGate(p,!i,charger)
 // Preserve the two end slice IDs, but make riders take the banks.
 if(i===0){
 if(j===0)token(355,454,5+16-Math.sqrt(60))
 else if(j===coords.length-1)token(-117,457,5+16-Math.sqrt(60))
 else token(x+(charger?3.1:0),z)
 }
 return p
 })
 practice(name,'Super Run · Chain the yellow pickups between floating flags',points)
 tours.push(points)
 })
 ramp(-103,457,-1,0,90)
 ramp(341,454,1,0,68)
 ramp(-453,-150,0,-1,90)
 ramp(-463,198,0,1,74)
 return
 }
 // Curved entries, free flight, then a timed landing. Power Lines uses
 // the third entry as its opening, ahead of the existing mixed climb.
 const mixed=level===8
 const climb=mixed?route.splice(0):null
 if(mixed)for(const p of climb)p.order+=8
 const legs=mixed?[[0,143,0,-1,68,22]]:[
 [-142,136,0,-1,57,17],[-142,-7,1,0,63,20],[1,-7,0,-1,68,22]]
 const start=platform(legs[0][0],5.72,legs[0][1],15,15,'bridge',false)
 let last=start
 for(const [i,[x,z,dx,dz,angle,top]] of legs.entries()){
 const heading=Math.atan2(-dx,-dz),len=143
 const aim=(s,t=0)=>[x+dx*s-dz*t,z+dz*s+dx*t]
 last.heading=heading;last.waterStart=true
 runPickup(x+dx*3.6,last.y,z+dz*3.6)
 const [rx,rz]=aim(len-28)
 ramp(rx,rz,dx,dz,angle,i===2?12:17)
 for(const k of [-1,1]){
 const [u,v]=aim(4,k*2)
 box(blocks,yellow,u,last.y+.051,v,dx?3:.4,.095,dz?3:.4)
 }
 for(let j=1;j<8;j++){
 const bend=Math.sin((j-1)*PI/6)*[0,9,-11][i]
 const [a,b]=aim(16+j*13,bend)
 const p={x:a,z:b,y:5,w:10,d:10,kind:'waterGate',wave:true,order:i*8+j,heading}
 route.push(p)
 buoyGate(p,!!dx,j===4)
 if(j!==1)collectible(a,5,b)
 }
 const [a,b]=aim(len),end=!mixed&&i===legs.length-1
 const p=mixed?platforms.find(o=>o!==start&&o.x===0&&o.z===0&&o.y===22):platform(a,top,b,17,17,'alpine',false)
 Object.assign(p,{order:i*8+8,kind:end?'finish':'check',waveLanding:true,heading:mixed?0:heading})
 gate(p,end?yellow:aqua,!!dx);route.push(p)
 last=p
 }
 if(climb)route.push(...climb)
 return start
 }
 return {ramps,tours,buoys,build,reset,
 get riding(){return !!ride},
 get flying(){return !!air},
 enter(pos,vx,vz){
 for(const r of ramps){
 const u=(pos.x-r.x)*r.dx+(pos.z-r.z)*r.dz
 if(u<-.85||u>.48||Math.abs(pos.y-5)>.11||vx*r.dx+vz*r.dz<17)continue
 const side=(pos.z-r.z)*r.dx-(pos.x-r.x)*r.dz
 if(Math.abs(side)>r.w/2-.38)continue
 ride={...r,side,a:0,sign:1};return true
 }
 return false
 },
 advance(pos,dt,dx,dz,jump){
 const p=ride
 const speed=24
 p.a=T.MathUtils.clamp(p.a+p.sign*speed*dt/p.r,0,p.max)
 p.side=T.MathUtils.clamp(p.side+dt*6*(dz*p.dx-dx*p.dz),.4-p.w/2,p.w/2-.4)
 pos.set(p.x+p.dx*p.r*sin(p.a)-p.dz*p.side,5+p.r*(1-cos(p.a)),p.z+p.dz*p.r*sin(p.a)+p.dx*p.side)
 const forward=p.sign*speed*cos(p.a)
 const launch=jump||p.a===p.max||p.a===0
 const v={x:forward*p.dx,y:p.sign*speed*sin(p.a),z:forward*p.dz,tilt:p.a*p.sign,launch}
 if(launch){
 if(jump)v.y=Math.max(11,v.y)+3
 if(p.sign>0)air=p
 ride=null
 }
 return v
 },
 // A vertical lip conserves speed. With no steering, catch the same
 // transition on descent and return the rider to the water.
 catchReturn(pos,vy){
 if(!air||vy>=0)return false
 const p=air
 if(pos.y>5+p.r*(1-cos(p.a))+.24)return false
 air=null
 if(p.max<1.56||p.a!==p.max||Math.hypot(pos.x-p.x-p.dx*p.r+p.dz*p.side,pos.z-p.z-p.dz*p.r-p.dx*p.side)>1.2)return false
 p.sign=-1;ride=p
 return true
 }}
}
