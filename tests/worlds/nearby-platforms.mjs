// The runner, camera and dash preview only ask about the platforms in their own square, so
// every world and level has to index all of them, out to the edges of what they can touch.
import assert from 'node:assert/strict'
import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
const browser=await launchBrowser()
const page=await browser.newPage()
await page.addInitScript(existingPlayer,{puzzles:'jumpDash',gear:true})
await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
const errors=[];page.on('pageerror',e=>errors.push(e.message))
await injectMain(page,'window.test='+run.toString())
function run(){
 const out={}
 function check(name){
 const missed=[]
 let most=0
 for(const p of platforms){
 // Just past its corners and the middles of its sides, as far off as a wall is felt.
 for(const [i,j] of [[0,0],[1,0],[-1,0],[0,1],[0,-1],[1,1],[1,-1],[-1,1],[-1,-1]]){
 const near=localPlatforms({x:p.x+i*(p.w/2+.95),z:p.z+j*(p.d/2+.95)})
 most=Math.max(most,near.length)
 if(!near.includes(p))missed.push([p.kind,p.x,p.z])
 }
 }
 out[name]={platforms:platforms.length,most,missed}
 }
 for(const [i,name] of ['Highland','Rift','Isles'].entries()){
 region.selectedWorld=i;build(0);check(name)
 }
 for(let l=1;l<=courses.length;l++){build(l);check('Level '+l)}
 return out
}
try{
 await page.goto(baseURL)
 const found=await page.evaluate(()=>window.test())
 for(const [name,{platforms,most,missed}] of Object.entries(found)){
  assert.ok(platforms>5,name+' has platforms')
  assert.deepEqual(missed,[],name+' can touch every platform')
  assert.ok(most<platforms/2||platforms<120,name+' only asks about nearby ones: '+most+' of '+platforms)
 }
 assert.deepEqual(errors,[])
 console.log('Nearby platforms passed:',Object.entries(found).map(([name,{platforms,most}])=>name+' '+most+'/'+platforms).join(', '))
}finally{await browser.close()}
