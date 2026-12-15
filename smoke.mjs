import {chromium} from 'playwright'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:900,height:570}})
let errors=[]
page.on('pageerror',e=>{console.error(e);errors.push(e)})
page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text())}})
await page.addInitScript(()=>window.requestAnimationFrame=f=>window.frame=f)
try{
 await page.goto(process.argv[2]||'http://localhost:3000')
 for(const i of [0,4,5,1,2,3]){
 await page.evaluate(i=>{
 if(i){document.querySelector('#levels').click();document.querySelectorAll('#choices button')[i-1].click()}
 window.frame(performance.now())
 },i)
 console.log(i,await page.locator('#place').textContent())
 if([0,4].includes(i))await page.screenshot({path:'/tmp/v4-'+i+'.jpg'})
 }
 if(errors.length)throw Error('Render failure')
}finally{await browser.close()}
