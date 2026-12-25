import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
import {existingPlayer} from '../helpers/existing-player.mjs'
import assert from 'node:assert/strict'
import {createHash} from 'node:crypto'
import {mkdir,writeFile} from 'node:fs/promises'
import {join} from 'node:path'
import baseline from './world-views.json' with {type:'json'}

const output=process.argv[2]||process.env.SKYBOUND_ARTIFACTS||'test-artifacts/views'
const worlds=['highland-park','saffron-rift','solara-isles']
const hash=data=>createHash('sha256').update(data).digest('hex')

// Render one paused frame at each spawn, without advancing the simulation.
function capture(index){
 region.selectedWorld=index
 build(0)
 session.paused=true
 previous=1000
 frame(previous)
 return {
  world:region.worldIndex,spawn:pos.toArray(),camera:camera.position.toArray(),
  rotation:camera.rotation.toArray(),fov:camera.fov,
  items:rings.map(r=>[r.ringId,...r.position.toArray()]),
  image:renderer.domElement.toDataURL()
 }
}

await mkdir(output,{recursive:true})
const browser=await launchBrowser()
try{
 console.log('Chromium',browser.version())
 const page=await browser.newPage({viewport:{width:960,height:600},deviceScaleFactor:1})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(existingPlayer)
 await page.addInitScript(()=>{
  // Pickups and Flow Charges read the live clock even in a paused frame.
  performance.now=()=>1000
  window.requestAnimationFrame=()=>0
 })
 await injectMain(page,'window.captureWorld='+capture.toString())
 await page.goto(baseURL)
 const manifest={}
 for(const [index,name] of worlds.entries()){
  const {world,items,image,...view}=await page.evaluate(i=>window.captureWorld(i),index)
  await writeFile(join(output,name+'.json'),JSON.stringify(items))
  assert.equal(world,index)
  assert.equal(new Set(items.map(([id])=>id)).size,items.length)
  assert.match(image,/^data:image\/png;base64,/)
  const png=Buffer.from(image.split(',')[1],'base64')
  await writeFile(join(output,name+'.png'),png)
  manifest[name]={...view,count:items.length,collectibles:hash(JSON.stringify(items)),png:hash(png)}
  console.log(name,items.length,'unique collectibles')
 }
 assert.deepEqual(errors,[])
 await writeFile(join(output,'views.json'),JSON.stringify(manifest,null,2)+'\n')
 // Another version is only recorded. The full check compares it.
 if(!process.env.SKYBOUND_RECORD)for(const name of worlds){
  const {png,...actual}=manifest[name]
  const {png:reference,...expected}=baseline[name]
  // Graphics drivers can change pixels even when the scene is identical.
  if(png!==reference)console.warn(name,'PNG differs from the reference. Inspect',join(output,name+'.png'))
  assert.deepEqual(actual,expected,name+' spawn, camera or collectible layout changed')
 }
}finally{await browser.close()}
