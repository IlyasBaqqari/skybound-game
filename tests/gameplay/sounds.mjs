// What starts and stops, by watching the browser's own audio. Nothing here judges how it sounds.
import {readFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'

const {originals}=JSON.parse(await readFile(new URL('../../src/worlds/music.json',import.meta.url)))
// Any level can be given music in Studio, so find one that hasn't.
const quiet=Array.from({length:28},(_,i)=>i+1).find(n=>!originals[n]?.track)
const track=async name=>JSON.parse(await readFile(new URL('../../assets/music/'+name+'.json',import.meta.url))).track[0][1]
const browser=await launchBrowser()
try{
 const page=await browser.newPage({viewport:{width:900,height:600}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>['error','warning'].includes(m.type())&&/No (sound|music|ambience)/.test(m.text())&&errors.push(m.text()))
 await page.addInitScript(existingPlayer)
 await page.addInitScript(()=>{
  // Every loop that's going, with how long it is and how many have started.
  const loops=window.loops=new Set,{start}=AudioBufferSourceNode.prototype
  AudioBufferSourceNode.prototype.start=function(...args){
   if(this.loop){loops.add(this);this.addEventListener('ended',()=>loops.delete(this))}
   return start.apply(this,args)
  }
  window.lengths=()=>[...loops].map(l=>l.loopEnd-l.loopStart)
 })
 await injectMain(page,`
 window.go=(world,level)=>{region.selectedWorld=world;build(level)}
 `)
 await page.goto(baseURL)
 await page.keyboard.press('Shift')
 // Tracks are the only loops longer than half a minute.
 const music=async want=>{
  await page.waitForFunction(want=>{
   const songs=window.lengths().filter(n=>n>30)
   return songs.length===(want?1:0)&&(!want||Math.abs(songs[0]-want)<.01)
  },want,{timeout:10000,polling:50})
 }
 await music(await track('highland-park'))
 await page.evaluate(n=>window.go(0,n),quiet)
 await music(0)
 await page.evaluate(()=>window.go(1,0))
 await music(await track('saffron-rift'))
 // Two changes at once leave only the last one playing.
 await page.evaluate(()=>{window.go(2,0);window.go(0,0)})
 await music(await track('highland-park'))
 // A level with its own music plays it.
 for(const [n,own] of Object.entries(originals)){
  if(!own.track||own.track==='none'||!(n>0))continue
  await page.evaluate(n=>window.go(0,+n),n)
  await music(await track(own.track))
 }
 await page.evaluate(()=>window.go(0,0))
 await music(await track('highland-park'))

 // A loop ends once it's at nothing, even while it's still asked for.
 const ended=await page.evaluate(async()=>{
  // The game's own copy, which has a longer address once the file has been edited.
  const {name}=performance.getEntriesByType('resource').find(r=>r.name.includes('/src/effects/sound.js'))
  const {hold}=await import(name),before=new Set(window.loops)
  const ask=async(level,seconds)=>{for(const end=performance.now()+seconds*1000;performance.now()<end;){hold('flow_hum',level);await new Promise(requestAnimationFrame)}}
  await ask(1,.3)
  const [loop]=[...window.loops].filter(l=>!before.has(l))
  const going=!!loop
  await ask(0,1.2)
  return [going,window.loops.has(loop)]
 })
 assert.deepEqual(ended,[true,false],'a silent loop ends')

 // The sliders are kept, and music turned off isn't loaded.
 await page.evaluate(()=>{for(const [id,to] of [['soundVolume',8],['musicVolume',0]]){
  const input=document.querySelector('#'+id+' input');input.value=to;input.dispatchEvent(new Event('input',{bubbles:true}))}})
 const asked=[]
 page.on('request',r=>/assets\/music\/.*mp3/.test(r.url())&&asked.push(r.url()))
 await page.reload()
 await page.keyboard.press('Shift')
 await page.waitForTimeout(800)
 assert.deepEqual(await page.evaluate(()=>['soundVolume','musicVolume'].map(id=>document.querySelector('#'+id+' input').value)),['8','0'])
 await music(0)
 assert.deepEqual(asked.filter(u=>!u.includes('import')),[],'no music is fetched')
 assert.deepEqual(errors,[])
 console.log('Music follows the place, silent loops end and volumes are kept')
}finally{await browser.close()}
