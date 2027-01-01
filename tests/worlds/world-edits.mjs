// Studio edits to original objects, from its interface to the real game.
// Starts its own servers and never writes to the repository.
import assert from 'node:assert/strict'
import {mkdirSync,mkdtempSync,readdirSync,readFileSync,rmSync,writeFileSync} from 'node:fs'
import {tmpdir} from 'node:os'
import {join} from 'node:path'
import {check} from 'prettier'
import {createServer} from 'vite'
import {injectMain,launchBrowser} from '../helpers/browser.mjs'
import {findInScene} from '../helpers/studio.mjs'

const servers=[],errors=[]
async function serve(mode,options={}){
 const server=await createServer({mode,cacheDir:join(tmpdir(),'skybound-world-edits-'+mode),logLevel:'error',server:{port:0,hmr:false,watch:null},...options})
 await server.listen();servers.push(server)
 return 'http://localhost:'+server.httpServer.address().port
}
// Colliders and pickups in build order, plus every changed coordinate.
const probe=`
import {worldEdits} from '/src/worlds/shared/edits.js'
import {mechanics as rules} from '/src/core/mechanics.js'
import {jumpGuide} from '/src/studio/routes.js'
window.rules=rules
window.guide=()=>{const deck=x=>({kind:'Deck',x,y:0,z:0,w:2,h:1,d:2,yaw:0});return jumpGuide(deck(0),deck(8)).description}
// The world is drawn as one mesh per area, always in the same order.
const shape=()=>blocks.children.flatMap(m=>Array.from(m.geometry.attributes.position.array))
window.snapshot=()=>({
 platforms:platforms.map(p=>[p.x,p.y,p.z,p.w,p.d,p.radius??0,p.bottom??0]),
 powers:abilities.built.map(a=>[a.x,a.y,a.z,+a.essential,+a.fullCharge,+!!a.pad,+a.needsBadge]),
 crates:finds.gear.map(g=>[g.x,g.y,g.z,+(g.item==='wingsuit')]),
 bolts:bolts.map(b=>[b.o.position.x,b.y,b.o.position.z]),
 tokens:tide.items.slice(12).map(t=>[t.root.position.x,t.root.position.y,t.root.position.z]),
 plants:stands.list.map(({data})=>{let sum=0;for(const v of data)sum+=v;return [sum]}),
})
window.keepShape=()=>{window.before=shape().slice()}
window.changed=()=>{const a=shape(),moved=[]
 for(let i=0;i<a.length;i++)if(Math.abs(a[i]-before[i])>0.005)moved.push([i,a[i]])
 return moved}
window.collectibles=()=>rings.map(r=>[r.ringId,r.position.toArray(),r.area?.index])
window.load=(world,edits)=>{worldEdits[world].edits=edits;region.selectedWorld=world;build(0)}
window.level=n=>{build(n)}
window.listening=()=>['attachPart','linkSurface','beforeBatch'].some(k=>blocks.userData[k])
`
const near=(a,b,label)=>{
 assert.equal(a.length,b.length,label)
 a.forEach((row,i)=>row.forEach((v,j)=>assert.ok(Math.abs(v-b[i][j])<0.012,label+' '+i+' '+v+' '+b[i][j])))
}
const [studioURL,gameURL]=[await serve('studio'),await serve('development')]
const browser=await launchBrowser()
async function open(url,still){
 const page=await browser.newPage({viewport:{width:1390,height:860},deviceScaleFactor:0.35})
 page.setDefaultTimeout(35000)
 page.on('pageerror',e=>errors.push(e.stack))
 // Only data is read from the game, so it never needs to draw.
 if(still)await page.addInitScript(()=>window.requestAnimationFrame=()=>0)
 await injectMain(page,probe)
 // Start from empty files, whatever the repository has now.
 await page.route('**/src/worlds/edits/*.json*',route=>route.fulfill({contentType:'text/javascript',body:'export default {edits:[]}'}))
 await page.goto(url)
 return page
}
const folder=mkdtempSync(join(tmpdir(),'skybound-edits-'))
try{
 const studio=await open(studioURL),game=await open(gameURL,true),warnings=[]
 game.on('console',m=>/skipped \d+ of/.test(m.text())&&warnings.push(m.text()))
 await game.waitForFunction(()=>window.load,null,{polling:100})
 const root=studio.locator('#studio'),get=id=>root.locator('#'+id),click=id=>get(id).click()
 const ready=name=>studio.waitForFunction(s=>document.title==='Skybound Studio · '+s,name)
 let sent
 await studio.route('**/__studio/edits',route=>{sent=route.request().postDataJSON();return route.fulfill({status:204})})
 async function pick(search,index=0){
  await click('sceneTab')
  await findInScene(get,search,index)
 }
 async function shift(search,change,index){
  await pick(search,index)
  for(const [id,amount] of Object.entries(change)){
   await get(id).fill(String(+(+(await get(id).inputValue())+amount).toFixed(3)))
   await get(id).press('Tab')
  }
 }
 async function flip(search,flag,index){await pick(search,index);await get(flag).click()}
 async function remove(search,index){await pick(search,index);await click('delete')}
 async function send(){
  await click('fileMenu');await click('publish')
  await get('published').waitFor()
  const report=await get('published').innerText()
  await click('publishedClose')
  return {...sent,report}
 }
 async function go(name){
  if(!await get('browser').isVisible())await click('browse')
  await root.locator('.openScene').filter({hasText:name}).first().click()
  if(await get('unsaved').isVisible())await click('discard')
  await ready(name)
 }

 // Studio opens on its menu.
 await get('browser').waitFor()
 await go('Highland Park')
 // The jump guide follows the shared numbers, including changes during play.
 assert.match(await studio.evaluate(()=>guide()),/Walk: 5\.2 m .*Run: 7\.2 m .*Edge: 9\.0 m/)
 assert.match(await studio.evaluate(()=>{const {gravity}=rules,usual=gravity.normal;gravity.normal=12;const text=guide();gravity.normal=usual;return text}),/Walk: 15\.5 m/)

 const plans=[
  {name:'Highland Park',file:'highland-park',total:300,async edit(){
   await shift('Timber deck',{x:7,y:3})
   await shift('Rooftop',{w:4,d:-2})
   await shift('Crate',{yaw:90},3)
   await remove('Stonework')
   await remove('Green oak')
   await shift('Flow bolt',{z:5})
   await shift('Jump ·',{y:6})
   await flip('Jump ·','essential',1)
   // One that waits for its badge can be had from the start, and the other way about.
   await flip('Dash ·','needsBadge')
   await flip('Run','needsBadge')
   await shift('Paraglider crate',{x:4})
   await get('gearItem').selectOption('wingsuit')
   await click('keyTab')
   await root.locator('#keyCards [data-asset="Gear crate"]').click()
   await studio.mouse.click(700,430)
   await get('inspector').waitFor()
   assert.equal(await get('gearItem').inputValue(),'glider')
  },count:12},
  {name:'Saffron Rift',file:'saffron-rift',total:300,async edit(){
   await shift('Bridge deck',{x:6,yaw:30})
   await shift('Structure',{h:3,z:4},2)
   await remove('Date palm')
   await shift('Dash ·',{x:-5})
   // A launch pad keeps its deck when only a switch changes.
   await flip('Jump ·','fullCharge')
  },count:5},
  {name:'Solara Isles',file:'solara-isles',total:500,async edit(){
   await shift('Bridge deck',{y:2,w:3},4)
   await shift('Rock ·',{x:4},1)
   await remove('Rooftop',2)
   await shift('Run ·',{x:9})
   await flip('Jump ·','essential')
  },count:5},
 ]
 for(const [world,plan] of plans.entries()){
  if(world)await go(plan.name)
  await studio.evaluate(()=>keepShape())
  await plan.edit()
  const drawn=await studio.evaluate(()=>[snapshot(),changed()])
  let result=await send()
  assert.equal(result.file,plan.file)
  assert.equal(result.edits.length,plan.count,result.report)
  assert.doesNotMatch(result.report,/Not sent/)
  const edits=result.edits
  if(!world){
   if(process.env.SHOTS)await studio.screenshot({path:'test-artifacts/world-edits.png'})
   // Edits that would change a collectible, or leave a gap, stay behind.
   await shift('Collectible ·',{x:3})
   await shift('Puzzle piece',{x:3})
   await shift('Start',{x:3})
   await pick('Crate',6)
   await click('customise')
   result=await send()
   assert.deepEqual(result.edits,edits)
   for(const reason of [/Collectibles are not/,/Puzzle pieces are not/,/original place/,/replacement platform/])
    assert.match(result.report,reason)
   assert.equal(result.report.match(/Not sent/g).length,4)
  }

  // An empty file does nothing at all.
  await game.evaluate(w=>load(w,[]),world)
  assert.equal(await game.evaluate(()=>listening()),false)
  await game.evaluate(()=>keepShape())
  const plain=await game.evaluate(()=>[snapshot(),collectibles()])
  assert.equal(plain[1].length,plan.total)
  assert.equal(new Set(plain[1].map(r=>r[0])).size,plan.total)

  await game.evaluate(([w,e])=>load(w,e),[world,edits])
  const [built,moved,rings]=await game.evaluate(()=>[snapshot(),changed(),collectibles()])
  assert.equal(warnings.length,0,warnings.join())
  // The crate added to Highland Park is new to the game. The rest it had already.
  const fresh=built.crates.splice(drawn[0].crates.length)
  assert.deepEqual(fresh.map(c=>c[3]),world?[]:[0])
  // The game matches what Studio showed, and no collectible moved or changed ID.
  for(const key of ['platforms','powers','crates','bolts','tokens'])near(built[key],drawn[0][key],plan.name+' '+key)
  // Rounding in the file can carry a coordinate across the threshold.
  const drew=new Map(drawn[1]),made=new Map(moved)
  assert.ok(made.size>0)
  for(const [i,v] of made)assert.ok(!drew.has(i)||Math.abs(v-drew.get(i))<0.012,plan.name+' geometry '+i)
  const only=[...made.keys()].filter(i=>!drew.has(i)).length+[...drew.keys()].filter(i=>!made.has(i)).length
  assert.ok(only<made.size/100,plan.name+' changed '+only+' different coordinates')
  assert.deepEqual(rings,plain[1])
  assert.notDeepEqual(built.platforms,plain[0].platforms)

  // Bad edits are skipped and reported. The good ones still apply.
  const spoiled=[...edits,{...edits[0]},{...edits[0],at:[1,2,3]},{type:'collectible',at:[0,0,0],removed:true},{type:'crate platform'},{type:'gear crate',added:true,item:'hat',to:[0,0,0]}]
  await game.evaluate(([w,e])=>load(w,e),[world,spoiled])
  built.crates.push(...fresh)
  assert.deepEqual(await game.evaluate(()=>snapshot()),built)
  assert.match(warnings.pop(),/skipped 5 of/)

  // Levels ignore the file, and removing the edits restores the world exactly.
  await game.evaluate(()=>level(1))
  assert.equal(await game.evaluate(()=>listening()),false)
  await game.evaluate(w=>load(w,[]),world)
  assert.deepEqual(await game.evaluate(()=>[snapshot(),collectibles()]),plain)
  assert.equal(await game.evaluate(()=>changed().length),0)

  // A browser without a draft opens the edits the game has, and sends them back unchanged.
  await go('Meadow Run')
  assert.equal(await get('publish').isHidden(),true)
  await go(plan.name)
  const again=await send()
  assert.deepEqual(again.edits,edits)
  console.log('OK '+plan.name+' '+edits.length+' edits, '+plan.total+' collectibles unchanged')
 }

 // Two identical objects in one place can't be told apart, so neither changes.
 await go('Saffron Rift')
 const twin=await studio.evaluate(async()=>{
  const {matchEdits}=await import('/src/worlds/shared/edits.js')
  const place={x:1,y:2,z:3,distanceTo:()=>0},twins=new Map([[1,{type:'box detail'}],[2,{type:'box detail'}]])
  return matchEdits({entries:twins,origin:()=>place},[{type:'box detail',at:[1,2,3],removed:true}]).skipped[0].reason
 })
 assert.match(twin,/2 matching objects/)

 // Studio's server writes readable files for the three worlds and nothing else.
 mkdirSync(join(folder,'src/worlds/edits'),{recursive:true})
 writeFileSync(join(folder,'index.html'),'')
 const target=join(folder,'src/worlds/edits/highland-park.json')
 writeFileSync(target,'{ "edits": [] }\n')
 const url=await serve('studio',{root:folder,configFile:join(process.cwd(),'vite.config.js')})
 const post=(body,origin=url,name='edits')=>fetch(url+'/__studio/'+name,{method:'POST',headers:{'Content-Type':'application/json',Origin:origin},body:JSON.stringify(body)})
 const edits=[{type:'deck platform',name:'Timber deck',at:[1,2,3],to:[4,5,6]}]
 assert.equal((await post({file:'highland-park',edits},'http://example.com')).status,403)
 assert.equal((await post({file:'../../main',edits})).status,500)
 assert.equal(readFileSync(target,'utf8'),'{ "edits": [] }\n')
 assert.equal((await post({file:'highland-park',edits})).status,200)
 const text=readFileSync(target,'utf8')
 assert.deepEqual(JSON.parse(text),{edits})
 assert.ok(await check(text,{parser:'json',printWidth:100}))
 // World files save too, unless they'd land somewhere else or replace someone's newer work.
 assert.deepEqual(readdirSync(join(folder,'src/worlds')).filter(name=>name==='files'),[],'a fresh copy has no folder for worlds')
 writeFileSync(join(folder,'src/worlds/progression.json'),'{ "worlds": [], "levelSets": [] }')
 assert.deepEqual((await fetch(url+'/__studio/worlds').then(r=>r.json())).files,{})
 const world=JSON.stringify({id:'hill'}),hill=join(folder,'src/worlds/files/hill.json')
 const save=(id,text,was)=>post({id,text,was},url,'worlds').then(r=>r.status)
 assert.equal(await save('../hill',JSON.stringify({id:'../hill'}),null),500)
 assert.equal(await save('hill',world,null),200)
 assert.equal(await save('hill',JSON.stringify({id:'hill',name:'Mine'}),'older'),409)
 assert.equal(readFileSync(hill,'utf8'),world)
 // A long save arrives in chunks, which can split a letter in two.
 const long=JSON.stringify({id:'long',name:'x'+'é'.repeat(300000)})
 assert.equal(await save('long',long,null),200)
 assert.ok(readFileSync(join(folder,'src/worlds/files/long.json'),'utf8')===long,'letters survive a long save')
 // The developer tools see the worlds in the game and not the drafts, which development still opens.
 writeFileSync(join(folder,'src/worlds/progression.json'),'{ "worlds": [{ "id": "hill" }], "levelSets": [] }')
 for(const [mode,drafts] of [['devtools',false],['development',true]]){
  const site=await serve(mode,{root:folder,configFile:join(process.cwd(),'vite.config.js')})
  const has=async(id,said)=>(await fetch(site+'/src/worlds/files/'+id+'.json?import').then(r=>r.text())).includes(said)
  assert.equal(await has('hill','hill'),true,mode+' has the worlds in the game')
  assert.equal(await has('long','ééé'),drafts,mode+(drafts?' opens':' leaves out')+' drafts')
 }
 // The game has no such server.
 assert.equal((await fetch(gameURL+'/__studio/edits',{method:'POST'})).status,404)
 assert.deepEqual(errors,[])
 console.log('World edits passed: export, game, collectible IDs, skipped edits, empty files, levels and the save endpoint')
}finally{
 await browser.close()
 for(const server of servers)await server.close()
 rmSync(folder,{recursive:true,force:true})
}
