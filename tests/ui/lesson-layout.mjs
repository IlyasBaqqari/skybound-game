// Isolate the card illustrations and styles from rendering the landscape.
import {baseURL,launchBrowser} from '../helpers/browser.mjs'
import { readFileSync } from 'node:fs'
const read=p=>readFileSync(p,'utf8')
const browser=await launchBrowser({webgl:false})
try{
 const page=await browser.newPage()
 const cdp=await page.context().newCDPSession(page)
 const fonts=['barlow/latin-600','barlow/latin-700','barlow-condensed/latin-800-italic'].map(p=>
 read('node_modules/@fontsource/'+p+'.css').replaceAll('./files/','/node_modules/@fontsource/'+p.split('/')[0]+'/files/'))
 const styles=[...fonts,...['progression','style','tide'].map(p=>read('styles/'+p+'.css'))].join('\n')
 // Keep the illustration fixture independent of the campaign's other imports and styles.
 const names=read('src/levels/campaign.js').match(/export\s+(const\s+names\s*=\s*\[[^\]]+\])/)
 if(!names)throw Error('Missing campaign names for lesson cards')
 const lessons=read('src/levels/lessons.js').replaceAll('export ','')
 await page.route('**/cards',r=>r.fulfill({
  contentType:'text/html',
  body:'<!doctype html><meta charset=utf-8><style>'+styles+'</style><body><script>'+lessons+'\n'+names[1]+'</script>'
 }))
 await page.goto(baseURL+'/cards')
 await page.evaluate(async()=>{teach(1,'Meadow Run',()=>{});await document.fonts.ready;card.close()})
 let bad=0
 for(const [w,h,touch] of [[360,640,true],[320,568,true],[740,360,true],[640,320,true],[844,390,true],[932,430,true],[1280,480,false],[900,540,false],[1440,900,false]]){
 await cdp.send('Emulation.setTouchEmulationEnabled',{enabled:touch,maxTouchPoints:touch?5:1})
 await page.setViewportSize({width:w,height:h})
 const results=await page.evaluate(()=>{
 const sizes=[]
 for(const id of [...Object.keys(lessons),'welcome','explore','modes']){
 if(!lessons[id])introduction(id,()=>{});else
 teach(+id,names[id-1],()=>{})
 const pic=card.querySelector('svg').getBoundingClientRect(),a=card.querySelector('article').getBoundingClientRect()
 if(pic.bottom>a.top+1||card.scrollHeight>card.clientHeight+1||card.clientWidth>=card.clientHeight||pic.height<78)
 sizes.push([id,card.clientWidth,card.clientHeight,card.scrollHeight])
 card.close()
 }
 teach(14,'Wall Garden',()=>{})
 return sizes
 })
 bad+=results.length
 if(process.env.SHOTS)await page.screenshot({path:'test-artifacts/vertical-'+w+'.png'})
 await page.evaluate(()=>card.close())
 console.log(w,h,results.length?JSON.stringify(results):'OK')
 }
 if(bad)throw Error(bad+' portrait layouts need attention')
}finally{await browser.close()}
