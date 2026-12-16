import {existingPlayer} from './existing-player.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({hasTouch:true,isMobile:true,viewport:{width:1200,height:830}})
 await page.addInitScript(existingPlayer)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='log')console.log(m.text());if(m.type()==='error'){errors.push(m.text());console.log(m.text().slice(0,340))}})
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.nextFrame=f)
 await page.route('**/main.js*',async route=>{
 const res=await route.fetch()
 await route.fulfill({response:res,body:await res.text()+'\nwindow.qa=('+harness.toString()+')()'})
 })
 await page.goto('http://localhost:3000')
 const run=(m,arg)=>page.evaluate(([m,arg])=>window.qa[m](arg),[m,arg])
 const failures=[]
 const screens=[[320,568],[360,640],[375,667],[390,844],[412,915],[430,932],[540,720],[568,740],[568,320],[640,360],[667,375],[740,360],[768,1024],[820,1180],[1024,1366],[740,410],[812,375],[844,390],[896,414],[932,430],[1024,768],[1280,720]]
 for(const [width,height] of screens){
 await page.setViewportSize({width,height})
 for(const state of ['empty','full','jump','dash','running','air','map']){
 const bad=await run('check',state)
 if(bad.length)failures.push([width,state,bad])
 if(process.env.SHOTS&&[320,390,568,812].includes(width)&&['full','jump','running','air'].includes(state))await page.screenshot({path:'/tmp/bar'+width+state+'.jpg'})
 }
 }
 console.log(failures.length,'failures across',screens.length*7,'mobile states',JSON.stringify(failures))
 assert.equal(failures.length,0)
 assert.deepEqual(errors,[])
}finally{await browser.close()}
function harness(){
 abilities.has=()=>true
 abilities.sliceCount=()=>450
 return {check(state){
 const air=state==='air',running=state==='running'
 abilities.points=state==='empty'?0:12
 abilities.stack=state==='empty'?[]:['surf','dash',state==='jump'?'jump':'dash']
 abilities.charge=['jump','dash'].includes(state)?abilities.duration*.76:null
 surfTime=running?12:0
 $('map').classList.toggle('large',state==='map')
 hud()
 const issues=[]
 const r=id=>$(id).getBoundingClientRect()
 if(state==='map'){
 const map=r('map')
 return map.top<0||map.left<0||map.bottom>innerHeight||r('place').bottom>map.bottom||r('radar').height!==r('radar').width?['map size']:[]
 }
 if(!r('radar').width||r('radar').width!==r('radar').height)issues.push('radar')
 if(r('pick').width){
 const a=r('jumpChoice'),b=r('dashChoice')
 if(a.width!==a.height||a.width<40||(innerWidth<=innerHeight?a.bottom>=b.top:a.right>=b.left))issues.push('power choices')
 }
 if(abilities.charge!==null||running){
 if(r('charge').width<36||r('charge').height<4||r('charge').bottom>r('stack').top)issues.push('charge')
 }
 if(air){
 $('glider').hidden=$('fly').hidden=false
 const a=r('glider'),b=r('fly')
 if(a.width!==a.height||b.width!==b.height||!$('fly').querySelector('svg'))issues.push('flight buttons')
 if(innerHeight<=610&&innerWidth>540&&r('meter').width>r('gauge').width)issues.push('wide speed')
 }
 if(innerWidth<=innerHeight){
 if(r('pick').width&&r('pick').right<innerWidth-18)issues.push('power choices at right')
 if(r('gauge').left>48||r('gauge').top>116||r('meter').width>80)issues.push('upper left readout')
 if(r('ready').bottom>=r('jump').top||r('ready').top<=r('meter').bottom||r('ready').right<innerWidth-20)issues.push('right column')
 }
 flow.hidden=false;flow.style.transform='translate(-50%,-3px)';flow.textContent='×12  FLOW'
 const ids=['ready','pick','points','flow','map','puzzleButton','jump','activate','stick','sprint','fly','glider','gauge','meter','pause','outfits','score']
 const rects=ids.map(r)
 for(const [i,a] of rects.entries()){
 if(!a.width)continue
 if(a.top<0||a.left<0||a.right>innerWidth+.1||a.bottom>innerHeight+.1)issues.push(ids[i]+' bounds')
 for(let j=i+1;j<ids.length;j++){
 const b=rects[j]
 if(b.width&&a.left<b.right&&b.left<a.right&&a.top<b.bottom&&b.top<a.bottom)issues.push(ids[i]+'/'+ids[j])
 }
 }
 flow.hidden=true
 return issues
 }}
}
