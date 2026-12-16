import {worlds,accessible} from './portal.js'
import {types} from './abilities.js'

// Course IDs are permanent save keys. Display order can change independently.
export const names=['Meadow Run','Amber Crossing','Frostline Pass','Skyway Bend','Cloudfall Canyon','Glacier Rise','Relay Ridge','Split Spire','Violet Drift','Second Wind','Cloud Circuit','Razor Ridge','Storm Crest','Wall Garden','First Flight','Tidal Lift']
const series=[
 ['Footwork','Street Rebel',[1,2,14,3],['Meadow','Solar','Mint','Cherry'],['#7ada7e','#ffa432','#41f4c4','#fe566b'],['Jump & land','Roof turns','Wall runs','Sprint chains']],
 ['Power lines','Iron Knight',[6,7,16,8],['Glacial','Plasma','Tidal','Arc'],['#48cdff','#d585ff','#ffda1f','#36f5df'],['Super Jump','Super Dash','Super Run','Power chains']],
 ['Flight school','Stardust',[15,11,4,5],['Breeze','Dawn','Stratus','Dusk'],['#62ece6','#ffae83','#8caeff','#fa77d9'],['Learn to fly','Hoops & canopy','Flight transfers','Precision drops']],
 ['Summit trials','Neon Fox',[9,10,12,13],['Ultraviolet','Dynamo','Venom','Eclipse'],['#a084ff','#40cfff','#a3ec38','#ff535d'],['Hover aim','Air launches','Wall runs & flight','All mechanics']]
]
export const sets=series.map(([title,reward,ids],i)=>({title,reward,ids,color:series[i][4][0]}))
export const medals=series.flatMap(([title,reward,ids,tones,colors,skills],set)=>ids.map((id,i)=>({
 id,set,variant:i,skill:skills[i],title:names[id-1],name:tones[i]+' '+['Stripe','Circuit','Feather','Fang'][set],color:colors[i],
 outfit:i===ids.length-1?reward:null
})))
export const order=medals.map(m=>m.id)
export const courseInfo=id=>medals.find(m=>m.id===id)
export const levelKey=id=>'skybound-trails-'+id
const memory=new Map()
export function best(id){
 try{return memory.get(id)||Math.max(0,Number(localStorage.getItem(levelKey(id)))||0)}catch{return memory.get(id)||0}
}
export function finish(id,time){
 if(best(id)&&best(id)<=time)return
 const score=Math.max(.001,time)
 memory.set(id,score)
 try{localStorage.setItem(levelKey(id),score)}catch{document.getElementById('saveWarning').hidden=false}
}
export function clearTimes(){
 memory.clear()
 for(const id of order)localStorage.removeItem(levelKey(id))
}
export const canEnter=id=>order.includes(id)&&order.slice(0,order.indexOf(id)).every(n=>best(n)>0)
export const nextLevel=id=>order[order.indexOf(id)+1]
export const mastered=set=>sets[set].ids.every(id=>best(id)>0)
export const completed=()=>order.filter(id=>best(id)>0).length
const $=id=>document.getElementById(id)
export function levelList(enter,format){
 const list=$('choices')
 for(const [i,set] of sets.entries()){
 const panel=document.createElement('div')
 panel.className='series'
 panel.style.setProperty('--ink',set.color)
 panel.innerHTML='<h3>'+set.title+'<span>'+set.ids.filter(id=>best(id)).length+' / '+set.ids.length+'</span></h3>'
 for(const id of set.ids){
 const m=courseInfo(id),ok=canEnter(id),time=best(id)
 const btn=document.createElement('button')
 btn.disabled=!ok
 btn.dataset.level=id
 btn.className=time?'cleared':ok?'next':''
 btn.style.setProperty('--ink',m.color)
 btn.innerHTML='<i>'+String(order.indexOf(id)+1).padStart(2,'0')+'</i><span>'+m.title+'<em>'+(m.outfit?'Master · '+m.outfit:m.skill)+'</em></span><small>'+(time?format(time):ok?'Play ›':'Locked')+'</small>'
 btn.title=m.skill+' · '+m.name+' flight set'+(m.outfit?' + '+m.outfit:'')
 btn.onclick=()=>{if(canEnter(id))enter(id)}
 panel.append(btn)
 }
 list.append(panel)
 }
}
export function progress(counts,puzzles,storage){
 const el=$('progressView')
 const meter=(name,n,total,color)=>'<div class="measure" style="--ink:'+color+'"><div>'+name+'<span>'+n+' / '+total+'</span></div><div class="bar"><i style="width:'+(100*n/total)+'%"></i></div></div>'
 el.innerHTML='<h3>Open worlds <span>'+storage+' power slots</span></h3><div class="worldStats">'+worlds.map(({name,total,token},i)=>{
 const p=puzzles[i],power=types[p.kind]
 return '<article><h4>'+name+'</h4>'+meter(token[0].toUpperCase()+token.slice(1)+'s',counts[i],total,'#ff9852')+meter(power.name,p.count,p.total,power.color)+'<em>'+(!accessible(i,counts)?'Portal locked':p.count===p.total?'Power unlocked':'Find the puzzle pieces')+'</em></article>'
 }).join('')+'</div><h3>Levels <span>'+completed()+' / '+order.length+' flight sets</span></h3><div class="seriesStats">'+sets.map((s,i)=>'<article>'+meter(s.title,s.ids.filter(id=>best(id)).length,s.ids.length,s.color)+'<em>'+(mastered(i)?'✓ '+s.reward+' unlocked':'Master outfit · '+s.reward)+'</em></article>').join('')+'</div>'
 const next=medals.find(m=>!best(m.id))
 el.innerHTML+='<div class="nextCourse">'+(next?'Next up &nbsp; / &nbsp; '+next.title+' · '+next.skill:'All sets complete')+'</div>'
}
