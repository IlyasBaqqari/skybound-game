import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
try{
 const page=await browser.newPage({viewport:{width:360,height:640},isMobile:true,hasTouch:true})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.addInitScript(()=>window.requestAnimationFrame=f=>window.nextFrame=f)
 const url='http://localhost:3000/first-run/'
 await page.route('**/*',r=>{
 if(r.request().url()===url)return r.fulfill({path:process.argv[2]||'dist/index.html',contentType:'text/html'})
 errors.push(r.request().url())
 return r.abort()
 })
 await page.goto(url)
 const expectCard=async name=>{
 await page.locator('#lesson[open]').waitFor()
 assert.equal(await page.textContent('#lessonName'),name)
 await page.locator('#lesson button').tap()
 await page.waitForTimeout(100)
 }
 await expectCard('Welcome to Skybound')
 await expectCard('Find your rhythm')
 await page.locator('#pause').tap()
 assert(await page.isVisible('#review'))
 for(const id of ['progress','outfits','free','levels'])assert(!await page.isVisible('#'+id),id)
 await page.locator('#resume').tap()
 await page.reload()
 assert(!await page.isVisible('#lesson'))
 assert.equal(await page.textContent('#route div:first-child'),'MEADOW RUN')
 await page.locator('#pause').tap()
 await page.locator('#review').tap()
 await expectCard('Find your rhythm')
 assert.deepEqual(errors,[])
 console.log('Standalone file, fresh touch profile, welcome, hidden controls, reload and lesson review passed')
}finally{await browser.close()}
