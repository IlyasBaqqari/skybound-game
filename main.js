import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import './style.css'

const $=id=>document.getElementById(id)
const scene=new T.Scene(), camera=new T.PerspectiveCamera(56,1,.05,940)
const renderer=new T.WebGLRenderer({antialias:true})
document.body.append(renderer.domElement)
function resize(){
 camera.aspect=innerWidth/innerHeight
 camera.fov=camera.aspect<1?72:56
 camera.updateProjectionMatrix()
 renderer.setPixelRatio(Math.min(devicePixelRatio,1.6))
 renderer.setSize(innerWidth,innerHeight)
}
window.onresize=resize;resize()
scene.fog=new T.FogExp2(0xbceafa,.0034)
const sky=new T.Mesh(new T.SphereGeometry(820,32,24),new T.ShaderMaterial({
 side:T.BackSide,vertexShader:'varying float h; void main(){h=position.y/820.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`varying float h;void main(){gl_FragColor=vec4(mix(vec3(.72,.94,1.),vec3(.022,.34,.89),smoothstep(-.18,.25,h)),1.);
 #include <colorspace_fragment>
 }`}))
scene.add(sky,new T.HemisphereLight(0xfffaff,0xb7d6ff,1.85))
const sun=new T.DirectionalLight(0xfff3d9,2.1)
sun.position.set(-32,55,18);scene.add(sun,sun.target)
renderer.shadowMap.enabled=true
renderer.shadowMap.type=T.PCFShadowMap
renderer.shadowMap.autoUpdate=false
sun.castShadow=true
Object.assign(sun.shadow.camera,{left:-80,right:80,top:80,bottom:-80,far:180})
sun.shadow.mapSize.set(2048,2048)
sun.shadow.normalBias=.038
sun.shadow.bias=-.00035
let seed=11
const rand=()=> (seed=seed*16807%2147483647)/2147483647
const orange=0xff570d, navy=0x172942, white=0xf6f7fc, mint=0x28ffd2
const materials=new Map()
function mesh(parent,geo,c,x,y,z){
 if(!materials.has(c))materials.set(c,new T.MeshStandardMaterial({color:c,flatShading:true}))
 const obj=new T.Mesh(geo,materials.get(c));obj.position.set(x,y,z);parent.add(obj);return obj
}
function group(parent,x=0,y=0,z=0){const g=new T.Group();parent.add(g);g.position.set(x,y,z);return g}
function box(g,c,x,y,z,w,h,d,r=0){
 return mesh(g,r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),c,x,y,z)
}
function rock(g,c,x,y,z,w,h,d,n=0){
 const o=mesh(g,new T.DodecahedronGeometry(1,n),c,x,y,z);o.scale.set(w,h,d);return o
}
function batch(g){
 g.updateWorldMatrix(true,true)
 const inv=g.matrixWorld.clone().invert(), parts=[]
 g.traverse(o=>{
 if(!o.isMesh)return
 const geom=o.geometry.index?o.geometry.toNonIndexed():o.geometry
 geom.applyMatrix4(new T.Matrix4().multiplyMatrices(inv,o.matrixWorld))
 geom.deleteAttribute('uv')
 const colors=new Float32Array(geom.attributes.position.count*3)
 for(let i=0;i<colors.length;i+=3)o.material.color.toArray(colors,i)
 geom.setAttribute('color',new T.BufferAttribute(colors,3));parts.push(geom)
 })
 g.clear()
 g.add(new T.Mesh(mergeGeometries(parts),new T.MeshStandardMaterial({vertexColors:true,flatShading:true})))
}
const scenery=group(scene)
for(let i=0;i<85;i++){
 let a=rand()*6.28,r=550+rand()*90,x=Math.sin(a)*r,z=Math.cos(a)*r-30,h=85+rand()*110
 if(Math.abs(x)<26&&z < 32)continue
 mesh(scenery,new T.ConeGeometry(68+rand()*35,h,7),0x48759d,x,-52+h/2,z)
 if(h>145)mesh(scenery,new T.ConeGeometry(16,h*.18,7),white,x,-52+h*.91+.2,z)
}
for(let i=0;i<108;i++){
 const a=rand()*6.28,r=130+rand()*360,x=Math.sin(a)*r,z=Math.cos(a)*r-32,y=115+rand()*24
 if(Math.hypot(x+38,z+246)<105||x>-60&&x<195&&z<-40&&z>-260)continue
 for(let j=-2;j<=2;j++)rock(scenery,0xffffff,x+j*15,y,z+rand()*8,20,9+rand()*12-Math.abs(j)*3,20)
}
function balloon(x,y,z,s,c){
 const g=group(scenery,x,y,z);g.scale.setScalar(s)
 for(let i=0;i<12;i++){
 const points=[[.46,-2.2],[.65,-1.66],[1.52,-.46],[1.72,.4],[1.54,1.19],[.98,1.78],[0,2]].map(p=>new T.Vector2(...p))
 mesh(g,new T.LatheGeometry(points,2,i*Math.PI/6,Math.PI/6),i%2?0xfff7d7:c,0,0,0)
 }
 for(let k of [-1,1])box(g,navy,k*.36,-2.6,0,.05,1,.05)
 box(g,0xb8672e,0,-3.2,0,.87,.65,.87)
}
balloon(-25,14,-52,1.6,orange);balloon(23,15,-65,2,0xff4e42);balloon(12,12,46,1.5,orange)
balloon(-190,87,-172,4,orange);balloon(132,69,-123,4,0xf53b42);balloon(172,90,184,5,orange)
batch(scenery)
const runner=group(scene),body=group(runner),limbs=[]
box(body,orange,0,1,0,.63,.77,.44,.14)
box(body,navy,0,.68,0,.58,.22,.42,.065)
box(body,0xff5805,0,1.6,0,.71,.68,.67,.21)
box(body,0x182336,0,1.58,-.235,.59,.43,.28,.12)
box(body,0xff7217,0,1.35,.1,.76,.29,.62,.14)
box(body,navy,0,1.69,0,.79,.58,.22,.1)
box(body,navy,0,1,.29,.5,.55,.22,.085)
box(body,0x36435b,0,.95,.416,.39,.26,.064,.032)
box(body,white,0,1.13,.41,.19,.052,.03)
for(const k of [-1,1]){
 box(body,navy,k*.37,1.59,0,.15,.32,.32,.07)
 box(body,0xff8b2f,k*.45,1.59,0,.03,.18,.18,.01)
 box(body,mint,k*.13,1.6,-.38,.065,.095,.02)
 const leg=group(body,k*.165,.7,0),arm=group(body,k*.415,1.24,0)
 limbs.push({leg,arm,k})
 box(leg,navy,0,-.29,0,.255,.59,.3,.06)
 box(leg,white,0,-.595,-.05,.29,.21,.46,.06)
 box(leg,orange,0,-.56,.135,.29,.085,.12,.025)
 box(arm,orange,0,-.21,0,.24,.55,.34,.095)
 box(arm,white,0,-.39,0,.242,.085,.34,.025)
 box(arm,navy,0,-.54,0,.22,.24,.29,.06)
}
const shadow=new T.Mesh(new T.CircleGeometry(1,32),new T.MeshBasicMaterial({color:0x132946,transparent:true,opacity:.32}))
shadow.rotation.x=-Math.PI/2;scene.add(shadow)
const shadowCenter=new T.Vector3()
const world=group(scene),blocks=group(world),rings=[],platforms=[]
const ringGeometry=new T.TorusGeometry(.45,.097,8,32)
const gold=new T.MeshStandardMaterial({color:0xffbb00,emissive:0xff9000,emissiveIntensity:.42,metalness:.22,roughness:.32})
const grass=0x91c650,wood=0x99542c,plank=0xd58944,stone=0x9c9991,cream=0xffedca
function tree(g,x,z,h){
 const t=group(g,x,0,z)
 box(t,0x624025,0,h*.28,0,h*.103,h*.56,h*.103)
 if(rand()<.5){
 for(let i=0;i<3;i++)mesh(t,new T.ConeGeometry(h*(.31-i*.06),h*.51,8),[0x186043,0x208451,0x43a452][i],0,h*(.4+i*.19),0)
 }else{
 rock(t,0x519e36,0,h*.7,0,h*.35,h*.34,h*.34)
 rock(t,0x80b938,h*.18,h*.78,0,h*.23,h*.24,h*.23)
 rock(t,0x388437,-h*.2,h*.64,0,h*.25,h*.24,h*.22)
 }
}
// Heights use the same diagonal split as the rendered grid.
const regions=[
 ['Basecamp',0,0,0,54],['Sunset Town',164,-80,20,48],['Pine Ridge',-148,-98,38,40],
 ['High Peak',-38,-246,106,44],['Windmill Hill',208,161,35,40],['Red Canyon',-216,135,24,51],
 ['South Fields',0,245,10,34],['East Spires',246,-242,54,32],['West Ruins',-255,-242,46,32]
]
const trails=[[0,1],[0,2],[0,4],[0,5],[0,6],[2,3],[1,7],[3,7],[2,8],[6,5],[4,6],[3,8],[1,4],[5,2],[0,3]]
const heights=new Float32Array(201*201)
const fieldFloor={kind:'field',y:0}
const route=[]
let terrain
function height(x,z){
 if(mode)return 0
 const u=x/4+100,v=z/4+100,i=Math.floor(u),j=Math.floor(v)
 const a=u-i,b=v-j,k=i+201*j
 return a+b<=1?heights[k]*(1-a-b)+heights[k+1]*a+heights[k+201]*b:
 heights[k+202]*(a+b-1)+heights[k+1]*(1-b)+heights[k+201]*(1-a)
}
function landscape(){
 if(terrain){scene.remove(terrain);terrain.geometry.dispose();terrain.material.dispose()}
 const geo=new T.PlaneGeometry(800,800,200,200).rotateX(-Math.PI/2)
 const coords=geo.attributes.position,colors=[]
 for(let i=0;i<coords.count;i++){
 const x=coords.getX(i),z=coords.getZ(i)
 let y=5+4*Math.sin(x*.046)*Math.cos(z*.032)+3*Math.cos(z*.075+x*.02)
 for(const [,cx,cz,h,r] of regions){
 const d=Math.hypot(cx-x,cz-z)
 const w=1-T.MathUtils.smoothstep(d,r,r+90)
 y=T.MathUtils.lerp(y,h,w)
 }
 for(const [,cx,cz,h,r] of regions)if(Math.hypot(cx-x,cz-z)<r)y=h
 y=mode?0:y
 heights[i]=y;coords.setY(i,y)
 const c=new T.Color(0x92c957).lerp(new T.Color(0x479b68),Math.min(1,y/48))
 if(y>50)c.lerp(new T.Color(0xe1eff6),(y-50)/56)
 if(!mode&&Math.hypot(x+128,z+115)<90)c.lerp(new T.Color(0x277542),.46)
 if(Math.hypot(x+216,z-135)<65)c.set(0xe3ae70)
 if(mode===2)c.set(0xc0ab59)
 if(mode===3)c.set(0xc3d8d7)
 c.multiplyScalar(.94+rand()*.1).toArray(colors,i*3)
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 geo.computeVertexNormals()
 terrain=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,flatShading:true}))
 terrain.receiveShadow=true;scene.add(terrain)
}
// Paint paths directly onto the terrain so they conform to every slope.
const roadCanvas=document.createElement('canvas')
roadCanvas.width=roadCanvas.height=3072
const paving=new T.CanvasTexture(roadCanvas)
paving.colorSpace=T.SRGBColorSpace
function trailPoint(a,b,t){
 const [,x,z]=regions[a], [,u,v]=regions[b],length=Math.hypot(u-x,v-z)
 const wave=(a===3||b===3)?Math.sin(t*5*Math.PI)*Math.sin(t*Math.PI)*19:0
 return [x+(u-x)*t+(v-z)/length*wave,z+(v-z)*t-(u-x)/length*wave]
}
function roads(){
 const c=roadCanvas.getContext('2d')
 c.setTransform(3.84,0,0,3.84,1536,1536);c.clearRect(-400,-400,800,800)
 c.lineCap='round'
 function line(x,z,u,v,width,color){
 c.beginPath();c.moveTo(x,z);c.lineTo(u,v);c.lineWidth=width;c.strokeStyle=color;c.stroke()
 }
 if(!mode){
 for(const [a,b] of trails){
 const [,x,z]=regions[a], [,u,v]=regions[b]
 const wide=a===1||b===1
 if(b===3||a===3){
 c.beginPath()
 for(let i=0;i<=80;i++){
 const [px,pz]=trailPoint(a,b,i/80)
 c.lineTo(px,pz)
 }
 c.strokeStyle='#cbac83';c.lineWidth=5;c.stroke();continue
 }
 line(x,z,u,v,wide?8:4.8,'#bba278')
 line(x,z,u,v,wide?6:3.65,wide?'#89888b':'#e8c993')
 if(wide){c.setLineDash([3,4]);line(x,z,u,v,.24,'#fff3b1');c.setLineDash([])}
 }
 line(-74,-222,-70,-270,4.4,'#d69e61')
 line(-70,-270,-62,-270,4.4,'#d69e61')
 line(-38,-211,-74,-222,4.4,'#d69e61')
 line(-42,8,38,8,4,'#e8c993');line(0,-42,0,28,5,'#e8c993')
 for(const id of [4,6]){
 const [,x,z]=regions[id]
 c.fillStyle='#ccae76';c.fillRect(x-25,z-16,50,32)
 }
 townGrid(c,164,-80)
 }else{
 for(let i=0;i<route.length;i++){
 const p=route[i],q=route[i-1]||start
 line(p.x,p.z,q.x,q.z,11,'#dfc294')
 }
 const middle=townCenter
 c.save();c.translate(middle.x,middle.z);c.scale(.65,.65)
 c.translate(10,0);townGrid(c,0,0);c.restore()
 }
 paving.needsUpdate=true
}
function townGrid(c,x,z){
 c.fillStyle='#bcb7a9';c.fillRect(x-32,z-32,64,64)
 c.fillStyle='#dad4bf'
 for(let i=-31;i<=31;i+=2)for(let j=-31;j<=31;j+=2)c.fillRect(x+i-1,z+j-1,1.92,1.92)
 for(const offset of [-30,-10,10,30]){
 c.fillStyle='#606975'
 c.fillRect(x+offset-3,z-33,6,66);c.fillRect(x-33,z+offset-3,66,6)
 }
 c.fillStyle='#fff5ce'
 for(const offset of [-30,-10,10,30])for(let i=-26;i<=26;i+=4){
 if(Math.abs(i)%20===10)continue
 c.fillRect(x+offset-.11,z+i,.22,1.85);c.fillRect(x+i,z+offset-.11,1.85,.22)
 }
 for(const i of [-10,10])for(const j of [-10,10])for(let k=-2;k<=2;k++){
 c.fillRect(x+i+k-.25,z+j+3.4,.5,1.5)
 c.fillRect(x+i-5,z+j+k-.25,1.5,.5)
 }
}
function field(){
 landscape()
 terrain.material.onBeforeCompile=shader=>{
 shader.uniforms.paths={value:paving}
 shader.vertexShader='varying vec2 trailUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n trailUV=uv;')
 shader.fragmentShader='uniform sampler2D paths; varying vec2 trailUV;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n vec4 track=texture2D(paths,trailUV); diffuseColor.rgb=mix(diffuseColor.rgb,track.rgb,track.a);')
 }
}
const grove=group(scene)
function vegetation(){
 for(const m of grove.children){m.dispose();m.geometry.dispose();m.material.dispose()}
 grove.clear()
 const solids=platforms.slice()
 const near=(x,z,r)=>solids.some(p=>Math.abs(p.x-x)<p.w/2+r&&Math.abs(p.z-z)<p.d/2+r)
 function onRoad(x,z){
 if(mode)return route.some(p=>Math.hypot(p.x-x,p.z-z)<9)
 return trails.some(([a,b])=>{
 const [,u,v]=regions[a], [,tx,tz]=regions[b],dx=tx-u,dz=tz-v
 const t=T.MathUtils.clamp(((x-u)*dx+(z-v)*dz)/(dx*dx+dz*dz),0,1)
 const [px,pz]=trailPoint(a,b,t);return Math.hypot(x-px,z-pz)<(a===1||b===1?5:3.5)
 })
 }
 const species=Array.from({length:10},()=>[])
 function plant(x,z,h,type){
 const y=height(x,z)
 species[type].push([x,y-h*.05,z,h])
 if(type<6)platforms.push({x,z,y:y+h*.63,w:h*.084,d:h*.084,kind:'tree'})
 }
 if(!mode)for(const [x,z,h,t] of [[-9,-7,8,2],[11,-10,8,0],[-15,-18,8,4],[15,-22,7,3],[-14,6,7,0],[16,4,7,2],[-29,-34,8,5]])plant(x,z,h,t)
 for(let i=0;i<(mode?2000:6500);i++){
 const x=(rand()-.5)*(mode?305:646),z=(rand()-.5)*(mode?285:646)
 const forest=!mode&&Math.hypot((x+128)*1.12,z+116)<94
 const desert=!mode&&Math.hypot(x+216,z-135)<72
 const pine=forest||z< -168||mode===3
 const tree=i%4===0||forest&&i%3===0
 if(!mode&&(Math.abs(x-164)<36&&Math.abs(z+80)<36||Math.abs(x+38)<34&&Math.abs(z+246)<36))continue
 if(mode&&Math.max(Math.abs(x-route[12].x),Math.abs(z-route[12].z))<34)continue
 if(near(x,z,tree?3:.42)||onRoad(x,z))continue
 if(tree){
 if(!mode&&!forest&&(Math.sin(x*.057)+Math.cos(z*.05)<-.48||Math.hypot(x,z)<36))continue
 if(desert){plant(x,z,1+rand()*2,9);continue}
 plant(x,z,(pine?8:5)+rand()*(forest?11:7),pine?Math.floor(rand()*2):mode===2?3+Math.floor(rand()*2):2+Math.floor(rand()*4))
 }else plant(x,z,desert?1+rand():.45+rand()*.9,desert?9:6+Math.floor(rand()*3))
 }
 // Concentrate tall pines on both sides of the mountain approach.
 if(!mode)for(let i=0;i<580;i++){
 const t=rand(),side=(rand()-.5)*100,x=-148+110*t+side,z=-98-148*t+side*.7
 if(t>.79||near(x,z,3)||onRoad(x,z))continue
 plant(x,z,7+rand()*13,i%2)
 }
 for(let t=0;t<10;t++){
 const g=new T.Group()
 if(t<6){
 box(g,t===4?0xffefd6:0x654534,0,.29,0,.078,.66,.078)
 if(t<2){
 for(let j=0;j<4;j++)mesh(g,new T.ConeGeometry((.27-j*.04)*(t?.73:1),.39,7),[0x175143,0x1d7654,0x2d975e,0x62b753][j],0,.42+j*.15,0)
 }else{
 const palette=[[0x468f30,0x79bf46],[0xd96629,0xfba637],[0x9ab839,0xcce654],[0x228450,0x44ac68]][t-2]
 rock(g,palette[0],0,.68,0,.36,.31,.35)
 rock(g,palette[1],.08,.83,.04,.25,.24,.27)
 rock(g,palette[1],-.22,.69,-.11,.23,.19,.2)
 }
 }else if(t===9){
 for(let j=-1;j<2;j++)mesh(g,new T.CylinderGeometry(.11,.14,.7-Math.abs(j)*.26,6),0x397d51,j*.17,.36,0)
 }else if(t===6)rock(g,0x59a237,0,.24,0,.66,.38,.51)
 else{
 for(let i=-1;i<=1;i++){
 mesh(g,new T.ConeGeometry(.12,.56,4),0x499337,i*.19,.26,0).rotation.z=-i*.38
 rock(g,t===7?0xffcd30:0xffe3ea,i*.26,.54,i*.1,.124,.104,.124)
 }
 }
 if(!species[t].length)continue
 batch(g)
 const o=g.children[0],m=new T.InstancedMesh(o.geometry,o.material,species[t].length)
 species[t].forEach(([x,y,z,h],i)=>{
 const mat=new T.Matrix4().makeRotationY(rand()*6.28).scale(new T.Vector3(h,h,h)).setPosition(x,y,z)
 m.setMatrixAt(i,mat)
 })
 m.castShadow=t<6;m.receiveShadow=true;grove.add(m)
 }
}
function collectible(x,y,z){
 const r=new T.Mesh(ringGeometry,gold);r.position.set(x,y+1.13,z);world.add(r);rings.push(r)
}
function platform(x,y,z,w=4,d=4,kind='deck',collect=true,base=0){
 const p={x,y:y+base,z,w,d,kind};platforms.push(p)
 const g=group(blocks,x,base,z)
 if(kind==='start'){
 for(const k of [-1,1])for(let i=0;i<2;i++)
 box(g,white,k*.54,.029,-2+i*.72,1.32,.018,.34).rotation.y=-k*.52
 }else if(kind==='bridge'||kind==='log'){
 for(let j=0;j<10;j++){
 if(kind==='log'){
 const log=mesh(g,new T.CylinderGeometry(d/20,d/20,w,9),j%2?wood:plank,0,y-d/20,(j-4.5)*d/10)
 log.rotation.z=Math.PI/2
 }else box(g,j%2?0xb47944:plank,0,y-.13,(j-4.5)*d/10,w,.26,d*.097)
 }
 for(const k of [-1,1]){
 box(g,wood,k*(w/2-.4),y-.48,0,.4,.5,d)
 for(const l of [-1,1])box(g,0x633d23,k*(w/2-.36),y*.5,l*(d/2-.4),.54,y,.54)
 }
 }else if(kind==='ruin'){
 box(g,stone,0,y-.35,0,w,.7,d)
 for(const k of [-1,1])for(const l of [-1,1]){
 const x=k*(w/2-1.2),z=l*(d/2-1.2)
 mesh(g,new T.CylinderGeometry(.66,.82,y-.65,10),cream,x,(y-.65)/2,z)
 box(g,0xbaad91,x,y-1,z,2,.6,2)
 }
 }else if(kind==='alpine'){
 box(g,0x818da1,0,(y-.43)/2,0,w,y-.43,d)
 box(g,0xddeff5,0,y-.24,0,w+.04,.48,d+.04,.13)
 for(let h=4;h<y-1;h+=7)box(g,0x697888,0,h,0,w+.01,.65,d+.01)
 }else if(kind==='rock'){
 box(g,stone,0,y/2,0,w,y,d,Math.min(y*.25,.36))
 box(g,mode===3?0xe9f8ff:mode===2?0xc59245:0x82b345,0,y-.105,0,w+.06,.22,d+.06,.104)
 }else if(kind==='house'){
 box(g,[0xe7af69,0xe38153,0xffe0a6,0xd67556][Math.floor(rand()*4)],0,y/2,0,w,y,d)
 box(g,0xad452b,0,y-.22,0,w+.32,.32,d+.32)
 box(g,mode===3?0x6386ab:0xe87942,0,y-.05,0,w+.37,.12,d+.37)
 for(let i=0;i<4;i++){
 const side=group(g);side.rotation.y=i*Math.PI/2
 const a=i%2?d:w,b=(i%2?w:d)/2
 for(let j=-1;j<=1;j++)for(let h=1.45;h<y-1;h+=2.75){
 const door=j===0&&h===1.45
 box(side,cream,j*a*.31,h,b,1.42,door?2.9:1.64,.16)
 box(side,door?0x72391f:0x285570,j*a*.31,h,b+.09,1.12,door?2.85:1.36,.12)
 if(!door)box(side,cream,j*a*.31,h,b+.17,.08,1.4,.06)
 }
 }
 }else{
 const pad=kind==='pad'
 if(kind==='crate'){
 box(g,wood,0,y/2,0,w,y,d)
 for(let i=0;i<4;i++){
 const side=group(g);side.rotation.y=i*Math.PI/2
 const a=i%2?d:w,b=(i%2?w:d)/2
 for(const k of [-1,1])box(side,plank,k*(a/2-.11),y*.5,b,.21,y,.1)
 box(side,plank,0,y*.5,b,Math.hypot(a-.25,y-.23),.16,.095).rotation.z=Math.atan2(y-.23,a-.25)
 }
 }else{
 box(g,wood,0,y/2,0,w-.35,y-.1,d-.35)
 for(let i=0;i<4;i++){
 const side=group(g);side.rotation.y=i*Math.PI/2
 const a=i%2?d:w,b=(i%2?w:d)/2
 for(const k of [-1,1])box(side,0x643e28,k*(a/2-.2),y*.5,b-.15,.3,y,.3)
 for(let h=.18;h<y-.35;h+=.39)box(side,0xb36b39,0,h,b-.17,a-.65,.35,.07)
 }
 }
 box(g,pad?navy:plank,0,y-.13,0,w,.26,d)
 for(let j=-d/2+.38;j<d/2;j+=.4)box(g,wood,0,y+.002,j,w,.004,.018)
 for(const k of [-1,1]){
 box(g,orange,k*(w/2-.14),y-.11,0,.28,.25,d+.04)
 box(g,orange,0,y-.13,k*d/2,w,.24,.04)
 box(g,white,k*(w/2-.47),y-.12,d/2+.026,.2,.24,.02)
 }
 if(pad)for(const k of [-1,1])for(let i=0;i<2;i++)box(g,orange,k*.54,y+.021,-.34+i*.69,1.32,.018,.35).rotation.y=-k*.52
 }
 if(kind==='check'||kind==='finish'){
 for(const k of [-1,1]){
 box(g,navy,k*2,y+1.8,0,.19,3.6,.19)
 box(g,kind==='check'?mint:orange,k*2,y+2.75,0,.23,1.65,.23)
 }
 if(kind==='finish')for(let j=0;j<10;j++)box(g,j%2?white:navy,-1.8+j*.4,y+3.45,0,.4,.4,.12)
 }
 if(collect)collectible(x,y+base,z)
 return p
}
function flag(x,y,z){
 box(blocks,navy,x,y+2.5,z,.13,5,.13)
 box(blocks,orange,x+1.35,y+4.3,z,2.7,1.35,.09)
 box(blocks,white,x+.55,y+4.3,z,.32,1.36,.1)
}
function landmarks(){
 // A winding staircase of navigable cliff ledges at each summit.
 for(const id of [2,5,7,8]){
 const [,cx,cz,h]=regions[id]
 if(id===5){
 // Paired canyon walls with a series of staggered ledges.
 for(let k of [-1,1]){
 platform(cx+k*12,12,cz,6,62,'rock',true,h)
 for(let j=0;j<7;j++)platform(cx+k*6,1.35+j*1.55,cz+k*(29-j*9),5,6,'rock',true,h)
 }
 for(const k of [-1,1])platform(cx,11,cz+k*34,7,6,'pad',false,h)
 flag(cx-12,h+12,cz)
 continue
 }
 if(id===8){
 for(let i=-2;i<=2;i++)for(let j=-2;j<=2;j++){
 if(Math.abs(i+j)%3===1&&i!==j)continue
 const y=2+(i+2)*1.8+(j+2)*1.4
 platform(cx+i*9,y,cz+j*9,5,5,'rock',true,h)
 }
 flag(cx+18,h+14.8,cz+18)
 continue
 }
 const count=10
 for(let j=0;j<count;j++){
 const a=j*.52,x=cx+Math.sin(a)*18,z=cz+Math.cos(a)*18
 const p=platform(x,1.35+j*1.38,z,6,6,id===7?'deck':'rock',true,h)
 if(j===count-1)flag(p.x+2,p.y,p.z-2)
 }
 const peak=platform(cx,count*1.38,cz,14,14,'rock',true,h)
 flag(cx+5,peak.y,cz-5)
 platform(cx,count*1.38-2,cz-10,5,5,'pad',false,h)
 }
 for(const id of [4,6]){
 const [,x,z,h]=regions[id]
 for(let i=0;i<5;i++)platform(x-23+i*6,1.25+i*1.4,z+10,5,5,i===4?'pad':'crate',true,h)
 platform(x,10,z,11,9,'house',true,h)
 const blades=group(blocks,x,h+9,z+4.95)
 for(let i=0;i<4;i++){
 const arm=group(blades);arm.rotation.z=i*Math.PI/2+.55
 box(arm,wood,0,4,0,.34,8,.24);box(arm,cream,.85,5,0,1.45,5.5,.17)
 }
 for(let i=-3;i<=3;i++)platform(x+7*i,1.6,z-13,4,4,'crate',i%2===0,h)
 }
 // Trail markers, small jumps and scattered launch pads between districts.
 for(const [a,b] of trails){
 const [,x,z,,r]=regions[a], [,tx,tz,,s]=regions[b]
 const length=Math.hypot(tx-x,tz-z),dx=(tx-x)/length,dz=(tz-z)/length
 for(let d=r+9,i=0;d<length-s-6;d+=12,i++){
 const [u,v]=trailPoint(a,b,d/length),y=height(u,v)
 if(i%4===0){
 const px=u-dz*5,pz=v+dx*5
 platform(px,6,pz,4,4,i%8?'rock':'pad',i%8!==0,height(px,pz)-4.8)
 lightning(u,y,v)
 }else if(i%2===0)collectible(u,y,v)
 else{
 box(blocks,wood,u+dz*2,y+.7,v-dx*2,.25,2,.25)
 box(blocks,orange,u+dz*2,y+1.5,v-dx*2,.36,.4,.36)
 }
 }
 }
 // Wall-run practice lane and exit landing.
 platform(24,7,-19,2,32,'deck',false)
 for(let j=0;j<8;j++){
 box(blocks,mint,22.95,3,-5-j*4,.1,.25,3.8)
 for(let k of [-1,1])box(blocks,white,22.94,4.5+k*.32,-5-j*4,.1,.22,1.2).rotation.x=k*.6
 }
 platform(19,1.5,-6,6,6,'crate')
 platform(17,3,-36,8,7,'deck')
 for(let i=0;i<4;i++)collectible(22.25,3,-11-i*6)
}
function lamp(x,y,z){
 box(blocks,navy,x,y+1.8,z,.12,3.6,.12)
 box(blocks,0xffeca4,x,y+3.7,z,.44,.55,.44)
 box(blocks,navy,x,y+4,z,.63,.1,.63)
}
function village(){
 const y=20
 for(let i=-1;i<=1;i++)for(let j=-1;j<=1;j++){
 const x=164+i*20,z=-80+j*20
 if(!i&&!j){
 // Pedestrian plaza, fountain and steps.
 platform(x,1,z,8,8,'rock',false,y)
 box(blocks,0x32c8dc,x,y+1.02,z,7.5,.04,7.5)
 platform(x,1.35,z,2,2,'rock',true,y+1.05)
 lightning(x+5,y,z-4)
 continue
 }
 const h=6.2+(i+1)*1.23+(1-j)*1.32
 const w=j===0?10:11.5,d=9.5
 platform(x,h,z,w,d,'house',true,y)
 // Stair access via shop canopies and an adjoining annex.
 if(j===1||i===-1){
 platform(x-4,1.35,z+6,2.7,1.7,'crate',false,y)
 platform(x-.6,2.7,z+6,3.2,1.9,'crate',false,y)
 platform(x+3,4.2,z+6,3.2,1.9,'deck',false,y)
 }
 if(j!==1&&i!==-1)for(let k=0;k<7;k++)box(blocks,k%2?cream:0xd84429,x-2.4+k*.8,y+3.02,z+d/2+.56,.81,.12,1.22).rotation.x=.22
 lamp(x+6.4,y,z-6.5)
 if(j===-1)flag(x-4,y+h,z-3)
 }
 // Rooftop route from the square.
 for(let k of [-1,1]){
 platform(164+6*k,2.8,-80,2,5,'deck',false,y)
 platform(164+6*k,4.35,-85,2,4,'pad',false,y)
 }
}
const lowClouds=group(scene)
function summit(){
 // Switchbacks on the north face. The broad south rim is a clear launch zone.
 const cx=-38,cz=-246
 for(let row=0;row<7;row++){
 for(let col=0;col<8;col++){
 const j=row*8+col
 const x=cx+((row%2?7-col:col)-3.5)*7.1
 const z=cz-24+row*7
 const h=(j+1)*1.22
 const p=platform(x,h,z,6.98,6.98,'alpine',j%3===1,106)
 if(col===0&&row%2===0)lightning(x,p.y,z)
 if(col===7)flag(x,p.y,z-2.6)
 }
 }
 // Gravel approach leads around the west cliff to the first switchback.
 for(let i=0;i<8;i++){
 const u=cx-32,z=cz+23-i*6.5
 if(i%2===0)collectible(u,height(u,z),z)
 else lightning(u,height(u,z),z)
 }
 flag(cx-32,106,cz-24)
 // Offset rock strata around the cliff, below the takeoff shelf.
 for(let j=0;j<11;j++){
 const x=cx-25+j*5
 const h=10+Math.sin(j*2)*4
 rock(blocks,j%2?0x788694:0x86939f,x,106+h,cz+20,5,h+3,5)
 }
 const top=platform(cx+18.5,69.5,cz+25.5,19,8,'alpine',false,106)
 flag(cx+11,top.y,cz+23)
 for(let i=0;i<3;i++)for(const k of [-1,1])
 box(blocks,orange,cx+19+k*.64,top.y+.04,cz+25+i,1.55,.05,.4).rotation.y=k*.55
 lowClouds.children.forEach(m=>m.geometry.dispose());lowClouds.clear()
 // Clouds leave a window to the valley and the eastern town.
 for(let i=0;i<40;i++){
 const a=rand()*6.28,r=64+rand()*128
 if(Math.cos(a)>.02&&Math.sin(a)>-.39)continue
 const x=cx+Math.sin(a)*r,z=cz+Math.cos(a)*r
 for(let j=-1;j<=1;j++)rock(lowClouds,white,x+j*10,128+rand()*9,z,15,4+rand()*5,13)
 }
}
function playground(){
 village();landmarks();summit()
 lightning(3.5,0,-4);lightning(-11,0,8);lightning(19,1.5,-7)
 platform(0,1.25,-6,3.5,2.7,'crate')
 platform(2.8,2.65,-15,5,5)
 platform(9,4.1,-23,5,6)
 platform(12,5.35,-32,2,8)
 platform(8,6.8,-42,6,6,'check')
 platform(-1,5,-44,5,5,'pad',false)
 platform(-12,8.3,-43,6,6)
 flag(-14,8.3,-45)
 for(let i=0;i<5;i++)platform(-7-i*4.7,1.4+i*1.4,-12-i*5,4,4,'rock')
 platform(-24,7.6,-40,5,5)
 platform(-18,7.3,-41,6,1.6)
 for(let i=0;i<6;i++)platform(-13+i*5,.9+i*.7,12,3,3,i===2?'pad':'deck')
 platform(-6,1.1,0,1.3,6,'deck',false)
 platform(6,1.4,-3,2,2,'crate')
 platform(10,2.7,1,4,3)
 platform(14,3.5,-3,3,4,'pad')
 for(let i=0;i<8;i++)platform(-38,1+(i%4)*1.3,4-i*5,4,3,i%2?'crate':'deck')
}
const openings=[
 [[0,-10],[0,-22],[3,-34],[10,-44],[21,-49],[33,-49],[44,-44],[50,-34]],
 [[0,-11],[0,-24],[-6,-36],[-18,-42],[-31,-42],[-42,-35],[-48,-23],[-48,-10]],
 [[0,-12],[0,-26],[6,-38],[18,-45],[32,-45],[44,-38],[50,-26],[50,-13]]
]
const exits=[
 [[-8,10],[-19,16],[-32,16],[-43,22],[-49,33],[-49,46],[-42,56],[-30,60],[-18,56],[-7,50],[5,50],[15,57],[21,68],[21,81],[15,92],[3,96]],
 [[-7,11],[-7,24],[1,34],[13,38],[26,38],[38,33],[45,22],[45,9],[52,-2],[64,-7],[77,-7],[89,-2],[95,10],[95,23],[90,35],[80,43]],
 [[-12,7],[-25,7],[-38,11],[-49,19],[-54,32],[-50,45],[-40,54],[-27,59],[-14,54],[-4,45],[9,42],[21,48],[29,59],[29,73],[21,84],[8,89]]
]
let townCenter
function course(level){
 const side=level===2?-1:1
 const points=openings[level-1].slice()
 const [a,b]=points[7]
 const street=[[0,13],[13,13],[26,13],[39,13],[39,26],[26,26],[13,26],[0,26]]
 street.forEach(([x,z])=>points.push([a+side*x,b+z]))
 townCenter={x:a+side*19.5,z:b+19.5}
 exits[level-1].forEach(([x,z])=>points.push([a+side*x,b+26+z]))
 const profile=[1,1.9,2.5,3.3,4.1,4.7,5.3,6,6.7,7.7,8.7,9.5,9,8,7,6,5,4,3,2.2,2.2,2.2,2.2,2.2,3.3,4.4,5.5,6.6,7.7,8.8,9.9,11]
 for(let i=0;i<points.length;i++){
 const [x,z]=points[i],y=profile[i],hub=i%8===7
 const size=hub?9:level===1?8:level===2?7.6:7.25
 let kind=i<3?'log':i<7?'rock':i<8?'deck':i<16?'house':i<19?'ruin':i<24?'bridge':level===2?'ruin':'rock'
 const w=kind==='house'?9.5:size,d=kind==='house'?8.5:size
 const p=platform(x,y,z,w,d,kind,!hub&&i%5!==1)
 if(hub){
 p.kind=i===31?'finish':'check'
 for(const k of [-1,1]){
 box(blocks,navy,x+k*3,y+1.8,z,.22,3.6,.22)
 box(blocks,i===31?orange:mint,x+k*3,y+2.6,z,.28,2,.28)
 }
 if(i===31)for(let j=0;j<12;j++)box(blocks,j%2?navy:white,x-2.75+j*.5,y+3.55,z,.5,.5,.12)
 }
 if(i%5===1&&!hub)lightning(x,y,z)
 p.order=i+1;route.push(p)
 const next=points[i+1]
 if(next){
 p.heading=Math.atan2(x-next[0],z-next[1])
 const arrow=group(blocks,x,y+.056,z);arrow.rotation.y=p.heading
 for(const k of [-1,1])box(arrow,white,k*.48,0,-size*.31,1.18,.035,.26).rotation.y=-k*.52
 }
 }
 // The timber crossing spans a stream, with gaps in the deck for jumps.
 for(let i=19;i<24;i++){
 const p=route[i],q=route[Math.min(i+1,24)]
 const span=group(blocks,(p.x+q.x)/2,0,(p.z+q.z)/2)
 span.rotation.y=p.heading
 box(span,0x46bace,0,.035,0,13,.06,17)
 for(const k of [-1,1])box(span,0xc3edf2,k*5,.078,0,.17,.02,8)
 }
 for(let i=8;i<16;i++){
 const p=route[i],k=i<12?-1:1
 lamp(p.x+side*5.25,0,p.z+k*5)
 for(let j=-2;j<=2;j++)box(blocks,j%2?orange:cream,p.x+j,3.1,p.z+k*4.9,1,.14,1.5).rotation.x=.18*k
 }
 for(let i=0;i<4;i++){
 const p=route[8+i]
 if(i>0)platform(p.x,8+i*1.1,p.z-13,10,8,'house',false)
 }
 platform(-5.7,8,-16,2,26,'deck',false)
 for(let i=0;i<points.length;i++){
 const p=route[i]
 if(i>=6&&i<17)continue
 const ux=Math.cos(p.heading||0),uz=-Math.sin(p.heading||0)
 for(const k of [-1,1]){
 const x=p.x+ux*k*14,z=p.z+uz*k*14
 if(platforms.some(o=>Math.abs(o.x-x)<o.w/2+5&&Math.abs(o.z-z)<o.d/2+5))continue
 if(i>23||level===3&&i<6)platform(x,profile[i]+3+rand()*4,z,9,9,'rock',false)
 else if(i>15&&i<20)platform(x,7,z,6,6,'ruin',false)
 }
 }
}
const names=['Meadow Run','Amber Crossing','Frostline Pass']
let mode=0,start,checkpoint,passed=0,score=0,elapsed=0,started=false,paused=false,won=false
function build(level){
 toast('');mode=level;document.body.classList.toggle('free',!level)
 $('free').classList.toggle('selected',!level);$('levels').classList.toggle('selected',!!level)
 blocks.children.forEach(o=>{o.geometry.dispose();o.material.dispose()});blocks.clear()
 bolts.forEach(b=>world.remove(b.o));bolts.length=0
 rings.forEach(o=>world.remove(o));rings.length=platforms.length=0
 route.length=0;seed=233
 field()
 start=platform(0,0,0,6,6,'start',false)
 lowClouds.visible=!level
 if(!level){playground();batch(lowClouds)}
 else{
  document.querySelector('#route div').lastChild.textContent=names[level-1].toUpperCase()
 course(level)
 }
 $('map').classList.remove('large')
 roads();vegetation()
 if(!mode)makeMap()
 batch(blocks)
 blocks.children[0].castShadow=blocks.children[0].receiveShadow=true
 shadowCenter.set(999,999,999)
 renderer.shadowMap.needsUpdate=true
 document.querySelector('#score small').textContent='/ '+rings.length
 checkpoint=start;elapsed=passed=score=0;started=won=false;update();spawn();resume()
}
const pos=runner.position,keys=new Set()
let wallTime=0,kicked=false
let chain=0,impact=0,contact=1
let vx,vz,vy,yaw,pitch,ground,grace,buffer,phase=0,camY,stickX=0,stickZ=0,drag,stickId
let toastTimer
function toast(msg){
 $('toast').textContent=msg;clearTimeout(toastTimer)
 toastTimer=setTimeout(()=>$('toast').textContent='',1400)
}
function format(t){
 const pad=n=>String(Math.floor(n)).padStart(2,'0')
 return pad(t/60)+':'+pad(t%60)+'.'+pad(t*100%100)
}
function update(){
 $('count').textContent=score;$('time').textContent=format(elapsed)
 $('status').textContent='Checkpoint '+passed+' / 3'
 document.querySelectorAll('b').forEach((b,i)=>b.classList.toggle('active',i<=passed))
}
// Flight and hard landings use clearance above the surface directly below.
const HARD_FALL=16, MIN_FLIGHT=32, OPEN_SUIT=.85, OPEN_CHUTE=2
let flight='',deploy=0,apex=0,safe=null,crash=null,power=0,approach=0
const suit=group(body,0,1.07,0),canopy=group(runner),bolts=[]
for(const side of [-1,1]){
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute([0,.25,0,side*1.08,.16,0,side*.3,-.93,0,0,-.83,0],3))
 geo.setIndex([0,1,2,2,3,0]);geo.computeVertexNormals()
 const wing=mesh(suit,geo,orange,0,0,0);wing.material.side=T.DoubleSide
 box(suit,white,side*.64,-.4,0,.07,1.32,.035).rotation.z=-side*.61
 for(const depth of [-1,1]){
 const start=new T.Vector3(side*.36,1.35,depth*.12),end=new T.Vector3(side*2.7,4.6,depth*.84)
 const cord=box(canopy,navy,0,0,0,.028,start.distanceTo(end),.028)
 cord.position.lerpVectors(start,end,.5)
 cord.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize())
 }
}
for(let i=-6;i<=6;i++){
 const x=i*.48
 box(canopy,Math.abs(i)===4?white:Math.abs(i)>4?navy:orange,x,5.55-x*x*.115,0,.56,.52,2.35,.14).rotation.z=-x*.205
}
function clearFlight(){
 flight='';deploy=0;suit.visible=canopy.visible=false
 body.position.set(0,0,0);body.rotation.set(0,0,0);body.scale.setScalar(1)
 for(const {leg,arm} of limbs){leg.rotation.set(0,0,0);arm.rotation.set(0,0,0)}
}
function below(){
 let top=height(pos.x,pos.z)
 for(const p of platforms)if(p.y<=pos.y&&p.y>top&&inside(p))top=p.y
 return top
}
function deployGear(){
 if(ground||crash||climb||paused)return
 if(!flight){
 if(pos.y-below()<MIN_FLIGHT){feedback('Need 32 m clearance');return}
 flight='opening';deploy=0;suit.visible=true
 if(Math.hypot(vx,vz)>2)yaw=Math.atan2(-vx,-vz)
 }else if(flight==='glide'){
 flight='chute';deploy=0;canopy.visible=true
 }
}
$('fly').onpointerdown=deployGear
function fly(dt,x,z){
 deploy+=dt
 if(flight==='opening'&&deploy>=OPEN_SUIT-1e-8)flight='glide'
 if(flight==='chute'&&deploy>=OPEN_CHUTE-1e-8)flight='land'
 const open=flight==='opening'?deploy/OPEN_SUIT:1
 const brake=flight==='chute'?deploy/OPEN_CHUTE:flight==='land'?1:0
 const roll=T.MathUtils.clamp(x,-1,1)
 yaw-=roll*dt*(1.65-brake*.45)
 const speed=(25-5*z)*(1-brake)+(7-5*z)*brake
 vx=T.MathUtils.damp(vx,-Math.sin(yaw)*speed,5,dt)
 vz=T.MathUtils.damp(vz,-Math.cos(yaw)*speed,5,dt)
 vy=flight==='opening'?vy-22*dt:T.MathUtils.damp(vy,(-7+2*z)*(1-brake)-3*brake,5,dt)
 const from=pos.y
 move('x',vx*dt);move('z',vz*dt);pos.y+=vy*dt
 fieldFloor.y=height(pos.x,pos.z)
 let surface=fieldFloor
 for(const p of platforms)if(inside(p)&&from>=p.y&&p.y>surface.y)surface=p
 runner.rotation.y=yaw;body.rotation.x=-1.33*open*(1-brake)
 body.position.y=1.05*open*(1-brake);body.rotation.z=-roll*.35
 for(const {leg,arm,k} of limbs){arm.rotation.set(0,0,k*(1.62+brake*.92));leg.rotation.set(.2,0,k*.18)}
 suit.scale.setScalar(Math.max(.001,open*(1-brake)))
 canopy.scale.set(Math.max(.01,brake),Math.sqrt(brake),Math.max(.01,brake))
 camY=T.MathUtils.damp(camY,pos.y,12,dt)
 if(pos.y<=surface.y){
 pos.y=surface.y
 if(flight!=='land'){wreck();return}
 clearFlight();apex=pos.y;finishLanding(surface)
 }
}
// Verlet particles for pelvis, head, hands and feet, constrained to the torso.
function wreck(){
 const speed=Math.hypot(vx,vz)
 clearFlight();resetInput();ground=null
 const nodes=[[0,.7,0],[0,1.75,0],[-.65,1,0],[.65,1,0],[-.23,.12,0],[.23,.12,0]].map(([x,y,z],i)=>{
 const p=new T.Vector3(x,y,z)
 const v=new T.Vector3((i%2?1:-1)*1.5,1.5+i*.3,-(speed*.14+y*2))
 return {p,old:p.clone().addScaledVector(v,-1/120)}
 })
 crash={nodes,time:0};vx=vy=vz=0;power=0
 feedback('Hard landing',1.45)
}
function tumble(dt){
 const {nodes}=crash
 for(const {p,old} of nodes){
 const delta=p.clone().sub(old).multiplyScalar(.99);old.copy(p)
 p.add(delta);p.y-=24*dt*dt
 }
 for(let i=0;i<6;i++){
 for(const [a,b,length] of [[0,1,1.05],[1,2,.94],[1,3,.94],[0,2,.84],[0,3,.84],[0,4,.68],[0,5,.68],[4,5,.52],[2,3,1.28]]){
 const u=nodes[a].p,v=nodes[b].p,d=v.clone().sub(u)
 d.multiplyScalar(.5*(1-length/Math.max(.001,d.length())))
 u.add(d);v.sub(d)
 }
 nodes.forEach(({p,old},j)=>{
 const min=j<2?.32:.12
 if(p.y<min){p.y=min;old.x+=(p.x-old.x)*.18;old.z+=(p.z-old.z)*.18}
 })
 }
 const up=nodes[1].p.clone().sub(nodes[0].p).normalize()
 body.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),up)
 body.position.copy(nodes[0].p).addScaledVector(up,-.7)
 const inv=body.quaternion.clone().invert()
 limbs.forEach(({arm,leg},i)=>{
 for(const [joint,end] of [[arm,i+2],[leg,i+4]]){
 const dir=nodes[end].p.clone().sub(body.position).applyQuaternion(inv).sub(joint.position).normalize()
 joint.quaternion.setFromUnitVectors(new T.Vector3(0,-1,0),dir)
 }
 })
 camY=T.MathUtils.damp(camY,pos.y,10,dt)
 if((crash.time+=dt)>1.45)spawn(true)
}
const boltShape=new T.Shape()
boltShape.moveTo(.3,.87);for(const [x,y] of [[-.52,-.06],[-.08,-.06],[-.3,-.87],[.54,.15],[.12,.15]])boltShape.lineTo(x,y)
boltShape.closePath()
const boltGeo=new T.ExtrudeGeometry(boltShape,{depth:.09,bevelThickness:.035,bevelSize:.035,bevelSegments:1})
const boltMat=new T.MeshBasicMaterial({color:0x9dff45})
function lightning(x,y,z){
 const o=new T.Mesh(boltGeo,boltMat);o.position.set(x,y+1.15,z);world.add(o)
 bolts.push({o,y:y+1.15,cooldown:0})
}
function pickups(dt){
 power=Math.max(0,power-dt)
 for(const b of bolts){
 b.cooldown-=dt
 if(b.cooldown<=0&&Math.abs(pos.y+1-b.y)<1.7&&Math.hypot(pos.x-b.o.position.x,pos.z-b.o.position.z)<1.6){
 power=9;energy=1;tired=false;b.cooldown=24;feedback('Unlimited sprint',1.1)
 }
 b.o.visible=b.cooldown<=0
 }
}

function spawn(afterCrash=false){
 tap=pivot=null;priority='';pivotCooldown=0
 clearFlight();crash=null;power=approach=0

 energy=1;tired=sprinting=touchSprint=false;climb=wall=null;runTime=edgeTime=kickLock=actionTime=0
 chain=impact=wallTime=0;contact=1;kicked=false
 const p=afterCrash&&!mode&&safe?safe:checkpoint
 const heading=mode?p.heading||0:p===start?0:yaw
 pos.set(p.x,p.y,p.z+(p===start?1.25:0));camY=p.y
 apex=pos.y
 ground=p.surface||p
 safe={x:pos.x,y:pos.y,z:pos.z,surface:ground}
 vx=vz=vy=buffer=0;yaw=runner.rotation.y=heading;pitch=.225;grace=.11
}
function resetInput(){
 tap=pivot=null;priority='';pivotCooldown=0
 touchSprint=false;keys.clear();stickX=stickZ=buffer=0;drag=stickId=null;$('stick').firstChild.style.transform=''
}
function resume(){paused=false;$('overlay').hidden=true;resetInput()}
function best(l){try{return Number(localStorage.getItem('skybound-valley-'+l))}catch{return 0}}
function menu(type){
 paused=true;resetInput()
 const choose=type==='levels'
 $('overlay').hidden=false;$('choices').replaceChildren()
 $('overlay').querySelector('strong').textContent=mode?names[mode-1].toUpperCase():'SKYBOUND'
 $('overlay').querySelector('h1').textContent=choose?'Select level':won?'Level complete':'Paused'
 $('overlay').querySelector('p').textContent=choose?'Reach the finish as fast as you can.':won?format(elapsed)+'  •  '+score+' / '+rings.length+' rings\nBest time '+format(best(mode)||elapsed):mode?'Pass all three checkpoints and reach the checkered gate.':'Double-tap a new direction to pivot. Lightning grants nine seconds of sprint.\nFollow the west trail up High Peak. Jump from the orange arrows and press Q above 32 m to fly. Press Q again with two seconds to spare to land.'
 if(choose)names.forEach((name,i)=>{
 const btn=document.createElement('button')
 btn.innerHTML='<span>0'+(i+1)+' &nbsp; '+name+'</span><small>'+(best(i+1)?format(best(i+1)):['Easy','Medium','Hard'][i])+'</small>'
 btn.onclick=()=>build(i+1);$('choices').append(btn)
 })
 $('resume').textContent=choose?'Back':won?mode===3?'Choose level':'Next level':'Resume'
 $('resume').onclick=()=>choose&&won?menu():choose||!won?resume():mode===3?menu('levels'):build(mode+1)
 $('return').hidden=choose||won;$('return').onclick=()=>{spawn();resume()}
 $('restart').hidden=choose;$('restart').onclick=()=>build(mode)
}
$('levels').onclick=()=>menu('levels')
$('free').onclick=()=>mode?build(0):resume()
$('pause').onclick=()=>menu()
window.onblur=()=>{if(!paused&&started)menu();resetInput()}
const directions={KeyW:[0,-1],KeyS:[0,1],KeyA:[-1,0],KeyD:[1,0]}
let tap=null,pivot=null,priority='',pivotCooldown=0
function tapDirection(code,now){
 const pair=directions[code]
 if(!pair||!ground||climb||crash||flight||pivot||pivotCooldown>0)return
 const [x,z]=pair,dx=x*Math.cos(yaw)+z*Math.sin(yaw),dz=z*Math.cos(yaw)-x*Math.sin(yaw)
 const v=Math.hypot(vx,vz)
 if(tap&&tap.code===code&&now-tap.time<=270){
 const first=tap;tap=null
 if(!first.eligible||first.surface!==ground)return
 const from=Math.atan2(first.vx,first.vz),to=Math.atan2(dx,dz)
 pivot={from,angle:Math.atan2(Math.sin(to-from),Math.cos(to-from)),speed:first.v,t:0}
 priority=code;pivotCooldown=.48;feedback('Pivot',.4)
 return
 }
 tap={code,time:now,surface:ground,eligible:v>=4&&(vx*dx+vz*dz)<v*.8&&!keys.has(code),v,vx,vz}
}
function turn(dt){
 const p=pivot
 p.t=Math.min(1,p.t+dt/.165)
 const f=T.MathUtils.smoothstep(p.t,0,1)
 const angle=p.from+f*p.angle
 const v=Math.min(19,p.speed*(1-.26*Math.sin(f*Math.PI))+1.3*f)
 vx=Math.sin(angle)*v;vz=Math.cos(angle)*v;runner.rotation.y=angle+Math.PI
 if(p.t===1){pivot=null;contact=0}
}
window.onkeydown=e=>{
 if(e.code==='Escape'&&!e.repeat){if(paused&&!won)resume();else menu();return}
 if(paused)return
 if(e.code==='Space')e.preventDefault()
 if(e.repeat)return
 tapDirection(e.code,e.timeStamp)
 keys.add(e.code)
 if(e.code==='KeyQ')deployGear()
 if(e.code==='KeyM')$('map').click()
 if(e.code==='Space')buffer=.19
 if(e.code==='KeyR'&&!crash)spawn()
}
window.onkeyup=e=>{keys.delete(e.code);if(e.code===priority)priority=''}
const canvas=renderer.domElement
canvas.onpointerdown=e=>{drag=e.pointerId;canvas.setPointerCapture(drag)}
canvas.onpointermove=e=>{
 if(e.pointerId!==drag)return
 yaw-=e.movementX*.006;pitch=T.MathUtils.clamp(pitch+e.movementY*.004,.08,1.05)
}
canvas.onlostpointercapture=()=>drag=null
const stick=$('stick')
stick.onpointerdown=e=>{stickId=e.pointerId;stick.setPointerCapture(stickId);stick.onpointermove(e)}
stick.onpointermove=e=>{
 if(stickId!==e.pointerId)return
 const r=stick.getBoundingClientRect(),x=e.clientX-r.left-55,z=e.clientY-r.top-55,d=Math.max(38,Math.hypot(x,z))
 stickX=x/d;stickZ=z/d
 stick.firstChild.style.transform='translate('+stickX*35+'px,'+stickZ*35+'px)'
}
stick.onlostpointercapture=()=>{stickX=stickZ=0;stickId=null;stick.firstChild.style.transform=''}
$('jump').onpointerdown=()=>buffer=.19
let energy=1,tired=false,sprinting=false,touchSprint=false,edgeTime=0,wall=null,runTime=0,kickLock=0,climb=null
let action='',actionTime=0
function feedback(text,duration=.55){action=text;actionTime=duration}
function inside(p){return Math.abs(pos.x-p.x)<p.w/2+.23&&Math.abs(pos.z-p.z)<p.d/2+.23}
function move(axis,delta){
 if(!delta)return
 const old=pos[axis]
 pos[axis]=T.MathUtils.clamp(old+delta,-320,320)
 for(const p of platforms){
 if(p.y<=pos.y+.001||!inside(p))continue
 const edge=p[axis]-Math.sign(delta)*((axis==='x'?p.w:p.d)/2+.231)
 if((edge-old)*Math.sign(delta)>=-.002){
 pos[axis]=edge
 approach=Math.max(approach,Math.hypot(vx,vz))
 if(axis==='x')vx=0
 else vz=0
 }
 }
}
function nearbyWall(dx,dz){
 let best=.49,hit=null
 for(const p of platforms){
 if(p.kind==='tree'||p.y<pos.y+.025)continue
 const x=pos.x-p.x,z=pos.z-p.z
 const ex=Math.abs(x)-p.w/2,ez=Math.abs(z)-p.d/2
 const axis=ex>ez?'x':'z',gap=Math.max(ex,ez)
 const n=Math.sign(axis==='x'?x:z)
 if(gap<.18||gap>best||Math.min(ex,ez)>.16)continue
 const inward=-n*(axis==='x'?dx:dz)
 if(inward<-.2)continue
 best=gap;hit={p,axis,n,inward}
 }
 return hit
}
function edgeReady(speed){
 if(speed<3||!ground)return false
 const x=pos.x+vx/speed*1.18,z=pos.z+vz/speed*1.18
 if(ground===fieldFloor){
 const ahead=height(x+vx/speed*2,z+vz/speed*2)
 return ahead<pos.y-.7
 }
 if(ground.kind==='start')return false
 return Math.abs(x-ground.x)>ground.w/2||Math.abs(z-ground.z)>ground.d/2
}
function finishLanding(floor){
 if(!ground&&!mode&&floor.kind!=='tree'&&floor.kind!=='pad'&&floor.kind!=='field'&&crash===null){
 safe={x:floor.x,y:floor.y,z:floor.z,surface:floor}
 }
 if(!ground){wallTime=runTime=0;kicked=false;contact=0;impact=Math.min(1,Math.abs(vy)/14)}
 pos.y=floor.y;vy=0
 const landed=ground!==floor;ground=floor
 if(landed)land(floor)
}
function mantle(dt){
 const c=climb
 c.t=Math.min(1,c.t+dt/c.duration)
 const f=T.MathUtils.smoothstep(c.t,0,1)
 pos.y=T.MathUtils.lerp(c.y,c.p.y,f)
 pos[c.axis]=c.from-c.n*c.travel*(.3*c.t+.7*f)
 camY=T.MathUtils.damp(camY,pos.y,14,dt)
 body.rotation.x=-.55*(1-f)
 for(const l of limbs)l.arm.rotation.x=2.7*(1-f)
 if(c.t===1){climb=null;finishLanding(c.p);apex=pos.y;approach=0}
}
function land(p){
 if(!mode){
 if(p===fieldFloor||p.kind==='tree')return
 if(p.kind==='pad'){vy=15;contact=1;ground=null;grace=buffer=0;return}
 checkpoint=p
 }else if(p.kind==='check'&&p.order===(passed+1)*8){
 checkpoint=p;passed++;toast('Checkpoint '+passed+' / 3');update()
 }else if(p.kind==='finish'&&passed===3){
 won=true
 try{if(!best(mode)||best(mode)>elapsed)localStorage.setItem('skybound-valley-'+mode,elapsed)}catch{}
 menu()
 }
}
function step(dt){
 const down=(a,b)=>Number(keys.has(a)||keys.has(b))
 yaw+=(down('KeyZ')-down('KeyE'))*dt*2.5
 const x=priority?directions[priority][0]:down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')+stickX
 const z=priority?directions[priority][1]:down('KeyS','ArrowDown')-down('KeyW','ArrowUp')+stickZ
 const input=Math.hypot(x,z)
 const dx=input?(x*Math.cos(yaw)+z*Math.sin(yaw))/input:0
 const dz=input?(z*Math.cos(yaw)-x*Math.sin(yaw))/input:0
 if(input||buffer>0)started=true
 if(started&&mode)elapsed+=dt
 actionTime-=dt;kickLock-=dt
 if(crash){tumble(dt);return}
 pickups(dt)
 if(flight){fly(dt,x,z);return}
 if(ground){
 apex=pos.y
 if(!mode&&ground.kind!=='tree'&&ground.kind!=='pad'){
 const p=ground
 if(p===fieldFloor||Math.abs(pos.x-p.x)<p.w/2-.14&&Math.abs(pos.z-p.z)<p.d/2-.14)safe={x:pos.x,y:pos.y,z:pos.z,surface:p}
 }
 }else apex=Math.max(apex,pos.y)
 approach=Math.max(0,approach-dt*9)
 const shift=keys.has('ShiftLeft')||keys.has('ShiftRight')||touchSprint
 sprinting=!!(shift&&input&&!tired&&!climb)
 if(power>0)energy=1
 else if(sprinting)energy=Math.max(0,energy-dt/5)
 else energy=Math.min(1,energy+dt/(tired?4.5:3.5))
 if(energy===0){tired=true;sprinting=false;feedback('Recovering',1)}
 if(energy===1)tired=false
 if(climb){mantle(dt);return}
 const speed=Math.hypot(vx,vz),alignment=speed?(vx*dx+vz*dz)/speed:1
 const target=(tired?7.6:sprinting?15:9)*Math.min(1,input)
 pivotCooldown-=dt
 if(!ground){tap=pivot=null}
 if(pivot)turn(dt)
 else if(input&&kickLock<=0){
 const blend=1-Math.exp(-(ground?16:6.4)*dt)
 const carry=ground&&(contact>.18||input<.7||tired)?target:Math.max(speed,target)
 vx+=(dx*carry-vx)*blend
 vz+=(dz*carry-vz)*blend
 if(speed>target&&alignment<.55){
 const brake=Math.exp(-dt*4)
 vx*=brake;vz*=brake
 }
 }else if(kickLock<=0){
 const drag=Math.exp(-(ground?17:1.65)*dt)
 vx*=drag;vz*=drag
 }
 if(ground){grace=.14;contact+=dt}
 edgeTime=Math.max(0,edgeTime-dt)
 if(edgeReady(speed))edgeTime=.15
 const hit=!ground&&!kicked?nearbyWall(dx,dz):null
 if(hit){
 wall=hit;wallTime=.23
 const tangent=wall.axis==='x'?vz:vx
 const along=wall.axis==='x'?dz:dx
 if(Math.abs(tangent)>4.2&&Math.abs(along)>.45&&runTime<1.3){
 runTime+=dt
 vy=Math.max(vy,2.4-3.4*runTime)
 if(wall.axis==='x'){vx=0;vz=Math.sign(along)*Math.max(9,Math.abs(tangent))}
 else{vz=0;vx=Math.sign(along)*Math.max(9,Math.abs(tangent))}
 feedback('Wall run',.14)
 }else if(vy<0)vy=Math.max(vy,-3.8)
 if(!buffer&&wall.inward>.33&&wall.p.y-pos.y<=1.93&&vy<3&&apex-pos.y<HARD_FALL){
 const carry=Math.max(speed,approach,5)*.95
 const duration=.105+.041*(wall.p.y-pos.y)
 climb={...wall,t:0,y:pos.y,from:pos[wall.axis],duration,travel:Math.min(1.9,Math.max(.76,carry*duration*.8),wall.axis==='x'?wall.p.w:wall.p.d)}
 vx=dx*carry;vz=dz*carry;vy=0;feedback('Vault',.25);return
 }
 }
 if(buffer>0&&grace>0){
 const fast=contact<.18&&speed>6.6&&alignment>.65&&!tired
 const edge=edgeTime>0&&alignment>.3
 const v=Math.hypot(vx,vz)
 if(v>0&&(fast||edge)){
 const gain=Math.min(19,v+(fast?1.55:0)+(edge?1.9:0))/v
 vx*=gain;vz*=gain
 }
 chain=fast?chain+1:0
 vy=(sprinting?8.65:10.3)+(edge?2.3:0)
 if(edge)feedback('Edge jump')
 ground=null;grace=buffer=edgeTime=0
 }else if(buffer>0&&wallTime>0&&!kicked){
 if(wall.axis==='x')vx=wall.n*9
 else vz=wall.n*9
 vy=11.4;kicked=true;kickLock=.19;wallTime=buffer=0
 feedback(runTime?'Wall leap':'Wall kick')
 }
 wallTime=Math.max(0,wallTime-dt)
 if(contact>.2||speed<4)chain=0
 impact=Math.max(0,impact-dt*5)
 buffer=Math.max(0,buffer-dt);grace-=dt
 const lastY=pos.y
 move('x',vx*dt);move('z',vz*dt);vy-=24*dt;pos.y+=vy*dt
 fieldFloor.y=height(pos.x,pos.z)
 let floor=null
 for(const p of platforms){
 if(inside(p)&&lastY>=p.y&&pos.y<=p.y&&(!floor||p.y>floor.y))floor=p
 }
 if(!floor&&(pos.y<=fieldFloor.y||ground===fieldFloor&&vy<=0))floor=fieldFloor
 if(floor){
 if(!ground&&apex-floor.y>=HARD_FALL){pos.y=floor.y;wreck();return}
 finishLanding(floor)
 if(won)return
 }else ground=null
 const velocity=Math.hypot(vx,vz)
 if(velocity>.2){
 const angle=Math.atan2(-vx,-vz)-runner.rotation.y
 runner.rotation.y+=Math.atan2(Math.sin(angle),Math.cos(angle))*dt*18
 }
 phase+=velocity*dt*1.65
 const swing=ground?Math.sin(phase)*Math.min(velocity*.09,.92):.68+vy*.018
 body.position.y=ground?Math.abs(swing)*.095:0
 body.scale.y=1-.16*impact
 body.rotation.x=-velocity*.015
 body.rotation.z=pivot?.angle?Math.sign(pivot.angle)*Math.sin(pivot.t*Math.PI)*.27:0
 for(const {leg,arm,k} of limbs){
 leg.rotation.x=swing*k;arm.rotation.x=-swing*k
 arm.rotation.z=k*(ground?.1:.86)
 }
 for(const r of rings){
 if(r.visible&&Math.hypot(pos.x-r.position.x,pos.z-r.position.z)<1.22&&Math.abs(pos.y+1-r.position.y)<1.65){
 r.visible=false;score++;update()
 if(score===rings.length)toast('All rings collected!')
 }}
 camY=T.MathUtils.damp(camY,ground?pos.y:Math.max(pos.y-1,Math.min(camY,pos.y+.6)),9,dt)
}
const chart=document.createElement('canvas')
chart.width=chart.height=460
function makeMap(){
 const ctx=chart.getContext('2d')
 for(let x=0;x<460;x+=3)for(let z=0;z<460;z+=3){
 const u=(x-230)/.68,v=(z-230)/.68
 const y=height(u,v)
 ctx.fillStyle=Math.hypot(u+216,v-135)<65?'#966247':['#315750','#386459','#427661','#578966','#74a77a','#99ba9a','#bbd5ce'][Math.min(6,Math.floor(y/11))]
 ctx.fillRect(x,z,3,3)
 }
 ctx.save();ctx.translate(230,230);ctx.scale(.68,.68)
 ctx.strokeStyle='#ffdfaa99';ctx.lineWidth=2.4;ctx.setLineDash([5,7])
 for(const [a,b] of trails){
 ctx.beginPath();for(let i=0;i<=40;i++)ctx.lineTo(...trailPoint(a,b,i/40));ctx.stroke()
 }
 for(const p of platforms){
 if(p.kind==='tree'||p.kind==='start')continue
 ctx.fillStyle=p.kind==='house'?'#ffac77':'#244452'
 ctx.fillRect(p.x-p.w/2,p.z-p.d/2,p.w,p.d)
 }
 ctx.restore()
}
const radar=$('radar').getContext('2d')
$('map').onclick=()=>$('map').classList.toggle('large')
$('sprint').onpointerdown=e=>{touchSprint=!touchSprint}

function hud(){
 const clearance=pos.y-below()
 const label=ground?.kind==='alpine'&&pos.y>175?'Jump · Q to fly':flight==='opening'?'Opening wingsuit':flight==='glide'?'Q · Parachute':flight==='chute'?'Chute · '+Math.max(0,2-deploy).toFixed(1)+' s':flight==='land'?'Paragliding':!ground&&!crash&&clearance>=MIN_FLIGHT?'Q · Wingsuit':''
 $('air').hidden=!label;$('air').textContent=label+(ground?'':'   '+Math.max(0,Math.round(clearance))+' m')
 $('fly').hidden=!label
 $('boost').style.opacity=power<=0?0:power>2.5?1:.45+.45*Math.cos(power*11)
 for(const b of bolts){b.o.position.y=b.y+.17*Math.sin(performance.now()*.004);b.o.rotation.y=yaw+.4*Math.sin(performance.now()*.003)}

 $('sprint').classList.toggle('selected',touchSprint)
 $('energy').style.transform='scaleX('+energy+')'
 $('energy').style.background=tired?'#ff7043':sprinting?'#ffbc36':'#46eac2'
 if(power>0)$('combo').textContent='⚡ '+Math.ceil(power)+'s'
 if(actionTime>0||tired)$('combo').textContent=tired?'Recover':action
 const ctx=radar,large=$('map').classList.contains('large')
 ctx.fillStyle='#263f4d';ctx.fillRect(0,0,460,460)
 ctx.save()
 ctx.translate(230,230)
 const scale=mode?1.51:.68
 ctx.scale(scale,scale)
 if(mode)ctx.translate(mode===2?68:-30,-24)
 else ctx.drawImage(chart,-230/scale,-230/scale,460/scale,460/scale)
 const dot=(x,z,r,c)=>{ctx.beginPath();ctx.arc(x,z,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()}
 if(mode){
 ctx.beginPath();ctx.moveTo(0,0)
 for(const p of route)ctx.lineTo(p.x,p.z)
 ctx.strokeStyle='#739ea9';ctx.lineWidth=2;ctx.stroke()
 for(const p of route)dot(p.x,p.z,p.order%8?2.5:4,p.kind==='finish'?'#ffb747':p.kind==='check'?'#39efc3':'#dbedee')
 $('place').textContent='Route · '+Math.round(pos.y)+' m'
 }else{
 let nearest=Infinity,label=''
 for(const [name,x,z,y,r] of regions){
 dot(x,z,12,'#132634');dot(x,z,8,'#ffb544')
 const dist=Math.hypot(pos.x-x,pos.z-z)
 if(dist<nearest){nearest=dist;label=name}
 if(large){
 ctx.font='bold 20px Barlow';ctx.textAlign='center';ctx.lineWidth=5;ctx.strokeStyle='#1b3042';ctx.strokeText(name,x,z+30);ctx.fillStyle='white';ctx.fillText(name,x,z+30)
 }
 }
 $('place').textContent=label+' · '+Math.round(pos.y)+' m'
 }
 ctx.translate(pos.x,pos.z);ctx.rotate(-yaw);ctx.scale((large?.57:1)/scale,(large?.57:1)/scale)
 ctx.beginPath();ctx.moveTo(0,-24);ctx.lineTo(-16,17);ctx.lineTo(0,10);ctx.lineTo(16,17);ctx.closePath()
 ctx.strokeStyle='#11253b';ctx.lineWidth=6;ctx.stroke();ctx.fillStyle='white';ctx.fill();ctx.restore()
}

// Screen-space streaks stay at the periphery and behind all controls.
const wind=document.createElement('canvas')
wind.id='wind'
document.body.prepend(wind)
const air=wind.getContext('2d')
let airflow=0,drift=0
function speedEffects(speed,dt){
 const base=camera.aspect<1?72:56
 const intensity=T.MathUtils.smoothstep(speed,8.6,17)
 const boost=3*T.MathUtils.smoothstep(speed,0,9)+15*intensity
 camera.fov=T.MathUtils.damp(camera.fov,base+boost,8,dt)
 camera.updateProjectionMatrix()
 const w=innerWidth,h=innerHeight
 if(wind.width!==w||wind.height!==h){wind.width=w;wind.height=h}
 const previousFlow=airflow
 airflow=T.MathUtils.damp(airflow,intensity,10,dt)
 if(airflow<.005&&previousFlow<.005)return
 air.clearRect(0,0,w,h)
 drift+=dt*(.85+airflow*1.1)
 const cx=w*.5,cy=h*.47
 for(let i=0;i<44;i++){
 const t=(drift*(.78+(i*7%13)/25)+i*.618)%1
 const angle=i*2.4+Math.floor(drift*(.78+(i*7%13)/25)+i*.618)*.83
 const x=Math.cos(angle),y=Math.sin(angle)
 const extent=Math.min(cx/Math.abs(x),h*.5/Math.abs(y))
 const r=extent*(.58+.61*t)
 const length=extent*(.06+airflow*(.08+(i%5)*.025))
 const width=.55+(i%4)*.37
 air.fillStyle='rgba(238,252,255,'+(.62*airflow*Math.sin(t*Math.PI))+')'
 air.beginPath()
 air.moveTo(cx+x*(r-length),cy+y*(r-length))
 air.lineTo(cx+x*r-y*width,cy+y*r+x*width)
 air.lineTo(cx+x*(r+length*.32),cy+y*(r+length*.32))
 air.lineTo(cx+x*r+y*width,cy+y*r-x*width)
 air.fill()
 }
}
let previous=performance.now(),acc=0
function frame(now){
 const dt=Math.min(.1,(now-previous)/1000);previous=now
 if(!paused){
 acc+=dt
 while(acc>=1/120&&!paused){step(1/120);acc-=1/120}
 if(mode)$('time').textContent=format(elapsed)
 rings.forEach((r,i)=>r.rotation.y=Math.sin(now*.002+i)*.76)
 }
 fieldFloor.y=height(pos.x,pos.z)
 let floor=fieldFloor
 for(const p of platforms)if(inside(p)&&p.y<=pos.y&&p.y>floor.y)floor=p
 shadow.visible=!!floor
 if(floor){
 shadow.position.set(pos.x+.1,floor.y+.065,pos.z+.08)
 shadow.scale.set(.55,.39,1)
 }
 const speed=Math.hypot(vx,vz)
 $('speed').textContent=speed.toFixed(1)
 $('combo').textContent=chain?'×'+chain+'  FLOW':''
 speedEffects(speed,paused?0:dt)
 const distance=flight?11:camera.aspect<1?7.8:6.4
 const radius=distance*Math.cos(pitch)
 camera.position.set(pos.x+radius*Math.sin(yaw),camY+1.73-impact*.14+distance*Math.sin(pitch),pos.z+radius*Math.cos(yaw))
 const aim=new T.Vector3(pos.x,pos.y+1.4,pos.z)
 const full=camera.position.clone()
 for(let i=1;i<=22;i++){
 const sample=aim.clone().lerp(full,i/22)
 if(sample.y<height(sample.x,sample.z)+.25||platforms.some(p=>sample.y<p.y+.16&&Math.abs(sample.x-p.x)<p.w/2+.2&&Math.abs(sample.z-p.z)<p.d/2+.2)){
 camera.position.copy(aim).lerp(full,Math.max(.07,(i-1)/22));break
 }
 }
 camera.rotation.set(-pitch,yaw,0,'YXZ')
 runner.visible=camera.position.distanceTo(aim)>1.18
 scene.fog.density=.0034-.0021*T.MathUtils.smoothstep(pos.y,60,150)
 sky.position.copy(camera.position)
 if(shadowCenter.distanceTo(pos)>24){
 shadowCenter.copy(pos);sun.target.position.copy(pos);sun.position.copy(pos).add(new T.Vector3(-32,65,30));renderer.shadowMap.needsUpdate=true
 }
 hud()
 renderer.render(scene,camera)
 requestAnimationFrame(frame)
}
build(0)
requestAnimationFrame(frame)
