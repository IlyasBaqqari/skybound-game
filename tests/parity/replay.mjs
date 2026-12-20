import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
import {existingPlayer} from '../helpers/existing-player.mjs'
import {mkdir,readFile,writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'

const root=process.env.SKYBOUND_ARTIFACTS||'test-artifacts/3b'
const [label='candidate',only]=process.argv.slice(2)
const dir=root+'/'+label
await mkdir(dir,{recursive:true})
async function compare(name,data){
 await writeFile(dir+'/'+name,data,{flag:label==='reference'?'wx':'w'})
 if(label==='reference')return
 const expected=await readFile((process.env.SKYBOUND_REFERENCE||root+'/reference')+'/'+name)
 if(name.endsWith('.png'))assert.ok(expected.equals(data),name+' pixels changed')
 else{
  const rows=expected.toString().split('\n')
  data.split('\n').forEach((row,i)=>assert.equal(row,rows[i],name+' tick '+i))
  assert.equal(data.split('\n').length,rows.length)
 }
}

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
  if(name==='flight'&&i===0)toggleSuit()
  if(name==='flight'&&i===120)toggleGlider()
  step(1/120)
  rows.push(JSON.stringify([pos.toArray(),player.vx,player.vy,player.vz,player.yaw,player.ground?.kind,platforms.indexOf(player.ground),
   player.contact,player.grace,player.buffer,player.pace,player.kicked,player.runTime,player.wallTime,player.chain,player.climb?.time,abilities.stack,
   abilities.charge,powerState.hover?.time,powerState.dash?.index,player.flight,player.deploy,player.swimming,!!player.crash,transition.wipe,effects.actionTime,race.score]))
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
  if(name==='flight'&&only!=='views'){
   for(const test of ['jump','kick','dash','flight']){
    const rows=await page.evaluate(t=>window.replay(t,false),test)
    const states=rows.map(r=>JSON.parse(r))
    if(test==='jump'||test==='flight')assert.ok(states.some(s=>!s[5])&&states.at(-1)[5],test+' landing')
    if(test==='kick')assert.ok(states.some(s=>s[11]))
    if(test==='dash')assert.ok(states.some(s=>s[19]))
    if(test==='flight')for(const stage of ['glide','chute','land'])assert.ok(states.some(s=>s[20]===stage))
    await compare(test+'.jsonl',rows.join('\n'))
    if(test==='jump'){
     const changed=await page.evaluate(()=>window.replay('jump',true))
     assert.equal(rows.findIndex((r,i)=>r!==changed[i]),60)
    }
    console.log(test,rows.length,'ticks')
   }
   await page.evaluate(()=>window.verifyWrite())
   if(only==='ticks')break
   await page.reload()
  }
  await page.evaluate(()=>document.fonts.ready)
  await page.evaluate(n=>window.pose(n),name)
  await page.evaluate(()=>document.fonts.ready)
  await compare(name+'.png',await page.screenshot({animations:'disabled'}))
  console.log(name,width,height)
  await page.close()
 }
}finally{await browser.close()}
