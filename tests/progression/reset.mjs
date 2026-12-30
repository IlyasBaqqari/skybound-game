import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
import assert from 'node:assert/strict'

// Use a fresh, isolated browser profile. Never touch a player's real save.
const browser=await launchBrowser()
try{
 const page=await browser.newPage({viewport:{width:1024,height:720}})
 await page.addInitScript(existingPlayer)
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.frame=f)
 await injectMain(page,`
 window.seedProgress=()=>{
 wear('glider')
 for(const r of rings)if(['Basecamp','Pine Ridge'].includes(r.area.name))takeRing(r)
 localStorage.setItem('skybound-solara-jigsaw-v1','511')
 localStorage.setItem('skybound-badges-v1','{"dash":3}')
 localStorage.setItem('other-save','keep')
 localStorage.setItem('valley-other','keep')
 localStorage.setItem('skybound-sound-volume','0')
 localStorage.setItem('skybound-music-volume','8')
 for(const record of practiceRecords)localStorage.setItem(record,'42')
 names.forEach((_,i)=>localStorage.setItem(levelKey(i+1),'60'))
 }
 window.enterLevel=()=>build(11)
// A plain suit takes its hem from the outfit; a patterned one does not.
 window.state=()=>[session.mode,race.score,player.ground===race.start,pos.x,pos.y,pos.z,paint.shell.color.getHex(),suit.children[1].material!==paint.plate,session.paused,transition.wipe,transition.pendingLevel]
 window.advance=n=>{
 for(let j=0;j<n;j++)frame(previous+100)
 const mask=document.querySelector('canvas[style*="z-index: 20"]')
 return mask.hidden?-1:mask.getContext('2d').getImageData(10,10,1,1).data[3]
 }
 `)
 const state=()=>page.evaluate(()=>window.state())
 const storage=()=>page.evaluate(()=>({...localStorage}))
 const advance=n=>page.evaluate(n=>window.advance(n),n)
 const shot=async id=>{if(process.env.SHOTS)await page.screenshot({path:'test-artifacts/reset-'+id+'.png'})}
 const openReset=async()=>{await page.click('#pause');await page.click('#progress');await page.click('#resetProgress')}
 const confirm=async()=>{
 await page.click('#confirmReset')
 await page.waitForFunction(()=>window.state().at(-1)===1,null,{polling:30})
 assert.equal(await advance(5),255)
 assert.equal((await state()).at(-1),1)
 await advance(1)
 const result=await state()
 assert.deepEqual([...result.slice(0,3),...result.slice(6,9)],[1,0,true,0xff570d,false,false])
 assert.equal(await advance(6),-1)
 assert.equal(await page.textContent('#lessonName'),'Welcome to Skybound')
 assert(!await page.isVisible('#outfits'))
 assert.deepEqual(await storage(),{'other-save':'keep','valley-other':'keep','skybound-sound-volume':'0','skybound-music-volume':'8','skybound-save-version':'1','skybound-onboarding-v1':'{"phase":"welcome","seen":0}'})
 }
 await page.goto(baseURL)
 await page.evaluate(()=>window.seedProgress())
 await page.click('#outfits');await page.click('#lookTab')
 await page.locator('#looks button').nth(1).click()
 await page.click('#gearTab')
 await page.locator('#patterns button').filter({hasText:'Pine Ridge'}).click()
 await page.click('#closeLooks')
 await page.waitForFunction(()=>!window.state()[8],null,{polling:25})
 await page.evaluate(()=>window.enterLevel())
 const save=await storage(),playing=await state()
 assert.equal(playing[0],11)
 assert.equal(playing[6],0x00baa7)
 assert(playing[7]&&Object.keys(save).length>40)
 await page.click('#pause');await page.click('#progress')
 await shot('menu')
 const before=await state()
 for(const cancel of ['Cancel','Escape']){
 await page.click('#resetProgress')
 assert.equal(await page.evaluate(()=>document.activeElement.id),'cancelReset')
 if(cancel==='Cancel'){await shot('prompt');await page.click('#cancelReset')}
 else await page.keyboard.press('Escape')
 assert(!await page.isVisible('#resetPrompt')&&await page.isVisible('#progressView'))
 assert.deepEqual(await state(),before)
 assert.deepEqual(await storage(),save)
 }
 await page.click('#resetProgress')
 await confirm()
 await page.reload()
 assert.equal((await state())[0],1)
 assert.equal(await page.textContent('#lessonName'),'Welcome to Skybound')
 // Keep the UI and second reset checks independent of playing the courses.
 await page.evaluate(()=>localStorage.removeItem('skybound-onboarding-v1'))
 await page.reload()
 await page.click('#outfits');await page.click('#lookTab')
 assert.equal(await page.locator('#looks [data-locked] .lock svg').count(),1,'only the first master outfit is still to come')
 assert.equal(await page.locator('#looks button').count(),2)
 await page.locator('#looks button').nth(1).click()
 assert.equal(await page.textContent('#lookName'),'Locked outfit')
 assert.match(await page.textContent('#lookNote'),/^Clear every level in /,'says what is missing')
 assert(!await page.isVisible('#gearTab'),'no wraps without gear')
 assert.equal(await page.locator('.newLook').count(),0)
 await page.click('#lookTab')
 for(const [width,height] of [[390,844],[812,375],[360,640]]){
 await page.setViewportSize({width,height})
 await page.waitForTimeout(120)
 await shot(width)
 assert(await page.evaluate(()=>{const d=document.querySelector('#wardrobe');return d.scrollHeight<=d.clientHeight+1&&d.scrollWidth<=d.clientWidth+1}),'overflow at '+width)
 }
 await page.click('#closeLooks')
 await page.waitForFunction(()=>!window.state()[8],null,{polling:25})
 await page.evaluate(()=>window.seedProgress())
 await openReset()
 await shot('phone')
 await confirm()
 // A save from an incompatible version starts a new game, once. How they
 // like to play, other sites' data and the developer tools' backup stay.
 for(const version of [null,'0']){
 const old=await browser.newPage()
 old.on('pageerror',e=>errors.push(e.message))
 await old.addInitScript(()=>window.requestAnimationFrame=()=>0)
 await old.route('**/seed',r=>r.fulfill({body:'<p>',contentType:'text/html'}))
 await old.goto(baseURL+'/seed')
 await old.evaluate(({save,version})=>{
 for(const [k,v] of Object.entries(save))localStorage.setItem(k,v)
 localStorage.setItem('skybound-auto-run','on');localStorage.setItem('skybound-swap-sides','on');localStorage.setItem('skybound-first-person','on');localStorage.setItem('skybound-dev-backup','{}')
 if(version)localStorage.setItem('skybound-save-version',version);else localStorage.removeItem('skybound-save-version')
 },{save,version})
 await old.goto(baseURL)
 assert.equal(await old.textContent('#lessonName'),'Welcome to Skybound')
 const fresh={'other-save':'keep','skybound-sound-volume':'0','skybound-music-volume':'8','skybound-auto-run':'on','skybound-swap-sides':'on','skybound-first-person':'on','skybound-dev-backup':'{}','skybound-save-version':'1','skybound-onboarding-v1':'{"phase":"welcome","seen":0}'}
 assert.deepEqual(await old.evaluate(()=>({...localStorage})),fresh,'reset from version '+version)
 await old.evaluate(()=>localStorage.setItem('skybound-badges-v1','{"dash":3}'))
 await old.reload()
 assert.equal(await old.evaluate(()=>localStorage.getItem('skybound-badges-v1')),'{"dash":3}','later loads keep the save')
 await old.close()
 }
 assert.deepEqual(errors,[])
 console.log('Cancel, Escape, progress reset from Cloud Circuit and playground, wipe, spawn, save isolation and reload passed')
}finally{await browser.close()}
