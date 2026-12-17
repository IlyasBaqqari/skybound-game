import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {flightTrial} from '../saffron-rift/rift.js'
const {cos,sin,PI,hypot,abs,min,max}=Math
const {smoothstep:fade,lerp}=T.MathUtils
// Local orders double as persistent IDs. Label coordinates are on the 460px atlas.
export const isleSites=[
 // place, x, z, radius, slices, label, colour
 ['Cala Verde',378,381,62,16,388,390,'#ff8224'],
 ['Mango Grove',285,278,61,16,347,341,'#a5fa28'],
 ['Mosaic Port',360,95,73,22,405,269,'#ff4877'],
 ['Mt Brasa',-276,-278,123,60,112,77,'#ff3924'],
 ['Ember Vault',-276,-278,46,24,135,126,'#fff6b5'],
 ['Vila Sol',-249,-122,78,30,118,177,'#ff5edc'],
 ['West Fort',-416,-262,57,16,43,115,'#ac89ff'],
 ['Ash Coast',-254,-422,56,14,111,30,'#f0ae84'],
 ['Mist Falls',-100,-298,65,18,192,76,'#4cfcff'],
 ['Sky Garden',-1,-48,84,26,219,210,'#eaffff'],
 ['Sail Loft',115,356,62,18,284,406,'#1281ff'],
 ['Tide Pools',-88,320,70,16,195,385,'#49ffc4'],
 ['Gale Point',-341,351,71,20,70,399,'#fdf347'],
 ['Wreck Bay',-393,108,72,18,49,277,'#ffa3b1'],
 ['Drum Cove',-207,65,65,16,132,256,'#ffac36'],
 ['Sun Temple',144,-235,78,22,299,121,'#ff6448'],
 ['Pearl Banks',348,-365,62,16,395,58,'#f8baff'],
 ['Storm Wall',365,-125,69,16,401,173,'#7784ff'],
 ['Stilt Market',160,122,65,18,302,278,'#b754ff'],
 ['Kelp Keys',-47,145,59,14,212,303,'#41dd55'],
 ['Kite Reef',37,-413,55,14,247,39,'#32c6ff'],
 ['Sea lanes',0,0,0,58,303,207,'#ffbd00'],
 ['Sunbreak',110,453,23,12,190,435,'#ffff64']
]
export const lavaY=14,brasaX=-276,brasaZ=-278
export const atLava=(x,z)=>hypot(x-brasaX,z-brasaZ)<41
// Connected shelves, drowned river channels, isolated volcanic plugs and sand bars.
const land=[
 [-272,-278,192,217,23],[-199,-179,139,121,18],[-407,-250,84,161,15],[-110,-303,100,91,28],
 [356,353,126,125,15],[288,259,117,100,22],[390,113,85,111,13],
 [25,-51,119,122,33],[-43,-103,83,81,29],[135,-249,113,107,24],[367,-132,85,101,25],
 [-352,343,119,106,24],[-422,273,62,89,20],[-196,62,89,73,16],[121,364,73,79,14],
 [-84,304,56,53,9],[-406,120,57,62,11],[165,129,41,37,9],[-49,139,32,34,10],
 [372,-386,47,45,10],[32,-432,45,31,12],
 [230,-393,29,42,19],[248,-56,43,37,24],[37,244,29,26,14],[-204,263,32,49,18],
 [-341,-30,42,43,26],[-144,-58,21,31,22],[-300,168,40,29,16],[-210,407,23,18,10],
 [238,428,32,20,15],[442,228,23,26,19],[198,-110,26,18,12],[-62,-425,24,32,16],
 [101,-31,51,62,29],[-246,-101,113,72,16],[339,50,72,60,17],[409,-418,38,55,22]
]
const hills=[
 [332,335,38,53,40],[429,346,29,45,22],[242,310,42,32,21],[336,227,42,29,37],
 [331,36,37,31,36],[410,149,36,31,28],[94,401,30,29,23],[-383,402,42,41,35],
 [-389,303,43,54,51],[-301,310,22,22,20],[-236,35,25,23,20],
 [63,-56,46,58,59],[-45,-109,36,34,41],[-51,3,23,29,24],
 [381,-184,48,33,44],[405,-114,27,43,29],[200,-252,44,54,49],[102,-300,45,32,31],
 [-110,-339,48,29,46],[-193,-187,37,35,16],[-344,-123,34,44,30],[-398,-341,33,44,38],
 [-184,-394,29,43,17],[-159,-282,22,45,35],[275,264,28,33,17],[-191,92,24,26,19]
]
// The climbing lines shape the rock underneath them. A breach from Vila Sol
// reaches the floor of the caldera without having to scale the cone first.
const exterior=[],interior=[]
let angle=1.28
for(let i=0;i<60;i++){
 const r=124-71*i/59
 const y=22+1.37*i+24*[10,23,37,51].filter(k=>k<=i).length
 exterior.push({x:brasaX+r*cos(angle),z:brasaZ+r*sin(angle),y,r})
 angle-=12.45/r
}
// Spread the approaches out over several strides, retaining both ends of
// the original trail. The caldera has long open traverses over lava.
const outerDashes=[5,17,30,42,56],outerWalls=[12,35,53]
const cuts=[]
for(const i of [...outerDashes,...outerWalls]){
 const p=exterior[i],q=exterior[i+1],wall=outerWalls.includes(i)
 const x=(p.x+q.x)/2,z=(p.z+q.z)/2
 const span=hypot(q.x-p.x,q.z-p.z)
 const dx=wall?0:(q.x-p.x)/span,dz=wall?Math.sign(q.z-p.z):(q.z-p.z)/span
 const half=wall?11.6:i===5?13.7:14.65
 for(const [j,d] of [[i,-1],[i+1,1]]){
 const a=exterior[j],u=x+d*half*dx-a.x,v=z+d*half*dz-a.z
 a.x+=u;a.z+=v
 const prev=exterior[j+d]
 prev.x+=u*.46;prev.z+=v*.46
 }
 if(wall){
 q.y=p.y
 // The landing shelf and its far edge need a clear cut on steep rock.
 const after=exterior[i+2]
 if(after.y-p.y<5)after.y=p.y+(i===53?2.02:1.35)
 }
 cuts.push({x,z,y:p.y,dx,dz})
}
const innerWalls=[2,5,11,17],innerDashes=[1,8,14,20]
for(const [x,z,y] of [
 [0,40,19],[-7,28,21.65],[-27,11,25],[-27,-11,25],
 [-21,-19,59],[-11,-27,61.6],[11,-27,61.6],[21,-20,64.4],
 [27,-13,98.4],[27,13,102],[20,21,104.8],[11,27,107.6],
 [-11,27,107.6],[-20,21,141.6],[-27,13,144.4],[-27,-13,148],
 [-19,-21,150.8],[-11,-27,153.6],[11,-27,153.6],[20,-21,156.4],
 [12,-28,190.4],[-15,-26,194],[-24,-32,196.8],[-26,-44,199.6]
])interior.push({x:brasaX+x,z:brasaZ+z,y})
const passes=[
 [-210,412,35,.04],[238,429,34,-.12],[437,224,37,1.53],[256,-45,53,-1.05],[35,249,34,.19],
 [-204,267,46,-.04],[-296,165,41,1.26],[-336,-29,56,-1.18],[-62,-420,37,-.26],[231,-391,32,.64]
].map(([x,z,length,a])=>({x,z,length,c:cos(a),s:sin(a)}))
export function islandFloor(x,z){
 const noise=sin(x*.054+z*.02)*cos(z*.07)+.42*sin(x*.166)*sin(z*.17)+.13*sin(x*.35+z*.41)
 let y=-12+noise*2
 for(const [u,v,w,d,h] of land){
 if(abs(x-u)>w*1.14||abs(z-v)>d*1.14)continue
 const q=hypot((x-u)/w,(z-v)/d)+noise*.057
 y=max(y,lerp(h+noise*2.5,-13,fade(q,.52,1.13)))
 }
 if(y>4)for(const [u,v,w,d,h] of hills){
 if(abs(x-u)>w||abs(z-v)>d)continue
 y+=h*(1-fade(hypot((x-u)/w,(z-v)/d),.18,1))
 }
 if(y>5)for(const p of passes){
 const dx=x-p.x,dz=z-p.z
 if(abs(dx)>p.length||abs(dz)>p.length)continue
 const along=dx*p.c+dz*p.s,across=abs(dx*p.s-dz*p.c+3*sin(.11*along))
 const t=(1-fade(across,8,19))*(1-fade(abs(along),p.length-10,p.length))
 y=lerp(y,min(y,5.6+noise*.86),t)
 }
 const a=x-brasaX,b=z-brasaZ,r=hypot(a,b)
 if(r<143){
 const cone=22+177*fade(128-r+noise*3,0,76)+noise*3
 y=max(y,cone)
 if(r<54)y=lerp(10,200+noise*2,fade(r,39,50))
 const pass=abs(a-4*sin(b*.041))
 if(b>32)y=lerp(y,16+noise*.45,(1-fade(pass,8,19))*fade(b,32,42)*(1-fade(b,123,143)))
 for(const p of exterior){
 if(abs(x-p.x)>14||abs(z-p.z)>14)continue
 const t=1-fade(hypot(x-p.x,z-p.z),4.9,12.3)
 if(pass<11&&b>38&&p.y>30)continue
 y=lerp(y,p.y-1.35+noise*.48,t)
 }
 for(const c of cuts){
 const u=x-c.x,v=z-c.z
 if(abs(u)>17||abs(v)>17)continue
 const along=abs(u*c.dx+v*c.dz),cross=abs(u*c.dz-v*c.dx)
 const depth=(1-fade(along,4.1,10.8))*(1-fade(cross,4.6,10.5))
 y=min(y,c.y-1.1-23*depth+max(0,along-8)*2.1+max(0,cross-4)*2)
 }
 for(const p of [...interior.slice(-2),interior[0]]){
 const d=hypot(x-p.x,z-p.z)
 if(d<9)y=min(y,p.y-.9+200*fade(d,5.8,9))
 }
 for(const i of outerWalls){
 const p=exterior[i+1],d=hypot(x-p.x,z-p.z)
 if(d<10)y=min(y,p.y-1.2+Math.max(0,d-6.8)*6)
 }
 if(r<40)y=min(y,11.3)
 }
 // Cut a pass through the cliff at Rainveil and give the harbour
 // ship a navigable berth. Both cuts feed the terrain mesh and collision.
 if(abs(x+105)<15&&abs(z+327)<17){
 const rim=max(abs(x+105)*.89,abs(z+327)*.68)
 y=min(y,36.7+43*fade(rim,6,12))
 }
 if(abs(x-425)<23&&abs(z-83)<30){
 y=min(y,1+22*fade(max(abs(x-425),abs(z-83)*.72),10,21))
 }
 // Painted alleys rise in terraces behind the beach.
 if(abs(x+249)<83&&abs(z+122)<54){
 const town=13+(.16*(-z-84))+.49*sin(x*.06)
 y=lerp(y,town,(1-fade(abs(x+249),61,83))*(1-fade(abs(z+122),39,54)))
 }
 for(const p of exterior.slice(0,2))if(abs(x-p.x)<10&&abs(z-p.z)<10)y=min(y,p.y-1+20*fade(hypot(x-p.x,z-p.z),5,10))
 if(x>355&&z>350)y=lerp(y,15,1-fade(hypot(x-392,z-399),14,30))
 return y
}
export function islandColor(x,y,z,n=1){
 const r=hypot(x-brasaX,z-brasaZ)
 const c=new T.Color(y<8?0xffd996:y<10?0xe3d073:y<24?0x81ca54:y<45?0x51ac60:0x378e6d)
 if(n<.78)c.set(y<13?0xc49272:y<40?0xa86145:0x78535a)
 if(r<120&&y>19||r<51){
 c.set(r<48&&y<31?0xc33a27:y>168?0x493848:y>122?0x61424a:y>70?0x86504a:0x9d6245)
 if(r>53&&y<107&&n>.73)c.set(y<62?0x52a549:0x7ca53e)
 const strata=sin(y*.24+x*.08+z*.061)+.6*sin(y*.59-z*.095)
 c.multiplyScalar(.91+.125*strata)
 if(r<48){
 c.lerp(new T.Color(0xe94718),.72*(1-fade(y,14,60)))
 if(strata>1.27)c.set(0xb83c29)
 }else if(y>72&&n<.7&&sin(Math.atan2(x-brasaX,z-brasaZ)*44+y*.031)>.82)c.multiplyScalar(.71)
 }
 return c.multiplyScalar(.92+.09*sin(x*.48)*cos(z*.37))
}
// One solid wedge per collectible. All locations share the vertex positions
// and normals. Only the colour buffer changes between fruit varieties.
export function sliceGeometry(){
 const parts=[],tones=[]
 function slab(shape,depth,bevel,shade,cream){
 const part=new T.ExtrudeGeometry(shape,{depth,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1,curveSegments:8})
 part.translate(0,0,-depth/2)
 parts.push(part)
 tones.push([part.attributes.position.count,shade,cream])
 }
 function half(r,offset){
 const shape=new T.Shape()
 shape.absarc(0,offset,r,PI,2*PI,false);shape.closePath()
 return shape
 }
 slab(half(.728,0),.27,.044,.55,0)
 slab(half(.679,-.018),.342,.013,1,.89)
 for(let i=0;i<6;i++){
 const mid=PI+(i+.5)*PI/6
 const point=(radius,offset)=>[radius*cos(mid+offset),radius*sin(mid+offset)-.047]
 const shape=new T.Shape()
 shape.moveTo(...point(.077,0))
 shape.lineTo(...point(.54,-.179))
 shape.lineTo(...point(.576,-.14))
 shape.lineTo(...point(.59,0))
 shape.lineTo(...point(.576,.14))
 shape.lineTo(...point(.54,.179))
 shape.closePath()
 slab(shape,.38,.019,i%2?1:.82,0)
 // Tiny faceted juice glints on both faces.
 const glint=new T.Shape()
 glint.moveTo(...point(.34,-.08))
 glint.lineTo(...point(.46,-.095))
 glint.lineTo(...point(.49,-.045))
 glint.lineTo(...point(.404,-.02))
 glint.closePath()
 slab(glint,.424,.002,1,.56)
 }
 const body=mergeGeometries(parts).translate(0,.33,0).rotateZ(-.29)
 const pith=new T.Color(0xfff2bc)
 return tint=>{
 const fruit=new T.BufferGeometry()
 for(const name of ['position','normal'])fruit.setAttribute(name,body.getAttribute(name))
 const colors=new Float32Array(body.attributes.position.count*3)
 let index=0
 for(const [count,shade,cream] of tones){
 const c=new T.Color(tint).multiplyScalar(shade).lerp(pith,cream)
 for(let i=0;i<count;i++)c.toArray(colors,3*index++)
 }
 return fruit.setAttribute('color',new T.BufferAttribute(colors,3))
 }
}
export function plantIsles(t,g,kit,palm){
 const {box,rock,mesh}=kit
 if(t<2)return palm(t,g,kit)
 if(t<6){
 box(g,0x844534,0,.33,0,.083,.68,.081)
 for(let i=0;i<5;i++){
 const a=i*2.4
 rock(g,t===3?0xe9466f:t===4?0x72b92d:t===5?0x147950:0x339858,.22*sin(a),.69+.11*(i%3),.22*cos(a),.33,.235,.31)
 if(t===4)rock(g,0xff8f12,.29*sin(a),.56,.29*cos(a),.055,.065,.055)
 }
 return
 }
 if(t===8){rock(g,0x665366,0,.22,0,.64,.46,.57);return}
 for(let i=0;i<6;i++){
 const a=i*2.4
 const leaf=mesh(g,new T.ConeGeometry(.13,.86,5),i%2?0x209660:0x95c838,0,.28,0)
 leaf.rotation.order='YXZ';leaf.rotation.y=a;leaf.rotation.z=.89
 if(t!==6)rock(g,t===7?0xff4769:0xffb613,.21*cos(a),.58,.21*sin(a),.14,.17,.14)
 }
}

