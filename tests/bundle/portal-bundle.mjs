import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
import assert from 'node:assert/strict'
// Import a pre-coins save into an isolated copy of the single-file build.
// Drive from the default spawn to the portal using regular movement keys.
const browser=await launchBrowser()
try{
 const page=await browser.newPage({viewport:{width:640,height:460}})
 await page.addInitScript(existingPlayer)
 const errors=[]
 page.on('pageerror',e=>{errors.push(e.message);console.log(e.message)})
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,140))})
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.nextFrame=f)
 await injectMain(page,`
 localStorage.setItem('skybound-highland-outfits-v1',JSON.stringify({rings:rings.slice(0,200).map(r=>r.ringId),look:2}))
 `)
 await page.goto(baseURL+'/')
 await page.route(baseURL+'/bundle/',r=>r.fulfill({path:'dist/index.html',contentType:'text/html'}))
 await page.goto(baseURL+'/bundle/')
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
 if(!await page.isVisible('#portalHint'))await page.screenshot({path:(process.env.SKYBOUND_ARTIFACTS||'test-artifacts')+'/portal-bundle-check.png'})
 assert(await page.isVisible('#portalHint'))
 // Two and a half seconds to charge, then the wave goes out.
 await advance(33)
 assert(await page.isVisible('#worlds'))
 await page.click('#travel')
 // Long enough for the dots to clear.
 await advance(24)
 assert.equal(await page.textContent('#count'),'0')
 assert.equal(await page.title(),'Skybound — Saffron Rift')
 // The button opens the menu on what is worn. The new arrival is ready to pick in Outfits.
 await page.click('#outfits');await page.click('#lookTab')
 assert.equal(await page.textContent('#lookName'),'Wildberry')
 await page.click('#looks button:has-text("Dune Scout")')
 assert.equal(await page.textContent('#lookName'),'Dune Scout')
 assert.deepEqual(errors,[])
 console.log('Standalone game loaded an old save, walked from spawn, timed travel and entered Saffron Rift.')
}finally{await browser.close()}
