import {baseURL,launchBrowser} from '../helpers/browser.mjs'
import {campaignSave} from '../helpers/existing-player.mjs'
import assert from 'node:assert/strict'
const browser=await launchBrowser()
try{
 const page=await browser.newPage({viewport:{width:740,height:360},isMobile:true,hasTouch:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(campaignSave,{levels:16,time:'40'})
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.nextFrame=f)
 const url=baseURL+'/standalone/'
 await page.route('**/*',r=>{
 if(r.request().url()===url)return r.fulfill({path:'dist/index.html',contentType:'text/html'})
 errors.push(r.request().url())
 return r.abort()
 })
 await page.goto(url)
 await page.locator('#pause').tap()
 await page.locator('#levels').tap()
 assert.equal(await page.locator('#choices').isVisible(),true)
 const check=await page.evaluate(()=>{
 const canPlay=id=>!document.querySelector('[data-level="'+id+'"]').disabled
 return [document.querySelectorAll('#choices button').length,...[17,22,23,24,25,13,26].map(canPlay)]
 })
 assert.deepEqual(check,[28,true,true,true,false,false,false,false])
 assert.equal(await page.evaluate(()=>JSON.parse(localStorage.getItem('skybound-campaign-keepsakes-v1')).length),20)
 await page.evaluate(()=>{
 document.querySelector('[data-level="1"]').click()
 let at=performance.now()
 for(let i=0;i<12;i++)window.nextFrame(at+=100)
 })
 const card=page.locator('#lesson')
 assert.ok(await card.isVisible())
 assert.match(await card.innerText(),/stick/)
 assert.ok(await card.evaluate(el=>el.clientHeight>el.clientWidth&&el.querySelector('svg').getBoundingClientRect().height>90))
 await card.locator('button').tap({timeout:20000})
 assert.equal(await card.isVisible(),false)
 assert.deepEqual(errors,[])
 console.log('Offline game on landscape touch screen, earlier campaign cosmetics, access rules and level start passed')
}finally{await browser.close()}
