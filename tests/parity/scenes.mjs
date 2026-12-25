import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
import {existingPlayer} from '../helpers/existing-player.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Three busy scenes on a fixed clock, so every version does the same work on any machine.
// By default this records draw calls, object counts and memory. With "frames" it records
// how long each frame takes.
const names=['Highland sprint','Rift flight','Brasa climb']
function prepare(){
 const realNow=performance.now.bind(performance),draw=renderer.render
 let clock
 window.show=index=>{
  renderer.render=draw
  window.requests=0
  region.selectedWorld=index
  build(index===3?11:0)
  const spawnPoint=pos.toArray()
  session.paused=true
  previous=clock=1e6
  performance.now=()=>clock
  resize()
  frame(clock)
  if(window.requests!==1)throw Error('Expected one scheduled frame after build')
  let objects=0
  scene.traverse(()=>objects++)
  return {spawnPoint,objects,platforms:platforms.length,rings:rings.length,...renderer.info.memory}
 }
 function launch(index){
  resetInput();spawn();session.paused=false;acc=0
  if(index===0){
   pos.set(156,height(156,-61),-61);player.ground=fieldFloor
   keys.add('KeyW');setTouchSprint(true)
  }else if(index===1){
   pos.set(-60,136,110);player.ground=null;player.grace=0;readySuit()
  }else{
   const [a,b]=region.islandRoutes.find(line=>line[0].climbRoute===3)
   pos.set(a.x,a.y,a.z);player.ground=a
   player.yaw=Math.atan2(a.x-b.x,a.z-b.z)
   keys.add('KeyW');setTouchSprint(true);pressJump()
  }
  player.apex=player.camY=pos.y
 }
 const next=()=>frame(clock+=1000/60)
 window.count=index=>{
  launch(index)
  for(let i=0;i<10;i++)next()
  const {calls,triangles}=renderer.info.render
  return {calls,triangles}
 }
 window.time=async index=>{
  const wait=()=>new Promise(resolve=>window.realFrame(resolve))
  const gl=renderer.getContext(),pixel=new Uint8Array(4)
  // Reading a pixel waits for the drawing to finish.
  const finish=()=>gl.readPixels(0,0,1,1,gl.RGBA,gl.UNSIGNED_BYTE,pixel)
  launch(index)
  for(let i=0;i<3;i++){await wait();next()}
  finish()
  let start=realNow()
  for(let i=0;i<8;i++){await wait();next();finish()}
  const whole=(realNow()-start)/8
  // Drawing takes hundreds of times longer than the game's own code, so time that alone too.
  renderer.render=()=>{}
  const script=[]
  for(let run=0;run<6;run++){
   launch(index)
   start=realNow()
   for(let i=0;i<60;i++)next()
   script.push((realNow()-start)/60)
  }
  // The first run is slower while the browser compiles. Other work can only add time.
  return {'whole frame':whole,'game code':Math.min(...script.slice(1))}
 }
}

const dir=process.env.SKYBOUND_ARTIFACTS||'test-artifacts/scenes'
await mkdir(dir,{recursive:true})
const browser=await launchBrowser()
try{
 const page=await browser.newPage({viewport:{width:640,height:400},deviceScaleFactor:1})
 await page.addInitScript(existingPlayer,{puzzles:'all'})
 await page.addInitScript(()=>{
  window.realFrame=requestAnimationFrame.bind(window)
  window.loops=new Set()
  window.requests=0
  window.requestAnimationFrame=fn=>{
   window.loops.add(fn)
   return ++window.requests
  }
 })
 await injectMain(page,';('+prepare.toString()+')()')
 await page.goto(baseURL)
 if(process.argv[2]==='frames'){
  const times={}
  for(const [i,name] of names.entries()){
   await page.evaluate(i=>window.show(i),i)
   times[name]=await page.evaluate(i=>window.time(i),i)
  }
  console.log(times)
  await writeFile(dir+'/frames.json',JSON.stringify(times,null,2))
 }else{
  const cdp=await page.context().newCDPSession(page)
  const settled=async()=>{
   await cdp.send('HeapProfiler.collectGarbage')
   const {usedSize}=await cdp.send('Runtime.getHeapUsage')
   const {jsEventListeners}=await cdp.send('Memory.getDOMCounters')
   return {heap:+(usedSize/2**20).toFixed(2),listeners:jsEventListeners,loops:await page.evaluate(()=>window.loops.size)}
  }
  const scenes={},cycles=[]
  for(const [i,name] of names.entries()){
   await page.evaluate(i=>window.show(i),i)
   scenes[name]={...await page.evaluate(i=>window.count(i),i),...await settled()}
  }
  // Visit every world twice. Nothing may pile up.
  for(let n=0;n<2;n++){
   const cycle=[]
   for(const i of [0,1,2,3,0])cycle.push({...await page.evaluate(i=>window.show(i),i),...await settled()})
   cycles.push(cycle)
  }
  console.log(scenes,cycles)
  const [first,second]=cycles.map(cycle=>cycle.map(({heap,...rest})=>rest))
  assert.deepEqual(first.map(row=>row.rings).slice(0,3),[300,300,500])
  assert.ok(first.every(row=>row.loops===1))
  assert.deepEqual(second,first,'a second visit changed the counts')
  const growth=+(cycles[1][4].heap-cycles[0][4].heap).toFixed(2)
  // About 0.25 MB is normal.
  assert.ok(growth<.5,'a second visit kept '+growth+' MB')
  await writeFile(dir+'/scenes.json',JSON.stringify({scenes,visits:cycles[1],growth},null,2))
 }
}finally{await browser.close()}
