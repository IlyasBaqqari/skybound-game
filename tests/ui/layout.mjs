import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,launchBrowser} from '../helpers/browser.mjs'
const browser=await launchBrowser()
const page=await browser.newPage({hasTouch:process.argv.includes("--touch")})
await page.addInitScript(existingPlayer)
await page.addInitScript(()=>window.requestAnimationFrame=f=>window.frame=f)
try{
 await page.goto(baseURL+'/dist/index.html')
 for(const [width,height] of [[1440,900],[1280,720],[960,590],[390,844],[375,667],[844,390]]){
 await page.setViewportSize({width,height})
 const rects=await page.evaluate(()=>['gauge','meter','map','jump','help'].map(id=>document.getElementById(id).getBoundingClientRect().toJSON()))
 const [g,m,...rest]=rects
 console.log(width,height,g.height)
 if(g.bottom>m.top||g.y<0||rest.some(q=>[g,m].some(r=>r.x<q.right&&r.right>q.x&&r.y<q.bottom&&r.bottom>q.y)))throw Error('overlap '+JSON.stringify(rects))
 if(width===1280||width===390){
 await page.evaluate(()=>window.frame(performance.now()))
 await page.screenshot({path:'test-artifacts/alt'+width+'.jpg'})
 }
 }
}finally{await browser.close()}
