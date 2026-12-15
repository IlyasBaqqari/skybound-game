import * as T from 'three'
import {makeRunner,outfits} from './outfits.js'
import {flightGear,fabric} from './flight-gear.js'
import './wardrobe.css'
import {threshold} from './portal.js'

const $=id=>document.getElementById(id)
const key='skybound-highland-outfits-v1'
const lock='<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="10" width="14" height="11" rx="3"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 4v3"/></svg>'
const check='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m5 12 5 5 9-10"/></svg>'

// Use the same rig for the wardrobe, the portraits and the game. Render only
// on selection, resizing or dragging, with no second running animation loop.
function studio(rows){
 const canvas=$('tryOn')
 const gl=new T.WebGLRenderer({canvas,antialias:true,alpha:true})
 const scene=new T.Scene(),camera=new T.OrthographicCamera(-1,1,1,-1,.1,20)
 const {body,limbs,wear,paint}=makeRunner()
 const model=new T.Group()
 model.add(body)
 const gear=flightGear(body,model,paint)
 let view='outfit'

 scene.add(model,new T.HemisphereLight(0xfffaff,0xbacfff,1.76))
 for(const [x,y,z,c,p] of [[3,5,-4,0xfff6da,2.16],[-2,3,3,0x91dcff,3.6]]){
 const light=new T.DirectionalLight(c,p)
 light.position.set(x,y,z);scene.add(light)
 }
 for(const {leg,arm,k} of limbs){
 leg.rotation.z=.073*k;arm.rotation.z=.18*k
 leg.rotation.x=.13*k;arm.rotation.x=-.16*k
 }
 model.rotation.y=-.44
 function render(w,h,focus,span){
 if(!w||!h)return
 if(w!==canvas.width||h!==canvas.height)gl.setSize(w,h,false)
 const half=span*.5
 Object.assign(camera,{left:-half*w/h,right:half*w/h,top:half,bottom:-half})
 camera.position.set(0,focus+(view==='glider'?5:1),-7);camera.lookAt(0,focus,0)
 camera.updateProjectionMatrix()
 gl.render(scene,camera)
 }
 rows.forEach((row,i)=>{
 wear(i)
 const thumb=row.querySelector('canvas')
 render(thumb.width,thumb.height,1.43,1.48)
 thumb.getContext('2d').drawImage(canvas,0,0)
 })
 function draw(){
 const scale=Math.min(2,devicePixelRatio*1.3)
 const w=Math.round(canvas.clientWidth*scale),h=Math.round(canvas.clientHeight*scale)
 if(view==='glider')render(w,h,3.08,Math.max(6.9,7.4*h/w))
 else if(view==='wingsuit')render(w,h,1.04,Math.max(2.7,2.75*h/w))
 else render(w,h,1.04,Math.max(2.74,1.95*h/w))
 }
 new ResizeObserver(draw).observe(canvas)
 canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
 canvas.onpointermove=e=>{
 if(!canvas.hasPointerCapture(e.pointerId))return
 model.rotation.y-=e.movementX*.018;draw()
 }
 canvas.onkeydown=e=>{
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
 e.preventDefault();model.rotation.y+=e.key==='ArrowRight'?.32:-.32;draw()
 }
 }
 return (index,next='outfit',pattern=null)=>{
 if(view!==next)model.rotation.y=next==='outfit'?-.44:next==='glider'?Math.PI-.17:0
 view=next
 wear(index);gear.apply(pattern)
 gear.suit.visible=view==='wingsuit'
 gear.canopy.visible=view==='glider'
 for(const {arm,k} of limbs){
 arm.rotation.set(view==='outfit'?-.16*k:0,0,k*(view==='wingsuit'?1.62:view==='glider'?2.54:.18))
 }
 draw()
 }
}
export function wardrobe(areas,coinAreas,equip,resume,startOver){
 const dialog=$('wardrobe'),action=$('equip')
 let preferGear=false,selected=0,equipped=0,preview,noticeTimer,latest=null
 let found=new Set(),coins=new Set()
 const allPatterns=[null,...areas,...coinAreas]
 let patterns,gearRows,offset=0
 const available=i=>i<5?found.size>=outfits[i].cost:found.size>=threshold&&coins.size>=outfits[i].cost
 let activeGear=null,selectedGear=null,latestGear=null,gearMode=false,view='wingsuit'
 const unlocked=area=>!area||area.total>0&&area.found===area.total
 function apply(){equip(equipped,activeGear)}
 try{
 const data=JSON.parse(localStorage.getItem(key))
 activeGear=allPatterns.slice(1).find(a=>a.name===data?.gear)??null
 if(Array.isArray(data?.rings))found=new Set(data.rings)
 // Coin identities use the area and local route order. Count them even
 // in Highland so a saved print can be worn before the next crossing.
 if(Array.isArray(data?.coins))for(const area of coinAreas){
 for(let n=0;n<area.total;n++){
 const id=area.index+':'+n
 if(data.coins.includes(id)){coins.add(id);area.found++}
 }
 }
 if(Number.isInteger(data?.look)&&outfits[data.look])equipped=data.look
 }catch{}
 function save(){
 try{localStorage.setItem(key,JSON.stringify({rings:[...found],coins:[...coins],look:equipped,gear:activeGear?.name}))}
 catch{$('saveWarning').hidden=false}
 }
 const rows=outfits.map(({name,cost,accent},i)=>{
 const row=document.createElement('button')
 row.style.setProperty('--tint',accent)
 row.innerHTML='<canvas width="144" height="144"></canvas><span>'+name+'<em>'+(cost?cost+(i>=5?' coins':' rings'):'Starter')+'</em></span><span class="lock"></span>'
 row.onclick=()=>select(i)

 return row
 })
 const allGearRows=allPatterns.map(area=>{
 const row=document.createElement('button')
 row.innerHTML='<canvas width="144" height="54"></canvas><span>'+(area?.name||'Match outfit')+'<em></em></span><span class="lock"></span>'
 if(area)row.querySelector('canvas').getContext('2d').drawImage(fabric(area).image,0,0,144,54)
 row.onclick=()=>selectGear(area)

 return row
 })
 const collection=$('collection')
 function showCollection(second){
 offset=second?5:0
 collection.hidden=found.size<threshold
 collection.value=String(+second)
 dialog.classList.toggle('coins',second)
 $('worldCount').textContent=second?coins.size:found.size
 $('currency').textContent=second?'coins':'rings'
 dialog.querySelector('.kitHelp').textContent='Complete a '+(second?'coin':'ring')+' set to unlock both pieces.'
 patterns=[null,...(second?coinAreas:areas)]
 gearRows=patterns.map(a=>allGearRows[allPatterns.indexOf(a)])
 $('patterns').replaceChildren(...gearRows)
 $('looks').replaceChildren(...rows.slice(offset,offset+5))
 }
 collection.onchange=()=>{showCollection(collection.value==='1');tab(gearMode)}
 showCollection(false)
 function selectGear(area){
 selectedGear=area
 const look=outfits[equipped]
 dialog.style.setProperty('--look',area?.color||look.accent)
 $('lookName').textContent=area?.name||look.name
 $('wingView').setAttribute('aria-pressed',view==='wingsuit')
 $('canopyView').setAttribute('aria-pressed',view==='glider')
 gearRows.forEach((row,i)=>{
 const a=patterns[i]
 const worn=a===activeGear
 row.style.setProperty('--tint',a?.color||look.accent)
 row.setAttribute('aria-pressed',a===area)
 row.toggleAttribute('data-worn',worn)
 row.querySelector('em').textContent=a?a.found+' / '+a.total+(a.coin?' coins':' rings'):look.name
 row.querySelector('.lock').innerHTML=worn?check+'Equipped':unlocked(a)?'':lock
 if(!a){
 const ctx=row.querySelector('canvas').getContext('2d')
 for(let j=-6;j<=6;j++){
 const role=Math.abs(j)===4?'plate':Math.abs(j)>4?'base':'shell'
 ctx.fillStyle='#'+look[role].toString(16).padStart(6,'0')
 ctx.fillRect(Math.floor((j+6)*144/13),0,12,54)
 }
 }
 })
 const worn=area===activeGear
 action.disabled=worn||!unlocked(area)
 action.classList.toggle('worn',worn)
 action.innerHTML=worn?check+'Equipped':unlocked(area)?'Equip set':lock+(area.total-area.found)+' more '+area.name+(area.coin?' coin':' ring')+(area.total-area.found===1?'':'s')
 preview(equipped,view,area)
 }
 function centerSelection(){
 const list=$('patterns')
 if(!list.clientHeight)return
 const index=patterns.indexOf(selectedGear)
 const spacing=gearRows[1].offsetTop-gearRows[0].offsetTop
 const above=Math.floor((list.clientHeight-gearRows[index].offsetHeight)/(2*spacing))
 list.scrollTop=gearRows[Math.max(0,index-Math.max(0,above))].offsetTop
 }
 new ResizeObserver(centerSelection).observe($('patterns'))
 function tab(gear){
 gearMode=gear
 dialog.classList.toggle('gearMode',gear)
 $('lookTab').setAttribute('aria-pressed',!gear)
 $('gearTab').setAttribute('aria-pressed',gear)
 $('looks').hidden=gear
 $('gearPanel').hidden=$('gearViews').hidden=!gear
 if(gear){
 selectGear(patterns.includes(latestGear)&&latestGear?latestGear:patterns.includes(activeGear)?activeGear:null)
 if(selectedGear===latestGear){latestGear=null;$('gearTab').classList.remove('newLook')}
 centerSelection()
 }else{
 const here=i=>i!==null&&i>=offset&&i<offset+5
 select(here(latest)?latest:here(equipped)?equipped:offset)
 if(selected===latest){latest=null;$('lookTab').classList.remove('newLook')}
 }
 $('outfits').classList.toggle('newLook',!!latestGear||latest!==null)
 }
 $('lookTab').onclick=()=>tab(false)
 $('gearTab').onclick=()=>tab(true)
 $('wingView').onclick=()=>{view='wingsuit';selectGear(selectedGear)}
 $('canopyView').onclick=()=>{view='glider';selectGear(selectedGear)}
 function select(i){
 selected=i
 const {cost,accent,name}=outfits[i]
 dialog.style.setProperty('--look',accent)
 $('lookName').textContent=name
 rows.forEach((row,n)=>{
 row.setAttribute('aria-pressed',i===n)
 row.toggleAttribute('data-worn',n===equipped)
 row.querySelector('.lock').innerHTML=n===equipped?check+'Equipped':!available(n)?lock:''
 })
 const left=cost-(offset?coins:found).size
 action.disabled=!available(i)||i===equipped
 action.classList.toggle('worn',i===equipped)
 action.innerHTML=left>0?lock+left+(offset?' more coin':' more world ring')+(left===1?'':'s'):i===equipped?check+'Equipped':'Equip outfit'
 preview(i)
 }
 action.onclick=()=>{
 if(gearMode){
 if(!unlocked(selectedGear))return
 activeGear=selectedGear
 }else{
 if(!available(selected))return
 equipped=selected
 }
 apply();save()
 if(gearMode)selectGear(activeGear)
 else select(equipped)
 }
 function hideNotice(){
 clearTimeout(noticeTimer);$('unlocked').hidden=true
 }
 $('closeLooks').onclick=()=>dialog.close()
 function announce(){
 clearTimeout(noticeTimer)
 $('unlocked').hidden=false
 noticeTimer=setTimeout(hideNotice,4600)
 }
 const prompt=$('resetPrompt')
 $('resetProgress').onclick=()=>prompt.showModal()
 $('cancelReset').onclick=()=>prompt.close()
 $('confirmReset').onclick=()=>{
 prompt.close()
 dialog.close('reset')
 }
 dialog.onclose=()=>{
 if(dialog.returnValue!=='reset'){resume();return}
 dialog.returnValue=''
 try{localStorage.removeItem(key)}catch{$('saveWarning').hidden=false}
 found.clear();coins.clear()
 for(const a of coinAreas)a.found=0
 equipped=selected=0
 activeGear=selectedGear=latestGear=latest=null
 preferGear=gearMode=false
 view='wingsuit'
 hideNotice()
 for(const id of ['outfits','lookTab','gearTab'])$(id).classList.remove('newLook')
 startOver()
 }
 return {
 get counts(){return [found.size,coins.size]},
 restore(rings,second){
 // Stable world positions prevent a ring being earned twice after a rebuild.
 const collected=new Set(),counts=coinAreas.map(()=>0)
 for(const r of rings){
 r.ringId=second?r.area.index+':'+counts[r.area.index]++:r.position.toArray().map(v=>v.toFixed(2)).join(',')
 if(!(second?coins:found).has(r.ringId))continue
 collected.add(r.ringId);r.visible=false;r.area.found++
 }
 if(second)coins=collected
 else found=collected
 if(!available(equipped))equipped=0
 if(!unlocked(activeGear))activeGear=null
 apply()
 return collected.size
 },
 collect(r){
 const currency=r.area?.coin?coins:found
 if(!r.ringId||currency.has(r.ringId))return
 currency.add(r.ringId);save()
 const i=currency===found&&found.size===threshold?5:outfits.findIndex((o,n)=>(n>=5)===(currency===coins)&&o.cost===currency.size)
 const set=unlocked(r.area)?r.area:null
 if(i<1&&!set)return
 hideNotice()
 preferGear=i<1
 const rewards=[]
 if(i>0){
 latest=i
 $('lookTab').classList.add('newLook')
 rewards.push(outfits[i].name)
 }
 if(set){
 latestGear=set
 $('gearTab').classList.add('newLook')
 rewards.push(set.name+' flight gear')
 }
 $('outfits').classList.add('newLook')
 $('reward').textContent=rewards.join(' + ')+' unlocked'
 $('unlocked').style.setProperty('--look',set?.color||outfits[i].accent)
 if(i!==5)announce()
 },
 hideNotice,announce,
 open(reward,second){
 hideNotice()
 $('outfits').classList.remove('newLook')
 if(reward&&preferGear&&latestGear)second=!!latestGear.coin
 else if(reward&&latest!==null)second=latest>=5
 showCollection(second&&found.size>=threshold)
 dialog.showModal()
 preview??=studio(rows)
 tab(!!reward&&preferGear&&!!latestGear)
 },
 get active(){return dialog.open}
 }
}
