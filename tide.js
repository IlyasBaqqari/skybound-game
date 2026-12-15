import * as T from 'three'
const $=id=>document.getElementById(id)
const {sin,cos,PI,hypot}=Math
const key='skybound-solara-jigsaw-v1'
const gold=0xffd51a

// The shoe crest is shared by the beach illustration and shoreline pickups.
function crest(c,x,y,size){
 c.save();c.translate(x,y);c.scale(size,size);c.rotate(-.21)
 c.lineJoin='round';c.lineCap='round'
 function fill(path,color,edge,w){
 const p=new Path2D(path);c.fillStyle=color;c.fill(p)
 if(edge){c.strokeStyle=edge;c.lineWidth=w;c.stroke(p)}
 }
 fill('M-94 -13L-157 -53L-95 -43L-145 -89L-59 -62Z','#fffdeb','#123768',9)
 fill('M-97 27L-84 -68Q-59 -94 -44 -63L-28 -48L8 -76L71 -14Q126 -12 127 23L116 39L-98 39Z','#ffcb16','#113466',10)
 fill('M-92 6L-38 -5L-61 15L18 -5L-5 17L49 6L111 14L119 33L-94 33Z','#fa7717')
 fill('M-97 22L12 22Q62 35 124 14L124 35Q108 54 14 47L-99 43Z','#fff6c6','#113466',8)
 for(let i=0;i<3;i++)fill('M'+(17+14*i)+' '+(-61+14*i)+'l-21 16 8 8 22 -14z','#fffdf0')
 fill('M-140 79Q-80 35 -11 64Q54 88 139 47Q90 108 4 94Q-67 69 -140 79Z','#10efe6','#113466',7)
 c.restore()
}
function picture(){
 const canvas=document.createElement('canvas')
 canvas.width=800;canvas.height=600
 const c=canvas.getContext('2d')
 const gradient=c.createLinearGradient(0,0,0,600)
 for(const [p,col] of [[0,'#217adc'],[.32,'#6fe6ff'],[.54,'#ffe6a3'],[.55,'#0084bb'],[.78,'#14dbc4'],[1,'#ffe9a3']])gradient.addColorStop(p,col)
 c.fillStyle=gradient;c.fillRect(0,0,800,600)
 function shape(d,color){c.fillStyle=color;c.fill(new Path2D(d))}
 function circle(x,y,r,color){c.beginPath();c.arc(x,y,r,0,PI*2);c.fillStyle=color;c.fill()}
 circle(404,262,203,'#fff9a361');circle(404,262,182,'#fff9b3')
 shape('M0 319L107 239 141 256 198 207 282 319 395 334 580 300 640 233 692 226 749 139 800 138V345H0Z','#268694')
 shape('M0 310L112 288 188 315 306 330 115 344H0ZM475 334L658 286 733 236 800 223V333Z','#106777')
 for(let i=0;i<78;i++){
 c.fillStyle=i%2?'#eefff7':'#94f2da';c.fillRect((i*387)%810,339+i*37%131,8+i*7%59,2+i%2)
 }
 shape('M0 449 Q156 493 387 480 T800 428V600H0Z','#fffbea')
 shape('M0 463 Q176 516 394 494 T800 446V600H0Z','#ffce79')
 for(let i=0;i<47;i++)circle(i*37%794,506+i*19%91,i%4+2,'#f6aa58')
 for(const side of [0,1]){
 c.save();c.translate(side?800:0,side?87:0);if(side)c.scale(-.78,.78)
 shape('M-20 548Q125 307 97 112Q145 308 32 552Z','#6c3840')
 for(let i=0;i<8;i++){
 c.save();c.translate(99,121);c.rotate(i*.78+.14)
 shape('M-5 2Q57 -103 182 -5Q131 -18 113 -9L93 -28L101 -6L57 -4L38 -18L43 -5Z',i%2?'#005b60':'#169764')
 c.restore()
 }
 for(let i=0;i<3;i++)circle(87+i*15,129+(i%2)*15,13,'#e17831')
 c.restore()
 }
 crest(c,405,262,1.25)
 for(let j=0;j<8;j++){
 c.save();c.translate(403+160*cos(j*PI/4),257+155*sin(j*PI/4))
 shape('M0 -20 L4 -4 15 0 4 4 0 20 -4 4 -15 0 -4 -4Z','#fff')
 c.restore()
 }
 return canvas
}
function tile(i){
 const col=i%4,row=Math.floor(i/4),p=new Path2D()
 let x=col*200,y=row*200
 p.moveTo(x,y)
 // Each internal edge is drawn twice, in opposite directions.
 for(const [u,v,bump] of [[1,0,row?1:0],[0,1,col<3?-1:0],[-1,0,row<2?-1:0],[0,-1,col?1:0]]){
 const pt=(s,h=0)=>[x+u*s-v*bump*h,y+v*s+u*bump*h]
 if(bump){
 p.lineTo(...pt(75))
 p.bezierCurveTo(...pt(96),...pt(49,52),...pt(100,52))
 p.bezierCurveTo(...pt(151,52),...pt(104),...pt(125))
 }
 x+=200*u;y+=200*v;p.lineTo(x,y)
 }
 p.closePath()
 return p
}
function texture(n,paint){
 const c=document.createElement('canvas')
 c.width=c.height=n;paint(c.getContext('2d'))
 const t=new T.CanvasTexture(c);t.colorSpace=T.SRGBColorSpace
 return t
}
function sprite(t,color,size){
 const s=new T.Sprite(new T.SpriteMaterial({map:t,color,transparent:true,depthWrite:false}))
 s.scale.setScalar(size);return s
}
export function createTide(scene,waterline){
 const group=new T.Group()
 scene.add(group)
 let bits=0,art,timer,playTime=0
 const complete=()=>bits===4095
 const count=()=>bits.toString(2).split('1').length-1
 const dialog=$('puzzle'),mini=$('puzzleProgress'),button=$('puzzleButton')
 $('closePuzzle').onclick=()=>dialog.close()
 try{bits=Number(localStorage.getItem(key))&4095}catch{}
 function refresh(reveal=false){
 const n=count()
 button.querySelector('span').textContent=n+'/12'
 const canvas=$('picture'),c=canvas.getContext('2d')
 c.fillStyle='#1f425e';c.fillRect(0,0,800,600)
 art??=picture()
 for(let i=0;i<12;i++){
 const p=tile(i)
 if(bits&(1<<i)){c.save();c.clip(p);c.drawImage(art,0,0);c.restore()}
 c.strokeStyle=complete()?'#ffffff55':'#081c30aa';c.lineWidth=complete()?1.5:5;c.stroke(p)
 }
 $('puzzleTitle').textContent=complete()?'Wave Run unlocked':'Tide puzzle · '+n+' / 12'
 const touch=matchMedia('(pointer:coarse),(max-width:650px)').matches
 dialog.querySelector('p').textContent=complete()?
 (touch?'Select Wave Run at full Flow and tap ≈.':'At full Flow, press 3 to store Wave Run and Shift to start.')+' Steer and jump across water for 20 seconds.':
 'Follow the pale gold beams across Solara Isles. Find all 12 pieces to unlock a new Flow power.'
 if(!reveal)return
 mini.querySelector('canvas').getContext('2d').drawImage(canvas,0,0,200,150)
 mini.querySelector('b').textContent=complete()?'Wave Run unlocked!':n+' / 12 pieces'
 mini.hidden=false;clearTimeout(timer)
 mini.animate([{transform:'translate(-50%,-22px)',opacity:0},{transform:'translate(-50%,0)',opacity:1}],{duration:250})
 timer=setTimeout(()=>mini.hidden=true,complete()?4200:2350)
 }
 const glow=texture(64,c=>{
 const g=c.createRadialGradient(32,32,0,32,32,32)
 g.addColorStop(0,'white');g.addColorStop(.38,'#ffffff85');g.addColorStop(1,'#ffffff00')
 c.fillStyle=g;c.fillRect(0,0,64,64)
 })
 const emblem=texture(256,c=>{
 c.beginPath();c.arc(128,128,119,0,PI*2);c.fillStyle='#ffe634';c.fill()
 c.strokeStyle='#fffece';c.lineWidth=9;c.stroke();crest(c,134,127,.74)
 })
 const beamMap=texture(64,c=>{
 const g=c.createLinearGradient(0,0,0,64)
 g.addColorStop(0,'#ffffff00');g.addColorStop(.65,'#ffffccb0');g.addColorStop(1,'white')
 c.fillStyle=g;c.fillRect(0,0,64,64)
 })
 const outline=new T.Shape()
 outline.moveTo(-.62,-.62);outline.lineTo(.62,-.62);outline.lineTo(.62,-.18)
 outline.bezierCurveTo(.14,-.41,.14,.41,.62,.18)
 outline.lineTo(.62,.62);outline.lineTo(.18,.62);outline.bezierCurveTo(.41,1.13,-.41,1.13,-.18,.62)
 outline.lineTo(-.62,.62);outline.lineTo(-.62,.18);outline.bezierCurveTo(-1.12,.41,-1.12,-.41,-.62,-.18)
 outline.closePath()
 const geo=new T.ExtrudeGeometry(outline,{depth:.21,bevelSegments:2,bevelSize:.04,bevelThickness:.04})
 const brass=new T.MeshStandardMaterial({color:gold,emissive:0xff8500,emissiveIntensity:.64,roughness:.26})
 const face=new T.MeshBasicMaterial({color:0xfff2a7})
 const plate=new T.ShapeGeometry(outline)
 const items=Array.from({length:24},(_,i)=>{
 const root=new T.Group(),piece=i<12
 group.add(root)
 const icon=piece?new T.Mesh(geo,brass):sprite(emblem,0xffffff,1.95)
 const halo=sprite(glow,gold,3.7)
 root.add(halo,icon)
 let beam
 if(piece){
 const inset=new T.Mesh(plate,face);inset.scale.setScalar(.84);inset.position.z=.26;icon.add(inset)
 beam=sprite(beamMap,0xfff193,1);beam.scale.set(1.25,43,1);beam.position.y=21.5
 root.add(beam)
 }
 return {root,icon,halo,beam,i,piece,rest:0}
 })
 const fx=effects(scene,waterline,glow)
 return {
 items,
 get unlocked(){return complete()},
 show(){refresh();mini.hidden=true;dialog.showModal()},
 reset(){bits=0;try{localStorage.removeItem(key)}catch{}},
 clearTrail:fx.reset,
 load(enabled,platforms,lines){
 group.visible=enabled;button.hidden=!enabled;mini.hidden=true
 if(!enabled)return
 refresh()
 // Fixed IDs keep the island discoveries intact between visits.
 const pieces=[lines[3][8],lines[5][13],lines[10][10],lines[12].at(-1),lines[13][8],lines[2][15],lines[0][39],lines[1][17],lines[9].at(-1),lines[18][9],lines[20][6],platforms.find(p=>p.temple===8)]
 const shoals=[1,4,8,10,12,15,17,21,25,27,31,34].map(id=>{
 const lane=platforms.filter(p=>p.lane===id)
 const pad=lane.find(p=>!p.launch&&p.y<7.7)||lane[0]
 // Stay off the racing line. Players can step aside to take a water shortcut.
 const next=lane[lane.indexOf(pad)+1]||lane.at(-2)
 const dx=next.x-pad.x,dz=next.z-pad.z
 const offset=(pad.w/2-.72)/hypot(dx,dz)
 return {x:pad.x-dz*offset,y:pad.y,z:pad.z+dx*offset}
 })
 for(const [i,p] of [...pieces,...shoals].entries()){
 const item=items[i]
 item.root.position.set(p.x+(item.piece&&p.temple!==8?2.28:0),p.y+1.5,p.z+(p.temple===8?4:0))
 item.root.visible=!item.piece||!(bits&(1<<i));item.rest=0
 }
 },
 step(dt,pos,onSea,running,canCollect,start){
 playTime+=dt
 fx.step(dt,pos,onSea,running)
 if(!group.visible)return
 for(const o of items){
 if(o.rest>0){o.rest-=dt;if(o.rest<=0)o.root.visible=true;continue}
 if(!canCollect||!o.root.visible)continue
 const v=o.root.position
 if(Math.abs(pos.y+1-v.y)>1.86||hypot(pos.x-v.x,pos.z-v.z)>1.47)continue
 if(o.piece){
 bits|=1<<o.i
 try{localStorage.setItem(key,String(bits))}catch{$('saveWarning').hidden=false}
 refresh(true)
 }else{
 if(running)continue
 start(8);o.rest=38
 }
 o.root.visible=false
 }
 },
 draw(time,pos,yaw,surf,burn){
 fx.draw(playTime,pos,surf,burn)
 if(!group.visible)return
 for(const o of items){
 if(!o.root.visible)continue
 const dist=pos.distanceTo(o.root.position)
 o.icon.position.y=.19*sin(time*2.7+o.i)
 o.halo.material.opacity=.76+.16*sin(time*3+o.i)
 if(o.beam){
 o.icon.rotation.y=yaw+.42*sin(time*2)
 o.beam.material.opacity=.34*T.MathUtils.smoothstep(dist,50,100)
 o.beam.visible=dist>50
 }
 }
 }
 }
}

