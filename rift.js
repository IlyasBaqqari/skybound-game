import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'

const {sin,cos,PI,hypot,abs,max,min}=Math
const {smoothstep:fade,lerp}=T.MathUtils
export const riftSites=[
 // name, x, z, altitude, radius, coins, map label
 ['Amber Gate',-258,256,52,55,14,64,373],
 ['Silk Bazaar',-235,85,34,59,18,62,260],
 ['Palm Reach',-241,-71,8,57,16,63,153],
 ['Sunspire',0,0,35,111,56,225,207],
 ['Wind Dunes',-236,-238,48,54,14,61,42],
 ['Split Crown',244,74,44,56,16,397,252],
 ['Jade Steps',243,-229,68,54,14,395,42],
 ['Starwatch',83,-246,64,49,14,285,40],
 ['Sand Vault',-82,-236,42,54,16,171,51],
 ['Copper Mine',223,235,48,61,22,387,372],
 ['Blue Locks',-82,229,9,55,16,172,404],
 ['Prism Beds',76,246,36,54,14,280,427],
 ['Sailport',238,-76,8,54,16,397,144],
 ['Moonwell',-137,90,23,34,12,152,316],
 ['Caravan trails',0,0,0,0,42,295,316]
]
const curve=pts=>new T.CatmullRomCurve3(pts.map(([x,z])=>new T.Vector3(x,0,z))).getSpacedPoints(160)
export const paths=[
 [[-258,256],[-225,216],[-228,164],[-259,114],[-235,85],[-207,28],[-224,-23],[-285,-58],[-287,-118],[-232,-170],[-236,-238]],
 [[-258,256],[-231,271],[-179,274],[-139,255],[-87,276],[-25,264],[34,221],[76,246],[135,267],[176,270],[187,204],[226,181],[277,219]],
 [[-236,-238],[-177,-274],[-135,-259],[-82,-236],[-9,-258],[45,-279],[91,-282],[132,-277],[165,-268],[243,-229],[285,-181],[256,-138],[285,-85],[263,-13],[244,74],[199,123],[226,181]],
 [[-244,190],[-183,187],[-146,156],[-162,116],[-144,120],[-111,106],[-79,79],[-14,128],[62,123],[138,146],[144,219]],
 [[-212,-133],[-165,-162],[-127,-126],[-145,-52],[-158,3],[-153,55],[-164,90],[-206,81]],
 [[-127,-126],[-88,-157],[-30,-134],[32,-160],[92,-128],[151,-118],[184,-166],[256,-138]],
 [[92,-128],[134,-57],[121,17],[145,85],[199,123]],
 [[-87,276],[-35,213],[-51,163],[-79,79]],
 [[-82,-236],[-53,-197],[-88,-157]],[[57,-210],[54,-186],[92,-128]],
 [[121,17],[171,10],[216,37]],[[238,-76],[177,-64],[134,-57]]
].map(curve)
// Index winding paths in small neighbourhoods for decoration and clearance.
const bins=new Map()
for(const path of paths)for(const p of path){
 const id=Math.floor(p.x/12)*100+Math.floor(p.z/12)
 for(const i of [-100,0,100])for(const j of [-1,0,1]){
 const key=id+i+j
 if(!bins.has(key))bins.set(key,[])
 bins.get(key).push(p)
 }
}
export function byPath(x,z){
 return bins.get(Math.floor(x/12)*100+Math.floor(z/12))?.some(p=>(x-p.x)**2+(z-p.z)**2<19)
}
const climbs=[10,26,43],dashes=[5,18,35,48]
export const ascent=[]
let radius=110,angle=.78,top=36
for(let i=0;i<56;i++){
 const jump=climbs.includes(i),dash=dashes.includes(i)
 ascent.push({x:-radius*sin(angle),z:radius*cos(angle),r:radius,y:top,jump,dash})
 const next=radius-(jump?7:1.39)
 angle+=(jump?5:dash?26:11.8+1.45*sin(i*.94))/((radius+next)*.5)
 radius=next
 top+=jump?23:dash?1.3:1.39+.41*sin(i*.7)
}
function sunRock(x,z,r){
 const a=Math.atan2(z,x)
 const wash=(.5+.5*sin(7*a+r*.047+sin(a*5)))**4
 const flute=(.5+.5*cos(a*19+.05*r))**3
 const retreat=(wash*11+flute*3+3.4*(1+sin(3*a)))*fade(r,17,78)
 const d=r+1.8*sin(x*.16+z*.11)+1.1*cos(z*.19)+retreat
 // The winding route follows a set of eroded, retreating cliff bands.
 let i=0
 while(i<55&&d<ascent[i+1].r)i++
 const band=Math.floor(i/3)*3
 let y=ascent[band].y-9+2*fade(ascent[band].r-d,1,4)
 if(band>0){
 const rim=ascent[band].r
 const step=ascent[band].y-ascent[band-3].y
 y-=step*(1-fade(rim-d,0,step>15?4:2))
 }
 if(d<15)y=lerp(y,ascent[55].y-1,1-fade(d,9,15))
 if(r>86)y=max(y,33)
 return y
}
export const west=z=>-157+19*sin((z+95)*.031)+8*sin(z*.051)
export const east=z=>155+22*sin(z*.028)+10*cos(z*.05)
export const south=x=>166+13*sin(x*.043)-9*cos(x*.021)
export const north=x=>-165+9*sin(x*.034)+9*cos(x*.019)
function rawTerrain(x,z){
 const r=hypot(x,z)
 let y=32+7*sin(x*.038+cos(z*.032))*cos(z*.043)+5*cos(z*.052+x*.03)+3*sin(x*.08-z*.075)
 y+=max(0,cos(.055*x+.028*z))**4*5
 // The bottom of the rift is over forty metres below the caravan rim.
 const river=min(abs(x-west(z)),abs(x-east(z)),abs(z-south(x)),abs(z-north(x)))
 const gulf=min(abs(z+71+14*sin(x*.05)),abs(z-231+11*sin(x*.034)))
 const ch=min(river,abs(x)>129?gulf+max(0,149-abs(x))*.55:100)
 const channel=lerp(-5,9,fade(ch,4,14))
 const shelf=lerp(channel,15,fade(ch,14,28))
 y=lerp(shelf,y,fade(ch,18,48))
 for(let i=0;i<14;i++){
 const [,u,v,h,rad]=riftSites[i]
 const dx=x-u,dz=z-v
 if(abs(dx)>rad+41||abs(dz)>rad+41)continue
 const d=hypot(dx,dz)
 if(i===3){
 if(d<135)y=lerp(y,sunRock(x,z,d),1-fade(d,108,135))
 continue
 }
 let ground=h
 if(i===2||i===10||i===12){
 const delta=abs(dz+8*sin(dx*.049))
 ground=lerp(-6,h,fade(min(hypot(dx*.83,dz),delta+max(0,abs(dx)-54)*.8),i===10?18:13,i===10?35:31))
 }
 if(i===9||i===13){
 const t=d/(i===9?1:.6)+sin(x*.28+z*.12)*1.2
 ground=lerp(-7,7,fade(t,9,17))+(h-7)*(.26*fade(t,16,20)+.35*fade(t,26,31)+.39*fade(t,37,44))
 }
 y=lerp(y,ground,1-fade(d,rad,rad+36))
 }
 return y
}
// Cut switchbacks into steep ground, preserving the channel bottoms and
// the silhouettes of the mine, well and spire. The same grade feeds collision.
for(const path of paths){
 for(const p of path)p.y=max(5,rawTerrain(p.x,p.z))
 for(const dir of [-1,1]){
 for(let i=dir>0?1:path.length-2;path[i];i+=dir){
 const p=path[i],q=path[i-dir]
 p.y=min(p.y,q.y+.79*hypot(p.x-q.x,p.z-q.z))
 }
 }
}
export function basin(x,z){
 const base=rawTerrain(x,z)
 if(base<=5||hypot(x,z)<111||hypot(x-223,z-235)<57||hypot(x+137,z-90)<31)return base
 const neighbours=bins.get(Math.floor(x/12)*100+Math.floor(z/12))
 if(!neighbours)return base
 let result=base
 for(const p of neighbours){
 const d=hypot(x-p.x,z-p.z)
 if(d<12)result=min(result,p.y+.8*d+max(0,d-4)**2*.52)
 }
 return result
}
export function sandColor(x,y,z,slope=1){
 if(slope<.77){
 const band=sin(y*.57)+.35*cos(x*.075-z*.1)
 return new T.Color(band>.95?0xe58d54:band<-.72?0x873b42:0xbd5840).multiplyScalar(.86+.12*cos(y*1.51))
 }
 const c=new T.Color(0xf1b868).lerp(new T.Color(0xe98856),.42+.3*sin(x*.086+z*.132+sin(x*.083)))
 if(y<14)c.lerp(new T.Color(0x72bb8b),1-fade(y,7,14))
 if(y<6.5)c.set(0xffdf9e)
 if(y>65)c.lerp(new T.Color(0xd96645),.55)
 if(hypot(x-76,z-246)<56)c.lerp(new T.Color(0xeeb9d5),.72)
 if(hypot(x-243,z+229)<55)c.lerp(new T.Color(0x94c276),.8)
 return c
}
export function paintPaths(ctx){
 ctx.setLineDash([])
 for(const path of paths){
 ctx.beginPath()
 for(const p of path)ctx.lineTo(p.x,p.z)
 for(const [w,c] of [[5.8,'#bd7548'],[5,'#ffdb94'],[2.4,'#f9c982']]){
 ctx.lineWidth=w;ctx.strokeStyle=c;ctx.stroke()
 }
 }
 // Paving and narrow alleys between the market blocks.
 ctx.fillStyle='#d59160';ctx.fillRect(-275,46,80,78)
 for(let x=-274;x<-196;x+=4)for(let z=47;z<124;z+=4){
 ctx.fillStyle=(x+z)%8?'#ffd096':'#f2ba81';ctx.fillRect(x,z,3.91,3.91)
 }
}
export function coinShape(){
 const pieces=[]
 function add(g,tint){
 const part=g.index?g.toNonIndexed():g
 part.deleteAttribute('uv')
 const v=new Float32Array(part.attributes.position.count*3)
 const c=new T.Color(tint)
 for(let i=0;i<v.length;i+=3)c.toArray(v,i)
 part.setAttribute('color',new T.BufferAttribute(v,3));pieces.push(part)
 }
 add(new T.CylinderGeometry(.51,.51,.14,20).rotateX(PI/2),0xbdbdbd)
 for(const k of [-1,1]){
 add(new T.TorusGeometry(.466,.058,5,20).translate(0,0,k*.063),0xffffff)
 add(new T.OctahedronGeometry(.285).scale(.8,1.13,.22).translate(0,0,k*.083),0xffffff)
 }
 return mergeGeometries(pieces)
}

