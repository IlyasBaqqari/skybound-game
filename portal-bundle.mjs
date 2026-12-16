import {existingPlayer} from './existing-player.mjs'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
// Import a pre-coins save into an isolated copy of the single-file build.
// Drive from the default spawn to the portal using regular movement keys.
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:640,height:460}})
 await page.addInitScript(existingPlayer)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,140))})
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.nextFrame=f)
 await page.route('**/main.js*',async route=>{
 const response=await route.fetch()
 await route.fulfill({response,body:await response.text()+`
 localStorage.setItem('skybound-highland-outfits-v1',JSON.stringify({rings:rings.slice(0,200).map(r=>r.ringId),look:2}))
 `})
 })
 await page.goto('http://localhost:3000/')
 await page.route('http://localhost:3000/bundle/',r=>r.fulfill({path:'dist/index.html',contentType:'text/html'}))
 await page.goto('http://localhost:3000/bundle/')
 const advance=n=>page.evaluate(n=>{
 window.mockTime??=performance.now()
 for(let i=0;i<n;i++)window.nextFrame(window.mockTime+=100)
 },n)
 await advance(1)
 assert.equal(await page.textContent('#count'),'200')
 await page.keyboard.down('a')
 await advance(23)
 await page.keyboard.up('a')
 await advance(24)
 assert(!await page.isVisible('#worlds'))
 if(!await page.isVisible('#portalHint'))await page.screenshot({path:'/tmp/portal-bundle-check.png'})
 assert(await page.isVisible('#portalHint'))
 await advance(10)
 assert(await page.isVisible('#worlds'))
 await page.click('#travel')
 await advance(8)
 assert.equal(await page.textContent('#count'),'0')
 assert.equal(await page.title(),'Skybound — Saffron Rift')
 await page.click('#outfits')
 assert.equal(await page.textContent('#lookName'),'Dune Scout')
 assert.deepEqual(errors,[])
 console.log('Standalone game loaded an old save, walked from spawn, timed travel and entered Saffron Rift.')
}finally{await browser.close()}
