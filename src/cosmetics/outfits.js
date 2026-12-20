import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Each runner owns its materials. No tint changes reach the scenery.
export const outfits=[
 {name:'Trailblazer',cost:0,accent:'#ff833d',shell:0xff570d,trim:0xff7217,base:0x172942,plate:0xf6f7fc,light:0x28ffd2},
 {name:'Seafoam',cost:30,accent:'#40eed4',shell:0x00baa7,trim:0x7afbe2,base:0x123858,plate:0xf1fffa,light:0xc6ff41},
 {name:'Wildberry',cost:80,accent:'#ff65bd',shell:0xec2481,trim:0xff75b6,base:0x391767,plate:0xe1bfff,light:0xffda55},
 {name:'Nightglide',cost:150,accent:'#79caff',shell:0x253269,trim:0x625bff,base:0x101632,plate:0x92b6ff,light:0x19faff},
 {name:'Solar Crown',cost:300,accent:'#ffcf55',shell:0xfff6db,trim:0xffac19,base:0x212039,plate:0xffb524,light:0x46ffec},
 {name:'Dune Scout',cost:0,accent:'#ffb560',shell:0xd9a46e,trim:0x147a83,base:0x3d2835,plate:0xffe6bf,light:0x93ffe3},
 {name:'Hibiscus',cost:30,accent:'#ff7159',shell:0xc62245,trim:0xff843d,base:0x4f153c,plate:0xffc982,light:0xffff86},
 {name:'Blue Lotus',cost:80,accent:'#65c2ff',shell:0x2a52aa,trim:0x2fe9ef,base:0x1b1c51,plate:0xf7f2ff,light:0xfcaaff},
 {name:'Scarab',cost:150,accent:'#60ffca',shell:0x07645e,trim:0x17c698,base:0x122139,plate:0xffb842,light:0x85ffca},
 {name:'Eclipse',cost:300,accent:'#da8eff',shell:0x391757,trim:0x9134ef,base:0x180e31,plate:0xffbd52,light:0xfe8aff},
 {name:'Island Skipper',cost:0,accent:'#27f6db',shell:0x00a6a9,trim:0xff7b32,base:0x132948,plate:0xfff6d5,light:0xfff392},
 {name:'Guava',cost:50,accent:'#ff7892',shell:0xf44561,trim:0x98eb52,base:0x62214b,plate:0xffedb9,light:0xd9ff58},
 {name:'Marlin',cost:100,accent:'#50baff',shell:0x2c42bb,trim:0x34e7ff,base:0x101b4a,plate:0xfcfcff,light:0xffaf52},
 {name:'Reef Diver',cost:150,accent:'#ffb452',shell:0xdc6c1f,trim:0x96402c,base:0x183255,plate:0xffdd73,light:0x53fdf0},
 {name:'Manta',cost:200,accent:'#8da3ff',shell:0x384176,trim:0x6873f7,base:0x171935,plate:0xd6fbff,light:0x83feab},
 {name:'Lionfish',cost:250,accent:'#ff7972',shell:0xb72b3f,trim:0xf75823,base:0x4a1329,plate:0xffefd1,light:0xffc249},
 {name:'Firebird',cost:300,accent:'#ff7034',shell:0x8b142f,trim:0xff6321,base:0x331333,plate:0xffc444,light:0xffeb8b},
 {name:'Storm Macaw',cost:400,accent:'#45e3ff',shell:0x24227b,trim:0x197aff,base:0x111238,plate:0x2effc2,light:0xd9fffb},
 {name:'Sol Invictus',cost:500,accent:'#ffda72',shell:0xfff4dc,trim:0xff672d,base:0x341e50,plate:0xffb01f,light:0xff51ae},
 {name:'Street Rebel',cost:0,accent:'#ff4696',shell:0x322343,trim:0xff247a,base:0x101527,plate:0xfaded1,light:0x6cffee},
 {name:'Iron Knight',cost:0,accent:'#ffd064',shell:0x859ac9,trim:0xaf2049,base:0x192440,plate:0xffc155,light:0x8cffff},
 {name:'Stardust',cost:0,accent:'#90f5ff',shell:0xe8eaff,trim:0x8476fd,base:0x221946,plate:0x36dfe5,light:0xff99bb},
 {name:'Neon Fox',cost:0,accent:'#ff7a32',shell:0xf43b1d,trim:0xff871b,base:0x211840,plate:0xfff0cb,light:0x2bfde9},
 {name:'Deep Current',cost:0,accent:'#49fdda',shell:0x156999,trim:0xff9d35,base:0x112440,plate:0x6fffe2,light:0x69faff},
 {name:'Void Ronin',cost:0,accent:'#50fff4',shell:0x262451,trim:0xff1565,base:0x10132c,plate:0xd2dfff,light:0x10ebfa}
]
export function showDesign(root,index){
 const forms={classic:index<3||index>=5&&index<8||index>=10&&index<13,wing:index===3||index===4,royal:index===4,
 scout:index>=5&&index<=7,guardian:index===8||index===9,eclipse:index===9,
 skipper:index>=10&&index<13,diver:index>=13&&index<16,punk:index===19,knight:index===20,star:index===21,fox:index===22,ray:index===23,ronin:index===24,bird:index>=16&&index<=18,sun:index===18,macaw:index===17}
 root.traverse(part=>{
 const form=part.userData.form
 if(form)part.visible=forms[form]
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
 function loop(g,role,x,y,z,r,t){
 const o=new T.Mesh(new T.TorusGeometry(r,t,7,28),paint[role])
 g.add(o);o.position.set(x,y,z);return o
 }
 function riftOutfits(){
 // The scouts keep the original helmet and trade the collar for a wrapped scarf.
 const scout=group(body,'scout'),guard=group(body,'guardian'),eclipse=group(body,'eclipse')
 box(scout,'plate',0,1.81,.019,.764,.13,.679,.06).rotation.z=-.075
 box(scout,'trim',0,1.357,-.073,.745,.18,.61,.085).rotation.z=.09
 box(scout,'plate',0,1.016,-.214,.69,.096,.047,.018).rotation.z=-.8
 box(scout,'trim',.23,1.18,.46,.165,.49,.102,.04).rotation.z=.45
 box(scout,'plate',.335,1.01,.515,.162,.051,.05).rotation.z=.45
 box(scout,'trim',.096,1.15,.452,.116,.44,.084,.03).rotation.z=.16
 // Striped lapis headdress, enamel mask and a jewelled scarab on the pack.
 box(guard,'base',0,1.62,0,.78,.66,.7,.16)
 box(guard,'shell',0,1.84,0,.846,.32,.784,.14)
 box(guard,'plate',0,1.777,0,.865,.067,.792,.033)
 box(guard,'glass',0,1.575,-.286,.678,.31,.24,.09)
 box(guard,'plate',0,1.52,-.405,.076,.195,.09,.022)
 box(guard,'plate',0,1.78,-.406,.151,.151,.06,.02).rotation.z=Math.PI/4
 box(guard,'light',0,1.78,-.448,.088,.088,.035,.012).rotation.z=Math.PI/4
 box(guard,'plate',0,1.306,0,.76,.154,.59,.074)
 box(guard,'base',0,1,.305,.51,.56,.25,.07)
 box(guard,'light',0,1.058,.45,.18,.24,.09,.032).rotation.z=.785
 for(const k of [-1,1]){
 box(guard,'light',k*.16,1.61,-.407,.193,.059,.036,.015).rotation.z=.28*k
 box(guard,'shell',k*.378,1.507,.026,.155,.554,.528,.069).rotation.z=k*.15
 for(let j=0;j<3;j++){
 box(guard,j===1?'trim':'plate',k*(.36+j*.021),1.64-.134*j,.03,.174,.052,.54,.017).rotation.z=k*.15
 box(guard,'plate',k*(.248-.023*j),1.157-.11*j,.433,.26-.024*j,.07,.074,.019).rotation.z=k*.39
 box(eclipse,j===1?'light':'plate',k*(.51-.049*j),1.304-.14*j,.4,.087,.604-j*.08,.064,.02).rotation.z=-k*(.93+.14*j)
 }
 box(guard,'plate',k*.144,1.066,-.235,.39,.066,.075,.016).rotation.z=k*.555
 box(guard,'trim',k*.15,.94,-.225,.364,.05,.066,.02).rotation.z=k*.55
 box(guard,'plate',k*.309,1.95,.06,.134,.389,.201,.034).rotation.set(.35,0,-k*.38)
 box(guard,'trim',k*.302,1.976,-.008,.071,.252,.142,.019).rotation.set(.35,0,-k*.38)
 }
 for(const {leg,arm} of limbs){
 box(group(arm,'guardian'),'plate',0,-.123,0,.279,.172,.398,.042)
 box(group(leg,'guardian'),'plate',0,-.377,0,.274,.072,.34,.032)
 }
 for(const [r,role] of [[.177,'light'],[.232,'plate']]){
 const rim=new T.Mesh(new T.TorusGeometry(r,.022,6,40),paint[role])
 rim.position.set(0,2.114,.075);eclipse.add(rim)
 }
 box(eclipse,'light',0,2.114,.075,.103,.103,.071,.024).rotation.z=.785
 }
 function islandOutfits(){
 // Beach visor, striped flotation vest and a life ring on the day pack.
 const skipper=group(body,'skipper'),diver=group(body,'diver'),bird=group(body,'bird')
 const sun=group(body,'sun'),macaw=group(body,'macaw')
 box(skipper,'plate',0,1.815,-.13,.807,.087,.858,.04).rotation.x=-.055
 box(skipper,'trim',0,1.862,0,.779,.123,.655,.058)
 box(skipper,'shell',0,1.951,0,.54,.125,.475,.06)
 loop(skipper,'trim',0,1,.48,.171,.049)
 for(const k of [-1,1]){
 box(skipper,'plate',.184*k,1.06,-.234,.16,.49,.04,.018).rotation.z=-k*.2
 box(skipper,'trim',.184*k,1,-.258,.2,.134,.028)
 box(skipper,'plate',.148*k,1,.488,.095,.087,.092,.02)
 }
 function divingSuit(){
 // Round brass diving helmet with a porthole, pressure tanks and side hoses.
 box(diver,'shell',0,1.62,0,.828,.786,.76,.26)
 box(diver,'base',0,1.34,0,.85,.13,.74,.06)
 box(diver,'glass',0,1.614,-.365,.55,.54,.15,.17)
 loop(diver,'plate',0,1.61,-.413,.296,.049)
 box(diver,'plate',0,1.962,0,.14,.165,.63,.072)
 for(const k of [-1,1]){
 loop(diver,'plate',.406*k,1.63,0,.146,.033).rotation.y=1.57
 box(diver,'light',k*.121,1.61,-.448,.07,.12,.035,.014)
 box(diver,'base',k*.155,1.015,.34,.275,.76,.272,.105)
 box(diver,'plate',k*.155,1.13,.34,.287,.12,.279,.05)
 box(diver,'light',k*.15,.83,.474,.08,.18,.018)
 loop(diver,'trim',k*.246,1.26,.232,.198,.04).rotation.y=1.57
 }
 }
 function macawSuit(){
 // A feathered macaw mask and swept, layered plumage on the shoulders and back.
 box(bird,'shell',0,1.626,0,.794,.71,.73,.17)
 box(bird,'glass',0,1.59,-.3,.81,.356,.27,.117)
 box(bird,'plate',0,1.477,-.487,.18,.31,.188,.04).rotation.x=.44
 box(bird,'base',0,1.01,.3,.59,.61,.24,.1)
 box(bird,'light',0,1.09,.46,.211,.211,.07,.035).rotation.z=.785
 for(const k of [-1,1]){
 box(bird,'light',k*.175,1.61,-.438,.23,.067,.03,.012).rotation.z=k*.3
 box(bird,'plate',k*.207,1.766,-.385,.49,.113,.114,.046).rotation.z=k*.32
 for(let j=0;j<4;j++){
 const role=['plate','trim','shell','plate'][j]
 box(bird,role,k*(.31+.046*j),1.916-j*.105,.103,.145,.49-j*.046,.18,.061).rotation.set(.48,0,-k*.48)
 box(bird,role,k*(.512-.082*j),1.293-.117*j,.409,.139,.83-.081*j,.11,.047).rotation.z=-k*(.93-.09*j)
 box(bird,role,k*.19,1.23-.124*j,-.235,.43,.135,.096,.034).rotation.z=k*.44
 box(macaw,'light',k*(.677-.077*j),1.45-.132*j,.434,.076,.31,.048,.021).rotation.z=-k*.92
 }
 box(sun,'plate',k*.6,.96,.47,.12,.8,.086,.037).rotation.z=-k*1.19
 }
 }
 divingSuit()
 macawSuit()
 for(const {arm,leg} of limbs){
 box(group(arm,'bird'),'plate',0,-.02,0,.329,.227,.4,.076)
 box(group(leg,'bird'),'trim',0,-.423,.018,.31,.248,.345,.054)
 box(group(arm,'diver'),'plate',0,-.34,0,.27,.126,.38,.03)
 }
 loop(sun,'plate',0,1.89,.371,.505,.037)
 for(let j=0;j<11;j++){
 const a=j*Math.PI/10
 box(sun,j%2?'light':'plate',.57*Math.cos(a),1.89+.57*Math.sin(a),.372,.064,j%2?.15:.25,.05,.024).rotation.z=a-1.57
 }
 box(sun,'light',0,1.874,-.37,.149,.149,.082,.025).rotation.z=.785
 }
 function campaignOutfits(){
 const punk=group(body,'punk'),knight=group(body,'knight'),star=group(body,'star'),fox=group(body,'fox')
 // A finned racing suit and the Grandmaster's sunburst armour.
 const ray=group(body,'ray'),ronin=group(body,'ronin')
 box(ray,'shell',0,1.64,0,.81,.71,.79,.21)
 box(ray,'glass',0,1.66,-.268,.83,.42,.38,.15)
 box(ray,'light',0,1.64,-.455,.56,.061,.032,.016)
 box(ray,'trim',0,1.985,.095,.097,.285,.42,.038).rotation.x=.48
 for(let i=0;i<4;i++)box(ray,'plate',0,.83+.121*i,.263,.4+.064*i,.045,.086,.02)
 for(const k of [-1,1]){
 box(ray,'trim',k*.402,1.624,0,.1,.232,.35,.046)
 for(let j=0;j<3;j++)box(ray,'plate',k*(.327+j*.085),1.205-j*.107,.265+j*.074,.199,.096,.5,.029).rotation.z=k*.4
 }
 function voidRonin(){
 // Void Ronin. A flared helmet, broken ivory crest, illuminated mask
 // and a crimson scarf with two offset tails, visible from behind.
 box(ronin,'base',0,1.62,0,.74,.66,.66,.19)
 box(ronin,'shell',0,1.84,.025,.86,.39,.79,.16)
 box(ronin,'base',0,1.749,-.064,1.02,.091,.84,.038)
 box(ronin,'trim',0,1.786,-.087,.94,.038,.82,.015)
 box(ronin,'glass',0,1.61,-.307,.68,.24,.185,.08)
 box(ronin,'plate',0,1.48,-.353,.4,.213,.147,.067)
 box(ronin,'trim',0,1.301,0,.787,.183,.706,.078).rotation.z=.09
 box(ronin,'base',0,1.01,.241,.555,.56,.145,.066)
 for(const z of [-.47,.44]){
 box(ronin,'plate',0,1.822,z,.166,.166,.06,.015).rotation.z=.785
 box(ronin,'light',0,1.822,z*1.06,.092,.092,.044,.012).rotation.z=.785
 }
 for(const k of [-1,1]){
 const path=new T.Shape()
 path.moveTo(.03,1.823);path.lineTo(.294,1.957);path.lineTo(.638,2.276)
 path.lineTo(.535,1.986);path.lineTo(.332,1.841);path.lineTo(.08,1.775)
 const horn=new T.Mesh(new T.ExtrudeGeometry(path,{depth:.08,bevelSize:.009,bevelThickness:.009,bevelSegments:1}),paint.plate)
 horn.scale.x=k;horn.position.z=-.46;ronin.add(horn)
 box(ronin,'light',k*.163,1.634,-.407,.233,.054,.035,.015).rotation.z=k*.19
 box(ronin,'base',k*.057,1.467,-.432,.032,.105,.026).rotation.z=k*.18
 box(ronin,'plate',k*.232,1.51,-.374,.114,.206,.092,.025).rotation.z=-k*.42
 for(let i=0;i<3;i++){
 box(ronin,i===2?'base':'shell',k*(.36+.027*i),1.685-.118*i,.098,.143,.17,.58,.036).rotation.z=k*.23
 box(ronin,i===1?'light':'base',k*.16,1.183-.126*i,-.218,.35,.065,.056,.016).rotation.z=k*.24
 box(ronin,'shell',k*.187,.73-.078*i,.035,.339,.106,.54,.023).rotation.z=k*.14
 }
 box(ronin,'light',k*.182,1.081,.33,.34,.053,.03).rotation.z=k*.76
 }
 for(const [i,x] of [.29,.52].entries()){
 const tail=group(ronin)
 tail.position.set(x,1.086+i*.16,.488);tail.rotation.set(-.46,.39,.46+i*.37)
 box(tail,'trim',0,0,0,.165,.87,.066,.025)
 box(tail,'plate',0,-.341,.005,.168,.045,.07)
 }
 for(const {arm,leg,k} of limbs){
 const gauntlet=group(arm,'ronin'),shin=group(leg,'ronin')
 for(let j=0;j<3;j++)box(gauntlet,j===1?'plate':'base',k*.06,.021-j*.092,0,.373,.124,.469,.025).rotation.z=-k*.29
 box(gauntlet,'light',0,-.407,0,.287,.043,.371,.014)
 box(shin,'base',0,-.408,0,.277,.323,.337,.045)
 box(shin,'trim',0,-.308,0,.28,.061,.343,.017)
 box(group(arm,'ray'),'light',0,-.366,.013,.3,.09,.333,.032)
 }
 }
 function trialSuits(){
 // Studded jacket, spiked crest and an electric zigzag across the back.
 box(punk,'base',0,1.63,0,.72,.65,.68,.18)
 box(punk,'light',0,1.62,-.32,.69,.16,.1,.04)
 box(punk,'trim',0,1.29,0,.84,.18,.62,.06)
 for(let j=-3;j<=3;j++){
 box(punk,'trim',0,2.01-.008*j*j,.11*j,.16,.49-.03*Math.abs(j),.095,.035).rotation.x=j*.24
 box(punk,'plate',j*.093,.74,.242,.048,.047,.04)
 }
 box(punk,'light',-.03,1.085,.235,.106,.25,.035).rotation.z=-.67
 box(punk,'light',.038,.934,.236,.105,.22,.038).rotation.z=-.68
 box(punk,'light',0,1.014,.239,.221,.063,.04)
 // Fluted visor, plume and a swallowtail tabard.
 box(knight,'shell',0,1.64,0,.755,.716,.69,.16)
 box(knight,'base',0,1.67,-.315,.73,.152,.15,.045)
 box(knight,'plate',0,1.67,-.404,.066,.355,.052)
 for(let j=-2;j<=2;j++)box(knight,'base',j*.094,1.455,-.349,.04,.132,.07)
 for(let j=0;j<6;j++)box(knight,'trim',0,2.061+Math.sin(j*.69)*.108,j*.097,.142,.21,.153,.045).rotation.x=j*.34
 box(knight,'trim',0,.964,.294,.632,.8,.106,.04)
 box(knight,'plate',0,.953,.361,.207,.207,.042).rotation.z=.785
 // Pressure helmet and luminous orbital life support.
 box(star,'shell',0,1.69,0,.872,.842,.855,.29)
 box(star,'glass',0,1.67,-.247,.83,.629,.54,.26)
 box(star,'light',-.15,1.78,-.505,.22,.04,.041,.018).rotation.z=.36
 loop(star,'plate',0,1.735,.08,.6,.028)
 star.children.at(-1).rotation.x=1.22
 box(star,'base',0,1,.315,.56,.61,.27,.09)
 loop(star,'light',0,1.01,.459,.177,.027)
 box(fox,'shell',0,1.61,0,.77,.651,.68,.16)
 box(fox,'plate',0,1.416,-.34,.411,.21,.245,.079)
 box(fox,'base',0,1.47,-.47,.135,.1,.054,.025)
 for(const k of [-1,1]){
 box(punk,'trim',k*.368,1.587,.048,.092,.273,.33,.04)
 box(knight,'plate',k*.28,1.09,.35,.097,.52,.045).rotation.z=k*.36
 box(knight,'trim',k*.154,.588,.334,.313,.42,.096).rotation.z=k*.24
 box(star,'trim',k*.417,1.666,0,.113,.376,.29,.052)
 box(star,'plate',k*.274,.982,.369,.122,.527,.18,.057)
 box(fox,'base',k*.302,1.977,.003,.275,.543,.188,.062).rotation.z=-k*.31
 box(fox,'light',k*.318,2.011,-.097,.14,.313,.034,.023).rotation.z=-k*.31
 box(fox,'plate',k*.303,1.494,-.212,.34,.172,.302,.057).rotation.z=k*.502
 box(fox,'base',k*.167,1.653,-.338,.268,.143,.094,.029).rotation.z=k*.235
 box(fox,'light',k*.164,1.655,-.393,.152,.056,.031).rotation.z=k*.235
 for(let j=0;j<3;j++)box(fox,j===2?'plate':'trim',k*(.102+j*.069),1.03-j*.203,.357+j*.11,.292,.384,.265,.106).rotation.x=-.46
 }
 }
 voidRonin()
 trialSuits()
 for(const {arm,leg,k} of limbs){
 const armor=group(arm,'knight'),jacket=group(arm,'punk')
 for(let j=0;j<3;j++)box(armor,j===2?'plate':'shell',0,.088-j*.12,0,.38-j*.026,.154,.439,.052)
 box(group(leg,'knight'),'shell',0,-.432,-.033,.287,.306,.37,.063)
 box(jacket,'base',0,0,0,.32,.265,.38,.058)
 for(let j=-1;j<=1;j++)box(jacket,'plate',k*.079,.134,j*.1,.063,.149,.056,.022).rotation.z=-k*.39
 box(group(leg,'star'),'trim',0,-.485,0,.293,.114,.327,.045)
 box(group(arm,'fox'),'base',0,-.387,0,.292,.245,.338,.054)
 }
 }
 riftOutfits()
 islandOutfits()
 campaignOutfits()
 function wear(index){
 const look=outfits[index]
 const colors={...look,glass:0x11172f,pack:index?look.trim:0x36435b,ear:index?look.trim:0xff8b2f}
 if(!index){colors.glass=0x182336}
 for(const [key,mat] of Object.entries(paint)){
 mat.color.set(colors[key])
 const gold=(index===4||index===8||index===9||index>=13)&&(key==='plate'||key==='trim')
 mat.emissive.copy(mat.color).multiplyScalar(key==='light'?.85:gold?.32:0)
 mat.metalness=gold?.38:.04
 mat.roughness=gold?.22:.55
 }
 showDesign(body,index)
 }
 wear(0)
 return {body,limbs,wear,paint}
}
