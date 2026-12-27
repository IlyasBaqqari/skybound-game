import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
import assert from 'node:assert/strict'
const browser=await launchBrowser()
try{
 const page=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:1200,height:830}})
 await page.addInitScript(existingPlayer)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='log')console.log(m.text());if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,340))}})
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.nextFrame=f)
 await injectMain(page,'window.qa=('+harness.toString()+')()')
 await page.goto(baseURL)
 const run=(m,arg)=>page.evaluate(([m,arg])=>window.qa[m](arg),[m,arg])
 const failures=[]
 const screens=[[320,568],[360,640],[375,667],[390,844],[412,915],[430,932],[540,720],[568,740],[568,320],[640,360],[667,375],[700,350],[740,360],[768,1024],[820,1180],[1024,1366],[740,410],[812,375],[844,390],[896,414],[932,430],[1024,768],[1280,720]]
 await run('swap')
 for(const swapped of [false,true]){
 for(const [width,height] of screens){
 await page.setViewportSize({width,height})
 for(const state of ['empty','full','jump','dash','running','air','map']){
 const bad=await run('check',state)
 if(bad.length)failures.push([width,state,swapped,bad])
 if(process.env.SHOTS&&[320,390,568,812].includes(width)&&['full','jump','running','air'].includes(state))await page.screenshot({path:'test-artifacts/bar'+width+state+(swapped?'swapped':'')+'.jpg'})
 }
 }
 if(!swapped)await run('swap',true)
 }
 console.log(failures.length,'failures across',screens.length*14,'mobile states',JSON.stringify(failures))
 assert.equal(failures.length,0)
 await page.reload()
 assert(await page.evaluate(()=>document.body.classList.contains('swapped')),'the swap is remembered')
 // An upright window with a mouse keeps the desktop row along the bottom.
 const desktop=await browser.newPage()
 await desktop.addInitScript(existingPlayer,{gear:true})
 await desktop.addInitScript(()=>window.requestAnimationFrame=f=>window.nextFrame=f)
 await injectMain(desktop,'window.qa=('+harness.toString()+')()')
 await desktop.goto(baseURL)
 for(const [width,height] of [[660,900],[792,1040],[900,1000]]){
 await desktop.setViewportSize({width,height})
 assert.deepEqual(await desktop.evaluate(()=>window.qa.bottomRow()),[],'bottom row at '+width)
 }
 assert.deepEqual(errors,[])
}finally{await browser.close()}
function harness(){
 // The Flow counts float over the runner, so they aren't held to the layout.
 abilities.has=()=>true
 abilities.sliceCount=()=>450
 return {
 // Through the switch in Settings, which only touch screens show.
 swap(on=false){
 menu('settings')
 if(!$('swapSides').offsetWidth)throw Error('no switch in Settings')
 if(on)$('swapSides').click()
 if(document.body.classList.contains('swapped')!==on)throw Error('swap '+on)
 resume()
 },
 bottomRow(){
 hud()
 const names=['ready','points','gearChip','pace'],rects=names.map(id=>$(id).getBoundingClientRect())
 const issues=rects.flatMap((r,i)=>!r.width||r.width>260||r.left<0||r.right>innerWidth||r.bottom>innerHeight?[names[i]]:[])
 if(rects.some((r,i)=>i&&(r.left<rects[i-1].right||r.bottom!==rects[0].bottom)))issues.push('order')
 return issues
 },
 check(state){
 const swapped=document.body.classList.contains('swapped')
 const air=state==='air',running=state==='running'
 abilities.points=state==='empty'?0:9
 abilities.stack=state==='empty'?[]:[state==='jump'?'jump':'dash','surf','dash']
 abilities.charge=['jump','dash'].includes(state)?abilities.duration*.76:null
 powerState.surfTime=running?12:0
 $('map').classList.toggle('large',state==='map')
 hud()
 const issues=[]
 const r=id=>$(id).getBoundingClientRect()
 if(state==='map'){
 const map=r('map')
 return map.top<0||map.left<0||map.bottom>innerHeight||r('place').bottom>map.bottom||r('radar').height!==r('radar').width?['map size']:[]
 }
 if(!r('radar').width||r('radar').width!==r('radar').height)issues.push('radar')
 if(abilities.charge!==null||running){
 if(r('charge').width!==r('ready').width||r('charge').height!==r('ready').height||r('chargeStage').right>r('ready').right)issues.push('charge')
 }
 if(air){
 const button=$('useGear'),before=r('ready')
 button.hidden=false
 for(const off of [true,false]){
 button.disabled=off
 const now=r('ready')
 if(now.top!==before.top||now.left!==before.left)issues.push('gear moves the powers')
 }
 $('gauge').classList.add('show')
 const a=r('useGear')
 if(a.width!==a.height||a.width<40)issues.push('gear button')
 if(r('meter').width>r('gauge').width)issues.push('wide speed')
 }
 // Tablets keep the wide layout however they're held.
 if(innerWidth<=innerHeight&&innerWidth<=900){
 if(r('meter').right>r('map').left||r('meter').top>116||r('meter').width>82)issues.push('readings beside the map')
 if(r('ready').bottom>=r('jump').top||r('ready').top<=r('meter').bottom||(swapped?r('ready').left>20:r('ready').right<innerWidth-20))issues.push('right column')
 }
 if(r('stick').width&&r('stick').left>r('jump').left!==swapped)issues.push('sides')
 const ids=['ready','points','flowCharge','map','puzzleButton','jump','activate','stick','sprint','useGear','meter','pause','outfits','score']
 const rects=ids.map(r)
 for(const [i,a] of rects.entries()){
 if(!a.width)continue
 if(a.top<0||a.left<0||a.right>innerWidth+.1||a.bottom>innerHeight+.1)issues.push(ids[i]+' bounds')
 for(let j=i+1;j<ids.length;j++){
 const b=rects[j]
 if(b.width&&a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom)issues.push(ids[i]+'/'+ids[j])
 }
 }
 $('gauge').classList.toggle('show',false)
 return issues
 }}
}