const teal=0x118e97,tile=0x14ccc1,bronze=0x924632,indigo=0x392a54,gilt=0xffba34,ivory=0xffe4af,ember=0xe84032,umber=0x713c39
export function buildRift({blocks:g,box,mesh,rock,group,height,platforms,coin,practice,abilities,flag,stations,rand}){
 let region=0
 const stone=(color,x,y,z,w,h,d)=>box(g,color,x,y,z,w,h,d)
 const cyl=(color,x,y,z,a,b,h,n=10)=>mesh(g,new T.CylinderGeometry(a,b,h,n),color,x,y,z)
 const gem=(color,x,y,z,r)=>mesh(g,new T.OctahedronGeometry(r),color,x,y,z)
 const hoop=(color,x,y,z,r,t)=>mesh(g,new T.TorusGeometry(r,t,6,48),color,x,y,z)
 function pad(x,z,y,size=7,style='rock',d=size,collect=true){
 const ground=height(x,z)
 y=max(y,ground+.32)
 const h=max(.6,y-ground+.9)
 const p={x,y,z,w:size,d,kind:style==='timber'||style==='span'?'bridge':style==='roof'?'house':style}
 platforms.push(p)
 if(style==='timber'||style==='span'){
 const wood=style==='timber'
 stone(wood?umber:bronze,x,y-.32,z,size,.56,d)
 for(let j=-1;j<=1;j++)stone(wood?0xc78049:ivory,x,y-.095,z+j*d/3,size+.044,.19,d/3-.06)
 for(const k of [-1,1]){
 stone(wood?gilt:teal,x+k*(size*.5-.24),y-.211,z,.44,.494,d+.048)
 for(const side of [-1,1]){
 if(size>24&&k===1)continue
 const u=x+k*(size*.5-.6),v=z+side*(d*.5-.6)
 const length=max(.46,y-height(u,v)+1)
 stone(wood?umber:0xba6846,u,y-length/2-.3,v,wood?.41:1,length,wood?.41:1)
 if(length>8){
 stone(wood?bronze:gilt,u,y-1.12,v,wood?.72:1.32,.33,wood?.72:1.32)
 }
 }
 }
 }else if(style==='rock'||style==='salt'){
 const salt=style==='salt'
 const r=min(size,d)*.59
 const pillar=cyl(salt?0x9473a1:0xa24b37,x,y-h/2-.28,z,r,r*1.21,h,8)
 pillar.scale.set(size/min(size,d),1,d/min(size,d))
 for(let j=1;j<h/3;j++)cyl(salt?0x56a1ba:0xd67648,x,y-j*3,z,r*(1.03+j*.63/h),r*(1.04+j*.63/h),.42,8)
 stone(salt?0x75e8e3:0xec9954,x,y-.29,z,size,.58,d)
 stone(salt?0xe6fbfb:0xffce82,x,y-.061,z,size-.3,.196,d-.3)
 }else{
 const roof=style==='roof'
 stone(roof?0xffd9a3:0xb46346,x,y-h/2-.18,z,size-.32,h,d-.32)
 stone(roof?teal:bronze,x,y-.47,z,size,.4,d)
 stone(roof?0xffe6b4:ivory,x,y-.14,z,size,.28,d)
 for(const k of [-1,1]){
 stone(roof?0xefa661:gilt,x+k*(size/2-.6),y-h/2-.3,z,.48,h,d-.21)
 if(roof&&h>4){
 stone(0x47304b,x,y-2.3,z+k*(d/2-.14),2.4,2.5,.16)
 stone(0xc06538,x,y-1,z+k*d/2,2.9,.28,.6)
 }
 }
 }
 if(collect)coin(region,x,y,z)
 return p
 }
 function power(p,kind){
 p.launch=kind==='jump'?'Climb · Super Jump':'Cross · Super Dash'
 abilities.place(kind,p.x,p.y,p.z,p)
 const color=kind==='jump'?0x41adff:0xb761ff
 for(let r of [1.55,1.94])hoop(color,p.x,p.y+.05,p.z,r,.075).rotation.x=PI/2
 }
 // Traverse over a lintel, or go through the opening between its piers.
 function solid(x,y,z,w,d,kind='house',bottom){
 const p={x,y,z,w,d,kind,bottom}
 platforms.push(p)
 return p
 }
 function arch(x,y,z,width,rot=0,color=teal){
 const u=cos(rot),v=sin(rot)
 for(const k of [-1,1]){
 solid(x+k*u*width/2,y+6.6,z-k*v*width/2,1.54,1.95)
 }
 const n=Math.abs(u*v)<.001?1:Math.ceil(width/1.15)
 for(let j=0;j<n;j++){
 const w=(width+2.8)/n,t=(j+.5-n/2)*w
 const top=solid(x+u*t,y+7.695,z-v*t,abs(u)*w+abs(v)*2.5,abs(v)*w+abs(u)*2.5,'bridge',y+6.56)
 top.arch=true
 }
 const a=group(g,x,y,z);a.rotation.y=rot
 const brick=(c,u,v,w,h,d)=>box(a,c,u,v,0,w,h,d)
 for(const k of [-1,1]){
 brick(bronze,k*width/2,3,1.45,6,1.8)
 brick(ivory,k*width/2,3,1.22,5.2,2)
 for(let j=0;j<3;j++)brick(color,k*(width/2-.42*j),5.2+.6*j,1.7,.67,2.16)
 brick(gilt,k*width/2,1.1,1.6,.41,2.14)
 }
 brick(color,0,7,width+2.3,.8,2.35)
 brick(gilt,0,7.55,width+2.8,.29,2.5)
 brick(gilt,0,6.38,.88,.88,2.5).rotation.z=.785
 }
 function sail(x,y,z,h,rot,c){
 const a=group(g,x,y,z);a.rotation.y=rot
 box(a,umber,0,h/2,0,.21,h,.21)
 for(let j=0;j<6;j++)box(a,j===2?ivory:c,1.55-j*.17,h*(.87-.095*j),.35*sin(j),3.1-j*.34,h*.102,.12)
 }
 function dome(x,y,z,r){
 for(let i=0;i<4;i++){
 const radius=r*Math.sqrt(1-((i+.5)/4)**2)
 solid(x,y+r*(i+1)/4,z,2*radius,2*radius).radius=radius
 }
 mesh(g,new T.SphereGeometry(r,12,6,0,PI*2,0,PI/2),teal,x,y,z)
 cyl(gilt,x,y+r+.5,z,.12,.27,1.5)
 gem(gilt,x,y+r+1.5,z,.49)
 }
 function line(name,points,style,fast=true){
 const road=points.map(([x,z,y,w=7,skin=style,d=w])=>pad(x,z,y,w,skin,d))
 if(fast)for(const p of road)p.fastLine=true
 if(name)practice(name,'Chain the marked landings in either direction',road)
 return road
 }
 function arrow(p,q,c=gilt){
 const a=group(g,p.x,p.y+.04,p.z)
 a.rotation.y=Math.atan2(p.x-q.x,p.z-q.z)
 for(const k of [-1,1])box(a,c,k*.54,0,-min(p.w,p.d)*.31,1.42,.055,.38).rotation.y=k*.6
 }
 // Damp stone steps that reach just below the surface let swimmers get
 // back onto the course without requiring a fresh launch from the rim.
 function jetty(x,z,end,steps=3){
 for(let j=0;j<steps;j++){
 const t=j/steps
 pad(lerp(x,end.x,t),lerp(z,end.z,t),lerp(5.29,end.y,t),5.2,'timber',5.2,false)
 }
 }
 // The caravan steps face the spire directly from the arrival court.
 const approach=line('Silk Road',[
 [-246,244,53.2,8],[-237,235,54.7],[-225,229,56],[-213,231,57.3],[-201,224,58.7],[-194,213,60],[-195,201,61.2],
 [-206,194,60],[-218,189,58.7],[-231,190,57.5],[-242,196,56.2],[-253,202,55],[-266,200,53.8],[-278,207,52.6,9]
 ],'span')
 for(let i=0;i<approach.length-1;i++)arrow(approach[i],approach[i+1],teal)
 for(const k of [-1,1]){
 const x=-249+k*7,z=247+k*7
 sail(x,52,z,10,-.78,k>0?ember:teal)
 for(let j=0;j<4;j++){
 const u=-293+j*12,v=285+4*sin(j*1.45)+k*9
 pad(u,v,55,9,'roof',8,false)
 if(j===0)dome(u,55,v,3.1)
 }
 }
 arch(-227,52,256,9,PI/2)
 arch(-258,52,221,10)
 // The bazaar. Roof courtyards, fabric awnings, clay chimney pots and minarets.
 region=1
 const town=[]
 for(let j=0;j<4;j++)for(let i=0;i<4;i++){
 const x=-235+(j%2?1.5-i:i-1.5)*17,z=111-j*17
 const h=38.4+1.7*sin((4*j+i)*.7)
 const p=pad(x,z,h,12,'roof',12)
 town.push(p)
 for(const k of [-1,1]){
 for(let n=-2;n<=2;n++)stone(n%2?ivory:[ember,teal,indigo][(j+i)%3],x+n*1.55,h-1.57,z+k*6.86,1.56,.14,2.1).rotation.x=k*.28
 stone(0xad543d,x+k*4.2,h+.4,z+4.5,1,.8,1)
 }
 if((j+i)%3===0)dome(x-3.4,h,z-3.35,1.83)
 }
 town.push(pad(-269,99,36.3,6,'timber'),pad(-269,89,35.2,6,'timber'))
 pad(-269,110,35.38,6,'timber',6,false)
 pad(-271,60,35.41,6,'timber',6,false)
 practice('Market Dash','Cut across the rooftops',town.slice(0,16))
 for(const p of town)p.fastLine=true
 for(const x of [-277,-193]){
 const y=height(x,85)
 solid(x,y+18.36,85,7.2,7.2).radius=3.6
 cyl(0xffd6a0,x,y+9,85,2.6,3.8,18)
 for(const h of [6,14,18])cyl(teal,x,y+h,85,3.6,3.8,.68)
 dome(x,y+18.4,85,2.65)
 }
 arch(-235,34,122,8)
 arch(-235,34,46,8)
 // Lily barges and an oasis loop over shallow and deep water.
 region=2
 const oasis=[]
 for(let i=0;i<16;i++){
 const a=i*PI/8,r=31+5*sin(3*a)
 oasis.push([-241+r*cos(a),-71+.78*r*sin(a),9.3+1.05*sin(a*3),6,i%3?'timber':'rock'])
 }
 const rafts=line('Palm Drift',oasis.slice(0,8),'timber')
 jetty(-196,-71,rafts[0],3)
 const lagoon=line('Lagoon Loop',oasis.slice(8),'timber')
 jetty(-288,-71,lagoon[0],3)
 for(const k of [-1,1])sail(-241+k*5,5,-71,10,k,teal)
 // Sunspire. Eroded terraces carry the low traverse, bridges on the
 // upper turn lead across fault lines to three vertical jump shrines.
 region=3
 // A broken processional stair joins the canyon trail to the first gate.
 for(let j=0;j<3;j++){
 const x=-86-j*6,z=83+j*3
 pad(x,z,34.64-j*1.25,6.1,j===1?'masonry':'rock',6,false)
 }
 const ledges=ascent.map(({x,z,y,jump,dash},i)=>{
 const hub=[0,11,27,44,55].includes(i)
 const size=hub?9:jump||dash||dashes.includes(i-1)?8:6.3+sin(i*1.6)*.9
 const p=pad(x,z,y,size,hub?'masonry':i%8<3?'rock':i%8===6?'timber':'span')
 p.summit=true
 if(jump||dash)power(p,jump?'jump':'dash')
 
 if(hub){
 const n=stations.length
 p.name=['Pilgrim’s Gate','West altar','Dawn terrace','Cloud gallery','Solar crown'][n]
 p.summit=n+1;stations.push(p)
 for(const k of [-1,1]){
 const u=x+cos(angleAt(i))*k*3.6,v=z+sin(angleAt(i))*k*3.6
 cyl(teal,u,y+1.94,v,.21,.32,4)
 gem(0x65ffcb,u,y+4.4,v,.79)
 }
 }
 if([7,22,39,52].includes(i))sail(x+2.32,y,z+2.32,6,i,ember)
 return p
 })
 for(const i of dashes)ledges[i].dashTo=ledges[i+1]
 function angleAt(i){return Math.atan2(ascent[i].z,ascent[i].x)}
 for(let i=0;i<55;i++)arrow(ledges[i],ledges[i+1],ascent[i].jump?0x31b7ff:ascent[i].dash?0xab48ff:teal)
 const crown=ascent[55].y+1.2
 pad(0,0,crown,17,'masonry',17,false)
 for(let i=0;i<8;i++){
 const a=i*PI/4+PI/8
 cyl(teal,7*cos(a),crown+1.8,7*sin(a),.34,.55,3.6)
 gem(gilt,7*cos(a),crown+4,7*sin(a),.52)
 }
 // Cantilever the launch over the east scarp, leaving the dash below it clear.
 const launch=pad(22,0,crown,27,'span',6,false)
 launch.sailRun='Sunwake'
 for(const x of [13,20,27,32]){
 for(const k of [-1,1])stone(ember,x,crown+.04,k*.57,.4,.06,1.62).rotation.y=-k*.69
 }
 // Weathered buttresses flank the recessed gullies of the spire.
 // Keep the airspace between consecutive landings free for the whole jump.
 for(let j=0;j<87;j++){
 const a=j*2.4,r=32+((j*23)%75),x=r*cos(a),z=r*sin(a)
 const w=3.2+(1+sin(j*17))*1.8
 if(ascent.some(p=>hypot(x-p.x,z-p.z)<w+9))continue
 const y=height(x,z)
 const cap=y+6+8*(1+cos(j*11))
 const foot=min(y,...[0,1,2,3,4,5].map(n=>height(x+w*cos(n*PI/3),z+w*sin(n*PI/3))))-4
 const b=cyl(j%2?0xad4e3c:0xb45a43,x,(cap+foot)/2,z,w*.77,w*1.16,cap-foot,7)
 b.rotation.y=a
 for(let k=0;k<3;k++){
 const width=w*(.87+k*.068)
 const layer=cyl([0xffae66,0xc97247,0x873d3b][k],x,cap-k*2,z,width,width+.3,k===1?.58:1.61,7)
 layer.rotation.y=a
 }
 platforms.push({x,y:cap+.805,z,w:w*1.42,d:w*1.42,kind:'rock'})
 }
 // Monumental solar astrolabe floating between the gilded pylons.
 for(const k of [-1,1]){
 const x=k*12,z=-5.7*k,y=height(x,z)
 cyl(bronze,x,(y+crown+12)/2,z,1.2,2.35,crown+12-y)
 solid(x,crown+12.55,z,3.6,3.6).radius=1.8
 cyl(gilt,x,crown+12.2,z,1.8,1.8,.7)
 gem(tile,x,crown+15,z,2.25)
 }
 for(let i=0;i<3;i++){
 const band=hoop(i===1?tile:gilt,0,crown+13,0,10-i*1.55,i?.39:.68)
 band.rotation.y=-.75+i*.85;band.rotation.x=i*.53
 }
 mesh(g,new T.IcosahedronGeometry(4.6,1),0xffb111,0,crown+13,0)
 for(let i=0;i<16;i++){
 const a=i*PI/8
 const blade=gem(gilt,8.5*cos(a),crown+13+11.6*sin(a),7.92*cos(a),1.28)
 blade.scale.y=i%2?1.5:2.8;blade.rotation.z=a-1.57
 }
 // Catch the mint walls at speed. A missed leap falls back onto sand.
 region=4
 const wind=[]
 for(let i=0;i<14;i++){
 const n=i<7?i:13-i,x=-277+13*n,z=i<7?-253:-224
 wind.push([x,z+(n%2)*3,49.25+n*.96,7,'span'])
 if(i%3===0){
 const h=14+n
 cyl(0xffcf83,x,48+h/2,z-9,1.5,3.1,h)
 const blades=group(g,x,48+h,z-6)
 for(let j=0;j<4;j++){
 const a=group(blades);a.rotation.z=i*.44+j*PI/2
 box(a,bronze,0,4,0,.22,8,.22);box(a,j%2?ivory:ember,.87,5,0,1.74,6,.2)
 }
 }
 }
 const mills=line(null,wind,'span')
 function wall(x,z,y,w,d){
 const p=pad(x,z,y,w,'masonry',d,false)
 for(const k of [-1,1])for(let i=-3;i<=3;i++){
 stone(0x35ffd5,x+(w>d?i*w/7:k*w/2),y-6.4,z+(w>d?k*d/2:i*d/7),w>d?w/7-.28:.15,.44,w>d?.15:d/7-.28)
 }
 return p
 }
 wall(-194,-238.5,63,2,26)
 mills[6].dashTo=mills[7];mills[7].dashTo=mills[6]
 power(mills[6],'dash');power(mills[7],'dash')
 practice('Sirocco','Dash the bend or run the mint wall',mills)
 // The two halves of the fractured mesa. A dash launches from either rim.
 region=5
 const crags=[]
 for(let i=0;i<16;i++){
 const a=i*PI/8
 crags.push([244+40*cos(a),74+26*sin(a),45+5.25*(1-cos(a)),8,'rock'])
 }
 const cliffs=line(null,crags,'rock',false)
 for(const i of [4,12])power(cliffs[i],'jump')
 // Keep the short outer steps clear. Dash across the split between the summits.
 const twin=[]
 for(const k of [-1,1]){
 const h=k===1?67:68
 const summit=pad(244+k*14.7,74,h,8.6,'rock',18,false)
 power(summit,'dash');twin.push(summit)
 arch(244+k*17.8,h,74,10,PI/2,indigo)
 }
 twin[0].dashTo=twin[1];twin[1].dashTo=twin[0]
 // Twin highland stair gardens with glazed stone water channels.
 region=6
 const gardens=[]
 for(let i=0;i<14;i++){
 const n=i<7?i:13-i
 gardens.push([205+12*n,-229+(i<7?1:-1)*(25-3*n),69+1.52*n,8,'masonry'])
 }
 // A garden altar projects over the valley between the twin channels.
 const altar=pad(285,-229,79.4,6,'masonry',7,false)
 for(const side of [-1,1]){
 cyl(teal,287,altar.y+1,-229+2.6*side,.35,.46,2)
 gem(gilt,287,altar.y+2.55,-229+2.6*side,.67)
 }
 const jade=line('Jade Ribbon',gardens,'masonry')
 const rear=jade.at(-1)
 const lip=pad(rear.x+1,rear.z-9,68.7,7,'rock',7,false)
 if(lip.y-height(lip.x,lip.z)>3){
 const launch=pad(lip.x-8,lip.z,height(lip.x-8,lip.z)+1.2,6,'masonry',6,false)
 power(launch,'jump')
 }
 for(const p of jade)stone(teal,p.x,p.y+.062,p.z,1.42,.036,6.5)
 for(const k of [-1,1])for(let i=0;i<4;i++){
 const x=224+i*13,z=-229+k*32
 const y=height(x,z)
 solid(x,y+10.08,z,4.2,4.2).radius=2.1
 cyl(ivory,x,y+5,z,1.2,1.65,10)
 cyl(gilt,x,y+9.8,z,2.1,2.1,.56)
 mesh(g,new T.ConeGeometry(2.7,3.5,5),teal,x,y+11.8,z)
 }
 // Starwatch. Four concentric temple terraces wrap a solid, climbable core.
 // Each balcony ends at a spring well, just below the next cornice.
 region=7
 const tx=83,tz=-246,levels=[96,128,160,194]
 for(const [tier,y] of levels.entries()){
 const r=26-tier*6,b=tier?levels[tier-1]:58,h=y-b
 const paint=tier%2?0xc87649:0xe39356
 platforms.push({x:tx,y,z:tz,w:2*r,d:2*r,kind:'house'})
 stone(paint,tx,b+h/2-.38,tz,2*r-.24,h-.76,2*r-.24)
 for(const [drop,thick,trim,c] of [[.36,.72,.45,ivory],[1.15,.95,.22,indigo],[1.81,.39,.32,gilt],[3.32,1.6,.07,teal],[5.2,.57,.24,ivory],[h-1,.85,.18,bronze]]){
 stone(c,tx,y-drop,tz,2*(r+trim),thick,2*(r+trim))
 }
 for(let k=0;k<4;k++){
 const side=group(g,tx,b,tz);side.rotation.y=k*PI/2
 const n=7-tier*2+(tier===3?1:0),w=2*r/n
 for(let j=0;j<n;j++){
 const u=-r+w*(j+.5)
 // Recessed arched windows, tiled insets and gold stars on all four faces.
 box(side,bronze,u,h*.5,r,w*.68,h*.54,.18)
 box(side,indigo,u,h*.5,r+.1,w*.55,h*.52,.17)
 mesh(side,new T.CircleGeometry(.275*w,12,0,PI),indigo,u,h*.76,r+.19)
 mesh(side,new T.TorusGeometry(.275*w,.22,5,12,PI),gilt,u,h*.76,r+.2)
 for(const s of [-1,1])box(side,ivory,u+s*w*.29,h*.5,r+.23,.37,h*.52,.52)
 box(side,j%2?teal:0x3669aa,u,h*.46,r+.205,w*.36,h*.42,.11)
 box(side,gilt,u,h*.53,r+.3,1.31,1.31,.21).rotation.z=PI/4
 box(side,gilt,u,h-3.25,r+.24,.95,.95,.18).rotation.z=PI/4
 }
 for(const s of [-1,1]){
 box(side,bronze,s*(r-.64),h*.48,r+.11,1.28,h*.91,.9)
 box(side,ivory,s*(r-.64),h*.48,r+.61,.75,h*.89,.23)
 }
 }
 }
 // Clockwise from the south court. Keep the fourteen original coin IDs.
 const walk=[
 [-26,32,65.3],[-13,32,66.7],[0,32,68],[13,32,69.5],[26,32,71],
 [26,20,98],[26,7,99.4],[26,-6,100.8],[26,-20,102.2],
 [14,-20,130],[0,-20,131.4],[-14,-20,132.8],
 [-14,-8,162],[-14,5,163.4],[-3,4,194.24]
 ]
 const galleries=walk.map(([u,v,y],i)=>{
 const x=tx+u,z=tz+v
 const boost=[4,8,11,13].includes(i)
 const size=boost?9:8
 // Tie the balconies to the walls. Leave the space below each one open.
 const p={x,y,z,w:size,d:size,kind:'bridge',gallery:i}
 platforms.push(p)
 if(i<14){
 const foot=i<5?height(x,z)-.7:i<9?95.5:i<12?127.5:159.5
 stone(indigo,x,y-.52,z,size,.83,size)
 stone(ivory,x,y-.14,z,size,.28,size)
 stone(gilt,x,y-.79,z,size+.1,.18,size+.1)
 const angle=i<5?0:i<9?PI/2:i<12?PI:-PI/2
 const blk=group(g,x,y,z);blk.rotation.y=angle
 box(blk,bronze,0,-.66,-3.2,size-.3,.9,6)
 for(const s of [-1,1])box(blk,bronze,s*2.85,(foot-y)/2-.46,2.71,.57,y-foot,.64)
 }else{
 stone(gilt,x,y-.16,z,size,.26,size)
 stone(ivory,x,y-.05,z,size-.39,.10,size-.39)
 }
 if(i)coin(region,x,y,z)
 if(boost)power(p,'jump')
 return p
 })
 for(let i=0;i<14;i++)arrow(galleries[i],galleries[i+1],galleries[i].launch?0x338cff:indigo)
 arch(57,64,-209,8,0,indigo)
 // A brass equatorial telescope, glass lens, sighting rings and fork mount.
 const ox=86,oz=-249
 solid(ox,197.265,oz,6,6).radius=3.02
 cyl(indigo,ox,195.4,oz,2.6,3.3,2.8,16)
 cyl(gilt,ox,197,oz,3.02,3.02,.53,16)
 for(const s of [-1,1])stone(teal,ox,199.8,oz+2.4*s,1.35,6.1,1.28)
 const telescope=group(g,ox,202,oz);telescope.rotation.z=-.96
 mesh(telescope,new T.CylinderGeometry(2.52,1.24,16,20),indigo,0,2,0)
 for(const j of [-5,-1,3,6,9.9]){
 const r=1.87+.082*j
 mesh(telescope,new T.CylinderGeometry(r,r,.56,20),gilt,0,j,0)
 }
 mesh(telescope,new T.SphereGeometry(2.36,20,10),0x56ebeb,0,10.21,0).scale.y=.23
 const runway={x:64,y:194,z:-248,w:22,d:6,kind:'bridge',sailRun:'Starlight'}
 platforms.push(runway)
 stone(indigo,64,193.4,-248,22,1.1,6)
 stone(ivory,64,193.87,-248,22,.26,6)
 for(const s of [-1,1]){
 stone(gilt,64,194,-248+s*2.83,22,.12,.34)
 for(let j=0;j<5;j++)stone(ember,71-4*j,194.06,-248+s*.66,.46,.07,1.86).rotation.y=s*.69
 stone(0x344e8e,66,187.2,-248+s*2.4,1.23,22,.77).rotation.z=-.82
 }
 // Sand Vault: a broken hypostyle hall, then a vault through the inner nave.
 region=8
 const tomb=[]
 for(let k of [-1,1])for(let i=0;i<8;i++){
 const x=-82+14*k,z=-236+k*(i-3.5)*10
 tomb.push([x,z,43+(k<0?i:7-i)*1.46,6,'masonry'])
 const u=x+k*11
 solid(u,58.325,z,3.8,3.8).radius=1.9
 solid(u,59.675,z,5,10,'bridge',58.325)
 cyl(ivory,u,50,z,1.48,1.85,16)
 for(const y of [43,55,58])cyl(y===55?teal:gilt,u,y,z,1.92,1.92,.65)
 stone(0xd58850,u,59,z,5,1.35,10)
 }
 const vault=line(null,tomb,'masonry',false)
 wall(-82,-274,61,23,2)
 for(const i of [7,8]){power(vault[i],'dash');vault[i].dashTo=vault[15-i]}
 for(let j=0;j<3;j++)arch(-82,42,-252+j*16,11,0,j===1?teal:indigo)
 // The corkscrew haul road descends through the open pit to the flooded mine.
 region=9
 const pit=[]
 for(let i=0;i<22;i++){
 const r=51-i*1.55,a=i*.368+.63
 const x=223-r*cos(a),z=235-r*sin(a)
 const p=pad(x,z,max(7,49-1.93*i),7.8,i%4?'timber':'rock')
 pit.push(p)
 if(i%4===1){
 const b=a-.12,u=223-(r+2)*cos(b),v=235-(r+2)*sin(b)
 stone(umber,u,p.y+2.1,v,.27,4.3,.27)
 gem(gilt,u,p.y+4.3,v,.52)
 }
 if(i)arrow(pit[i-1],p,ivory)
 }
 for(const i of [10,17,21])power(pit[i],'jump')
 jetty(223,235,pit[21],3)
 for(let j=0;j<3;j++){
 const x=223+54*cos(j*2),z=235+54*sin(j*2)
 const crane=group(g,x,height(x,z),z);crane.rotation.y=-j*2
 for(const k of [-1,1])box(crane,umber,k*1.35,8,0,.5,16,.5)
 for(let i=0;i<8;i++)box(crane,bronze,0,i*2+1,0,.21,3.45,.27).rotation.z=(i%2?1:-1)*.94
 box(crane,gilt,-6,16,0,23,.85,1.65)
 box(crane,indigo,-16,9,0,.11,14,.11)
 box(crane,umber,-16,2,0,3,2,2.6)
 }
 // Broken floodgates, a slalom between chains and gate wheels.
 region=10
 const locks=[]
 for(let i=0;i<16;i++){
 const a=i*PI/8
 locks.push([-82+39*cos(a),229+27*sin(a),10.3+1.55*cos(a*3),8,i%3?'timber':'span'])
 }
 const lockRun=line('Lockstep',locks.slice(1,15),'timber')
 jetty(-125,215,lockRun[7],3)
 jetty(-51,257,lockRun[0],3)
 for(const [x,z,y] of [locks[0],locks[15]])pad(x,z,y,8,'timber')
 pad(-74,202,9.8,7,'timber',6,false)
 for(const k of [-1,1]){
 const x=-82+k*11
 solid(x,17,229,3,4)
 stone(umber,x,8,229,3,18,4)
 hoop(bronze,x,14,231.3,4,.56)
 for(let j=0;j<4;j++)stone(umber,x,14,231.3,.33,8,.35).rotation.z=j*PI/4
 }
 solid(-82,16.625,229,25,4,'bridge',15.375)
 stone(teal,-82,16,229,25,1.25,4)
 // Iridescent salt chimneys, with a cut through the crystal garden.
 region=11
 const crystals=[]
 for(let i=0;i<14;i++){
 const a=i*PI/7
 const gap=[3,4,10,11].includes(i)
 const x=gap?11*Math.sign(cos(a)):32*cos(a)
 const z=gap?9.8*Math.sign(sin(a*2)):16*sin(a*2)
 crystals.push([76+x,246+z,37.1+4.5*(1-cos(a)),gap?6.4:7.5,'salt'])
 }
 const thread=line('Glass Thread',crystals,'salt')
 // The crossing of the figure eight is broken. Dash across either way.
 for(const j of [3,4,10,11]){power(thread[j],'dash');thread[j].dashTo=thread[j<7?7-j:21-j]}
 for(let i=0;i<95;i++){
 const x=76+rand()*94-47,z=246+rand()*92-46
 if(crystals.some(([u,v])=>hypot(x-u,z-v)<9)||abs(x-76)<9&&abs(z-246)<19)continue
 for(let j=0;j<3;j++){
 const h=2+rand()*10
 const crystal=gem([0x40d7e5,0x975bcb,0xf0b8e6][j],x+j,height(x,z)+h*.34,z,h*.63)
 crystal.scale.x=crystal.scale.z=.18;crystal.rotation.z=(j-1)*.33
 }
 }
 // Sailport: hop along hulls and loading jetties across the lagoon.
 region=12
 const harbor=[]
 for(let i=0;i<16;i++){
 const n=i<8?i:15-i
 const x=196+n*12,z=-76+(i<8?1:-1)*(12+7*sin(n*.81))
 harbor.push([x,z,9+1.66*sin(n*1.25),8,'timber',7])
 if(i%3===1){
 sail(x+2.9,harbor[i][2],z,12,i*.45,i%2?ember:teal)
 for(const k of [-1,1])stone(bronze,x,harbor[i][2]-.83,z+3.5*k,9,1.8,.54)
 }
 }
 // A moored ferry in the centre of the harbour, reachable from the piers.
 const ferry=pad(238,-76,8.2,8,'timber',11,false)
 sail(241,ferry.y,-74,12,0,teal)
 for(const side of [-1,1])stone(ember,238+3.8*side,ferry.y,-76,.35,.56,11)
 const port=line('Corsair',harbor.slice(0,8),'timber')
 jetty(195,-47,port[0],3)
 const starboard=line('Port Return',harbor.slice(8),'timber')
 jetty(281,-101,starboard[0],3)
 for(const k of [-1,1])for(let j=-2;j<=2;j++){
 const x=238+j*12,z=-76+k*36
 pad(x,z,14,9,'roof',9,false);dome(x,14,z,3)
 }
 // Descend through the well, then leap from the lowest shelf.
 region=13
 for(let i=0;i<12;i++){
 const a=i*.49,r=28-i*1.5
 const p=pad(-137+r*cos(a),90+r*sin(a),24-i*1.39,6.5,'span')
 if(i===11){power(p,'jump');jetty(-137,90,p,2)}
 }
 for(let j=0;j<5;j++)arch(-137+27*cos(j*1.257),23,90+27*sin(j*1.257),7,-j*1.257-PI/2,indigo)
 // Six shortcuts that span ravines between districts.
 region=14
 const crossings=[
 ['Rift Runner',-157,12,1,0],['Sunken Way',-13,-165,0,1],
 ['West Weir',-153,-190,1,0],['Ribbon Pass',155,7,1,0],
 ['The Narrows',19,172,0,1],['East Weir',163,-225,1,0]
 ]
 for(const [name,x,z,ux,uz] of crossings){
 const pts=[]
 for(let i=-3;i<=3;i++){
 const v=sin(i*1.13)*5
 const u=x+i*14*ux+v*uz,w=z+i*14*uz+v*ux
 pts.push([u,w,height(u,w)])
 }
 // Grade from both banks, allowing for the occasional high bank in the middle.
 const ys=pts.map(([, ,y],i)=>max(y+1.2,lerp(pts[0][2],pts[6][2],i/6)+1.4+3*sin(i*PI/6)))
 const path=line(name,pts.map(([x,z],i)=>[x,z,max(...ys.map((v,j)=>v-abs(i-j)*1.5)),8.8,'span']),'span')
  for(const side of [-1,1]){
 const p=path[side===1?6:0]
 const rise=p.y-height(p.x,p.z)
 if(rise<2.7)continue
 const x=p.x+ux*side*8,z=p.z+uz*side*8,h=height(x,z)
 const step=pad(x,z,max(5.38,h+1.1),6,'timber',6,false)
 if(p.y-step.y>2.6)power(step,'jump')
 }
 }
 // Bridges only on the narrow cuts. Wide pools are for swimming or flight.
 for(const path of paths){
 let start=null
 for(const p of path){
 if(height(p.x,p.z)<5.8){start??=p;continue}
 if(!start)continue
 const len=hypot(start.x-p.x,start.z-p.z)
 if(len>4&&len<29){
 const x=(start.x+p.x)/2,z=(start.z+p.z)/2
 if(!platforms.some(q=>hypot(q.x-x,q.z-z)<14)){
 const n=Math.ceil(len/4)
 for(let j=0;j<=n;j++)pad(lerp(start.x,p.x,j/n),lerp(start.z,p.z,j/n),6.35,5,'timber',5,false)
 }
 }
 start=null
 }
 }
 // Mesa silhouettes on the horizon and warm sandstone stacks on the outskirts.
 for(let i=0;i<96;i++){
 const a=i*2.4,r=490+rand()*105,x=r*cos(a),z=r*sin(a)
 const h=55+rand()*140,b=25+rand()*52
 cyl(0x9c5061,x,(h-40)/2,z,b*.62,b,h+40,7)
 cyl(0xdf7952,x,h-6,z,b*.68,b*.71,12,7)
 }
 for(let i=0;i<205;i++){
 const x=rand()*636-318,z=rand()*636-318,y=height(x,z)
 if(y<18||hypot(x,z)<120||byPath(x,z)||platforms.some(p=>hypot(x-p.x,z-p.z)<17)||riftSites.slice(0,14).some(([,u,v,,rad])=>hypot(x-u,z-v)<rad+6))continue
 const h=5+rand()*26,w=3+rand()*6
 pad(x,z,y+h,w,'rock',w,false)
 }
}

