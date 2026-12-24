import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
import {existingPlayer} from '../helpers/existing-player.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Keep the real animation clock. Drive exactly one game frame per browser frame.
function prepare(){
 window.show=(index)=>{
  window.requests=0
  region.selectedWorld=index
  build(index===3?11:0)
  const spawnPoint=pos.toArray()
  session.paused=true
  previous=performance.now()
  frame(previous)
  if(window.requests!==1)throw Error('Expected one scheduled frame after build')
  let objects=0
  scene.traverse(()=>objects++)
  return {spawnPoint,objects,platforms:platforms.length,rings:rings.length,...renderer.info.memory}
 }
 window.sample=async index=>{
  function launch(){
   resetInput();spawn();session.paused=false;acc=0
   if(index===0){
    pos.set(156,height(156,-61),-61);player.ground=fieldFloor
    keys.add('KeyW');setTouchSprint(true)
   }else if(index===1){
    pos.set(-60,136,110);player.ground=null;player.grace=0;toggleSuit()
   }else{
    const [a,b]=region.islandRoutes.find(line=>line[0].climbRoute===3)
    pos.set(a.x,a.y,a.z);player.ground=a
    player.yaw=Math.atan2(a.x-b.x,a.z-b.z)
    keys.add('KeyW');setTouchSprint(true);pressJump()
   }
   player.apex=player.camY=pos.y
   previous=performance.now()
   frame(previous)
  }
  const wait=()=>new Promise(resolve=>window.realFrame(resolve))
  // Count draws on a fixed clock. Lava and other timed effects would otherwise
  // differ with the speed of the machine. Only the timings below use real time.
  // Reset the lens so nothing carries over from the previous scene, and pin the
  // browser clock because some objects bob on it directly.
  let clock=1e6
  performance.now=()=>clock
  resize()
  launch()
  for(let i=0;i<10;i++)frame(clock+=1000/60)
  const calls=renderer.info.render.calls
  delete performance.now
  launch()
  // A frame's timestamp can predate performance.now(). Never step time backwards.
  previous=await wait()
  for(let i=0;i<10;i++)frame(await wait())
  launch()
  const times=[]
  let last=await wait()
  previous=last
  const end=last+3000
  while(last<end){
   const now=await wait()
   times.push(now-last)
   frame(now)
   last=now
  }
  times.sort((a,b)=>a-b)
  return {calls,frames:times.length,median:times[Math.floor(times.length*.5)],p95:times[Math.floor(times.length*.95)]}
 }
}

const cyclesToRun=Number(process.argv[3]??2)
assert.ok(Number.isInteger(cyclesToRun)&&cyclesToRun>=2)
const dir=(process.env.SKYBOUND_ARTIFACTS||'test-artifacts/3b')+'/'+(process.argv[2]||'candidate')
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
 const cdp=await page.context().newCDPSession(page)
 const settled=async()=>{
  await cdp.send('HeapProfiler.collectGarbage')
  const {usedSize}=await cdp.send('Runtime.getHeapUsage')
  const {jsEventListeners}=await cdp.send('Memory.getDOMCounters')
  return {heap:usedSize,listeners:jsEventListeners,loops:await page.evaluate(()=>window.loops.size)}
 }
 const scenes=[],cycles=[]
 for(const i of [0,1,2]){
  await page.evaluate(i=>window.show(i),i)
  const row={...await page.evaluate(i=>window.sample(i),i),...await settled()}
  scenes.push(row);console.log(i,row)
 }
 for(let n=0;n<cyclesToRun;n++){
  const cycle=[]
  for(const i of [0,1,2,3,0]){
   const row=await page.evaluate(i=>window.show(i),i)
   cycle.push({...row,...await settled()})
  }
  cycles.push(cycle);console.log('Highland return',cycle.at(-1))
  assert.deepEqual(cycle.map(r=>r.rings).slice(0,3),[300,300,500])
  assert.ok(cycle.every(row=>row.loops===1))
  if(n)for(const [i,row] of cycle.entries()){
   for(const key of ['spawnPoint','objects','platforms','rings','geometries','textures','loops','listeners'])
    assert.deepEqual(row[key],cycles[0][i][key],key+' at '+i)
  }
 }
 await writeFile(dir+'/scenes.json',JSON.stringify({scenes,cycles},null,2),{flag:'wx'})
}finally{await browser.close()}
