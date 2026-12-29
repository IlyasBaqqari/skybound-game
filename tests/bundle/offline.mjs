import {build} from 'vite'
import {SourceMap} from 'node:module'
import {readFile,readdir} from 'node:fs/promises'
import {pathToFileURL} from 'node:url'
import assert from 'node:assert/strict'
import {launchBrowser} from '../helpers/browser.mjs'

// Resolve the current bundle's lexical names without changing the file we play.
const outDir=(process.env.SKYBOUND_ARTIFACTS||'test-artifacts/3b')+'/offline-map'
await build({logLevel:'error',build:{outDir,sourcemap:'hidden'}})
const file='dist/index.html'
const html=await readFile(file,'utf8')
assert.ok(html===await readFile(outDir+'/index.html','utf8'),'Source map must match the standalone bytes')
const mapFile=(await readdir(outDir)).find(f=>/^index-.*\.js\.map$/.test(f))
const map=new SourceMap(JSON.parse(await readFile(outDir+'/'+mapFile,'utf8')))
const code=html.split('<script type="module" crossorigin>')[1].split('</script>')[0]
const symbols=new Map()
for(const [i,line] of code.split('\n').entries()){
 for(const match of line.matchAll(/[a-zA-Z_$][\w$]*/g)){
  const entry=map.findEntry(i,match.index)
  if(entry.originalSource?.endsWith('/main.js')&&entry.generatedColumn===match.index&&entry.name){
   if(match[0]!==entry.name||!symbols.has(entry.name))symbols.set(entry.name,match[0])
  }
 }
}
// Object keys in a destructuring assignment can have source mappings of
// their own. Resolve the two live owners and read their fields in the page.
const args=['frame','previous','step','actor','progress','rings']
for(const name of args)assert(symbols.has(name),'Missing binding '+name)

// Place the runner on successive gate decks, then let the real simulation
// process contact, finish, reward, transition and tour. Route tests cover jumps.
function driver(frame,clock,step,actor,progress,rings){
 const {player,pos}=actor
 const {race,session,route}=progress
 window.offline={
  frames(n){for(let i=0;i<n;i++)frame(clock()+100)},
  finish(id){
   if(session.mode!==id||session.paused)throw Error('Not playing '+id)
   race.elapsed=34
   for(const p of route){
    if(p.order!==race.nextGate)continue
    pos.set(p.x,p.y,p.z)
    player.ground=p
    step(1/120)
   }
   for(let i=0;i<210&&!session.paused;i++)step(1/120)
   if(!race.won||!session.paused)throw Error('No finish '+id+' at '+race.nextGate)
  },
  seed(){
   localStorage.setItem('skybound-highland-outfits-v1',JSON.stringify({
    rings:rings.slice(0,200).map(r=>r.ringId),look:2
   }))
  }
 }
}
const values=args.map(name=>(name==='previous'?'()=>':'')+symbols.get(name))
const browser=await launchBrowser()
try{
 const page=await browser.newPage({viewport:{width:880,height:520}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.context().setOffline(true)
 const cdp=await page.context().newCDPSession(page)
 await cdp.send('Debugger.enable')
 cdp.on('Debugger.paused',async({callFrames})=>{
  try{
   // The outermost call is the module itself, which can see every name.
   const result=await cdp.send('Debugger.evaluateOnCallFrame',{
    callFrameId:callFrames.at(-1).callFrameId,expression:'('+driver.toString()+')('+values.join(',')+')'
   })
   if(result.exceptionDetails)errors.push(result.exceptionDetails.exception.description)
  }finally{await cdp.send('Debugger.resume')}
 })
 await page.addInitScript(name=>{
  window.requestAnimationFrame=fn=>{if(fn.name===name&&!window.offline){debugger}}
 },symbols.get('frame'))
 await page.goto(pathToFileURL(file).href)
 assert.deepEqual(errors,[])
 const click=selector=>page.locator(selector).click()
 async function frames(n){
  // Yield between rendered shots to let the browser drain the WebGL queue.
  for(let i=0;i<n;i+=12)await page.evaluate(k=>window.offline.frames(k),Math.min(n-i,12))
  assert.deepEqual(errors,[])
 }
 const finish=id=>page.evaluate(id=>window.offline.finish(id),id)
 async function card(title){
  await page.locator('#lesson[open]').waitFor({timeout:10000})
  assert.equal(await page.textContent('#lessonName'),title)
  await click('#lesson button')
  await page.waitForTimeout(150)
 }
 await card('Welcome to Skybound')
 for(const [id,title] of [[1,'Find your rhythm'],[2,'Jump from the edge'],[14,'Run the wall']]){
  await card(title)
  await finish(id)
  assert.equal(await page.textContent('#resume'),id===14?'Continue':'Next level')
  await click('#resume')
  await frames(id===14?6:13)
  console.log('Finished',id,await page.evaluate(()=>localStorage.getItem('skybound-onboarding-v1')))
  if(id===14){
   assert(await page.isVisible('#worldIntro'))
   await frames(108)
   assert(!await page.isVisible('#worldIntro'))
  }
 }
 await card('Playground')
 await card('Switch modes')
 await page.reload()
 assert(await page.isVisible('#outfits'))
 await click('#pause')
 await click('#levels')
 // The board opens on its sets. The first holds the Highland lessons.
 await click('#board .pinned >> nth=0')
 await click('[data-level="3"]')
 await frames(13)
 await finish(3)
 assert.match(await page.textContent('#levelLoot'),/Street Rebel.*4 Stripe wraps/s)
 console.log('Offline onboarding, Highland tour, returning save and Footwork rewards passed')
 await click('#free')
 await frames(13)
 await page.evaluate(()=>window.offline.seed())
 await page.reload()
 await frames(1)
 assert.equal(await page.textContent('#count'),'200')
 await page.keyboard.down('a')
 await frames(23)
 await page.keyboard.up('a')
 // The portal charges for two and a half seconds first.
 await frames(60)
 await click('#travel')
 await frames(141)
 assert.equal(await page.title(),'Skybound — Saffron Rift')
 assert.equal(await page.textContent('#reward b'),'Dune Scout')
 assert.deepEqual(errors,[])
 console.log('Offline movement, portal travel and arrival reward passed')
}finally{await browser.close()}
