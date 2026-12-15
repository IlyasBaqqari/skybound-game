import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Each runner owns its materials. No tint changes reach the scenery.
export const outfits=[
 {name:'Trailblazer',cost:0,accent:'#ff833d',shell:0xff570d,trim:0xff7217,base:0x172942,plate:0xf6f7fc,light:0x28ffd2},
 {name:'Seafoam',cost:30,accent:'#40eed4',shell:0x00baa7,trim:0x7afbe2,base:0x123858,plate:0xf1fffa,light:0xc6ff41},
 {name:'Wildberry',cost:80,accent:'#ff65bd',shell:0xec2481,trim:0xff75b6,base:0x391767,plate:0xe1bfff,light:0xffda55},
 {name:'Nightglide',cost:150,accent:'#79caff',shell:0x253269,trim:0x625bff,base:0x101632,plate:0x92b6ff,light:0x19faff},
 {name:'Solar Crown',cost:300,accent:'#ffcf55',shell:0xfff6db,trim:0xffac19,base:0x212039,plate:0xffb524,light:0x46ffec}
]
export function showDesign(root,index){
 root.traverse(part=>{
 const form=part.userData.form
 if(form)part.visible=form==='classic'?index<3:form==='wing'?index>=3:index===4
 })
}
export function makeRunner(){
 const body=new T.Group(),limbs=[]
 const paint={}
 for(const role of ['shell','trim','base','plate','light','glass','pack','ear']){
 paint[role]=new T.MeshStandardMaterial({flatShading:true,roughness:.55})
 }
 function box(parent,role,x,y,z,w,h,d,r=0){
 const obj=new T.Mesh(r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),paint[role])
 obj.position.set(x,y,z)
 parent.add(obj)
 return obj
 }
 function group(parent,form){
 const part=new T.Group()
 if(form)part.userData.form=form
 parent.add(part)
 return part
 }
 const classic=group(body,'classic'),wing=group(body,'wing'),royal=group(body,'royal')
 box(body,'shell',0,1,0,.63,.77,.44,.14)
 box(body,'base',0,.68,0,.58,.22,.42,.065)
 box(classic,'shell',0,1.6,0,.71,.68,.67,.21)
 box(classic,'glass',0,1.58,-.235,.59,.43,.28,.12)
 box(classic,'trim',0,1.35,.1,.76,.29,.62,.14)
 box(classic,'base',0,1.69,0,.79,.58,.22,.1)
 box(classic,'base',0,1,.29,.5,.55,.22,.085)
 box(classic,'pack',0,.95,.416,.39,.26,.064,.032)
 box(classic,'plate',0,1.13,.41,.19,.052,.03)
 // The flight suit has a wraparound visor, swept helmet fins and a split jet pack.
 box(wing,'base',0,1.62,0,.81,.61,.71,.15)
 box(wing,'shell',0,1.825,.02,.79,.31,.74,.11)
 box(wing,'trim',0,1.97,.02,.14,.038,.6,.018)
 box(wing,'glass',0,1.61,-.264,.79,.34,.29,.1)
 box(wing,'base',0,1.35,.015,.72,.17,.58,.075)
 box(wing,'trim',0,1.38,.025,.75,.07,.61,.034)
 box(wing,'base',0,.98,.28,.49,.62,.24,.075)
 box(wing,'trim',0,1.04,.417,.28,.28,.075,.035).rotation.z=Math.PI/4
 box(wing,'light',0,1.04,.46,.16,.16,.05,.02).rotation.z=Math.PI/4
 box(wing,'light',0,.71,-.22,.16,.075,.04,.015)
 for(const k of [-1,1]){
 box(classic,'base',k*.37,1.59,0,.15,.32,.32,.07)
 box(classic,'ear',k*.45,1.59,0,.03,.18,.18,.01)
 box(classic,'light',k*.13,1.6,-.38,.065,.095,.02)
 const leg=group(body),arm=group(body)
 leg.position.set(k*.165,.7,0);arm.position.set(k*.415,1.24,0)
 limbs.push({leg,arm,k})
 box(leg,'base',0,-.29,0,.255,.59,.3,.06)
 box(leg,'plate',0,-.595,-.05,.29,.21,.46,.06)
 box(leg,'shell',0,-.56,.135,.29,.085,.12,.025)
 box(arm,'shell',0,-.21,0,.24,.55,.34,.095)
 box(arm,'plate',0,-.39,0,.242,.085,.34,.025)
 box(arm,'base',0,-.54,0,.22,.24,.29,.06)
 const boot=group(leg,'wing'),sleeve=group(arm,'wing')
 box(boot,'shell',0,-.411,-.02,.27,.24,.35,.04)
 box(boot,'trim',0,-.33,-.02,.28,.063,.35,.02)
 box(boot,'light',0,-.575,.185,.2,.045,.018)
 box(sleeve,'plate',0,-.025,0,.32,.21,.43,.06).rotation.z=k*.18
 box(sleeve,'base',0,-.37,0,.28,.22,.38,.045)
 box(sleeve,'light',0,-.36,0,.286,.046,.385,.018)
 box(wing,'light',k*.165,1.61,-.413,.27,.061,.03,.013).rotation.z=k*.22
 box(wing,'plate',k*.4,1.62,0,.135,.29,.38,.05)
 box(wing,'trim',k*.426,1.81,.11,.115,.44,.22,.035).rotation.set(.5,0,-k*.33)
 box(wing,'light',k*.47,1.63,-.015,.023,.085,.19,.01)
 box(wing,'base',k*.14,1.12,-.215,.36,.156,.07,.03).rotation.z=k*.54
 box(wing,'light',k*.126,1.12,-.257,.31,.053,.03,.01).rotation.z=k*.54
 box(wing,'plate',k*.26,1.03,.334,.15,.58,.19,.045).rotation.z=-k*.21
 box(wing,'light',k*.21,.756,.342,.1,.13,.11,.03)
 // Extra golden feather blades and diadem on the completion variant.
 for(let j=0;j<3;j++){
 box(royal,'plate',k*(.48-.042*j),1.21-.118*j,.418,.13,.57-.066*j,.085,.025).rotation.z=-k*(.85+j*.11)
 }
 box(royal,'plate',k*.19,1.82,-.366,.42,.079,.06,.022).rotation.z=k*.28
 }
 box(royal,'plate',0,1.84,-.39,.16,.16,.075,.02).rotation.z=Math.PI/4
 box(royal,'light',0,1.84,-.43,.087,.087,.04,.01).rotation.z=Math.PI/4
 const halo=new T.Mesh(new T.TorusGeometry(.403,.027,8,48),paint.plate)
 halo.position.set(0,2.18,.025);halo.rotation.x=1.41;royal.add(halo)
 function wear(index){
 const look=outfits[index]
 const colors={...look,glass:0x11172f,pack:index?look.trim:0x36435b,ear:index?look.trim:0xff8b2f}
 if(!index){colors.glass=0x182336}
 for(const [key,mat] of Object.entries(paint)){
 mat.color.set(colors[key])
 const gold=index===4&&(key==='plate'||key==='trim')
 mat.emissive.copy(mat.color).multiplyScalar(key==='light'?.85:gold?.32:0)
 mat.metalness=gold?.38:.04
 mat.roughness=gold?.22:.55
 }
 showDesign(body,index)
 }
 wear(0)
 return {body,limbs,wear,paint}
}