// Coastal paths link the wild terrain to the island runs.
const curve=(coords,n)=>new T.CatmullRomCurve3(coords.map(([x,z])=>new T.Vector3(x,0,z))).getSpacedPoints(n)
export const islandPaths=[
 [[403,403],[382,390],[350,374],[322,389],[294,372],[269,334],[247,290],[272,247],[312,221]],
 [[382,391],[374,365],[395,336],[392,309],[370,277],[323,266],[298,277]],
 [[325,259],[355,234],[374,198],[340,159],[331,124],[365,91],[384,64],[376,28]],
 [[-286,-158],[-280,-182],[-273,-213],[-272,-234]],
 [[-282,-135],[-240,-149],[-210,-168],[-164,-207],[-128,-254],[-107,-286],[-72,-315],[-83,-344]],
 [[-422,-212],[-388,-170],[-346,-156],[-313,-109],[-274,-86],[-224,-82],[-181,-115]],
 [[-454,-278],[-435,-325],[-378,-369],[-335,-392],[-293,-436],[-216,-430],[-169,-398],[-124,-357]],
 [[-39,16],[12,8],[50,-17],[74,-10],[100,-42],[81,-89],[27,-116],[-9,-130]],
 [[-426,325],[-358,347],[-330,392],[-299,397],[-264,354]],
 [[76,-240],[124,-260],[164,-284],[204,-305]],
 [[334,-76],[367,-128],[346,-173],[390,-205]]
].map(a=>curve(a,110))
export const streets=[
 [[-319,-102],[-291,-99],[-266,-103],[-244,-99],[-213,-109],[-179,-107]],
 [[-311,-140],[-276,-132],[-255,-118],[-242,-127],[-229,-156]],
 [[-263,-76],[-254,-103],[-253,-118],[-272,-147],[-275,-170]],
 [[-299,-78],[-285,-107],[-284,-130],[-298,-151]],
 [[-234,-69],[-235,-90],[-220,-114],[-199,-134],[-193,-152]]
].map(a=>curve(a,64))
export function paintIsles(c){
 for(const path of islandPaths){
 c.beginPath();for(const p of path)c.lineTo(p.x,p.z)
 for(const [w,col] of [[5.8,'#92623f88'],[4.7,'#f6c885dd']]){
 c.strokeStyle=col;c.lineWidth=w;c.stroke()
 }
 }
 // Stone lanes curve around the market hill and join the quays.
 for(const track of streets){
 c.beginPath();for(const p of track)c.lineTo(p.x,p.z)
 for(const [w,col] of [[7,'#ffe2a1'],[5.1,'#bd785e'],[.42,'#f2b56d']]){
 c.lineWidth=w;c.strokeStyle=col;c.stroke()
 }
 }
 for(const r of [14,11,9,6]){
 c.fillStyle=r%2?'#cb7454':'#ffe4a3';c.beginPath();c.arc(-253,-118,r,0,PI*2);c.fill()
 }
}
const navy=0x164065,teal=0x00b9ad,wood=0x985238,sand=0xffd98e,foam=0xfff5d2,hot=0xff5425,basalt=0x593e51
const paint=[0xee5144,0x02add1,0xffb91d,0xf84881,0x04bd94,0x5077da,0xeb7131,0x8d55bc]
const hue=i=>paint[Math.abs(i)%paint.length]
export function buildIsles({blocks:g,box,rock,group,mesh,platforms,practice,abilities,height,rand,slice}){
 const routes=[],counts=isleSites.map(()=>0)
 const beam=(c,x,y,z,w,h,d)=>box(g,c,x,y,z,w,h,d)
 const cyl=(c,x,y,z,r,R,h,n=10)=>mesh(g,new T.CylinderGeometry(r,R,h,n),c,x,y,z)
 function solid(x,y,z,w,d,kind='bridge'){
 const p={x,y,z,w,d,kind};platforms.push(p);return p
 }
 function token(i,p){
 slice(i,p.x,p.y,p.z);counts[i]++
 }
 function power(p,kind){
 p.launch=kind==='jump'?'Super Jump':'Super Dash'
 abilities.place(kind,p.x,p.y,p.z,p)
 for(const s of [-1,1])beam(kind==='jump'?0x227fff:0xa94fff,p.x+s*p.w*.41,p.y+.065,p.z,.32,.06,p.d*.83)
 }
 function sign(x,y,z,c){
 beam(navy,x,y+2.2,z,.16,4.4,.16)
 for(let j=0;j<3;j++)beam(j===1?foam:c,x+1.24-j*.18,y+4-j*.43,z,2.48-j*.36,.44,.1)
 }
 function post(c,x,z,y,b,w=.44){
 if(y>b)beam(c,x,(y+b)/2,z,w,y-b,w)
 }
 function tie(a,b,c,r=.06){
 const p=new T.Vector3(...a),q=new T.Vector3(...b),m=p.clone().lerp(q,.5)
 const o=cyl(c,m.x,m.y,m.z,r,r,p.distanceTo(q),6)
 o.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),p.sub(q).normalize())
 }
 function bunting(x,y,z,u,v,w){
 post(wood,x,z,y+.16,height(x,z)-.4,.23)
 post(wood,u,w,v+.16,height(u,w)-.4,.23)
 const n=Math.ceil(hypot(x-u,w-z)/2.3)
 const point=t=>[lerp(x,u,t),lerp(y,v,t)-sin(PI*t)*1.8,lerp(z,w,t)]
 for(let i=0;i<n;i++){
 const a=point(i/n),b=point((i+1)/n)
 tie(a,b,navy,.034)
 const m=point((i+.5)/n)
 const f=beam(hue(i),m[0],m[1]-.44,m[2],1.05,.95,.06)
 f.rotation.y=Math.atan2(z-w,u-x);f.rotation.x=.25
 }
 }
 function house(p,i){
 const {x,y,z,w,d}=p,c=hue(i),floor=height(x,z)-3,h=y-floor
 p.kind='house'
 beam(c,x,y-h/2-.18,z,w,h-.36,d)
 beam(foam,x,y-.21,z,w+.18,.42,d+.18)
 beam(c,x,y+.016,z,w-.42,.048,d-.42)
 const floors=min(4,max(1,Math.floor((h-1.4)/3.4)))
 for(const s of [-1,1]){
 for(let j=0;j<floors;j++){
 const b=y-2-j*3.42
 for(const k of [-1,1]){
 beam(navy,x+k*w*.254,b,z+s*d/2,1.73,1.82,.14)
 beam(k===1?0x45c5dc:0x58a3bd,x+k*w*.254,b+.05,z+s*(d/2+.074),1.33,1.34,.05)
 beam(foam,x+k*w*.254,b+.91,z+s*(d/2+.22),2.12,.19,.61)
 }
 beam(navy,x+s*w/2,b,z, .14,1.59,2.83)
 }
 }
 beam(wood,x,y-3.17,z+d/2,1.64,2.8,.22)
 if(i%3===0){
 cyl(navy,x+w*.33,y+.83,z-d*.34,.94,.86,1.66)
 cyl(0x64ceea,x+w*.33,y+1.73,z-d*.34,.98,.98,.2)
 }
 }
 function deck(x,y,z,size,style,i=0,c=teal){
 const p=solid(x,y,z,size,size)
 const bed=height(x,z),w=size
 if(style==='house'){house(p,i);return p}
 if(style==='cliff'||style==='coral'||style==='temple'){
 p.kind='rock'
 const b=bed-2.3,h=max(1,y-b)
 const stone=style==='cliff'?basalt:style==='temple'?0xc96738:0xaa695b
 cyl(stone,x,y-h/2-.35,z,w*.61,w*.73,h,8)
 cyl(style==='cliff'?0x9d5649:style==='temple'?sand:0xffb477,x,y-.48,z,w*.603,w*.65,.69,8)
 cyl(c,x,y-.12,z,w*.58,w*.59,.24,8)
 return p
 }
 if((style==='raft'||style==='barge'||style==='drum')&&y>6.65){
 for(const k of [-1,1])for(const j of [-1,1]){
 const u=x+k*w*.31,v=z+j*w*.31
 post(style==='drum'?navy:wood,u,v,y-.74,height(u,v)-.68,.65)
 }
 }
 if(style==='raft'||style==='barge'){
 beam(i%2?navy:c,x,y-.97,z,w-.06,1.34,w-.06)
 for(const k of [-1,1])beam(i%2?c:foam,x+k*w*.44,y-.47,z,.39,.68,w+.03)
 }else if(style==='drum'){
 cyl(navy,x,y-1,z,w*.52,w*.51,1.9)
 cyl(c,x,y-.43,z,w*.54,w*.54,.6)
 for(const k of [-1,1])beam(sand,x+k*w*.48,y-1,z,.4,1.8,.47)
 }else{
 if(style!=='gallery')for(const k of [-1,1])for(const s of [-1,1]){
 const u=x+k*w*.38,v=z+s*w*.38
 post(wood,u,v,y-.19,height(u,v)-1,.54)
 beam(c,u,y-.47,v,.59,.36,.59)
 }
 beam(navy,x,y-.58,z,w,.5,w)
 }
 if(style==='drum')cyl(foam,x,y-.09,z,w*.54,w*.54,.18)
 else{
 beam(i%2?0xf7bd78:0xe99e5e,x,y-.16,z,w,.32,w)
 if(style!=='barge')for(let k=-2;k<=2;k++)beam(wood,x,y+.018,z+k*w*.177,w-.66,.027,.052)
 for(const k of [-1,1])beam(c,x+k*(w/2-.15),y+.018,z,.31,.06,w+.04)
 }
 return p
 }
 function arrow(p,q,c){
 const a=group(g,p.x,p.y+.07,p.z)
 a.rotation.y=Math.atan2(p.x-q.x,p.z-q.z)
 for(const k of [-1,1])box(a,c,k*.5,0,-1.45,1.28,.06,.34).rotation.y=-k*.58
 }
 function station(p,n){
 p.station=n
 for(const s of [-1,1]){
 const x=p.x+s*3.16
 beam(navy,x,p.y+.86,p.z,.44,1.72,.44)
 mesh(g,new T.OctahedronGeometry(.65),0x34ffce,x,p.y+2.4,p.z).scale.y=1.77
 }
 }
 // Stepping stones on the outside and bolted galleries on the inside.
 for(const [area,pts] of [[3,exterior],[4,interior]]){
 const line=pts.map(({x,y,z},i)=>{
 const vault=area===4
 const gaps=vault?innerDashes:outerDashes
 const size=gaps.includes(i)||gaps.includes(i-1)?6.6:8
 const p=solid(x,y,z,size,size)
 p.climbRoute=area;p.segment=i
 const c=vault?0xff7227:0xffd052
 const gap=y-height(x,z)
 if(vault||gap>10){
 const a=Math.atan2(x-brasaX,z-brasaZ)
 const frame=group(g,x,y,z);frame.rotation.y=a
 for(const k of [-1,1]){
 box(frame,basalt,k*2.7,-1.29,vault?7:0,.68,1.34,vault?21:9)
 if(vault&&i!==23)box(frame,0x833d36,k*2.7,-4.7,8,.56,1.08,17).rotation.x=.46
 }
 if(!vault)for(const k of [-1,1])post(basalt,x+2.7*k,z,y-.3,height(x,z)-1,1.21)
 }else cyl(0x724452,x,y-3,z,5.02,6.3,5.8,8)
 beam(basalt,x,y-.59,z,size+.2,.95,size+.2)
 beam(vault?0x9e4d39:0xd88851,x,y-.12,z,size,.24,size)
 for(const k of [-1,1])beam(c,x+k*(size/2-.12),y+.016,z,.24,.04,8)
 token(area,p)
 const marks=vault?[0,4,8,12,16,21]:[0,10,23,37,51]
 if(marks.includes(i))station(p,marks.indexOf(i)+1)
 if((vault?innerDashes:outerDashes).includes(i)){
 power(p,'dash')
 }else if(pts[i+1]?.y-y>4)power(p,'jump')
 if(pts[i+1])arrow(p,pts[i+1],foam)
 else sign(x+3,y,z+3,hot)
 return p
 })
 for(const i of area===4?innerDashes:outerDashes)line[i].dashTo=line[i+1]
 for(const j of area===4?innerWalls:outerWalls){
 const p=line[j],q=line[j+1]
 const alongX=Math.abs(q.x-p.x)>10
 const midX=(p.x+q.x)/2,midZ=(p.z+q.z)/2
 const side=alongX?Math.sign(midZ-brasaZ):Math.sign(midX-brasaX)
 const x=midX+(alongX?0:side*3.65),z=midZ+(alongX?side*3.65:0)
 const span=hypot(q.x-p.x,q.z-p.z)-6
 const wall=solid(x,p.y+8,z,alongX?span:2,alongX?2:span,'wall')
 wall.bottom=p.y-5
 p.wallLine={side,alongX}
 beam(basalt,x,p.y+1.5,z,wall.w,13,wall.d)
 for(let n=-3;n<=3;n++){
 const u=alongX?x+n*2.03:x-side*1.04,v=alongX?z-side*1.04:z+n*2.03
 beam(0x37ffda,u,p.y+1.61,v,alongX?1.84:.12,.38,alongX?.12:1.84)
 beam(0xff5927,u,p.y-1.28,v,alongX?1.74:.09,.14,alongX?.09:1.74)
 }
 for(const k of [-1,1])beam(0x4c3438,x+(alongX?k*span*.4:0),p.y+1,z+(alongX?0:k*span*.4),1.4,14,1.4)
 }
 routes.push(line)
 }
 // A clear takeoff shelf on the east lip, with the next hoop framed by flags.
 // A continuous basalt cap links both ascent routes to the runway.
 for(let j=0;j<18;j++){
 const a=-1.92+j*1.92/17,x=brasaX+51.5*cos(a),z=brasaZ+51.5*sin(a)
 if(j===6||j===7)continue
 const y=200.41+j*.088
 solid(x,y,z,6.94,6.94)
 beam(basalt,x,y-2.85,z,6.94,5.1,6.94)
 beam(0xa05c50,x,y-.15,z,6.96,.3,6.96)
 if(j%3===2)arrow({x,y,z},{x:x-sin(a),z:z+cos(a)},sand)
 }
 const launch=solid(-215,202,-278,24,10)
 launch.sailRun='Firebird'
 beam(basalt,-215,200.9,-278,23.96,1.8,9.96)
 beam(sand,-215,201.91,-278,24,.18,10)
 for(let i=0;i<5;i++)arrow({x:-225+i*4,y:202,z:-278},{x:-180,z:-278},hot)
 for(const k of [-1,1])sign(-220,202,-278+k*4,hot)
 // Vila Sol. The quays turn inland past the market, cut back along the
 // hillside, then cross the gap above the plaza to the upper bairro.
 const roofs=[
 [-305,-88,16.1,9],[-292,-84,17.6,11],[-278,-90,19.3,8],[-265,-94,20,11],
 [-252,-86,18.7,10],[-239,-81,17.8,8],[-226,-89,19,11],[-214,-96,20.7,8],
 [-201,-92,22.3,10],[-189,-101,23.4,9],[-191,-115,25,10],[-205,-120,26.3,9],
 [-218,-116,24.8,9],[-229,-108,23.5,8],[-239,-113,24.9,6.8],
 [-267,-117,25.4,6.8],[-277,-110,27,8],[-291,-114,28.6,11],[-304,-121,30,10],
 [-300,-134,31.5,8],[-288,-143,32.9,10],[-274,-141,31.8,9],[-261,-134,33,10],
 [-248,-140,34.7,9],[-237,-150,36.2,10],[-224,-145,37.8,9],[-212,-137,36.3,10],
 [-201,-145,35.3,8],[-188,-150,37,10],[-178,-140,38.1,9]
 ]
 const village=roofs.map(([x,z,y,w],i)=>{
 const p=deck(x,y,z,w,i===14||i===15?'pier':'house',i+3,teal)
 token(5,p)
 if(i===14||i===15)power(p,'dash')
 if(i%4===1){
 for(let k=-2;k<=2;k++)beam(k%2?foam:hot,x+k*1.04,y-1.35,z+w/2+.86,1.02,.19,1.83)
 solid(x,y-1.255,z+w/2+.86,5.2,1.83)
 }
 return p
 })
 // Side alleys have one-storey shops, staggered terraces and a clock tower.
 for(const [i,[x,z,y,w]] of [
 [-312,-111,22,7],[-300,-105,23,6],[-272,-102,20,5],[-298,-96,17.1,5],
 [-257,-96,16,5],[-222,-103,18,5],[-207,-104,19,6],[-185,-126,28,7],
 [-179,-118,21,5],[-211,-127,23,5],[-283,-122,23,6],[-297,-124,22,4],
 [-283,-132,25,5],[-266,-147,30,6],[-229,-130,28,8],[-221,-135,28,5],
 [-244,-132,26,5],[-236,-138,31,6],[-203,-136,29,5],[-195,-131,24,5],
 [-193,-141,31,5],[-184,-139,33,4],[-177,-128,28,7],[-313,-130,25,7]
 ].entries())deck(x,max(y,height(x,z)+2.5),z,w,'house',i+13)
 for(let i=0;i<5;i++)deck(-309,13.6+i*.52,-75-i*2.1,3.6,'pier',i,hot)
 for(const [a,b] of [[0,2],[4,6],[9,11],[13,16],[17,20],[22,25],[27,29]]){
 const p=village[a],q=village[b]
 bunting(p.x,p.y+6,p.z,q.x,q.y+6,q.z)
 }
 // Fountain at the pedestrian square and covered produce stands.
 cyl(sand,-253,18.6,-118,4.8,5,3.2,16)
 cyl(0x1accda,-253,20.22,-118,4.15,4.15,.12,16)
 solid(-253,20.28,-118,9.6,9.6,'rock').radius=4.8
 cyl(foam,-253,21.3,-118,.47,.65,2.3)
 cyl(teal,-253,22.42,-118,1.94,1.05,.48)
 solid(-253,22.66,-118,3.86,3.86,'rock').radius=1.93
 for(const [j,x] of [-261,-254,-247].entries()){
 const z=-105+j*1.1,y=height(x,z)
 for(const k of [-1,1])post(wood,x+2*k,z,y+3.6,y-1,.22)
 for(let k=-2;k<=2;k++)beam(k%2?foam:hue(j+1),x+k,y+3.6,z,.98,.18,3.8)
 solid(x,y+3.69,z,5,3.8)
 beam(wood,x,y+.38,z,4,1.1,1.7)
 }
 const bell=deck(-215,43,-151,6.8,'house',4)
 for(const k of [-1,1]){
 const dial=cyl(foam,bell.x,bell.y-2.6,bell.z+k*3.53,1.83,1.83,.18,16)
 dial.rotation.x=PI/2
 beam(navy,bell.x,bell.y-2.1,bell.z+k*3.68,.18,1.28,.1)
 beam(navy,bell.x+.5,bell.y-2.58,bell.z+k*3.69,1.14,.17,.11)
 }
 sign(bell.x,43,bell.z,hot)
 village[14].dashTo=village[15];village[15].dashTo=village[14]
 power(village[29],'jump')
 practice('Bairro Beat','Cross the plaza with a charged dash',village)
 routes.push(village)
 function timed(id,name,style,knots,lift=1.1,width=7.6){
 const [,, , ,n,,,color]=isleSites[id],c=Number('0x'+color.slice(1))
 const pts=curve(knots,n-1)
 // A rise may be approached in either direction. Propagate headroom to
 // neighbouring landings instead of demanding a slow mantle on every jump.
 const levels=pts.map(({x,z},j)=>max(6.35,height(x,z)+lift+.64*(1-cos(j*1.2))))
 for(let k=1;k<n;k++)levels[k]=max(levels[k],levels[k-1]-1.42)
 for(let k=n-2;k>=0;k--)levels[k]=max(levels[k],levels[k+1]-1.42)
 const line=pts.map(({x,z},j)=>{
 const y=levels[j]
 const look=Array.isArray(style)?style[j%style.length]:style
 const p=deck(x,y,z,width+(j%4===0?.9:0),look,j+id,c)
 token(id,p)
 return p
 })
 for(const p of [line[0],line.at(-1)]){
 if(p.y-max(5,height(p.x,p.z))<=2.85)continue
 // A shore-side launch stage works even at the foot of a steep cliff.
 const next=p===line[0]?line[1]:line.at(-2)
 const a=Math.atan2(p.z-next.z,p.x-next.x)
 for(const turn of [0,.72,-.72,1.5,-1.5]){
 const x=p.x+9.5*cos(a+turn),z=p.z+9.5*sin(a+turn)
 const y=max(6.4,height(x,z)+.9)
 if(y>=p.y-2.8||platforms.some(q=>abs(q.x-x)<q.w/2+2.95&&abs(q.z-z)<q.d/2+2.95))continue
 const entry=deck(x,y,z,5.8,'pier',0,c)
 power(entry,'jump')
 arrow(entry,p,navy)
 break
 }
 }
 practice(name,'Follow the mint arrows · Run either way',line)
 routes.push(line)
 return line
 }
 function shade(x,y,z,c){
 post(wood,x,z,y+4.8,y,.2)
 for(let j=0;j<10;j++)mesh(g,new T.CylinderGeometry(.22,3.9,1.55,1,1,true,j*PI/5,PI/5),j%2?c:foam,x,y+4.34,z)
 }
 function ship(x,y,z,scale){
 const ship=group(g,x,y,z);ship.scale.setScalar(scale)
 box(ship,wood,0,.33,0,7.2,3,17)
 box(ship,foam,0,1.4,0,7.5,.46,17.16)
 box(ship,navy,0,-.41,0,7.35,.5,17.14)
 for(const k of [-1,1])box(ship,wood,0,.44,k*8,6,3.1,6).rotation.y=PI/4
 box(ship,wood,0,7.66,0,.64,16,.64)
 for(let j=0;j<2;j++){
 const y=6.6+5.65*j
 box(ship,wood,0,y+2.45,0,11-j*2,.37,.46)
 box(ship,j?hot:foam,0,y,.18,10-j*2,4.89,.24)
 box(ship,j?foam:hot,0,y,.34,1.93,1.93,.16).rotation.z=.785
 }
 solid(x,y+1.83*scale,z,7.2*scale,17*scale)
 }
 const shore=timed(0,'Citrus Sprint',['pier','pier','coral'],[[381,390],[348,383],[312,407],[281,382],[275,347],[253,326]],.86)
 for(const [x,z] of [[358,399],[350,367],[369,406],[302,388],[271,367]]){
 const y=height(x,z)
 shade(x,y,z,hue(x));beam(teal,x,y+.65,z,3.2,1.3,1.6)
 for(let i=-2;i<=2;i++)rock(g,i%2?0xff8811:0xffd123,x+.55*i,y+1.47,z,.36,.34,.36)
 }
 bunting(350,23,368,366,23,406)
 for(const x of [368,384])sign(x,15,383,hot)
 const grove=timed(1,'Harvest Loop',['pier','pier','temple'],[[252,314],[230,283],[250,249],[295,232],[320,262],[312,301]],2.6)
 for(const p of grove.filter((_,i)=>i%3===0))shade(p.x+3,p.y,p.z+3,0xff9220)
 const port=timed(2,'Harbour Rush',['house','barge','house'],[[344,166],[380,130],[377,79],[352,55],[314,91],[327,129],[356,116],[349,83]],4,9.2)
 for(const p of port.filter((_,i)=>i%5===0))bunting(p.x-5,p.y+6,p.z,p.x+5,p.y+5,p.z)
 ship(425,5,83,1.28)
 // Fort battlements and arched inner courtyard.
 const fort=timed(6,'Sentinel','temple',[[-396,-225],[-435,-229],[-448,-275],[-421,-306],[-399,-280],[-400,-248]],3.5)
 for(const p of fort.filter((_,i)=>i%3===0)){
 for(const k of [-1,1])beam(sand,p.x+3*k,p.y+.73,p.z,1.55,1.46,1.4)
 sign(p.x+3,p.y,p.z,navy)
 }
 const ash=timed(7,'Black Sand',['cliff','pier'],[[-320,-410],[-282,-433],[-231,-423],[-196,-399]],1)
 for(const p of ash.filter((_,i)=>i%3===0)){
 cyl(basalt,p.x,p.y+3,p.z-10,1,3.4,17,7)
 solid(p.x,p.y+11.5,p.z-10,3,3,'rock').radius=1.5
 }
 // The displaced line of the falls leaves a walkable path behind the water.
 const falls=timed(8,'Rainveil',['coral','pier'],[[-81,-245],[-120,-273],[-126,-307],[-94,-317],[-61,-292],[-58,-252]],1.1)
 for(let i=0;i<8;i++){
 const x=-128+4.6*i,z=-324+sin(i)*1.7,y=height(x,z)
 // Leave an opening in the water above the path into the recess.
 if(i===5)beam(0xa7ffff,x,52,z,5,16,1.65)
 else beam(i%3?0x4fdfe5:0xa7ffff,x,y-8,z,4.9,28+sin(i)*3,1.65)
 for(let j=0;j<3;j++)rock(g,0xe2ffff,x+rand()*3,29+rand()*2,z+3*j,3,1.6,2)
 }
 // Spiral towers with acceleration lanes between launch pads.
 function spiral(id,name,style,r,step,boost){
 const [,x,z,,n,,,tone]=isleSites[id],c=Number('0x'+tone.slice(1))
 const pts=[],a0=id===9?1.44:PI*.5
 let y=height(x+r*cos(a0),z+r*sin(a0))+1.33
 for(let i=0;i<n;i++){
 const a=a0+i*12/r,px=x+r*cos(a),pz=z+r*sin(a)
 if(i)y+=boost.includes(i)?26:step
 y=max(y,height(px,pz)+1)
 const p=deck(px,y,pz,8.2,i?'gallery':style,i,c)
 if(i){
 // Cantilevered walkways attach to the structure rather than continuing
 // through all the floors beneath them.
 const brace=id===9?wood:id===12?navy:0xb15839
 for(const k of [-1,1]){
 const u=-k*2.52*sin(a),v=k*2.52*cos(a)
 tie([x+u,y-.93,z+v],[px+u,y-.93,pz+v],brace,.49)
 tie([x+u,y-13,z+v],[px+u,y-.93,pz+v],brace,.4)
 }
 }
 if(i&&y-pts.at(-1).y>3)power(pts.at(-1),'jump')
 pts.push(p);token(id,p)
 if(i&&i%5===0)sign(px+3*cos(a),y,pz+3*sin(a),c)
 }
 for(let j=0;j<n-1;j++)arrow(pts[j],pts[j+1],navy)
 const t=pts.at(-1)
 routes.push(pts)
 sign(t.x+3,t.y,t.z,c)
 t.peakName=name
 return {top:t,y}
 }
 const garden=spiral(9,'Canopy Crown','pier',29,1.42,[5,11,17,23])
 const crown=garden.y
 const trunk=solid(-1,crown*.915,-48,14,14,'rock');trunk.radius=7
 cyl(wood,-1,crown*.46,-48,6,13,crown*.91,10)
 for(let i=0;i<18;i++){
 const a=i*2.4,y=crown*(.27+.037*i)
 tie([-1,y-7,-48],[-1+10*cos(a),y,-48+9*sin(a)],wood,1.32)
 rock(g,[0x19956b,0x3da751,0x72bd42][i%3],-1+10*cos(a),y,-48+9*sin(a),11,5,10)
 }
 for(let i=0;i<7;i++)rock(g,0x52b84a,-1+9*sin(i),crown-8+3*cos(i),-48+9*cos(i),12,8,12)
 const mast=timed(10,'Outrigger',['pier','barge','raft'],[[51,351],[104,330],[145,340],[156,377],[123,387],[85,369]],1.2)
 for(const p of mast.filter((_,i)=>i%4===0)){
 post(wood,p.x+3,p.z,p.y+13,p.y)
 beam(iColor(p),p.x+3.26,p.y+8,p.z,.23,7,5)
 }
 function iColor(p){return hue(Math.round(p.x))}
 timed(11,'Lily Run',['coral','drum','coral'],[[-154,344],[-134,294],[-80,273],[-44,289],[-41,323],[-80,355]],.74)
 const beacon=spiral(12,'Gale Light','pier',22,1.52,[5,10,15])
 for(let j=0;j<8;j++)cyl(j%2?foam:hot,-341,beacon.y*(j+.5)/8,351,10-j*.52,10.52-j*.52,beacon.y/8+.03,12)
 solid(-341,beacon.y+1,351,20,20,'house').radius=10
 solid(-341,beacon.y+7.5,351,12,12,'house').radius=6
 for(let j=0;j<6;j++)solid(-341,beacon.y+8+j,351,16-2.6*j,16-2.6*j,'house').radius=8.1-1.3*j
 cyl(navy,-341,beacon.y,351,10,10,2)
 cyl(0xffda42,-341,beacon.y+4,351,6,6,7)
 cyl(hot,-341,beacon.y+10,351,1,9,6)
 const takeoff=solid(-311,beacon.y,338,25,9)
 takeoff.sailRun='Tailwind'
 beam(navy,-311,beacon.y-.92,338,24.9,1.49,8.94)
 beam(foam,-311,beacon.y-.065,338,25,.22,9)
 for(const k of [-1,1]){
 tie([-320,beacon.y-8,338+k*3],[-300,beacon.y-1,338+k*3],navy,.42)
 sign(-316,beacon.y,338+k*3.8,hot)
 }
 for(let j=0;j<5;j++)arrow({x:-317+j*4,y:beacon.y,z:338},{x:-280,z:338},hot)
 const wreck=timed(13,'Flotsam',['raft','pier','barge'],[[-432,52],[-441,104],[-421,144],[-381,154],[-359,118],[-371,83]],.9)
 ship(-397,11,111,1.95)
 timed(14,'Samba Steps','drum',[[-259,85],[-219,67],[-207,25],[-168,20],[-164,61],[-177,90]],1.14)
 for(let j=0;j<7;j++){
 const h=8+j%3*3,x=-228+j*5
 cyl(hue(j),x,17,96,2,2.4,h)
 solid(x,17+h*.5,96,4.2,4.2,'bridge').radius=2.1
 }
 const shrine=spiral(15,'Solstice','pier',28,1.52,[7,15])
 beam(0xb9522a,144,13,-235,42,26,42)
 for(let j=0;j<9;j++){
 const w=42-j*3,level=(shrine.y-26)/9,top=26+level*(j+1)
 const terrace=solid(144,top+.665,-235,w+.7,w+.7,'house')
 terrace.temple=j
 beam(j%2?0xd0652c:0xb9522a,144,top-level*.5,-235,w,level,w)
 beam(sand,144,top,-235,w+.7,1.33,w+.7)
 }
 // A final pair of steps winds from the last gallery to the sundial.
 for(const [j,x,z] of [[0,130,-251],[1,140,-248]]){
 const p=deck(x,shrine.y+.34+j*.25,z,6.7,'gallery',j,sand)
 p.sundialStep=j
 if(j===0)arrow(p,{x:140,z:-248},hot)
 else arrow(p,{x:134,z:-242},0xffd51a)
 }
 mesh(g,new T.TorusGeometry(8,1.5,6,28),0xffc039,144,shrine.y+8,-235)
 for(let i=0;i<22;i++){
 const a=(i+.5)*PI/22
 const arc=solid(144+8*cos(a),shrine.y+8+8*sin(a)+1.34,-235,2.11,2.6,'bridge')
 arc.bottom=arc.y-2.68
 solid(144+8*cos(a),shrine.y+8-8*sin(a)+1.34,-235,2.11,2.6,'house')
 }
 timed(16,'Pearl Dive',['coral','drum'],[[288,-348],[313,-393],[344,-402],[366,-367],[346,-331],[309,-315]],.72)
 for(let j=0;j<9;j++)rock(g,0xffebdc,321+j*4,5.8, -367+4*sin(j),2,3.3,2)
 const walls=timed(17,'Storm Chase','cliff',[[314,-96],[333,-148],[361,-150],[365,-102],[389,-81],[416,-116]],1.6)
 for(let i=1;i<walls.length-2;i+=4){
 const a=walls[i],b=walls[i+1]
 const sideways=abs(a.z-b.z)>abs(a.x-b.x)
 const x=(a.x+b.x)/2+(sideways?-6:0),z=(a.z+b.z)/2+(sideways?0:-6),top=a.y+10
 const p=solid(x,top,z,sideways?2:19,sideways?19:2,'wall')
 beam(navy,x,top-10,z,p.w,20,p.d);beam(0x22fbd5,x,top-8,z,p.w+.1,1.15,p.d+.1)
 }
 const market=timed(18,'Night Market',['barge','pier'],[[101,139],[133,96],[179,84],[206,118],[182,151],[142,153]],1.1)
 for(const p of market.filter((_,i)=>i%3===0)){
 solid(p.x,p.y+5.44,p.z,8.25,6)
 for(const s of [-1,1])post(wood,p.x+3*s,p.z,p.y+5.3,p.y)
 for(let j=-2;j<=2;j++)beam(j%2?foam:iColor(p),p.x+j*1.65,p.y+5.33,p.z,1.65,.22,6)
 }
 timed(19,'Sea Glass',['raft','coral'],[[-105,140],[-73,103],[-32,108],[-7,142],[-45,176]],1)
 const kite=timed(20,'Trade Winds',['pier','raft'],[[-29,-383],[12,-417],[52,-422],[76,-380],[35,-365]],1)
 for(const p of kite.filter((_,i)=>i%4===0)){
 tie([p.x+3,p.y,p.z],[p.x+8,p.y+25,p.z+6],foam)
 beam(iColor(p),p.x+8,p.y+25,p.z+6,6,6,.18).rotation.z=.785
 }
 // Paired navigational slices on every crossing. Broad turn decks at
 // dash gaps carry repeatable pads so the shortcut works both ways.
 const lanes=[
 [[254,316],[214,348],[171,335]],[[287,406],[240,432],[176,414],[149,388]],
 [[396,270],[434,241],[437,211],[411,183]],[[287,227],[225,205],[182,162]],
 [[329,133],[261,93],[211,120]],[[390,30],[433,-37],[395,-65]],
 [[320,62],[256,14],[238,-19],[264,-62],[315,-102]],[[134,309],[179,243],[142,167]],
 [[67,347],[-1,374],[-54,357]],[[78,318],[40,246],[-16,265],[-30,281]],
 [[-91,273],[-117,223],[-70,181]],[[-133,303],[-201,262],[-265,311]],
 [[-104,362],[-179,409],[-240,414],[-280,383]],[[-400,281],[-430,222],[-405,161]],
 [[-279,302],[-312,229],[-290,192],[-305,143],[-347,129]],[[-275,149],[-260,137],[-223,116]],
 [[-350,94],[-313,54],[-265,67]],[[-401,42],[-438,-36],[-410,-119],[-389,-149]],
 [[-354,69],[-332,-26],[-295,-67]],[[-205,5],[-170,-48],[-187,-88]],
 [[-150,74],[-127,126],[-103,143]],[[-146,31],[-103,-21],[-63,-8]],
 [[-36,97],[-4,70],[10,24]],[[3,145],[49,110],[91,128]],
 [[150,75],[102,46],[77,-4]],[[214,87],[237,28],[183,2],[122,-25]],
 [[-69,-119],[-76,-164],[-73,-197],[-93,-229]],[[0,-139],[43,-196],[85,-220]],
 [[-39,-281],[12,-311],[67,-288]],[[40,-362],[73,-321],[112,-306]],
 [[-116,-377],[-65,-425],[-12,-412]],[[82,-408],[163,-430],[232,-390],[279,-351]],
 [[215,-281],[254,-316],[292,-326]],[[216,-207],[276,-161],[307,-142]],
 [[348,-290],[395,-245],[372,-199]]
 ]
 const styles=[['raft','barge','raft'],['pier','pier','drum'],['coral','coral','raft'],['drum','barge','pier']]
 lanes.forEach((knots,id)=>{
 const length=curve(knots,45).reduce((s,p,j,a)=>s+(j?p.distanceTo(a[j-1]):0),0)
 const pts=curve(knots,Math.round(length/12.8))
 const mid=Math.floor(pts.length/2),fast=id%4===0
 // Keep the dash just inside full reach even across a bend.
 if(fast){
 const a=pts[mid-1],b=pts[mid+1],half=b.clone().sub(a).normalize().multiplyScalar(14.75)
 const centre=a.clone().lerp(b,.5)
 a.copy(centre).sub(half);b.copy(centre).add(half)
 }
 const decks=[]
 for(const [i,p] of pts.entries()){
 if(fast&&i===mid)continue
 const {x,z}=p
 if(platforms.some(q=>abs(q.x-x)<(q.w+6)/2&&abs(q.z-z)<(q.d+6)/2))continue
 if(height(x,z)>9.2)continue
 const boost=fast&&abs(i-mid)===1
 const style=styles[id%4][i%3]
 const pad=deck(x,max(height(x,z)+.64,boost?8.1:6.55+1.1*(1-cos(i*1.15))),z,boost?6.8:i%4?7.15:8.8,style,i,hue(id))
 pad.lane=id
 if(boost)power(pad,'dash')
 decks.push(pad)
 }
 if(decks.length<2)throw Error('No crossing '+id)
 const a=decks[Math.floor(decks.length*.2)],b=decks[Math.floor(decks.length*.8)]
 if(id<29)for(const p of [a,b])token(21,p)
 const pair=decks.filter(p=>p.launch)
 if(pair.length===2){pair[0].dashTo=pair[1];pair[1].dashTo=pair[0]}
 if(id%3===2&&decks.length>=5&&!fast)practice('Reef relay '+(id+1),'Sprint the buoy line',decks)
 for(const p of [decks[0],decks.at(-1)])sign(p.x+2.6,p.y,p.z+2.8,hue(id))
 })
 for(const [p,k] of [[grove[4],'jump'],[ash[10],'jump'],[wreck[7],'jump'],[kite[8],'jump']])abilities.place(k,p.x,p.y,p.z)
 // Optional landmark routes use existing local construction styles. They
 // sit off the racing line and work without any stored powers.
 // Climb to Vila Sol’s clock from the last row of houses.
 deck(-219.8,39.5,-149,3.8,'gallery',0,foam)
 deck(-216.8,41.25,-146,3.1,'gallery',0,hot)
 // Sea stairs beside the port ship and a collapsed gangway to the wreck.
 for(const [x,y,z] of [[437,5.35,95],[432.8,6.65,91],
 [-392,13.9,143],[-394,14.5,134],[-387,6.1,104],[-382,8,102],[-379,10,110],[-384,12,118],[-390,13.5,120]]){
 deck(x,y,z,4.7,'pier',0,sand)
 }
 // A shelf just behind the falls, with a narrow wooden approach.
 deck(-106,38.6,-330,7,'cliff',0,teal)
 deck(-105,38.9,-324,4.6,'pier',0,teal)
 // A canopy nest hung from the crown, and an escape from the lighthouse spiral.
 deck(12,168.9,-61,6,'pier',0,sand)
 tie([-1,148,-48],[12,168,-61],wood,.66)
 deck(-342,128.1,336,5,'gallery',0,foam)
 deck(-350,129.5,341,5,'gallery',0,foam)
 deck(-351,130.2,351,5,'gallery',0,foam)
 // A side balcony over the lava after the first long wall run.
 deck(-264,65.8,-291,6,'gallery',0,hot)
 for(const k of [-1,1])tie([-255,59,-298+2*k],[-264,65,-291+2*k],hot,.42)
 // The market stalls and the fort both have a side climb.
 deck(120,8.1,112,4.6,'barge',0,hot)
 deck(124,10,111,3.8,'barge',1,sand)
 deck(-420,25.1,-316,6,'temple',0,navy)
 for(const s of [-1,1])beam(sand,-420+s*2.42,26,-318.2,1,2,1)
 // Climb the back of the sundial. The final jump lands on its stone rim.
 let previous
 for(let j=0;j<8;j++){
 const a=j*PI/7
 const x=144-10*cos(a),z=-242-7*sin(a),y=shrine.y+2.3+1.85*j
 const step=deck(x,y,z,3.9,'gallery',j,sand)
 if(previous&&j%2)arrow(previous,step,0xffd51a)
 previous=step
 post(0xc96738,x,z,y-.37,height(x,z),1.65)
 }
 const ledge=deck(151,shrine.y+16,-239,4,'gallery',0,sand)
 arrow(ledge,{x:144,z:-235},0xffd51a)
 counts.forEach((n,i)=>{if(i!==22&&n!==isleSites[i][4])throw Error('Slice total '+isleSites[i][0]+': '+n)})
 return routes
}