// Normalised models are instanced and dithered using the playground tree shader.
export function riftPlant(t,g,{mesh,rock,box}){
 if(t===0||t===1){
 const h=t?.68:.77
 for(let i=0;i<5;i++)mesh(g,new T.CylinderGeometry(.024,.039,h/5+.012,7),i%2?0x9b5032:0xb66937,.07*(i/4)**2,h*(i+.5)/5,0)
 for(let j=0;j<11;j++){
 const a=j*2.4
 const leaf=rock(g,[0x117763,0x25ab72,0x7fc337,0x438e4d][j%4],.07+.15*cos(a),h+.057*sin(j*4),.15*sin(a),.25,.04,.082)
 leaf.rotation.order='YXZ';leaf.rotation.y=-a;leaf.rotation.z=.58*sin(j*4)
 }
 for(const k of [-1,1])rock(g,0xde6720,.07+k*.05,h-.06,.03,.048,.062,.048)
 }else if(t===2){
 mesh(g,new T.CylinderGeometry(.08,.11,.8,7),0x238166,0,.4,0)
 for(const k of [-1,1]){
 box(g,0x388d58,k*.13,.34+k*.08,0,.28,.12,.13)
 mesh(g,new T.CylinderGeometry(.066,.08,.3,6),0x42a56d,k*.23,.48+k*.08,0)
 }
 rock(g,0xff3e60,0,.84,0,.083,.08,.081)
 }else if(t===3){
 mesh(g,new T.CylinderGeometry(.05,.13,.69,6),umber,0,.32,0)
 for(const k of [-1,0,1])rock(g,k?0x568e44:0x92bc37,k*.27,.72-abs(k)*.16,.09*k,.46,.24,.41)
 }else if(t===6||t===7){
 for(let j=0;j<6;j++){
 const a=j*2.4
 const v=mesh(g,new T.ConeGeometry(.142,.75,4),j%2?(t===6?0x259e88:0xef7136):0x7ca04c,.2*cos(a),.29,.2*sin(a))
 v.rotation.order='YXZ';v.rotation.y=-a;v.rotation.z=-.6
 }
 }else if(t===8)rock(g,0xb56343,0,.19,0,.71,.47,.63)
 else for(let j=0;j<3;j++){
 const m=mesh(g,new T.OctahedronGeometry(.48),j%2?0x4ce3e6:0x9868c4,(j-1)*.22,.34,0)
 m.scale.x=m.scale.z=.31;m.rotation.z=(1-j)*.37
 }
}

