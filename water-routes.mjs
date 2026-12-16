import {existingPlayer} from './existing-player.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:1200,height:830}})
 await page.addInitScript(existingPlayer)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='log')console.log(m.text());if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,340))}})
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.nextFrame=f)
 await page.route('**/main.js*',async route=>{
 const res=await route.fetch()
 await route.fulfill({response:res,body:await res.text()+'\nwindow.qa=('+harness.toString()+')()'})
 })
 await page.goto('http://localhost:3000')
 await page.evaluate(()=>window.qa())
 assert.deepEqual(errors,[])
}finally{await browser.close()}

function harness(){
 function ok(v,label){
 if(!v)throw Error(label+' '+JSON.stringify({pos,ground:ground?.kind,vy,surfTime,next:attempt?.next}))
 }
 function loot(){
 const r=rings.find(r=>r.visible)
 const check=(x,y,age,expected)=>{
 contact=age;pos.copy(r.position);pos.x+=x;pos.y+=y-1
 collectRings()
 ok(r.visible!==expected,'collectible reach '+[worldIndex,x,y,age])
 }
 check(2.92,0,.01,false)
 check(2.65,0,.55,false)
 check(.1,-2.6,.1,false)
 check(2.65,0,.1,true)
 const next=rings.find(r=>r.visible)
 ground=null;pos.copy(next.position);pos.y-=1;pos.x+=2.16
 collectRings()
 ok(!next.visible,'airborne pickup')
 }
 return ()=>{
 for(const i of [0,1,2]){selectedWorld=i;build(0);loot()}
 console.log('Pickup reach, landing grace and floor separation passed')
 for(const dir of [1,-1]){
 build(0)
 for(const tour of park.tours){
 const line=dir===1?tour:tour.slice().reverse()
 const name=runs[line[0].practice-1].name
 resetInput();spawn()
 pos.copy(line[0]);ground=null;apex=camY=5;grace=vy=vx=vz=0
 yaw=Math.atan2(pos.x-line[1].x,pos.z-line[1].z)
 step(1/120)
 ok(attempt?.dir===dir&&surfTime>7.9,name+' launch')
 for(const p of line.slice(1)){
 let n=0
 while(Math.hypot(pos.x-p.x,pos.z-p.z)>.45&&n++<360){
 yaw=Math.atan2(pos.x-p.x,pos.z-p.z);step(1/120)
 }
 ok(n<360&&!crash&&surfTime>0,name+' gate '+p.stage)
 }
 const record=Number(localStorage.getItem(practiceKey(name,dir)))
 ok(record>10&&!attempt,name+' finish '+dir)
 const end=line.at(-1)
 const ramp=park.ramps.find(r=>Math.hypot(r.x-end.x,r.z-end.z)<30)
 for(let t=0;t<490;t++){
 yaw=Math.atan2(-ramp.dx,-ramp.dz);step(1/120)
 if(park.flying&&vy<=0)break
 }
 ok(park.flying,'rode ramp '+name+' '+dir)
 if(name==='Sunbreak')ok(sliceAreas[22].found===(dir===1?11:12),'bank slices '+sliceAreas[22].found)
 if(name==='Outer Reef'&&dir===1)ok(!tide.items[8].root.visible,'aerial puzzle at crest')
 console.log(name,dir,record)
 }
 }
 const r=park.ramps.find(r=>r.max>1.56)
 resetInput();spawn();pos.set(r.x-r.dx*5,5,r.z-r.dz*5)
 ground=seaFloor;apex=camY=5;grace=vy=vx=vz=0
 yaw=Math.atan2(-r.dx,-r.dz);startSurf(20)
 let peak=0,launch=false,caught=false
 for(let i=0;i<640;i++){
 step(1/120)
 peak=Math.max(peak,pos.y)
 if(park.flying)launch=true
 if(launch&&park.riding)caught=true
 if(launch&&ground===seaFloor)break
 }
 ok(caught&&peak>31&&ground===seaFloor&&!crash,'vertical return '+[peak,caught])
 console.log('Vertical return',peak)
 }
}