// Sample fissures in world space so that they follow the actual folds of the
// cliff. The heat is strongest in the vault and fades on the outer slopes.
export function shadeBrasa(shader,clock){
 shader.uniforms.heatTime=clock
 shader.vertexShader='varying vec3 vent;\n'+shader.vertexShader.replace('#include <begin_vertex>',
 '#include <begin_vertex>\n vent=position-vec3(-276.,0.,-278.);')
 shader.fragmentShader='varying vec3 vent;uniform float heatTime;\n'+shader.fragmentShader.replace(
 '#include <emissivemap_fragment>',`#include <emissivemap_fragment>
 float radius=length(vent.xz);
 if(radius<125.&&vent.y>14.){
 float outside=smoothstep(45.,50.,radius);
 float a=atan(vent.z,vent.x);
 float h=vent.y;
 float rift=sin(7.*a+.36*sin(.066*h+3.*a)+.16*cos(.21*h+5.*a)+.05*sin(.63*h));
 float mask=mix(1.-smoothstep(54.,177.,h),smoothstep(76.+26.*cos(3.*a),174.,h),outside);
 mask*=1.-smoothstep(193.,201.,h);
 float glow=.64+.32*sin(.27*h+heatTime*1.6+13.*a);
 float ember=1.-smoothstep(.025,.088,abs(rift));
 float crack=1.-smoothstep(.08,.26,abs(rift));
 totalEmissiveRadiance+=mask*glow*(vec3(.56,.029,.002)*crack+vec3(1.23,.23,.022)*ember);
 }`)
}
export function islandEffects(scene){
 const root=new T.Group()
 root.position.set(brasaX,lavaY,brasaZ)
 scene.add(root)
 const lava=new T.Mesh(new T.CircleGeometry(41,64),new T.ShaderMaterial({
 uniforms:{t:{value:0},mist:{value:0}},
 vertexShader:`varying vec2 v;void main(){v=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`uniform float t,mist;varying vec2 v;
 void main(){
 vec2 p=v*.58;
 p+=.7*sin(p.yx*1.3+t*.5)+.3*cos(p*.78-t*.3);
 float a=abs(sin(p.x+t*.4)+sin(p.y-t*.3)+.59*cos(p.y*2.+p.x));
 vec3 col=mix(vec3(1.,.18,.006),vec3(.24,.009,.004),smoothstep(.18,.9,a));
 col+=vec3(.73,.68,.04)*(1.-smoothstep(.0,.16,a));
 float eye=length(cameraPosition-vec3(v.x-276.,14.,-278.-v.y));
 gl_FragColor=vec4(mix(vec3(.345,.831,.855),col,exp(-pow(eye*mist,2.))),1.);
 #include <colorspace_fragment>
 }`
 }))
 lava.rotation.x=-PI/2;root.add(lava)
 const sparks=new T.InstancedMesh(new T.OctahedronGeometry(.21),new T.MeshBasicMaterial({color:0xffbc35}),130)
 root.add(sparks)
 const smoke=new T.InstancedMesh(new T.IcosahedronGeometry(1),new T.MeshStandardMaterial({color:0xa78c99,flatShading:true,transparent:true,opacity:.47,depthWrite:false}),16)
 root.add(smoke)
 smoke.frustumCulled=sparks.frustumCulled=false
 const m=new T.Matrix4()
 return (enabled,t)=>{
 root.visible=enabled
 if(!enabled)return
 lava.material.uniforms.t.value=t;lava.material.uniforms.mist.value=scene.fog.density
 for(let j=0;j<130;j++){
 const a=j*2.4,r=36*abs(sin(j*23)),u=(j*.619+t*.19)%1
 sparks.setMatrixAt(j,m.makeScale(1,1+u*4,1).setPosition(r*cos(a)+sin(t*2+j),u*u*22,r*sin(a)))
 }
 for(let i=0;i<16;i++){
 const u=(i/16+t*.038)%1,r=(5+u*16)*(1-fade(u,.76,1))
 smoke.setMatrixAt(i,m.makeScale(r,r*.84,r).setPosition(-10-u*u*71+sin(18*u)*6,178+u*106,4*cos(21*u)))
 }
 sparks.instanceMatrix.needsUpdate=smoke.instanceMatrix.needsUpdate=true
 }
}
// Two descending hoop runs cross the ocean, ending with room to deploy a canopy.
export function islandFlights(scene){
 const runs=[
 flightTrial(scene,'Firebird',[-204,202,-278],[[-148,181,-278],[-76,159,-258],[-25,138,-210],[-45,117,-147],[-96,95,-100],[-129,72,-42],[-103,50,22]],'skybound-isles-run-'),
 flightTrial(scene,'Tailwind',[-299,129,338],[[-244,108,338],[-187,90,313],[-128,70,281],[-69,50,277],[-13,31,302]],'skybound-isles-run-')
 ]
 return {reset(){runs.forEach(t=>t.reset())},get label(){return runs.find(t=>t.label)?.label},get target(){return runs.find(t=>t.target)?.target},step(...args){runs.forEach(t=>t.step(...args))}}
}
