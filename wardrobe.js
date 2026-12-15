import * as T from 'three'
import {makeRunner,outfits} from './outfits.js'
import './wardrobe.css'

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
 const {body,limbs,wear}=makeRunner()
 scene.add(body,new T.HemisphereLight(0xfffaff,0xbacfff,1.76))
 for(const [x,y,z,c,p] of [[3,5,-4,0xfff6da,2.16],[-2,3,3,0x91dcff,3.6]]){
 const light=new T.DirectionalLight(c,p)
 light.position.set(x,y,z);scene.add(light)
 }
 for(const {leg,arm,k} of limbs){
 leg.rotation.z=.073*k;arm.rotation.z=.18*k
 leg.rotation.x=.13*k;arm.rotation.x=-.16*k
 }
 body.rotation.y=-.44
 function render(w,h,focus,span){
 if(!w||!h)return
 if(w!==canvas.width||h!==canvas.height)gl.setSize(w,h,false)
 const half=span*.5
 Object.assign(camera,{left:-half*w/h,right:half*w/h,top:half,bottom:-half})
 camera.position.set(0,focus+1,-7);camera.lookAt(0,focus,0)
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
 render(w,h,1.04,Math.max(2.74,1.95*h/w))
 }
 new ResizeObserver(draw).observe(canvas)
 canvas.onpointerdown=e=>canvas.setPointerCapture(e.pointerId)
 canvas.onpointermove=e=>{
 if(!canvas.hasPointerCapture(e.pointerId))return
 body.rotation.y-=e.movementX*.018;draw()
 }
 canvas.onkeydown=e=>{
 if(e.key==='ArrowLeft'||e.key==='ArrowRight'){
 e.preventDefault();body.rotation.y+=e.key==='ArrowRight'?.32:-.32;draw()
 }
 }
 return index=>{wear(index);draw()}
}
export function wardrobe(equip,resume){
 const dialog=$('wardrobe'),action=$('equip')
 let selected=0,equipped=0,preview,noticeTimer,latest=null
 let found=new Set()
 try{
 const data=JSON.parse(localStorage.getItem(key))
 if(Array.isArray(data?.rings))found=new Set(data.rings)
 if(Number.isInteger(data?.look)&&outfits[data.look])equipped=data.look
 }catch{}
 function save(){
 try{localStorage.setItem(key,JSON.stringify({rings:[...found],look:equipped}))}
 catch{$('saveWarning').hidden=false}
 }
 const rows=outfits.map(({name,cost,accent},i)=>{
 const row=document.createElement('button')
 row.style.setProperty('--tint',accent)
 row.innerHTML='<canvas width="144" height="144"></canvas><span>'+name+'<em>'+(cost?cost+' rings':'Starter')+'</em></span><span class="lock"></span>'
 row.onclick=()=>select(i)
 $('looks').append(row)
 return row
 })
 function select(i){
 selected=i
 const {cost,accent,name}=outfits[i]
 dialog.style.setProperty('--look',accent)
 $('lookName').textContent=name
 rows.forEach((row,n)=>{
 row.setAttribute('aria-pressed',i===n)
 row.toggleAttribute('data-worn',n===equipped)
 row.querySelector('.lock').innerHTML=n===equipped?check+'Equipped':found.size<outfits[n].cost?lock:''
 })
 action.disabled=cost>found.size||i===equipped
 action.classList.toggle('worn',i===equipped)
 action.innerHTML=cost>found.size?lock+(cost-found.size)+' more world ring'+(cost-found.size===1?'':'s'):i===equipped?check+'Equipped':'Equip outfit'
 preview(i)
 }
 action.onclick=()=>{
 if(outfits[selected].cost>found.size)return
 equipped=selected;equip(equipped);save();select(equipped)
 }
 function hideNotice(){
 clearTimeout(noticeTimer);$('unlocked').hidden=true
 }
 $('closeLooks').onclick=()=>dialog.close()
 dialog.onclose=resume
 return {
 restore(rings){
 // Stable world positions prevent a ring being earned twice after a rebuild.
 const collected=new Set()
 for(const r of rings){
 r.ringId=r.position.toArray().map(v=>v.toFixed(2)).join(',')
 if(!found.has(r.ringId))continue
 collected.add(r.ringId);r.visible=false;r.area.found++
 }
 found=collected
 if(outfits[equipped].cost>found.size)equipped=0
 equip(equipped)
 return found.size
 },
 collect(r){
 if(!r.ringId||found.has(r.ringId))return
 found.add(r.ringId);save()
 const i=outfits.findIndex(o=>o.cost===found.size)
 if(i<1)return
 hideNotice()
 latest=i
 $('outfits').classList.add('newLook')
 $('reward').textContent=outfits[i].name+' unlocked'
 $('unlocked').style.setProperty('--look',outfits[i].accent)
 $('unlocked').hidden=false
 noticeTimer=setTimeout(hideNotice,4600)
 },
 hideNotice,
 open(){
 hideNotice()
 $('outfits').classList.remove('newLook')
 $('worldCount').textContent=found.size
 dialog.showModal()
 preview??=studio(rows)
 select(latest??equipped)
 latest=null
 },
 get active(){return dialog.open}
 }
}
