import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
import assert from 'node:assert/strict'
const browser=await launchBrowser()
try{
 const page=await browser.newPage({viewport:{width:1200,height:830}})
 await page.addInitScript(existingPlayer)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='log')console.log(m.text());if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,340))}})
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.nextFrame=f)
 await injectMain(page,'window.qa=('+harness.toString()+')()')
 await page.goto(baseURL)
 await page.evaluate(()=>window.qa())
 assert.deepEqual(errors,[])
}finally{await browser.close()}

function harness(){
 function ok(v,label){
 if(!v)throw Error(label+' '+JSON.stringify({pos,ground:player.ground?.kind,vy:player.vy,surfTime:powerState.surfTime,next:trials.attempt?.next}))
 }
 function loot(){
 const r=rings.find(r=>r.visible)
 const check=(x,y,age,expected)=>{
 player.contact=age;pos.copy(r.position);pos.x+=x;pos.y+=y-1
 collectRings()
 ok(r.visible!==expected,'collectible reach '+[region.worldIndex,x,y,age])
 }
 check(2.92,0,.01,false)
 check(2.65,0,.55,false)
 check(.1,-2.6,.1,false)
 check(2.65,0,.1,true)
 const next=rings.find(r=>r.visible)
 player.ground=null;pos.copy(next.position);pos.y-=1;pos.x+=2.16
 collectRings()
 ok(!next.visible,'airborne pickup')
 }
 return ()=>{
 for(const i of [0,1,2]){region.selectedWorld=i;build(0);loot()}
 console.log('Pickup reach, landing grace and floor separation passed')
 for(const dir of [1,-1]){
 build(0)
 for(const tour of park.tours){
 const line=dir===1?tour:tour.slice().reverse()
 const name=runs[line[0].practice-1].name
 resetInput();spawn()
 pos.copy(line[0]);player.ground=null;player.apex=player.camY=5;player.grace=player.vy=player.vx=player.vz=0
 player.yaw=Math.atan2(pos.x-line[1].x,pos.z-line[1].z)
 step(1/120);ok(abilities.borrowed?.kind==='surf'&&!powerState.surfTime,name+' lends a run')
 pressPower();step(1/120)
 ok(trials.attempt?.dir===dir&&powerState.surfTime>19.9,name+' launch')
 for(const p of line.slice(1)){
 let n=0
 while(Math.hypot(pos.x-p.x,pos.z-p.z)>.45&&n++<360){
 player.yaw=Math.atan2(pos.x-p.x,pos.z-p.z);step(1/120)
 if(abilities.armed)pressPower()
 }
 ok(n<360&&!player.crash&&powerState.surfTime>0,name+' gate '+p.stage)
 }
 const record=Number(localStorage.getItem(practiceKey(name,dir)))
 ok(record>10&&!trials.attempt,name+' finish '+dir)
 const end=line.at(-1)
 const ramp=park.ramps.find(r=>Math.hypot(r.x-end.x,r.z-end.z)<30)
 for(let t=0;t<490;t++){
 player.yaw=Math.atan2(-ramp.dx,-ramp.dz);step(1/120)
 if(park.flying&&player.vy<=0)break
 }
 ok(park.flying,'rode ramp '+name+' '+dir)
 if(name==='Sunbreak')ok(sliceAreas[22].found===(dir===1?11:12),'bank slices '+sliceAreas[22].found)
 if(name==='Outer Reef'&&dir===1)ok(!tide.items[8].root.visible,'aerial puzzle at crest')
 console.log(name,dir,record)
 }
 }
 const r=park.ramps.find(r=>r.max>1.56)
 resetInput();spawn();pos.set(r.x-r.dx*5,5,r.z-r.dz*5)
 player.ground=seaFloor;player.apex=player.camY=5;player.grace=player.vy=player.vx=player.vz=0
 player.yaw=Math.atan2(-r.dx,-r.dz);startSurf(20)
 let peak=0,launch=false,caught=false
 for(let i=0;i<640;i++){
 step(1/120)
 peak=Math.max(peak,pos.y)
 if(park.flying)launch=true
 if(launch&&park.riding)caught=true
 if(launch&&player.swimming)break
 }
 // Leaving the lip spends the run, so the way back down ends in the water.
 ok(caught&&peak>31&&player.swimming&&!powerState.surfTime&&!player.crash,'vertical return '+[peak,caught])
 ok(!powerState.coasting,'the landing ends the light gravity')
 console.log('Vertical return',peak)
 }
}
