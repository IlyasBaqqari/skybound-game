import {baseURL,launchBrowser} from '../helpers/browser.mjs'
import {campaignSave} from '../helpers/existing-player.mjs'
import assert from 'node:assert/strict'
const browser=await launchBrowser()
try{
 const page=await browser.newPage({viewport:{width:740,height:360},isMobile:true,hasTouch:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(campaignSave,{levels:16,time:'40'})
 await page.addInitScript(()=>{for(const id of [27,28])localStorage.setItem('skybound-trails-'+id,'40')})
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
 // Whether each level can be played, taking the sets one at a time.
 const levels={}
 const sets=[...document.querySelectorAll('#board .pinned')]
 for(const set of sets){
 set.click()
 for(const level of document.querySelectorAll('[data-level]'))levels[level.dataset.level]=!level.disabled
 }
 sets[0].click()
 return [sets.length,...[17,22,23,24,25,13,26].map(id=>!!levels[id])]
 })
 assert.deepEqual(check,[6,true,true,true,false,false,false,false])
 await page.evaluate(()=>{
 document.querySelector('[data-level="1"]').click()
 let at=performance.now()
 for(let i=0;i<12;i++)window.nextFrame(at+=100)
 })
 const card=page.locator('#lesson')
 assert.ok(await card.isVisible())
 assert.match(await card.innerText(),/stick/)
 assert.ok(await card.evaluate(el=>el.clientHeight>el.clientWidth&&el.querySelector('img').getBoundingClientRect().height>90))
 await card.locator('button').tap({timeout:20000})
 assert.equal(await card.isVisible(),false)
 assert.deepEqual(errors,[])
 console.log('Offline game on landscape touch screen, access rules and level start passed')
}finally{await browser.close()}
