// Checks the running dev server, or a built file if given one.
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
import assert from 'node:assert/strict'
const file=process.argv[2]
const url=file?baseURL+'/loading-check/':baseURL
const browser=await launchBrowser({loading:true})
async function open(init,options={},arg){
 const page=await browser.newPage({viewport:{width:900,height:560},...options})
 if(file)await page.route(url,r=>r.fulfill({path:file,contentType:'text/html'}))
 else await injectMain(page,'window.game={transition}')
 await page.addInitScript(init,arg)
 await page.goto(url)
 return page
}
// Measure the screen with a fixed tip and before Play appears, so two pages can be compared.
const layout=()=>{
 document.getElementById('loadingTip').textContent='Tip'
 const {classList}=document.getElementById('loading'),started=classList.contains('started')
 classList.remove('started')
 const boxes=['#loading','.scenery','.logo','.start','.tip'].map(name=>{
  const {x,y,width,height}=document.querySelector(name).getBoundingClientRect()
  return [name,...[x,y,width,height].map(Math.round)]
 })
 classList.toggle('started',started)
 return boxes
}
// Look at the page when the game first asks for WebGL, before it does any heavy work.
const watch=()=>{
 const get=HTMLCanvasElement.prototype.getContext
 HTMLCanvasElement.prototype.getContext=function(...args){
  if(!window.start&&args[0]==='webgl2'){
   const screen=document.getElementById('loading'),box=screen.getBoundingClientRect()
   const fits=()=>[...screen.querySelectorAll('.logo,.start,.tip')].every((e,i,all)=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=(all[i+1]?.getBoundingClientRect().top??innerHeight)})
   // Run the inline script again for every tip it can pick.
   const pick=document.querySelector('script:not([type])').textContent,random=Math.random,tips=new Set
   let allFit=true
   for(let i=0;i<200;i++){
    Math.random=()=>i/200
    ;(0,eval)(pick)
    tips.add(document.getElementById('loadingTip').textContent)
    allFit&&=fits()
   }
   Math.random=random
   window.start={
    painted:performance.getEntriesByType('paint').length>0,
    covers:box.width===innerWidth&&box.height===innerHeight&&getComputedStyle(screen).position==='fixed',
    tips:[...tips],
    fits:allFit
   }
  }
  return get.apply(this,args)
 }
}
try{
 for(const options of [{},{viewport:{width:320,height:568},hasTouch:true,isMobile:true},{viewport:{width:740,height:360},hasTouch:true,isMobile:true}]){
  const page=await open(watch,options)
  const {tips,...start}=await page.evaluate(()=>window.start)
  assert.deepEqual(start,{painted:true,covers:true,fits:true})
  assert(tips.length>20&&!tips.includes('Loading'),'tips are chosen')
  const keys=tips.filter(t=>/\b[B-HJ-Z]\b/.test(t)),taps=tips.filter(t=>/\b(Tap|Swipe)\b/.test(t))
  assert.equal(keys.length>0,!options.hasTouch,'only keyboard players get keys: '+keys)
  assert.equal(taps.length>0,!!options.hasTouch,'only touch players get taps: '+taps)
  if(!file){
   // The game's own styles arrive later, and must not move anything.
   const early=await browser.newPage({viewport:{width:900,height:560},...options})
   await early.route('**/src/main.js*',r=>r.abort())
   await early.goto(url,{waitUntil:'domcontentloaded'})
   await page.evaluate(()=>document.fonts.ready)
   await early.evaluate(()=>document.fonts.ready)
   assert.deepEqual(await early.evaluate(layout),await page.evaluate(layout),'nothing moves when the game styles load')
   await early.close()
  }
  const play=page.locator('#loading .start')
  await page.waitForSelector('#loading.started')
  // Leaving the page for a moment, or half a shortcut, must not start or pause the game.
  await page.evaluate(()=>dispatchEvent(new Event('blur')))
  for(const key of ['Escape','Shift','Meta'])await page.keyboard.press(key)
  await page.waitForTimeout(300)
  assert(await play.isVisible(),'the screen waits for a press')
  assert.match(await play.innerText(),options.hasTouch?/Play\s+Tap anywhere to start/:/Play\s+Press any key to start/)
  if(options.hasTouch)await page.touchscreen.tap(20,60)
  else await page.keyboard.press('g')
  await page.waitForSelector('#loading.covered')
  await page.waitForTimeout(150)
  assert(!await page.evaluate(()=>document.querySelector('#loading .start')?.checkVisibility({visibilityProperty:true})),'the button goes with the screen')
  await page.waitForFunction(()=>!document.getElementById('loading'),null,{timeout:20000})
  assert(!await page.isVisible('#overlay'),'the game is not paused')
  await page.close()
 }
 // Step through the wipe on a first visit, when the welcome card is already open, and in a world tour.
 for(const phase of ['welcome','tour']){
  const page=await open(phase=>{
   localStorage.setItem('skybound-save-version','1')
   if(phase==='tour')localStorage.setItem('skybound-onboarding-v1',JSON.stringify({phase,seen:0}))
   window.requestAnimationFrame=f=>window.next=f
   // Something else on the page can fail without stopping the game.
   document.addEventListener('DOMContentLoaded',()=>window.dispatchEvent(new ErrorEvent('error')))
  },{},phase)
  const step=n=>page.evaluate(n=>{
   window.testTime??=performance.now()
   while(n--)window.next(window.testTime+=50)
   const screen=document.getElementById('loading')
   return screen&&[screen.className,getComputedStyle(screen.querySelector('.logo')).visibility]
  },n)
  const black=async()=>page.evaluate(async data=>{
   const image=await createImageBitmap(await (await fetch('data:image/png;base64,'+data)).blob())
   const c=new OffscreenCanvas(image.width,image.height).getContext('2d')
   c.drawImage(image,0,0)
   const d=c.getImageData(0,0,image.width,image.height).data
   let n=0
   for(let i=0;i<d.length;i+=4)if(d[i]+d[i+1]+d[i+2]<30)n++
   return n/(d.length/4)
  },(await page.screenshot()).toString('base64'))
  await page.evaluate(()=>new Promise(done=>{
   const image=new Image
   image.onerror=done
   document.body.append(image)
   image.src='data:,'
  }))
  await page.waitForFunction(()=>window.next,null,{polling:50})
  assert(!await page.locator('#loading.failed').count(),'a started game is no failure')
  assert.deepEqual(await step(1),['started','visible'],phase+' first frame')
  assert(await black()<.1,phase+' starts on the loading screen')
  assert.deepEqual(await step(20),['started','visible'],phase+' waits for Play')
  assert(await black()<.1,phase+' holds still until Play')
  await page.click('#loading .start button')
  assert.deepEqual(await step(6),['started','visible'],phase+' closing')
  const poke=async when=>{
   if(phase!=='welcome')return
   const box=await page.locator('#lesson button').first().boundingBox()
   await page.mouse.click(box.x+box.width/2,box.y+box.height/2)
   for(const key of ['Enter','Space','Escape'])await page.keyboard.press(key)
   assert(await page.evaluate(()=>document.getElementById('lesson').open),'the welcome card can\'t be dismissed '+when)
  }
  await poke('behind the loading screen')
  const closing=await black()
  assert(closing>.2&&closing<.9,phase+' dots close over the screen, black '+closing)
  assert.deepEqual(await step(4),['started covered','hidden'],phase+' covered')
  assert.equal(await black(),1,phase+' covers everything, cards included')
  await poke('behind the black')
  await step(5)
  const opening=await black()
  assert(opening>.1&&opening<.95,phase+' dots open on the game, black '+opening)
  // Travel that starts now must not freeze the wipe.
  if(!file&&phase==='welcome')await page.evaluate(()=>game.transition.pendingLevel=0)
  assert.equal(await step(6),null,phase+' cleared')
  if(phase==='tour')assert(!await page.isVisible('#lesson'))
  else if(file){
   assert(await page.isVisible('#lesson'))
   await page.keyboard.press('Enter')
   // The first lesson can open straight away in the same card, so check the save.
   await page.waitForFunction(()=>JSON.parse(localStorage.getItem('skybound-onboarding-v1')).phase==='training',null,{polling:50})
  }
  await page.close()
 }
 // The game still starts when the browser refuses the wardrobe its own surface.
 const single=await open(()=>{
  const get=HTMLCanvasElement.prototype.getContext
  let first
  HTMLCanvasElement.prototype.getContext=function(type,...rest){
   if(!type.startsWith('webgl'))return get.call(this,type,...rest)
   first??=this
   return this===first?get.call(this,type,...rest):null
  }
 })
 await single.click('#loading .start button')
 await single.waitForFunction(()=>!document.getElementById('loading'),null,{timeout:20000})
 await single.close()
 const broken=await open(()=>HTMLCanvasElement.prototype.getContext=()=>null)
 await broken.locator('#loading.failed').waitFor()
 assert.match(await broken.innerText('#loading .tip'),/couldn’t start/)
 console.log('Loading screen paints first, fits, wipes to the game and reports a failed start')
}finally{await browser.close()}