// Open-air time trial, east from the observatory. The last hoop leaves
// room to open a chute over the harbour. A missed hoop never forces a reset.
export function riftFlights(scene){
 const trials=[
 flightTrial(scene,'Sunwake',[32,179,0],[[90,161,0],[154,142,13],[218,122,29],[270,102,-4],[257,81,-68]]),
 flightTrial(scene,'Starlight',[54,194,-248],[[-12,171,-248],[-78,151,-267],[-145,131,-265],[-210,110,-241],[-253,90,-189],[-262,71,-127],[-241,53,-70]])
 ]
 return {
 reset(){for(const trial of trials)trial.reset()},
 get target(){return trials.find(t=>t.target)?.target},
 get label(){return trials.find(t=>t.label)?.label},
 step(...args){for(const trial of trials)trial.step(...args)}
 }
}
export function flightTrial(scene,name,launch,course,prefix='skybound-rift-run-'){
 const hoops=new T.Group()
 scene.add(hoops)
 const metal=new T.MeshStandardMaterial({color:0x663a46,flatShading:true})
 const light=new T.MeshBasicMaterial({color:0xffa338})
 const mint=new T.MeshBasicMaterial({color:0x44ffde})
 const rim=new T.TorusGeometry(13.73,.54,6,48),inner=new T.TorusGeometry(13,.36,6,48)
 const gates=course.map(([x,y,z],i)=>{
 const gate=new T.Group(),ring=new T.Mesh(inner,i===course.length-1?mint:light)
 gate.add(new T.Mesh(rim,metal),ring)
 gate.position.set(x,y,z)
 const [u,,v]=course[i-1]||launch
 gate.rotation.y=Math.atan2(x-u,z-v)
 hoops.add(gate)
 return gate
 })
 const key=prefix+name
 let next=0,time=0
 function reset(){
 hoops.visible=false;next=0;time=0
 for(const g of gates)g.visible=true
 }
 reset()
 return {
 reset,
 get target(){return next?gates[next].position:null},
 get label(){return next?name+'   '+next+' / '+gates.length+'    '+time.toFixed(1)+'s':''},
 step(dt,pos,flying,notify){
 if(!flying&&next)reset()
 hoops.visible=!!next||pos.y>launch[1]-58&&Math.hypot(pos.x-launch[0],pos.z-launch[2])<109
 if(!flying||!hoops.visible)return
 const goal=gates[next],d=pos.distanceTo(goal.position)
 if(next&&(pos.y<goal.position.y-20||d>115)){reset();return}
 if(next)time+=dt
 if(d>16)return
 goal.visible=false;next++
 if(next!==gates.length)return
 let best=time
 try{best=min(Number(localStorage.getItem(key))||Infinity,best);localStorage.setItem(key,best)}catch{}
 notify(name+' · '+time.toFixed(2)+'s · Best '+best.toFixed(2)+'s')
 reset()
 }
 }
}