// Pool trail and splash particles. Their ages follow simulation time so
// opening a menu cannot advance a run or an impact.
function effects(scene,waterline,glow){
 const halo=sprite(glow,gold,3.75)
 const flame=sprite(glow,0xff5300,6.2)
 scene.add(halo,flame)
 halo.material.blending=flame.material.blending=T.AdditiveBlending
 const pool=new T.InstancedMesh(new T.OctahedronGeometry(1),new T.MeshBasicMaterial(),240)
 pool.frustumCulled=false
 const ring=new T.Mesh(new T.TorusGeometry(1,.069,6,48),new T.MeshBasicMaterial({color:0xffac26,transparent:true,depthWrite:false}))
 ring.rotation.x=-PI/2
 scene.add(pool,ring)
 const scratch=new T.Object3D(),color=new T.Color()
 let particles=[],step=0,trail=0,count=0,side=1
 const prev=new T.Vector3()
 function display(x,y,z,w,h,d,tint,angle=0){
 if(count>=240)return
 scratch.position.set(x,y,z);scratch.scale.set(w,h,d);scratch.rotation.set(0,angle,0);scratch.updateMatrix()
 pool.setMatrixAt(count,scratch.matrix);pool.setColorAt(count++,color.set(tint))
 }
 return {
 reset(){particles=[];trail=step=0},
 step(dt,pos,wet,running){
 for(const p of particles)p.age+=dt
 while(particles.length&&particles[0].age>.55)particles.shift()
 if(!running){prev.copy(pos);return}
 const a=Math.atan2(pos.x-prev.x,pos.z-prev.z)
 prev.copy(pos)
 if((trail-=dt)<=0){
 trail=.016
 particles.push({age:0,x:pos.x,y:pos.y+.18,z:pos.z,a})
 }
 if(wet&&(step-=dt)<=0){
 side*=-1;step=.13
 for(let i=0;i<12;i++){
 const angle=i*2.4
 particles.push({age:0,x:pos.x+side*.22*cos(a),y:waterline,z:pos.z-side*.22*sin(a),dx:sin(angle)*3.4,dz:cos(angle)*3.4,vy:2+i%5})
 }
 }
 },
 draw(time,pos,surf,burn){
 count=0;halo.visible=surf>0
 halo.position.copy(pos);halo.position.y+=1
 halo.material.opacity=.81+.11*sin(time*10)
 for(const p of particles){
 const t=p.age,k=1-t/.55
 if(p.vy){
 const y=p.y+t*(p.vy-12*t)
 if(y>waterline)display(p.x+p.dx*t,y,p.z+p.dz*t,.088*k,.23*k,.088*k,p.vy%2?0xb2ffff:0xffffff)
 }else display(p.x,p.y+.32*t,p.z,.32*k,.1*k,.5*k,t<.13?0xffffb3:0xffd02a,p.a)
 }
 ring.visible=flame.visible=burn!==null
 if(burn!==null){
 const t=burn
 flame.position.copy(pos);flame.position.y+=.65
 flame.material.opacity=Math.max(0,Math.min(.87,2-t))
 ring.position.copy(pos);ring.position.y+=.15
 ring.scale.setScalar(1+5*t);ring.material.opacity=Math.max(0,1-1.01*t)
 for(let i=0;i<86;i++){
 const a=i*2.39996,r=.3+t*(1.5+(i*13%27)*.23)
 const h=t*(5+(i*17%37)*.29-12*t)
 if(h<0)continue
 const w=(.09+.065*(i%5))*(1-t*.55)
 display(pos.x+r*sin(a),pos.y+h,pos.z+r*cos(a),w,w*2.1,w,[0xff4200,0xff9416,0xffe550][i%3])
 }
 for(let i=0;i<48;i++){
 const a=i*2.4+t,r=(i%6+2)*.118,v=(i*.618+t*1.65)%1
 const k=Math.min(1,(2.04-t)*1.7)*(1-v)
 display(pos.x+r*sin(a),pos.y+.18+v*(1.6+i%4*.38),pos.z+r*cos(a),.29*k,.79*k,.29*k,v>.57?0xff4406:i%2?0xffae1a:0xffef72)
 }
 }
 pool.count=count;pool.visible=count>0
 if(count){pool.instanceMatrix.needsUpdate=true;pool.instanceColor.needsUpdate=true}
 }
 }
}
