import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
import {existingPlayer} from '../helpers/existing-player.mjs'
import {mkdir,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

// Record fixed inputs and poses. The full check compares them with another version.
const dir=process.env.SKYBOUND_ARTIFACTS||'test-artifacts/replay'
await mkdir(dir,{recursive:true})

function replay(name,changed){
 build(0)
 player.yaw=0
 pos.set(35,14,23)
 player.ground=fieldFloor
 if(name==='kick'){
  pos.set(22.65,16,-10);player.ground=null;player.grace=0;player.vz=-10
 }
 if(name==='flight'){
  pos.set(46,40,26);player.ground=null;player.grace=0
 }
 player.apex=pos.y
 if(name==='dash')abilities.stack.push('dash')
 if(name==='jump'||name==='kick'){keys.add('KeyW');setTouchSprint(true)}
 const rows=[]
 for(let i=0;i<(name==='flight'?900:240);i++){
  if(name==='jump'&&i===(changed?61:60)||name==='kick'&&i===65)pressJump()
  if(name==='dash'&&i===0)pressPower()
  if(name==='dash'&&i===92)releasePower()
  if(name==='flight'&&i===0)readySuit()
  if(name==='flight'&&i===120)useEquipment()
  step(1/120)
  const {vx,vy,vz,yaw,contact,grace,buffer,pace,kicked,runTime,wallTime,chain,climb,flight,deploy,swimming,crash}=player
  rows.push({pos:pos.toArray(),vx,vy,vz,yaw,ground:player.ground?.kind,platform:platforms.indexOf(player.ground),
   contact,grace,buffer,pace,kicked,runTime,wallTime,chain,climb:climb?.time,stack:[...abilities.stack],
   charge:abilities.charge,hover:powerState.hover?.time,dash:powerState.dash?.index,flight,deploy,swimming,crash:!!crash,
   wipe:transition.wipe,action:effects.actionTime,score:race.score})
  if(player.crash||transition.wipe)throw Error(name+' failed at '+i)
 }
 return rows
}

// A direct write from a page-only probe must reach the very next tick.
function verifyWrite(){
 build(0)
 const y=pos.y
 player.buffer=.19
 step(1/120)
 if(player.ground||player.vy<=0||pos.y<=y||player.buffer)throw Error('Jump buffer write missed the next tick')
}

function pose(name){
 if(name==='flight'){
  build(11);player.pitch=.34
 }else if(name==='map')$('map').click()
 else{
  abilities.stack.push('dash');pressPower()
  for(let i=0;i<54;i++)step(1/120)
  if(!powerState.hover)throw Error('no charge')
 }
 previous=1000
 frame(1000)
}

const browser=await launchBrowser()
try{
 for(const [name,width,height] of [['flight',960,600],['map',390,844],['charge',844,390]]){
  const page=await browser.newPage({viewport:{width,height},deviceScaleFactor:1,hasTouch:width<960,isMobile:width<960})
  await page.addInitScript(existingPlayer,{puzzles:'all'})
  await page.addInitScript(()=>{
   performance.now=()=>1000
   window.requestAnimationFrame=()=>0
  })
  await injectMain(page,'window.replay='+replay.toString()+';window.pose='+pose.toString()+';window.verifyWrite='+verifyWrite.toString())
  await page.goto(baseURL)
  if(name==='flight'){
   for(const test of ['jump','kick','dash','flight']){
    const rows=await page.evaluate(t=>window.replay(t,false),test)
    if(test==='jump'||test==='flight')assert.ok(rows.some(s=>!s.ground)&&rows.at(-1).ground,test+' landing')
    if(test==='kick')assert.ok(rows.some(s=>s.kicked),'kick')
    if(test==='dash')assert.ok(rows.some(s=>s.dash),'dash')
    if(test==='flight')for(const stage of ['glide','chute','land'])assert.ok(rows.some(s=>s.flight===stage),stage)
    await writeFile(dir+'/'+test+'.jsonl',rows.map(row=>JSON.stringify(row)).join('\n'))
    if(test==='jump'){
     const changed=await page.evaluate(()=>window.replay('jump',true))
     assert.equal(rows.findIndex((r,i)=>JSON.stringify(r)!==JSON.stringify(changed[i])),60)
    }
    console.log(test,rows.length,'ticks')
   }
   await page.evaluate(()=>window.verifyWrite())
   await page.reload()
  }
  await page.evaluate(()=>document.fonts.ready)
  await page.evaluate(n=>window.pose(n),name)
  await page.evaluate(()=>document.fonts.ready)
  // An earlier paint can leave slightly different edges on a rounded corner. Paint it all again.
  const show=value=>page.evaluate(v=>{for(const e of document.body.children)if(!e.querySelector('canvas')&&e.tagName!=='CANVAS')e.style.visibility=v},value)
  await show('hidden')
  await page.screenshot()
  await show('')
  await page.screenshot({path:dir+'/'+name+'.png',animations:'disabled'})
  console.log(name,width,height)
  await page.close()
 }
}finally{await browser.close()}
