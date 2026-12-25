// Checks the running dev server, or a built file if given one.
import {baseURL,launchBrowser} from '../helpers/browser.mjs'
import assert from 'node:assert/strict'
const file=process.argv[2]
const url=file?baseURL+'/loading-check/':baseURL
const browser=await launchBrowser()
async function open(init,options={}){
 const page=await browser.newPage({viewport:{width:900,height:560},...options})
 if(file)await page.route(url,r=>r.fulfill({path:file,contentType:'text/html'}))
 await page.addInitScript(init)
 await page.goto(url)
 return page
}
// Look at the page when the game first asks for WebGL, before it does any heavy work.
const watch=()=>{
 const get=HTMLCanvasElement.prototype.getContext
 HTMLCanvasElement.prototype.getContext=function(...args){
  if(!window.start&&args[0]==='webgl2'){
   const screen=document.getElementById('loading'),box=screen.getBoundingClientRect()
   window.start={
    painted:performance.getEntriesByType('paint').length>0,
    covers:box.width===innerWidth&&box.height===innerHeight&&getComputedStyle(screen).position==='fixed',
    tip:document.getElementById('loadingTip').textContent,
    fits:[...screen.querySelectorAll('.logo,.tip')].every(e=>{const r=e.getBoundingClientRect();return r.left>=0&&r.right<=innerWidth&&r.bottom<=innerHeight}),
    loaded:document.readyState==='complete'
   }
  }
  return get.apply(this,args)
 }
}
try{
 for(const options of [{},{viewport:{width:320,height:568},hasTouch:true,isMobile:true},{viewport:{width:740,height:360},hasTouch:true,isMobile:true}]){
  const page=await open(watch,options)
  const {tip,...start}=await page.evaluate(()=>window.start)
  assert.deepEqual(start,{painted:true,covers:true,fits:true,loaded:false})
  assert(tip&&tip!=='Loading','a tip is chosen')
  if(options.hasTouch)assert.doesNotMatch(tip,/\b[A-Z] (opens|for|to|and)\b|Double-tap W/,'touch players get no keys')
  await page.waitForFunction(()=>!document.getElementById('loading'),null,{timeout:20000})
  await page.close()
 }
 const broken=await open(()=>HTMLCanvasElement.prototype.getContext=()=>null)
 await broken.locator('#loading.failed').waitFor()
 assert.match(await broken.textContent('#loadingTip'),/couldn’t start/)
 console.log('Loading screen paints first, fits, clears after the first frame and reports a failed start')
}finally{await browser.close()}
