import {existingPlayer} from './existing-player.mjs'
import {chromium} from 'playwright'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:900,height:570}})
await page.addInitScript(existingPlayer)
let errors=[]
page.on('pageerror',e=>{console.error(e);errors.push(e)})
page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text())}})
await page.addInitScript(()=>window.requestAnimationFrame=f=>window.frame=f)
try{
 await page.goto(process.argv[2]||'http://localhost:3000')
 await page.evaluate(()=>{document.getElementById('map').click();window.frame(performance.now())})
 await page.locator('#map').screenshot({path:'/tmp/rings.jpg'})
 if(errors.length)throw Error('Render failure')
}finally{await browser.close()}
