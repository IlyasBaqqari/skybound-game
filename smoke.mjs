import {chromium} from 'playwright'
const browser=await chromium.launch({executablePath:'/usr/bin/chromium',args:['--no-sandbox','--enable-unsafe-swiftshader']})
const page=await browser.newPage({viewport:{width:900,height:570}})
let errors=[]
page.on('pageerror',e=>{console.error(e);errors.push(e)})
page.on('console',m=>{if(m.type()==='error'){errors.push(m.text());console.log(m.text())}})
await page.addInitScript(()=>{
 window.requestAnimationFrame=f=>window.frame=f
 // Give this isolated render profile access to all scenes.
 for(let id=1;id<=28;id++)localStorage.setItem('skybound-trails-'+id,'65')
 localStorage.setItem('skybound-master-storm','65')
 localStorage.setItem('skybound-lessons-1',JSON.stringify(Array.from({length:28},(_,i)=>i+1)))
})
try{
 await page.goto(process.argv[2]||'http://localhost:3000')
 for(const i of [0,...Array.from({length:28},(_,i)=>i+1),0]){
 await page.evaluate(i=>{
 const switching=i!==0||!document.body.classList.contains('free')
 if(i){document.querySelector('#levels').click();document.querySelectorAll('#choices button')[i-1].click()}
 else if(switching)document.querySelector('#free').click()
 window.now=window.now||performance.now()
 if(switching){
 const mask=document.querySelector('canvas[style*="z-index: 20"]')
 for(let n=0;n<5;n++)window.frame(window.now+=100)
 if(mask.hidden||mask.getContext('2d').getImageData(10,10,1,1).data[3]!==255)throw Error('Expected full wipe')
 for(let n=0;n<6;n++)window.frame(window.now+=100)
 if(!mask.hidden)throw Error('Expected reveal')
 if(!!i===document.body.classList.contains('free'))throw Error('Wrong mode')
 }else window.frame(window.now)
 },i)
 console.log(i,await page.locator('#place').textContent())
 if([0,4,6,7,8,9,10,11,12,13].includes(i))await page.screenshot({path:'/tmp/v4-'+i+'.jpg'})
 }
 if(errors.length)throw Error('Render failure')
}finally{await browser.close()}
