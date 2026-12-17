import {celebrate,drawCelebration,victorySeconds} from './effects/finish.js'
import {waterSpray} from './effects/spray.js'
import {worldTour} from './worlds/shared/tour.js'
import {introduction,hasLesson,newLesson,clearLessons,teach} from './levels/lessons.js'
import {trial} from './levels/trials.js'
import {addBend,curves,inCurve,contactCurve,slideCurve} from './core/curves.js'
import {foothills,foothillHeight} from './levels/foothills.js'
import {discoveries} from './progression/discoveries.js'
import {waterPark,hasLagoon,inTarn,lakeLevel,tidalHeight,paintAscent} from './worlds/solara-isles/wave-park.js'
import {onboarding,names,levelKey,canEnter,openedTrial,finish,best,clearTimes,nextLevel,courseInfo,levelList,progress,completed} from './levels/campaign.js'
import '../styles/progression.css'
import {createTide} from './progression/tide.js'
import {streets,isleSites,islandFloor,islandColor,buildIsles,paintIsles,islandPaths,islandEffects,plantIsles,islandFlights,shadeBrasa,sliceGeometry,atLava,lavaY} from './worlds/solara-isles/isles.js'
import {makePortal,portals,threshold,worlds} from './worlds/shared/portal.js'
import {riftSites,riftFlights,basin,sandColor,paths,paintPaths,buildRift,coinShape,byPath,riftPlant} from './worlds/saffron-rift/rift.js'
import {flightGear} from './cosmetics/flight-gear.js'
import {makeRunner,showDesign} from './cosmetics/outfits.js'
import {wardrobe} from './ui/wardrobe.js'
import {chargeEffect,dashGhost,afterimages} from './effects/charge.js'
import {Abilities,types,powerIcon} from './player/abilities.js'
import {courses,approachTerrain} from './worlds/highland-park/speedways.js'
import {outside,drawWipe} from './core/boundaries.js'
import {roads as routes,nearRoad,riverX,waterline,footbridges,bankDistance,lakeRadius,crossing,relief,valleyFloor,yards} from './worlds/highland-park/valley.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import '../styles/style.css'
import '../styles/tide.css'

const $=id=>document.getElementById(id)
const scene=new T.Scene(), camera=new T.PerspectiveCamera(56,1,.17,940)
const renderer=new T.WebGLRenderer({antialias:true})
renderer.domElement.id='game'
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
 uniforms:{desert:{value:false},island:{value:false}},side:T.BackSide,vertexShader:'varying vec3 dir; varying float h; void main(){dir=position;h=position.y/820.; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
 fragmentShader:`uniform bool desert,island; varying vec3 dir; varying float h;void main(){
 vec3 sky=mix(vec3(.72,.94,1.),vec3(.022,.34,.89),smoothstep(-.18,.25,h));
 if(island){
 sky=mix(vec3(.345,.831,.855),sky,smoothstep(.0,.32,h));
 }
 if(desert){
 sky=mix(vec3(1.,.59,.32),vec3(.085,.19,.62),smoothstep(-.04,.54,h));
 float r=distance(normalize(dir),normalize(vec3(.39,.31,-.93)));
 sky+=vec3(1.,.52,.1)*.35*exp(-7.*r);
 if(r<.091)sky=vec3(1.,.91,.49);
 float moon=distance(normalize(dir),normalize(vec3(-.91,.39,.57)));
 if(moon<.155)sky=mix(sky,vec3(1.,.53,.34),.68);
 if(abs(moon-.18)<.004)sky+=vec3(.7,.41,.34);
 }
 gl_FragColor=vec4(sky,1.);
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
const clouds=group(scene)
for(let i=0;i<108;i++){
 const a=rand()*6.28,r=130+rand()*360,x=Math.sin(a)*r,z=Math.cos(a)*r-32,y=115+rand()*24
 if(Math.hypot(x+38,z+246)<105||x>-60&&x<195&&z<-40&&z>-260)continue
 for(let j=-2;j<=2;j++)rock(clouds,0xffffff,x+j*15,y,z+rand()*8,20,9+rand()*12-Math.abs(j)*3,20)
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
function cloudBatch(g){
 batch(g)
 const material=g.children[0].material
 material.onBeforeCompile=shader=>{
 shader.uniforms.focus={value:runner.position}
 shader.vertexShader='varying vec3 cloudPos;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncloudPos=(modelMatrix*vec4(position,1.)).xyz;')
 shader.fragmentShader='varying vec3 cloudPos;uniform vec3 focus;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',`#include <clipping_planes_fragment>
 float nearest=min(distance(cameraPosition,cloudPos),distance(focus,cloudPos));
 float noise=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
 if(noise>smoothstep(2.,21.,nearest))discard;`)
 }
}
cloudBatch(clouds)
// Keep the island cloud bank clear of the caldera and its launch line.
const tradeClouds=group(scene)
for(let i=0;i<80;i++){
 const x=Math.sin(i*3.75)*465,z=Math.cos(i*.751)*480
 if(Math.hypot(x+276,z+278)<177||Math.abs(z+266)<69&&x<0||Math.abs(z-321)<52&&x<0)continue
 for(let j=-2;j<=2;j++)rock(tradeClouds,0xfffaff,x+j*12,127+21*Math.sin(i*9),z+5*Math.cos(j),16,12-3*Math.abs(j),14)
}
cloudBatch(tradeClouds)
const runner=group(scene)
const {body,limbs,wear,paint}=makeRunner()
runner.add(body)
const guide=dashGhost(body,limbs)
const motionTrail=afterimages(scene,body)
scene.add(guide)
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
 ['Basecamp',0,0,14,54],['Sunset Town',164,-80,20,48],['Pine Ridge',-148,-98,38,40],
 ['High Peak',-38,-214,25,54],['Windmill Hill',208,161,35,40],['Red Canyon',-216,135,24,51],
 ['Orchard Farm',0,245,10,34],['Sky Beacon',246,-242,54,32],['Hollow Keep',-255,-242,46,32]
]
// Explicit ownership keeps the whole mountain trail together and leaves
// interconnecting routes gold even when they skirt a named destination.
const palette=['#ff6c19','#ff489d','#28ed91','#e7ffff','#ac5bff','#ff3339','#a3ed22','#416eff','#e8a97d','#19e3e5','#12aaff','#ff68ed','#86ffd3','#ff385c']
const areas=[...regions,...yards].map(([name,x,z,,radius],i)=>{
 const color=palette[i],material=gold.clone()
 material.color.set(color);material.emissive.set(color);material.emissiveIntensity=.28
 return {name,x,z,radius,color,material,total:0,found:0}
})
const trails={name:'Trails',color:'#ffbb00',material:gold,total:0,found:0}
const coinGeometry=coinShape()
const coinAreas=riftSites.map(([name,x,z,,radius,total],i)=>{
 const color=palette[i]||'#ffbb00'
 const material=new T.MeshStandardMaterial({color,emissive:color,emissiveIntensity:.23,metalness:.29,roughness:.26,vertexColors:true})
 return {name,x,z,radius,total,found:0,color,material,coin:true,index:i}
})
const makeSlice=sliceGeometry()
const sliceAreas=isleSites.map(([name,x,z,radius,total,,,color],index)=>{
 const material=new T.MeshStandardMaterial({emissive:color,emissiveIntensity:.09,roughness:.31,vertexColors:true})
 return {name,x,z,radius,total,color,material,geometry:makeSlice(color),index,slice:true,found:0}
})
let area=trails,rift=false,isles=false,selectedWorld=0,worldIndex=0,limit=320,atlasScale=.68
let islandRoutes=[]
const drawEruption=islandEffects(scene)
function nearSummit(x,z){return isles?Math.hypot(x+276,z+278)<136:rift?Math.hypot(x,z)<116:Math.hypot(x-peakX,z-peakZ)<144}

function localArea(){
 if(isles){
 for(const r of rings)if(r.position.distanceToSquared(pos)<34)return r.area
 if(atLava(pos.x,pos.z))return sliceAreas[4]
 if(pos.z>430&&pos.x<340&&pos.x>-114)return sliceAreas[22]
 return sliceAreas.find(a=>Math.hypot(pos.x-a.x,pos.z-a.z)<a.radius)||sliceAreas[21]
 }
 if(rift){
 for(const r of rings)if(Math.hypot(pos.x-r.position.x,pos.z-r.position.z)<4)return r.area
 return coinAreas.find(a=>Math.hypot(pos.x-a.x,pos.z-a.z)<a.radius)||coinAreas.at(-1)
 }
 if(lakeRadius(pos.x,pos.z)<1.12)return areas[13]
 for(const r of rings)if(Math.abs(r.position.x-pos.x)<2&&Math.abs(r.position.z-pos.z)<2)return r.area
 if(pos.z<-99&&highlandDetail(pos.x,pos.z).distance<6)return areas[3]
 if(Math.abs(pos.z-120)<14&&pos.x>=4&&pos.x<=117)return areas[10]
 if(Math.abs(pos.z-135)<65&&Math.abs(pos.x-riverX(pos.z))<25)return areas[5]
 if(Math.hypot(pos.x-66,pos.z-181)<25)return areas[12]
 return areas.find(a=>Math.hypot(pos.x-a.x,pos.z-a.z)<a.radius)||trails
}
// One continuous high-resolution terrain surface. The trail is cut into its
// contours before the geometry and the physics height samples are generated.
const peakX=-38,peakZ=-214
const mountainWaypoints=[
 [-148,-98,38],[-127,-123,39],[-105,-147,42],[-113,-164,46],[-134,-190,51],
 [-130,-223,58],[-108,-252,64],[-82,-280,71],[-49,-294,76],[-12,-284,82],
 [14,-260,88],[25,-230,94],[18,-206,99],[4,-221,105],[0,-245,110],
 [-20,-262,116],[-53,-263,122],[-77,-248,127],[-87,-217,131],[-70,-196,137],
 [-62,-219,144],[-46,-238,150],[-28,-230,157],[-38,-214,162]
].map(([x,z,y])=>new T.Vector3(x,y,z))
const highland=new T.CatmullRomCurve3(mountainWaypoints)
highland.arcLengthDivisions=1500
const pathLength=highland.getLength()
const traverse=Array.from({length:181},(_,i)=>highland.getPointAt(i/180))
const stationDistances=[.13,.345,.54,.765,1]
const stations=stationDistances.map(t=>highland.getPointAt(t))
const breaks=[.065,.19,.278,.409,.478,.608,.69,.823,.912]
const mountainPath=[]
function highlandDetail(x,z){
 let d=Infinity,t=0,y=0,closest=0
 for(let i=1;i<traverse.length;i++){
 const a=traverse[i-1],b=traverse[i]
 if(Math.abs(a.x-x)>18||Math.abs(a.z-z)>18)continue
 const dx=b.x-a.x,dz=b.z-a.z
 const f=T.MathUtils.clamp(((x-a.x)*dx+(z-a.z)*dz)/(dx*dx+dz*dz),0,1)
 const q=(a.x+dx*f-x)**2+(a.z+dz*f-z)**2
 if(q<d){d=q;t=(i-1+f)/180;y=a.y+(b.y-a.y)*f;closest=i}
 }
 return {distance:Math.sqrt(d),t,y,closest}
}
function alpineHeight(x,z,base){
 const u=x-peakX,v=z-peakZ
 const r=Math.hypot(u*.92,v),a=Math.atan2(v,u)
 const blend=T.MathUtils.smoothstep(r,87,154)
 const rib=Math.sin(6*a+.032*r)*.064+Math.sin(11*a-.024*r)*.036
 const irregular=(Math.sin(x*.16+z*.08)*2.8+Math.cos(z*.31-x*.12)*1.45+Math.sin(x*.52+z*.24)*.84)
 const face=T.MathUtils.smoothstep(v,1,18)*(1-T.MathUtils.smoothstep(Math.abs(u-v*.38),8,29))
 const shoulder=1-T.MathUtils.smoothstep(r,10,106)
 const radius=r*(1+rib)
 let y=162-1.23*radius+irregular*T.MathUtils.smoothstep(r,5,23)
 y+=6*Math.cos(a*3)*Math.sin(r*.06)
 y-=face*shoulder*49
 // Satellite crags and saddles break up the silhouette.
 for(const [px,pz,h,k] of [[-96,-232,107,1.48],[9,-251,119,1.54],[-66,-164,76,1.35],[33,-183,77,1.42]]){
 y=Math.max(y,h-Math.hypot(x-px,z-pz)*k+irregular)
 }
 y=T.MathUtils.lerp(Math.max(base,y),base,blend)
 const trail=highlandDetail(x,z)
 if(trail.distance<13){
 const width=stationDistances.some(t=>Math.abs(t-trail.t)*pathLength<5)?4.8:2.75
 const edge=T.MathUtils.smoothstep(trail.distance,width,12)
 let cut=0
 for(let i=0;i<breaks.length;i++){
 const gap=i%3===0?7:4
 const along=Math.abs(trail.t-breaks[i])*pathLength
 cut=Math.max(cut,(1-T.MathUtils.smoothstep(along,gap-1.6,gap+1.4))*(9+i%3*3))
 }
 y=T.MathUtils.lerp(trail.y-cut,y,edge)
 }
 return T.MathUtils.lerp(162,y,T.MathUtils.smoothstep(r,5.5,9))
}
const gridAxis=(a,b)=>{
 const out=[]
 for(let x=-400;x<=400;x+=x>=a&&x<b?1:2)out.push(x)
 return out
}
const wideGrid=Array.from({length:481},(_,i)=>i*2.25-540)
const localX=gridAxis(-164,76),localZ=gridAxis(-320,-92)
let xGrid=localX,zGrid=localZ,stride=xGrid.length
const heights=new Float32Array(stride*zGrid.length)
const flooded=new Uint8Array(heights.length)
const park=waterPark()
const fieldFloor={kind:'field',y:0}
const route=[]
let terrain
function axisIndex(x,a,b){
 if(isles)return (x+540)/2.25
 return x<a?(x+400)/2:(a+400)/2+(x<b?x-a:b-a+(x-b)/2)
}
function height(x,z){

 const u=axisIndex(x,-164,76),v=axisIndex(z,-320,-92),i=Math.floor(u),j=Math.floor(v)
 const a=u-i,b=v-j,k=i+stride*j
 return a+b<=1?heights[k]*(1-a-b)+heights[k+1]*a+heights[k+stride]*b:
 heights[k+stride+1]*(a+b-1)+heights[k+1]*(1-b)+heights[k+stride]*(1-a)
}
// Each flight links two ridgelines. Use the same mesh for feet and flight clearance.
function ridgeFloor(x,z){
 const ripple=Math.sin(x*.18+z*.12)*3+Math.cos(z*.225)*2+Math.sin(x*.54-z*.38)*1.5
 // The high paths run above forested spurs, with a tidal inlet winding
 // between them. Keep cliffs clear of both the pads and the final glide.
 const u=x+mode*57,v=z-mode*23
 const inlet=Math.abs(x+23*Math.sin(z*.034+mode)-42)
 const noise=Math.sin(u*.037)*Math.cos(v*.05)+.53*Math.sin(v*.087+u*.014)
 const slope=2.5+.42*Math.cos(x*.086+z*.071)
 let top=10+3*noise-16*(1-T.MathUtils.smoothstep(inlet,6,28)),limit=Infinity,nearest=Infinity
 for(const p of platforms){
 if(p.kind==='start')continue
 const dx=Math.max(0,Math.abs(x-p.x)-p.w*.5)
 const dz=Math.max(0,Math.abs(z-p.z)-p.d*.5)
 const d=Math.sqrt(dx*dx+dz*dz)
 limit=Math.min(limit,p.y-12+Math.max(0,d-14)*2)
 nearest=Math.min(nearest,d)
 top=Math.max(top,p.y-13-d*slope+ripple)
 }
 const peak=airSchool()||mode===15?19:mode===4||mode===5?104:mode===14?46:72
 const fold=(.54+.31*noise+.13*Math.cos(v*.022+u*.041))*peak+ripple*.46
 const bluff=T.MathUtils.smoothstep(nearest+noise*2,17,68)*T.MathUtils.smoothstep(inlet,5,34)
 return Math.min(limit,Math.max(top,top+(fold-top)*bluff))
}
// Water planes follow the same terrain triangles as collision. Shorelines
// are clipped by depth, including where the river bends under a bridge.
const waterMaterial=new T.ShaderMaterial({
 transparent:true,depthWrite:false,side:T.DoubleSide,
 uniforms:{time:{value:0},ocean:{value:false},mist:{value:.005}},
 vertexShader:`attribute float depth;varying float v;varying vec2 p;
 void main(){v=depth;p=position.xz;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
 fragmentShader:`varying float v; varying vec2 p;uniform float time;uniform bool ocean;uniform float mist;
 void main(){
 float ripple=sin(p.y*4.+time*2.+sin(p.x*.87+time))+sin(p.x*1.9-time+p.y*3.);
 // v measures depth to the bed in metres, including interpolated shores.
 float depth=smoothstep(.15,5.6,v);
 vec3 color=mix(vec3(.1,.83,.72),vec3(.006,.22,.37),depth);
 color=mix(color,vec3(.002,.088,.22),smoothstep(5.6,13.,v));
 color+=.23*smoothstep(1.77,2.,ripple)+.32*(1.-smoothstep(.05,.45,v+.13*ripple));
 gl_FragColor=vec4(color,mix(.39,.52,depth));
 if(ocean){
 float d=distance(cameraPosition.xz,p);
 float reef=.5+.5*sin(p.x*.034+sin(.1*p.y))*cos(.061*p.y);
 vec3 tropical=mix(vec3(.005,.49,.53),vec3(.006,.119,.272),smoothstep(2.,14.,v-reef*3.));
 float glint=.19*smoothstep(1.78,2.,ripple)*(1.-smoothstep(24.,136.,d));
 color=mix(color,tropical+glint,smoothstep(.1,1.6,v));
 float distanceToEye=length(vec3(cameraPosition.xz-p,cameraPosition.y-5.));
 float haze=max(1.-exp(-pow(distanceToEye*mist,2.)),smoothstep(418.,717.,d));
 gl_FragColor=vec4(mix(color,vec3(.345,.831,.855),haze),mix(mix(.36,.58,depth),1.,haze));
 }
 #include <colorspace_fragment>
 }`
})
const waterMesh=new T.Mesh(new T.BufferGeometry(),waterMaterial)
// The surface stays translucent over a swimmer or a jetty. Tint objects
// below it in two passes, fading the bed out completely by 5.6 m.
// All three draws share the clipped shoreline and test against scene depth.
const waterLayers=[1.45,3.65].map((level,i)=>{
 const material=new T.ShaderMaterial({
 transparent:true,depthWrite:false,
 uniforms:{level:{value:level}},
 vertexShader:waterMaterial.vertexShader,
 fragmentShader:`varying float v;uniform float level;
 void main(){
 float depth=smoothstep(level,5.6,v);
 vec3 color=mix(vec3(.022,.49,.47),vec3(.006,.22,.37),smoothstep(1.45,5.6,v));
 color=mix(color,vec3(.002,.088,.22),smoothstep(5.6,13.,v));
 gl_FragColor=vec4(color,depth*(level<2.?.65:1.));
 #include <colorspace_fragment>
 }`
 })
 const layer=new T.Mesh(waterMesh.geometry,material)
 layer.position.y=-level
 layer.renderOrder=-2-i
 return layer
})
waterMesh.renderOrder=-1
scene.add(waterMesh,...waterLayers)
function waterAt(x,z){
 if(mode>0&&mode<4)return -.65
 return mode===16&&inTarn(x,z)?lakeLevel:waterline
}
function fillWater(geo){
 waterMaterial.uniforms.ocean.value=isles||!!mode
 for(const layer of [waterMesh,...waterLayers])layer.visible=true
 // Flood only connected triangles from known water sources, never isolated
 // low meadows. Edges use the exact intersections with the terrain mesh.
 flooded.fill(0)
 const stack=[]
 function flood(k){
 if(k>=0&&k<stride*zGrid.length&&!flooded[k]&&heights[k]<waterAt(xGrid[k%stride],zGrid[Math.floor(k/stride)])){
 flooded[k]=1;stack.push(k)
 }
 }
 if(rift||isles||mode){for(let k=0;k<stride*zGrid.length;k++)flood(k)}
 else for(const [x,z] of [[-220,12]])flood(Math.round(axisIndex(x,-164,76))+stride*Math.round(axisIndex(z,-320,-92)))
 while(stack.length){
 const k=stack.pop()
 for(const delta of [-1,1,stride,-stride,stride-1,1-stride])flood(k+delta)
 }
 const points=[],depth=[],indices=geo.index.array,coords=geo.attributes.position
 for(let i=0;i<indices.length;i+=3){
 if(!flooded[indices[i]]&&!flooded[indices[i+1]]&&!flooded[indices[i+2]])continue
 const poly=[]
 const source=flooded[indices[i]]?indices[i]:flooded[indices[i+1]]?indices[i+1]:indices[i+2]
 const level=waterAt(coords.getX(source),coords.getZ(source))
 for(let j=0;j<3;j++){
 const a=indices[i+j],b=indices[i+(j+1)%3]
 const x=coords.getX(a),z=coords.getZ(a)
 if(flooded[a])poly.push([x,z,level-heights[a]])
 if(flooded[a]!==flooded[b]){
 const t=(level-heights[a])/(heights[b]-heights[a])
 poly.push([T.MathUtils.lerp(x,coords.getX(b),t),T.MathUtils.lerp(z,coords.getZ(b),t),0])
 }
 }
 for(let j=2;j<poly.length;j++)for(const [x,z,d] of [poly[0],poly[j-1],poly[j]]){
 points.push(x,level,z);depth.push(d)
 }
 }
 if(isles||mode){
 // Carry open sea past the playable bounds to the hazy horizon.
 function openSea(x,z,u,v){
 for(const [a,b] of [[x,z],[x,v],[u,z],[x,v],[u,v],[u,z]]){
 points.push(a,waterAt(a,b),b);depth.push(17)
 }
 }
 const edge=isles?wideGrid.at(-1):400
 openSea(-1400,-1400,1400,-edge);openSea(-1400,edge,1400,1400)
 openSea(-1400,-edge,-edge,edge);openSea(edge,-edge,1400,edge)
 }
 waterMesh.geometry.dispose()
 waterMesh.geometry=new T.BufferGeometry()
 for(const layer of waterLayers)layer.geometry=waterMesh.geometry
 waterMesh.geometry.setAttribute('position',new T.Float32BufferAttribute(points,3))
 waterMesh.geometry.setAttribute('depth',new T.Float32BufferAttribute(depth,1))
}
const spray=waterSpray(scene)
let swimming=false,cutAway=false,victoryLeft=0
function wet(x,z){
 if(height(x,z)>=waterAt(x,z))return false
 const u=axisIndex(x,-164,76),v=axisIndex(z,-320,-92)
 const i=Math.floor(u),j=Math.floor(v),k=i+j*stride
 return !!(flooded[k+1]||flooded[k+stride]||flooded[u-i+v-j<=1?k:k+1+stride])
}
// Use depth at the feet, including the interpolated shoreline.
function deepWater(x,z){return wet(x,z)&&waterAt(x,z)-height(x,z)>=.93}
function splash(drop){
 spray.impact(pos,waterAt(pos.x,pos.z),drop)
 hover=powerHold=null;dash=null;boostJump=autoChute=false;abilities.charge=null;abilities.auto=null
 clearFlight();swimming=true;cutAway=false;ground=climb=pivot=null
 buffer=grace=edgeTime=wallTime=runTime=0
 pace=chain=0;hideFlow();vy=-Math.min(17,Math.sqrt(Math.max(0,drop))*1.9)
 pos.y=apex=waterAt(pos.x,pos.z)
 actionTime=0
}
function swim(dt,dx,dz){
 if(buffer>0&&pos.y>=waterline-1){
 swimming=false;buffer=0;vy=8;apex=pos.y;body.position.y=body.rotation.x=0;return
 }
 buffer=0
 vx=dx*WALK;vz=dz*WALK
 move('x',vx*dt);move('z',vz*dt)
 const bed=height(pos.x,pos.z)
 if(!deepWater(pos.x,pos.z)){
 swimming=false;fieldFloor.y=bed;finishLanding(fieldFloor);apex=bed
 body.rotation.x=body.position.y=0
 return
 }
 const surface=waterline-.92
 vy=Math.min(3.8,vy+dt*22)
 pos.y=Math.max(bed,pos.y+vy*dt)
 if(pos.y<=bed)vy=Math.max(0,vy)
 if(vy>=0&&pos.y>=surface){pos.y=Math.max(surface,bed);vy=0}
 camY=T.MathUtils.damp(camY,Math.max(pos.y,waterline-1.6),7,dt)
 if(dx||dz)runner.rotation.y=Math.atan2(-dx,-dz)
 phase+=dt*5
 body.rotation.x=-.58;body.position.y=.17+.07*Math.sin(phase)
 for(const {leg,arm,k} of limbs){
 leg.rotation.x=k*.38*Math.sin(phase)
 arm.rotation.z=k*(.98+.42*Math.sin(phase));arm.rotation.x=.9*Math.cos(phase)
 }
}

function landscape(){
 if(terrain){scene.remove(terrain);terrain.geometry.dispose();terrain.material.dispose()}
 const geo=new T.PlaneGeometry(800,800,stride-1,zGrid.length-1).rotateX(-Math.PI/2)
 const coords=geo.attributes.position,colors=[]
 for(let i=0;i<coords.count;i++){
 const x=xGrid[i%stride],z=zGrid[Math.floor(i/stride)]
 coords.setX(i,x);coords.setZ(i,z)
 const span=isles?1080:800
 geo.attributes.uv.setXY(i,.5+x/span,.5-z/span)
 if(isles){
 const y=islandFloor(x,z)
 heights[i]=y;coords.setY(i,y)
 islandColor(x,y,z).toArray(colors,i*3)
 continue
 }
 if(rift){
 const y=basin(x,z)
 heights[i]=y;coords.setY(i,y)
 sandColor(x,y,z).multiplyScalar(.94+rand()*.095).toArray(colors,i*3)
 continue
 }
 let y
 if(mode)y=hasLagoon(mode)?-7+2*Math.cos(x*.043)*Math.sin(z*.072):mode>3?ridgeFloor(x,z):foothillHeight(mode,x,z)
 else{
 y=5+4*Math.sin(x*.046)*Math.cos(z*.032)+3*Math.cos(z*.075+x*.02)
 y+=relief(x,z)
 for(const [,cx,cz,h,r] of regions){
 const d=Math.hypot(cx-x,cz-z)
 const w=1-T.MathUtils.smoothstep(d,r,r+90)
 y=T.MathUtils.lerp(y,h,w)
 }
 for(const [,cx,cz,h,r] of regions)if(Math.hypot(cx-x,cz-z)<r)y=h
 y=valleyFloor(x,z,Math.max(6.6,y))
 if(Math.hypot(x-peakX,z-peakZ)<166)y=alpineHeight(x,z,y)
 if(Math.hypot(x,z)>33)y=approachTerrain(x,z,y)
 }
 if(hasLagoon(mode))for(const [u,v,r,h] of [[-78,82,37,40],[-255,-88,58,61],[184,123,52,35],[129,-226,48,39],[-245,221,39,28]]){
 const q=Math.hypot(x-u,z-v)/r
 if(q<1)y=Math.max(y,h*(1-q)+Math.sin(x*.42)*2-4)
 }
 if(mode===5)y=canyonBed(x,z,y)
 if(mode===28)y=-8+Math.min(1,Math.max(0,(Math.hypot(x-181,z-26)-48)/32))*(y+8)
 if(mode===16)y=tidalHeight(x,z,y)
 if(mode){
 // Fold the perimeter into an offshore shelf. A wavy coast replaces the
 // straight mesh edges, with open sea beyond the last terrain triangle.
 const edge=Math.max(Math.abs(x),Math.abs(z))+.19*Math.min(Math.abs(x),Math.abs(z))
 y=T.MathUtils.lerp(y,-14,T.MathUtils.smoothstep(edge+8*Math.sin(.051*x+.039*z),329,393))
 }
 heights[i]=y;coords.setY(i,y)
 const c=new T.Color(0x92c957).lerp(new T.Color(0x479b68),Math.min(1,y/48))
 if(y>46)c.lerp(new T.Color(0x72845b),T.MathUtils.smoothstep(y,46,70))
 if(y>65)c.lerp(new T.Color(0x79889c),T.MathUtils.smoothstep(y,65,98))
 if(y>96)c.lerp(new T.Color(0xf3f9ff),T.MathUtils.smoothstep(y+5*Math.sin(x*.31+z*.16),98,138))
 if(!mode&&Math.hypot(x+128,z+115)<90)c.lerp(new T.Color(0x277542),.46)
 if(!mode&&Math.hypot(x+216,z-135)<65)c.set(0xe3ae70)
 if(mode>3&&y<8)c.lerp(new T.Color(0xe6c780),1-T.MathUtils.smoothstep(y,5,8))
 if(!mode&&(Math.hypot((x-62)*.82,z-120)<54||lakeRadius(x,z)<1.16||bankDistance(x,z)<3))c.lerp(new T.Color(0xe6c780),1-T.MathUtils.smoothstep(y,5,7.6))
 if(mode===2)c.set(0xd69b5e).lerp(new T.Color(0xb65a37),T.MathUtils.smoothstep(y,6,24))
 if(mode===3)c.set(0x97b9c6).lerp(new T.Color(0xf2f7ff),T.MathUtils.smoothstep(y,1,16))
 c.multiplyScalar(.94+rand()*.1).toArray(colors,i*3)
 }
 fillWater(geo)
 geo.computeVertexNormals()
 for(let i=0;i<coords.count;i++){
 const ny=geo.attributes.normal.getY(i)
 if(isles){
 if(ny<.78)islandColor(coords.getX(i),coords.getY(i),coords.getZ(i),ny).toArray(colors,i*3)
 continue
 }
 if(rift){
 if(ny<.77)sandColor(coords.getX(i),coords.getY(i),coords.getZ(i),ny).toArray(colors,i*3)
 continue
 }
 if(ny<.69){
 const c=new T.Color(0x556077).lerp(new T.Color(0x938b80),ny)
 if(mode===2)c.set(0xa54a2a)
 if(!mode&&Math.abs(coords.getX(i)+216)<50&&Math.abs(coords.getZ(i)-135)<90)c.set(0xb15d3a)
 c.multiplyScalar(.84+.15*Math.sin(coords.getY(i)*.85)).toArray(colors,i*3)
 }
 }
 geo.setAttribute('color',new T.Float32BufferAttribute(colors,3))
 terrain=new T.Mesh(geo,new T.MeshStandardMaterial({vertexColors:true,flatShading:true}))
 terrain.receiveShadow=true;scene.add(terrain)
}
// Paint paths directly onto the terrain so they conform to every slope.
const roadCanvas=document.createElement('canvas')
roadCanvas.width=roadCanvas.height=3072
const paving=new T.CanvasTexture(roadCanvas)
paving.colorSpace=T.SRGBColorSpace
function roads(){
 const c=roadCanvas.getContext('2d')
 c.setTransform(3.84,0,0,3.84,1536,1536);c.clearRect(-400,-400,800,800)
 c.lineCap='round'
 if(isles){c.scale(800/1080,800/1080);paintIsles(c);paving.needsUpdate=true;return}
 if(rift){paintPaths(c);paving.needsUpdate=true;return}
 function line(x,z,u,v,width,color){
 c.beginPath();c.moveTo(x,z);c.lineTo(u,v);c.lineWidth=width;c.strokeStyle=color;c.stroke()
 }
 if(!mode){
 for(const [id,path] of routes.entries()){
 c.beginPath()
 for(const p of path)c.lineTo(p.x,p.z)
 for(const [width,color] of ([0,1,4,6,7,10,11].includes(id)?[[4.9,'#ab8758'],[3.9,'#e2bb80']]:[[8.4,'#dbbf92'],[6.6,'#737c83'],[.22,'#fff5c9']])){
 c.setLineDash(width<1?[3,4]:[])
 c.strokeStyle=color;c.lineWidth=width;c.stroke()
 }
 c.setLineDash([])
 }
 for(let j=1;j<traverse.length;j++){
 if(breaks.some(t=>Math.abs(t-j/180)*pathLength<8))continue
 const p=traverse[j-1],q=traverse[j]
 line(p.x,p.z,q.x,q.z,3.5,p.y>112?'#96b1c5':'#d9b477')
 }
 // Footpaths connect trailheads to the nearest junctions.
 for(const [x,z,u,v] of [[-140,9,-159,10],[-143,40,-160,37],[-302,14,-290,10],[-302,-14,-283,-15],[-297,46,-283,41],[0,27,14,30],[38,262,34,238],[-48,-40,-65,-52]]){
 line(x,z,u,v,3,'#dbb680')
 }
 line(-13,104,8,120,3.6,'#ebce94')
 line(114,120,124,120,3.6,'#ebce94')
 line(-42,8,38,8,4,'#e8c993');line(0,-42,0,28,5,'#e8c993')
 for(const id of [4,6]){
 const [,x,z]=regions[id]
 c.fillStyle='#ccae76';c.fillRect(x-25,z-16,50,32)
 }
 townGrid(c,164,-80)
 }else{
 if(mode===16)paintAscent(c)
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
 const lavaRock=isles
 terrain.material.customProgramCacheKey=()=>lavaRock?'solara':'highlands'
 terrain.material.onBeforeCompile=shader=>{
 shader.uniforms.paths={value:paving}
 shader.vertexShader='varying vec2 trailUV;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n trailUV=uv;')
 shader.fragmentShader='uniform sampler2D paths; varying vec2 trailUV;\n'+shader.fragmentShader.replace('#include <color_fragment>','#include <color_fragment>\n vec4 track=texture2D(paths,trailUV); diffuseColor.rgb=mix(diffuseColor.rgb,track.rgb,track.a);')
 if(lavaRock)shadeBrasa(shader,waterMaterial.uniforms.time)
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
 return nearRoad(x,z)
 }
 const species=Array.from({length:10},()=>[])
 function plant(x,z,h,type){
 const y=height(x,z)
 if(mode&&(wet(x,z)||mode>3&&mode!==16&&y>60))return
 if(!mode&&!worldIndex&&(wet(x,z)||y>88||z< -90&&highlandDetail(x,z).distance<4))return
 species[type].push([x,y-h*.05,z,h])
 if(type<6)platforms.push({x,z,y:y+h*.63,w:h*.084,d:h*.084,kind:'tree'})
 }
 if(isles){
 for(let i=0;i<25200;i++){
 const x=(rand()-.5)*973,z=(rand()-.5)*973,y=height(x,z)
 if(y<6.9||y>101||atLava(x,z)||Math.hypot(x-392,z-399)<12)continue
 const tree=i%3===0
 if(near(x,z,tree?3:1.3)||Math.abs(height(x+1,z)-y)+Math.abs(height(x,z-1)-y)>.93)continue
 if(tree){
 if(streets.some(path=>path.some(p=>Math.abs(x-p.x)<4&&Math.abs(z-p.z)<4))||islandPaths.some(path=>path.some(p=>Math.abs(x-p.x)<3.5&&Math.abs(z-p.z)<3.5)))continue
 const orchard=Math.hypot(x-285,z-278)<69
 const t=orchard?4:y<14||rand()<.32?i%2:rand()<.17?3:rand()<.5?5:2
 plant(x,z,6+rand()*(y>27?15:10),t)
 }else plant(x,z,.64+rand()*2.35,6+i%4)
 }
 for(const [x,z] of [[381,400],[398,386],[368,393],[400,407],[386,373],[360,380]])plant(x,z,12+rand()*5,0)
 }else if(rift){
 for(let i=0;i<8000;i++){
 const x=(rand()-.5)*648,z=(rand()-.5)*648,y=height(x,z)
 const tree=i%4===0
 if(y<5.6||y>79||Math.hypot(x,z)<112||Math.hypot(x+258,z-256)<12||byPath(x,z)||near(x,z,tree?3:1))continue
 if(Math.abs(height(x+1,z)-y)+Math.abs(height(x,z+1)-y)>1.12)continue
 if(tree){
 if(y<13||x>180&&z< -176)plant(x,z,6+rand()*9,rand()<.86?0:3)
 else if(rand()<.47)plant(x,z,2+rand()*3,2)
 }else{
 const crystal=Math.hypot(x-76,z-246)<87
 plant(x,z,crystal?1+4*rand():.48+rand()*1.65,crystal?9:rand()<.4?8:i%3?6:7)
 }
 }
 for(const [x,z] of [[-270,245],[-245,262],[-240,250],[-268,232],[-217,249]])plant(x,z,9+rand()*5,0)
 }else{
 if(!mode){
 for(const [x,z] of [[25,119],[55,125],[89,116]])plant(x,z,5.6,2)
 for(let i=0;i<90;i++){
 const a=i*2.4,r=56+Math.sin(i*35)*6
 const x=62+r*Math.cos(a)*1.14,z=120+r*Math.sin(a)*.87
 if(z>154||nearRoad(x,z)||near(x,z,4)||Math.abs(z-120)<9)continue
 plant(x,z,3.7+2.2*Math.sin(i),i%3)
 }
 }
 if(!mode)for(let i=0;i<105;i++){
 const a=i*2.4,x=-220+Math.cos(a)*(65+7*Math.sin(i)),z=10+Math.sin(a)*61
 if(near(x,z,4)||nearRoad(x,z)||wet(x,z))continue
 plant(x,z,5+2*Math.sin(i*2),i%4)
 }
 if(!mode)for(const [x,z,h,t] of [[-9,-7,8,2],[11,-10,8,0],[-15,-18,8,4],[15,-22,7,3],[-14,6,7,0],[16,4,7,2],[-29,-34,8,5]])plant(x,z,h,t)
 for(let i=0;i<(mode?2000:6500);i++){
 const x=(rand()-.5)*(mode?305:646),z=(rand()-.5)*(mode?285:646)
 const forest=!mode&&Math.hypot((x+128)*1.12,z+116)<94
 const desert=mode===2||!mode&&Math.hypot(x+216,z-135)<72
 const pine=forest||z< -168||mode===3
 const tree=i%4===0||forest&&i%3===0
 if(!mode&&(Math.hypot(x+255,z+242)<24||Math.hypot(x-66,z-180)<18||Math.abs(x-164)<36&&Math.abs(z+80)<36||Math.abs(x+38)<34&&Math.abs(z+246)<36))continue
 if(airSchool()&&route.slice(1).some(p=>Math.hypot(x-p.x,z-p.z)<44))continue
 if(near(x,z,tree?3:.42)||onRoad(x,z)||!mode&&Math.hypot(x+21,z+2)<6)continue
 if(tree){
 if(!mode&&!forest&&(Math.sin(x*.057)+Math.cos(z*.05)<-.48||Math.hypot(x,z)<36))continue
 if(desert){plant(x,z,1+rand()*2,9);continue}
 plant(x,z,(pine?8:5)+rand()*(forest?11:7),pine?Math.floor(rand()*2):mode===2?3+Math.floor(rand()*2):2+Math.floor(rand()*4))
 }else plant(x,z,desert?1+rand():.45+rand()*.9,desert?9:6+Math.floor(rand()*3))
 }
 if(mode===16)for(let i=0;i<900;i++){
 const x=rand()*260-56,z=-320+rand()*159
 const y=height(x,z)
 if(y<38||wet(x,z)||near(x,z,3)||onRoad(x,z)||Math.abs(x-1)<14&&z> -276)continue
 if(Math.abs(y-height(x+1,z))+Math.abs(y-height(x,z+1))>1.85)continue
 plant(x,z,4+rand()*7,i%2)
 }
 // Concentrate tall pines on both sides of the mountain approach.
 if(!mode)for(let i=0;i<580;i++){
 const t=rand(),side=(rand()-.5)*100,x=-148+110*t+side,z=-98-148*t+side*.7
 if(t>.79||near(x,z,3)||onRoad(x,z))continue
 plant(x,z,7+rand()*13,i%2)
 }
 }
 for(let t=0;t<10;t++){
 const g=new T.Group()
 if(isles)plantIsles(t,g,{mesh,box,rock},riftPlant)
 else if(rift)riftPlant(t,g,{mesh,box,rock})
 else if(t<6){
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
 // Stipple only vegetation along the line of sight. Solid collision meshes keep their depth.
 if(t<10){
 const focus={value:runner.position}
 m.material.onBeforeCompile=shader=>{
 shader.uniforms.runnerFocus=focus
 shader.vertexShader='varying vec3 plantWorld;\n'+shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\n plantWorld=(modelMatrix*instanceMatrix*vec4(position,1.)).xyz;')
 shader.fragmentShader='uniform vec3 runnerFocus; varying vec3 plantWorld;\n'+shader.fragmentShader.replace('#include <clipping_planes_fragment>',[
 '#include <clipping_planes_fragment>',
 'vec3 eyeLine=runnerFocus+vec3(0.,1.,0.)-cameraPosition;',
 'float t=clamp(dot(plantWorld-cameraPosition,eyeLine)/max(dot(eyeLine,eyeLine),.001),0.,1.);',
 'float fade=smoothstep(.62,1.95,length(plantWorld-cameraPosition-eyeLine*t));',
 'float hash=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));',
 'if(hash>mix(.035,1.,fade))discard;'
 ].join('\n'))
 }
 }

 species[t].forEach(([x,y,z,h],i)=>{
 const mat=new T.Matrix4().makeRotationY(rand()*6.28).scale(new T.Vector3(h,h,h)).setPosition(x,y,z)
 m.setMatrixAt(i,mat)
 })
 m.castShadow=t<6;m.receiveShadow=true;grove.add(m)
 }
}
function collectible(x,y,z){
 const r=new T.Mesh(isles?area.geometry:rift?coinGeometry:ringGeometry,mode?gold:area.material)
 if(!mode){r.area=area;if(!worldIndex)area.total++}
 r.position.set(x,y+1.13,z);world.add(r);rings.push(r)
}
function platform(x,y,z,w=4,d=4,kind='deck',collect=true,base=!mode&&area===areas[0]?14:0){
 const p={x,y:y+base,z,w,d,kind};platforms.push(p)
 const g=group(blocks,x,base,z)
 if(mode&&mode<4&&kind!=='start'){
 // Extend piers below the riverbed, even on the deepest bend.
 for(const side of [-1,1])box(g,0x5f584e,side*(w*.5-.65),-3.3,0,.9,7.1,d*.76)
 }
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
 for(const l of [-1,1])box(g,0x633d23,k*(w/2-.36),y*.5-.145,l*(d/2-.4),.54,y-.29,.54)
 }
 }else if(kind==='masonry'){
 box(g,0x8b887d,0,y/2-.15,0,w,y-.30,d)
 for(let j=1;j<y-.3;j+=1.35){
 box(g,0x706e68,0,j,0,w+.025,.062,d+.025)
 for(const k of [-1,1]){
 for(let u=-w/2+1+(j%2);u<w/2;u+=2.65)box(g,0x77746b,u,j-.52,k*d/2,.052,1.03,.042)
 }
 }
 box(g,0xc4b69e,0,y-.17,0,w+.14,.34,d+.14,.06)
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
 for(let h=4;h<Math.min(y-1,32);h+=5){
 const bevel=mesh(g,new T.CylinderGeometry(w*.66,w*.86,7,7),h%2?0x697888:0x798495,0,y-h-3,0)
 bevel.rotation.y=h
 }
 }else if(kind==='rock'){
 box(g,stone,0,y/2-.065,0,w,y-.13,d,Math.min(y*.25,.36))
 box(g,mode===3?0xe9f8ff:mode===2?0xc59245:0x82b345,0,y-.105,0,w+.06,.22,d+.06,.104)
 }else if(kind==='house'){
 box(g,[0xe7af69,0xe38153,0xffe0a6,0xd67556][Math.floor(rand()*4)],0,y/2-.085,0,w,y-.17,d)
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
 box(g,wood,0,y/2-.125,0,w-.04,y-.25,d-.04)
 for(let i=0;i<4;i++){
 const side=group(g);side.rotation.y=i*Math.PI/2
 const a=i%2?d:w,b=(i%2?w:d)/2
 for(const k of [-1,1])box(side,plank,k*(a/2-.11),y*.5-.13,b,.21,y-.26,.1)
 box(side,plank,0,y*.5,b,Math.hypot(a-.25,y-.23),.16,.095).rotation.z=Math.atan2(y-.23,a-.25)
 }
 }else{
 box(g,wood,0,y/2,0,w-.35,y-.1,d-.35)
 for(let i=0;i<4;i++){
 const side=group(g);side.rotation.y=i*Math.PI/2
 const a=i%2?d:w,b=(i%2?w:d)/2
 for(const k of [-1,1])box(side,0x643e28,k*(a/2-.2),y*.5-.13,b-.15,.3,y-.26,.3)
 for(let h=.18;h<y-.35;h+=.39)box(side,0xb36b39,0,h,b-.17,a-.65,.35,.07)
 }
 }
 box(g,pad?navy:plank,0,y-.13,0,w,.26,d)
 for(let j=-d/2+.38;j<d/2;j+=.4)box(g,wood,0,y+.003,j,w-.59,.018,.018)
 for(const k of [-1,1]){
 box(g,orange,k*(w/2-.13),y-.11,0,.30,.27,d+.08)
 box(g,orange,0,y-.13,k*d/2,w-.54,.24,.04)
 box(g,white,k*(w/2-.47),y-.12,d/2+.026,.2,.24,.02)
 }
 if(pad)for(const k of [-1,1])for(let i=0;i<2;i++)box(g,orange,k*.54,y+.038,-.34+i*.69,1.32,.018,.35).rotation.y=-k*.52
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
function roadBridge(x,z,y,w){
 // The thin span can be swum under.
 platforms.push({x,z,y,w,d:8,kind:'bridge',road:true})
 box(blocks,0x667280,x,y-.34,z,w,.68,8)
 for(let u=-w/2+2;u<w/2;u+=6)box(blocks,cream,x+u,y+.02,z,3,.04,.18)
 for(const k of [-1,1]){
 box(blocks,0xe5ce9f,x,y-.3,z+k*3.78,w,.84,.44)
 for(let u=-w/2+2;u<w/2;u+=8){
 box(blocks,navy,x+u,y+.44,z+k*3.78,.24,1,.24)
 box(blocks,orange,x+u,y+.84,z+k*3.78,.27,.22,.27)
 }
 box(blocks,wood,x,y+.7,z+k*3.78,w,.14,.14)
 for(let u=-w/2+10;u<w/2;u+=20){
 mesh(blocks,new T.CylinderGeometry(.71,1.1,20,8),0x908885,x+u,y-10,z+k*2.75)
 box(blocks,0x494a50,x+u,y-1,z+k*2.75,2,1,2.5)
 }
 }
}
function castle(){
 const x=-255,z=-242,h=46
 function stonework(u,v,rise,w,d,tower=false){
 const p=platform(x+u,rise,z+v,w,d,'masonry',false,h)
 if(tower){
 for(const k of [-1,1]){
 for(let j=3;j<rise-1;j+=4){
 box(blocks,0x253440,p.x+k*1.55,h+j,p.z+d/2,.45,1.68,.1)
 box(blocks,0x253440,p.x+w/2,h+j,p.z+k*1.55,.1,1.68,.45)
 }
 for(let i=-1;i<=1;i++)if(i!==0||k===-1)box(blocks,0xbeb69f,p.x+i*(w/2-.55),p.y+.47,p.z+k*(d/2-.55),1.1,.94,1.1)
 }
 }
 return p
 }
 for(const k of [-1,1]){
 stonework(k*16,17,k===1?9:6,7,7,true)
 stonework(k*8.5,18,5,8,3)
 stonework(k*18,3,k===1?14:7,3,20)
 stonework(k*17,-17,k===1?17:11,8,8,true)
 stonework(k*9,-18,k===1?15:12,7,3)
 }
 // Broken gatehouse, banners and inner colonnade.
 for(const k of [-1,1]){
 box(blocks,0xa3372f,x+k*6,h+3,z+19.58,1.45,3,.12)
 box(blocks,0xe8ba5e,x+k*6,h+3,z+19.67,.24,3,.08)
 for(let j=0;j<3;j++)box(blocks,0xbcb29c,x+k*(4.1-j*.48),h+4+j*.53,z+18,1.2,.55,3)
 }
 for(let j=0;j<8;j++){
 const a=j*.78
 rock(blocks,0x8d8773,x+Math.sin(a)*3,h+.36,z+10+Math.cos(a)*2,.88,.7,.9)
 }
 // Slow rubble climb, fast gallery, broken battlement and a final reversal.
 const path=[[-6,10,1.4,4,4],[-12,7,2.9,4,4],[-11,0,4.5,3,5],[-13,-8,6,5,4],[-7,-10,7.5,4,3],[1,-10,8.3,5,3],[10,-10,9.4,5,4],[11,-3,11,4,4],[11,5,12.6,4,5],[10,11,14,4,4],[4,11,15.6,4,3],[2,4,17,3,4],[-5,3,18.3,4,3],[-4,-3,20,7,8]]
 path.forEach(([u,v,y,w,d],i)=>{
 const p=i===5||i===11?platform(x+u,y,z+v,w,d,'bridge',false,h):stonework(u,v,y,w,d,i===13)
 collectible(p.x,p.y,p.z)
 })
 practice('Hollow Keep','Follow the broken gallery',platforms.slice(-path.length))
 flag(x-6,h+20,z-5)
}
// Optional local runs. Start at either mint gate. Each direction has its own record.
// Leaving the area clears the attempt without interrupting exploration.
const riftAir=riftFlights(scene),isleAir=islandFlights(scene)
let descent=riftAir
const runs=[]
// Keep the exact record keys even when a level unloads the playground.
const practiceRecords=new Set()
const practiceKey=(name,dir)=>(isles?'skybound-isles-run-':rift?'skybound-rift-run-':'valley-')+name+(dir<0?'-reverse':'')
const airSchool=()=>mode===11||mode===27||mode===28
const gateCount=()=>mode?(route.at(-1)?.order||0)/4:0
const checkpoints=()=>gateCount()/2-1
let attempt=null,practiceGate=null
function practice(name,skill,points){
 for(const dir of [1,-1])practiceRecords.add(practiceKey(name,dir))
 const run={name,skill,points}
 runs.push(run)
 for(let i=0;i<points.length;i++){
 const p=points[i],end=i===points.length-1
 p.practice=runs.length;p.stage=i
 if(!i||end){
 const neighbor=points[end?i-1:1]
 gate(p,mint,Math.abs(neighbor.x-p.x)>Math.abs(neighbor.z-p.z))
 }
 for(const dir of [1,-1]){
 const q=points[i+dir]
 if(!q)continue
 const g=group(blocks,p.x,p.y+.065,p.z)
 g.rotation.y=Math.atan2(p.x-q.x,p.z-q.z)
 for(const k of [-1,1])box(g,mint,k*.3,0,-.52,.78,.05,.21).rotation.y=-k*.54
 }
 }
}
// Trigger both ends on entry, without restarting the timer every tick.
function checkPracticeGates(){
 if(isles&&surfTime>0){
 const point=attempt?.run.points[attempt.next]
 if(point?.wave&&nearDeck(point)){practiceLanding(point);return}
 }

 if(practiceGate&&withinDeck(practiceGate))return
 practiceGate=null
 for(const run of runs){
 for(const p of [run.points[0],run.points.at(-1)]){
 if((!p.wave||surfTime>0)&&nearDeck(p)){practiceLanding(p);return}
 }
 }
}
function practiceLanding(p){
 const run=runs[p.practice-1]
 if(!run)return
 const last=run.points.length-1
 if(p.stage===0||p.stage===last){
 if(p===practiceGate)return
 practiceGate=p
 }
 if(attempt?.run===run&&attempt.next===p.stage){
 const {dir,time}=attempt
 attempt.next+=dir
 if(attempt.next<0||attempt.next>last){
 const key=practiceKey(run.name,dir)
 let best=time
 try{best=Math.min(Number(localStorage.getItem(key))||Infinity,best);localStorage.setItem(key,best)}catch{}
 toast(run.name+(dir<0?' ←':' →')+' · '+time.toFixed(2)+'s · Best '+best.toFixed(2)+'s')
 attempt=null
 }
 return
 }
 if(p.stage===0||p.stage===last){
 const dir=p.stage===0?1:-1
 attempt={run,dir,next:p.stage+dir,time:0}
 toast(run.skill)
 }
}
function practiceHUD(){
 if(won){$('practice').hidden=true;return}
 const touch=matchMedia('(pointer:coarse),(max-width:650px)').matches
 const el=$('practice')
 const launch=!!ground?.waterStart&&hasLagoon(mode)
 el.classList.toggle('launch',launch)
 if(mode===13&&nextGate>64){
 el.classList.add('launch')
 el.hidden=false
 el.textContent=launch?abilities.armed==='surf'?'Run to the ramp · Save Dash':"Collect purple, then gold":park.flying||hover||dash?'Full Dash through the violet hoop':'Ride the ramp, then Dash'
 return
 }
 if(mode===26&&nextGate===16&&surfTime){
 el.hidden=false;el.classList.add('launch')
 el.textContent=superKicked?'Land on the bridge':(touch?'Tap Jump':'Press Space')+' on the yellow wall'
 return
 }
 if(mode===16&&nextGate>24&&!won){
 el.classList.add('launch')
 const key=touch?'Tap ≋':'Press Shift'
 const kick=touch?'Tap Jump':'Press Space'
 el.hidden=false
 if(!surfTime)el.textContent=abilities.armed==='surf'?key+' to run':launch?'Collect Super Run':'Retry from the checkpoint'
 else if(nextGate<=32)el.textContent=touch?'Yellow pickups refill your run':'Climb the blue trail · Yellow pickups refill your run'
 else if(superKicked)el.textContent='Land on the finish bridge'
 else if(park.flying||park.tilt<0)el.textContent='Ride back down and try again'
 else if(nextGate<=36)el.textContent='Weave through the lake flags'
 else el.textContent=kick+' on the yellow wall'
 return
 }
 if(launch){
 el.hidden=surfTime>0
 const ready=abilities.armed==='surf'
 if(touch||innerWidth<=970)el.textContent=ready?(touch?'Tap ≋ to run':'Shift to run'):'Collect Super Run'
 else el.textContent=ready?'Face the flags · Press Shift to run':'Collect the yellow Super Run ahead'
 return
 }
 if(mode&&gateAt()?.liftOff&&boostJump&&!flight){
 el.hidden=false;el.classList.add('launch')
 el.textContent=touch?'At the apex · Tap Wingsuit':'At the apex · Press E'
 return
 }
 if(mode&&ground?.relay){
 el.hidden=false;el.classList.add('launch')
 const seq=ground.relay.sequence
 const launch=ground.order+1===ground.relay.order
 const complete=seq.every((move,i)=>move===abilities.stack.at(-1-i))
 el.textContent=launch?complete?ground.launch+' · Full charge':'Pick up the earlier power first':ground.launch
 return
 }
 if(mode&&ground?.launch){
 el.hidden=false;el.classList.add('launch')
 el.textContent=ground.launch+' · '+(touch?'Hold Power':'Hold Shift')
 return
 }
 if(mode&&(ground?.rail||ground?.railSide)){
 el.hidden=false;el.classList.add('launch')
 el.textContent=ground.curve?'Sprint along the curve · Hold forward':'Sprint and jump beside the mint stripe'
 return
 }
 if(mode===5&&gateAt()?.dive){
 const pool=gateAt().pool
 el.hidden=!!flight&&!pool;el.classList.add('launch')
 el.textContent=pool?'Dive into the chequered bay':touch?'Final dive · Tap Wingsuit':'Final dive · E for wingsuit'
 return
 }
 if((mode===27||mode===28)&&!flight){
 el.classList.add('launch');el.hidden=false
 el.textContent=mode===27?(touch?'Jump, then tap Glider':'Jump, then Q for glider'):(touch?'Jump, then tap Wingsuit':'Jump, then E for wingsuit')
 return
 }
 if(ground?.takeoff&&!flight&&mode){
 el.classList.add('launch')
 el.hidden=false;el.textContent=touch?'Wingsuit, then Glider':'E for suit · Q for glider'
 return
 }
 if((mode===14||mode===15)&&!flight&&ground){
 el.hidden=false
 el.textContent=mode===14?'Sprint beside the mint wall · Jump along it, then jump off':(touch?'Jump off the stripe · Wingsuit, then Glider':'Jump off the stripe · E for suit, Q for glider')
 return
 }
 if(worldIndex&&(descent.label||ground?.sailRun)){
 el.hidden=false;el.textContent=descent.label||ground.sailRun+' · Run off the end, then '+(touch?'tap Wingsuit':'press E')
 return
 }
 if(isles&&ground?.climbRoute){
 el.hidden=false
 el.textContent=ground.wallLine?'Sprint beside the mint stripe · Jump along the wall':ground.launch?(ground.dashTo?'Dash across the gap':'Super Jump · Full charge')+' · '+(touch?'Power':'Shift'):isleSites[ground.climbRoute][0]+' · '+(ground.segment+1)+' / '+isleSites[ground.climbRoute][4]
 return
 }
 if(rift&&ground?.gallery!==undefined&&(ground.launch||ground.gallery===14)){
 el.hidden=false
 el.textContent=ground.launch?'Starwatch · Hold '+(touch?'Power':'Shift')+' to full charge':'Starlight · Follow the west runway'
 return
 }
 el.hidden=!attempt
 if(!attempt)return
 const {run,time,next,dir}=attempt
 const progress=dir===1?next:run.points.length-1-next
 el.textContent=run.name+(dir<0?' ← ':' → ')+progress+'/'+run.points.length+'   '+time.toFixed(1)+'s'
}
function smallSpans(){
 for(const [x,z,w,d,y] of footbridges){
 const span=Math.max(w,d),width=Math.min(w,d)
 platforms.push({x,z,w,d,y,kind:'bridge',road:true})
 const g=group(blocks,x,y,z)
 if(w<d)g.rotation.y=Math.PI/2
 for(let i=0;i<span;i++)box(g,i%2?wood:plank,i+.5-span/2,-.14,0,.97,.28,width)
 for(const k of [-1,1]){
 const edge=k*(width/2-.3)
 box(g,wood,0,-.6,edge,span,1,.46)
 box(g,plank,0,.84,edge,span,.15,.18)
 for(const a of [-1,1]){
 box(g,wood,a*(span/2-2),-5,edge,.61,12,.61)
 box(g,cream,a*(span/2-2),1.1,edge,.7,.2,.7)
 }
 }
 }
}
function speedways(){
 for(const [index,{name,kind,points}] of courses.entries()){
 area=index<3?areas[13]:trails
 const path=[]
 for(const [i,{x,y,z}] of points.entries()){
 const end=!i||i===points.length-1
 const a=points[Math.max(0,i-1)],b=points[Math.min(i+1,points.length-1)]
 const across=Math.abs(b.x-a.x)>Math.abs(b.z-a.z)
 // Give longer crossings and uphill launches more run-up.
 const span=Math.max(Math.hypot(x-a.x,z-a.z),Math.hypot(b.x-x,b.z-z))
 const length=end?12:Math.min(12.5,span*.62+Math.max(0,b.y-y)*.6)
 const width=end?10:Math.abs(b.x-a.x)>9&&Math.abs(b.z-a.z)>9?9:8
 const w=across?length:width,d=across?width:length
 const p={x,z,y,w,d,fastLine:true,kind:kind==='isle'?'rock':'bridge'}
 platforms.push(p);path.push(p)
 const g=group(blocks,x,y,z)
 if(!across)g.rotation.y=Math.PI/2
 const drop=Math.max(3,y-height(x,z)+2)
 if(kind==='pier'||kind==='log'){
 const logs=kind==='log'
 const count=logs?Math.ceil(length/.91):19
 for(let j=0;j<count;j++){
 const u=(j+.5)*length/count-length*.5
 if(logs){
 mesh(g,new T.CylinderGeometry(length/count/2,length/count/2,width,10),j%2?wood:plank,u,-.46,0).rotation.x=Math.PI/2
 }else box(g,j%2?0xb76437:0xd48e51,u,-.18,0,length/count-.02,.36,width)
 }
 for(const k of [-1,1]){
 box(g,wood,0,-.72,k*(width/2-.6),length,.65,.55)
 for(const side of [-1,1]){
 const u=side*(length/2-1),v=k*(width/2-.6)
 box(g,wood,u,-drop/2-.22,v,.55,drop-.44,.55)
 box(g,cream,u,-.5,v,.59,.19,.59)
 }
 }
 if(!logs&&i%3===1){
 box(g,navy,0,1.6,width*.5,.15,4,.15)
 box(g,index===0?orange:mint,0,2.7,width*.5-1,.08,1.3,2)
 }
 }else if(kind==='arch'){
 // Masonry piers with a vaulted opening beneath the running surface.
 box(g,0xccb989,0,-.32,0,length,.64,width)
 for(const side of [-1,1]){
 const offset=side*(length/2-1.1)
 platforms.push({x:x+(across?offset:0),z:z+(across?0:offset),y:y-.55,
 w:across?2.2:width-.7,d:across?width-.7:2.2,kind:'masonry'})
 box(g,0x998979,offset,-drop/2-.55,0,2.2,drop,width-.7)
 for(let j=0;j<3;j++)box(g,j%2?0xb4a28a:0xafa18c,side*(length/2-1.6-.36*j),-2.75+.79*j,0,2.8,.83,width-.46)
 for(let j=4;j<drop;j+=3)box(g,0xc0b094,side*(length/2-1.1),-j,0,2.34,.22,width-.45)
 }
 }else{
 const r=length*.52
 mesh(g,new T.CylinderGeometry(r,r+3,drop,9),0x6e757b,0,-drop/2-.29,0).scale.z=width/length
 mesh(g,new T.CylinderGeometry(r,r+.13,.38,9),i%3===1?0xb7a991:0x94bb49,0,-.19,0).scale.z=width/length
 for(let j=0;j<4;j++)rock(g,0x888677,Math.sin(i+j)*r,-1.4,Math.cos(i+j)*width*.46,1.7,1.25,1.56)
 }
 for(const k of [-1,1])box(g,orange,k*(length/2-1.2),.03,0,.22,.05,width*.63)
 if(area!==trails||!end)collectible(x,y,z)
 }
 practice(name,'Sprint · Jump at the orange stripe',path)
 }
}

// Small landmarks frame the race lines without blocking their landings.
function waterfront(){
 // Mill on the eastern reach: a paddle wheel and brick wheelhouse.
 area=trails
 platform(293,8.5,2,10,13,'house',true,5)
 const wheel=group(blocks,287.4,8.7,2)
 for(const side of [-1,1]){
 const rim=mesh(wheel,new T.TorusGeometry(4,.23,6,24),wood,side*.9,0,0)
 rim.rotation.y=Math.PI/2
 }
 for(let i=0;i<12;i++){
 const blade=group(wheel);blade.rotation.x=i*Math.PI/6
 box(blade,wood,0,2,0,.28,4,.25)
 box(blade,plank,0,4,0,2.4,.54,.6)
 }
 box(wheel,navy,0,0,0,4,.73,.73)
 platform(290,3,13,6,7,'bridge',true,5)
 platform(292,5.4,21,6,6,'crate',true,5)
 // Lake buoys and sailing dinghies stay outside the sprint lanes.
 for(const [x,z,c] of [[-247,-5,orange],[-192,21,0x2fa7a5],[-218,-10,0xd14640]]){
 const boat=group(blocks,x,waterline,z)
 boat.rotation.y=.12*x
 const hull=mesh(boat,new T.CylinderGeometry(1.5,1.1,.92,8),c,0,.16,0)
 hull.scale.z=2.1
 for(const t of [-1.72,0,1.72]){
 const radius=t?1.12:1.48
 platforms.push({x:x+t*Math.sin(boat.rotation.y),z:z+t*Math.cos(boat.rotation.y),y:waterline+.62,
 w:2*radius,d:2*radius,radius,kind:'bridge'})
 }
 box(boat,wood,0,3,0,.12,6,.12)
 const sail=new T.BufferGeometry()
 sail.setAttribute('position',new T.Float32BufferAttribute([0,1,0,0,5.8,0,0,1,2.3,0,1,2.3,0,5.8,0,0,1,0],3))
 sail.computeVertexNormals();mesh(boat,sail,cream,0,0,0)
 }
 for(let i=0;i<120;i++){
 const a=i*2.4,r=1+.13*Math.sin(i*5)
 const x=-220+57*r*Math.cos(a),z=10+50*r*Math.sin(a)
 const y=height(x,z)
 if(y<4.3||y>7.6||platforms.some(p=>Math.abs(x-p.x)<p.w/2+2&&Math.abs(z-p.z)<p.d/2+2))continue
 for(let j=-2;j<=2;j++)box(blocks,j%2?0x8bad39:0x498239,x+j*.23,y+.65,z,.11,1.7+.5*Math.sin(j*i),.12).rotation.z=-j*.2
 }
}

function excursions(){
 waterfront()
 speedways()
 smallSpans()
 area=areas[11]

 // Twin transit walls. The rings on the face trace the wall runs.
 for(const k of [-1,1]){
 const x=153+9*k
 platform(x,9,14,2.5,19,'masonry',false,12)
 for(let j=-2;j<=2;j++){
 box(blocks,mint,x-k*1.27,16,14+j*3.7,.08,.25,3.6)
 collectible(x-k*1.85,15,14+j*3.7)
 }
 platform(x-3*k,2,14+13*k,6,6,'deck',true,12)
 platform(x-3*k,3,14-13*k,6,6,'rock',true,12)
 }
 for(const k of [-1,1])platform(153,3,14+k*20,5,4,'pad',true,12)
 const walls=platforms.slice(-8)
 practice('Sunken Court','Run along both mint walls',[walls[4],walls[5],walls[1],walls[2]])
 area=areas[9]
 const docks=[]
 // Switch back between the two loading docks.
 for(let j=0;j<3;j++){
 const x=-104+j*10
 for(let i=-2;i<=2;i++){
 const z=48+i*9
 const kind=j===1?'log':i===0?'bridge':'crate'
 platform(x,1+(i+2)*(j===1?-.48:.48)+(j===1?2:0),z,i===0?4.5:6,6.5,kind,true,9)
 }
 const lane=platforms.slice(-5)
 docks.push(...(j===1?lane.reverse():lane))
 }
 practice('Switchyard','Sprint between docks',docks)
 flag(-84,11.92,66)
 // Cut directly across the lake via a broken line of grassy islets.
 area=areas[10]
 const lake=[]
 for(const [x,z,y,kind] of crossing){
 if(kind==='stone'||kind==='isle'){
 const r=kind==='isle'?3.8:3.05
 const p={x,y,z,w:r*1.7,d:r*1.7,kind:'rock'}
 platforms.push(p);lake.push(p)
 mesh(blocks,new T.CylinderGeometry(r,4.6,y-3,8),0x797977,x,(y+3)/2-.16,z)
 for(let n=0;n<5;n++){
 const a=x*.31+n*1.256,h=(y-5)*(.33+.12*Math.cos(n+x))
 rock(blocks,n%2?0x7e8278:0x878575,x+Math.sin(a)*r,5+h*.6,z+Math.cos(a)*r,1.3,h,1.1)
 }
 mesh(blocks,new T.CylinderGeometry(r*.97,r,.24,8),kind==='isle'?0x97c63c:0xc3b698,x,y-.12,z)
 collectible(x,y,z)
 if(kind==='isle'){
 for(const k of [-1,1])rock(blocks,0x5d973a,x+k*2.6,y+.22,z+1.2,.55,.63,.6)
 }
 }else{
 lake.push(platform(x,y-3,z,kind==='log'?7:7.5,kind==='log'?4.5:6.5,kind,true,3))
 }
 }
 for(const p of lake)p.fastLine=true
 practice('Breakwater','Chain jumps across the islets',lake)
 // Reed beds and small stones on quieter stretches of shore.
 for(let i=0;i<190;i++){
 const a=i*.61,r=1+Math.sin(i*7.1)*.22
 const x=62+Math.cos(a)*48*r,z=120+Math.sin(a)*36*r,y=height(x,z)
 if(y<4.35||y>6.8||Math.abs(z-120)<12||nearRoad(x,z))continue
 if(i%3===0)rock(blocks,0x928875,x,y,z,.83,.53,.76)
 else for(let j=-2;j<=2;j++)box(blocks,j%2?0x539645:0x96aa3a,x+j*.16,y+.5,z,.09,1.5+.29*Math.cos(i+j),.1).rotation.z=-j*.18
 }
 area=areas[12]
 // A high rock lip over the deep pool. Run north off the diving board.
 platform(66,40,173,6,20,'bridge',true)
 flag(68,40,179)
 for(let i=0;i<3;i++)collectible(66,38-i*i,162-i*5)
 for(const [x,z] of [[91,203],[84,198],[78,193],[72,188],[67,183]]){
 const y=height(x,z)
 if(z!==183)collectible(x,y,z)
 box(blocks,wood,x+2,y+.5,z,.15,2,.15)
 box(blocks,orange,x+2,y+1.4,z,.25,.4,.25)
 }
 area=trails
 // Old elevated tramway cuts the bend between Basecamp and town.
 for(let i=0;i<8;i++){
 const x=52+9*i,z=-8-i*4.3
 const y=height(x,z)
 platform(x,7+1.4*Math.sin(i*.85),z,7.4,6,i===3?'pad':i%3===0?'masonry':'bridge',i!==4,y-5)
 }

}
function landmarks(){
 area=areas[8];castle()
 area=areas[5];canyon()
 area=areas[2]
 // Pine Ridge canopy circuit, circling the forest trailhead.
 for(let j=0;j<10;j++){
 const a=j*.55,x=-171+Math.sin(a)*13,z=-97+Math.cos(a)*14,y=1.25+j*1.36
 platform(x,y,z,5.5,5.5,j===4?'pad':'bridge',true,38)
 if(j%2===1){
 const treeX=x+Math.sin(a)*3.6,treeZ=z+Math.cos(a)*3.6
 mesh(blocks,new T.CylinderGeometry(.46,.92,y+4,7),wood,treeX,40+y*.5,treeZ)
 }
 }
 platform(-171,14,-97,10,9,'house',true,38)
 flag(-171,52,-97)
 area=areas[7]
 // Cliff-top signal station and its split supply trestle.
 for(let j=0;j<9;j++){
 const x=225+j*5,z=-235-20*Math.sin(j*.335)
 platform(x,1.45+j*1.38,z,4.6,5,j%3===0?'rock':'bridge',true,54)
 }
 platform(263,14,-234,9,9,'masonry',true,54)
 // Keep the station's original ring centred and accessible beside the lamp.
 const lampX=265.1,lampZ=-236.1
 for(let j=0;j<3;j++)mesh(blocks,new T.CylinderGeometry(2.2-j*.4,2.7-j*.4,3,10),j===1?white:orange,lampX,69.5+j*3,lampZ)
 rock(blocks,0xffdc76,lampX,78,lampZ,2,1.8,2)
 platforms.push({x:lampX,y:79.5,z:lampZ,w:4.2,d:4.2,radius:2.1,kind:'masonry'})
 platform(252,10,-230,6,6,'pad',true,54)
 area=areas[6]
 // A packing barn with yard stacks and long orchard rows.
 platform(0,7,245,16,12,'house',true,10)
 for(let j=0;j<5;j++){
 platform(-14+j*7,1.25+j*1.15,255,5.3,5,j===4?'pad':'crate',true,10)
 for(const side of [-1,1]){
 const x=side*16,z=228+j*5
 mesh(blocks,new T.CylinderGeometry(.24,.36,3,7),wood,x,11.5,z)
 rock(blocks,0x79a238,x,13.4,z,2.6,2.1,2.6)
 for(let k=-1;k<=1;k++)rock(blocks,0xe55726,x+k,13.5,z+1.78,.24,.28,.24)
 }
 }
 area=areas[4]
 for(const id of [4]){
 const [,x,z,h]=regions[id]
 for(let i=0;i<5;i++)platform(x-23+i*6,1.25+i*1.4,z+10,5.5,5.5,i===4?'pad':'crate',true,h)
 platform(x,10,z,11,9,'house',true,h)
 const blades=group(blocks,x,h+9,z+4.95)
 for(let i=0;i<4;i++){
 const arm=group(blades);arm.rotation.z=i*Math.PI/2+.55
 box(arm,wood,0,4,0,.34,8,.24);box(arm,cream,.85,5,0,1.45,5.5,.17)
 }
 for(let i=-3;i<=3;i++)platform(x+7*i,1.6,z-13,4,4,'crate',i%2===0,h)
 }
 excursions()
 area=areas[0]
 // Wall-run practice lane and exit landing.
 platform(24,7,-19,2,32,'deck',false)
 for(let j=0;j<8;j++){
 box(blocks,mint,22.95,17,-5-j*4,.1,.25,3.8)
 for(let k of [-1,1])box(blocks,white,22.94,18.5+k*.32,-5-j*4,.1,.22,1.2).rotation.x=k*.6
 }
 platform(19,1.5,-6,6,6,'crate')
 platform(17,3,-36,8,7,'deck')
 for(let i=0;i<4;i++)collectible(22.25,17,-11-i*6)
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
 continue
 }
 const h=6.2+(i+1)*1.23+(1-j)*1.32
 const w=j===0?10:11.5,d=9.5
 platform(x,h,z,w,d,'house',true,y)
 // Stair access via shop canopies and an adjoining annex.
 if(j===1||i===-1){
 platform(x-4,1.35,z+6.35,3,2.6,'crate',false,y)
 platform(x-.6,2.7,z+6.35,3.2,2.6,'crate',false,y)
 platform(x+3,4.2,z+6.35,3.2,2.6,'deck',false,y)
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
function canyon(){
 for(let i=0;i<32;i++){
 const z=73+i*4,x=riverX(z)
 if(i%3===0&&Math.abs(z-135)<54)collectible(x,5,z)
 for(const side of [-1,1]){
 const u=x+side*(10+Math.cos(z*.12)*2)
 if(i%2===0&&[91,137,179].every(bridge=>Math.abs(bridge-z)>6.5)){
 const y=height(u,z)
 platform(u,y+1.15,z,5.8,6.5,'rock',y+1.15>=waterline)
 }
 }
 }
 for(const z of [91,179]){
 const x=riverX(z)
 for(let i=-2;i<=2;i++){
 const u=x+i*8.4
 platform(u,18-Math.abs(i)*.5,z,7,5,'bridge',i!==0)
 }
 }
 roadBridge(-216,137,24,56)
}
function summit(){
 const cx=peakX,cz=peakZ
 mountainPath.length=0
 const routeNames=['Pine shelf','West saddle','Eagle ridge','Ice pass','Summit']
 stations.forEach((p,i)=>{
 const y=height(p.x,p.z)
 const save={x:p.x,y,z:p.z,summit:i+1,kind:'lookout',surface:fieldFloor,name:routeNames[i]}
 mountainPath.push(save)
 const g=group(blocks,p.x,y,p.z)
 const dir=highland.getTangentAt(stationDistances[i])
 g.rotation.y=Math.atan2(dir.x,dir.z)
 for(const k of [-1,1]){
 box(g,navy,3*k,1.6,0,.14,3.8,.14)
 box(g,mint,3*k,2.96,0,.27,1.4,.27)
 box(g,orange,k*2.43,3.16,0,1.1,.66,.06)
 }
 })
 for(let i=0;i<breaks.length;i++){
 const t=breaks[i],mid=highland.getPointAt(t)
 const dir=highland.getTangentAt(t)
 if(i%3===0){
 // Narrow, split timber bridges across the deeper cuts.
 for(const side of [-1,1]){
 const p=highland.getPointAt(t+side*3.8/pathLength)
 const w=Math.abs(dir.x)>.8?5.6:3.8,d=Math.abs(dir.z)>.8?5.6:3.8
 platform(p.x,10,p.z,w,d,'bridge',true,p.y-10)
 }
 }else if(i%3===1){
 platform(mid.x,12,mid.z,3.5,3.5,'rock',true,mid.y-11.8)
 }else{
 const p=highland.getPointAt(t-7/pathLength)
 platform(p.x,2,p.z,4.4,4.4,'pad',false,p.y-1.55).autoStep=true
 collectible(mid.x,mid.y+2.5,mid.z)
 }
 }
 for(let i=1;i<90;i++){
 const t=i/90
 if(breaks.some(b=>Math.abs(b-t)*pathLength<10)||stationDistances.some(b=>Math.abs(b-t)*pathLength<6))continue
 const p=highland.getPointAt(t),dir=highland.getTangentAt(t)
 const x=p.x+dir.z*2.2,z=p.z-dir.x*2.2,y=height(x,z)
 if(i%3===0)collectible(p.x,height(p.x,p.z),p.z)
 box(blocks,wood,x,y+.54,z,.14,1.25,.14)
 box(blocks,orange,x,y+1.13,z,.18,.27,.18)
 if(i%4===0){
 const g=group(blocks,p.x,height(p.x,p.z)+.15,p.z)
 g.rotation.y=Math.atan2(-dir.x,-dir.z)
 g.rotation.x=dir.y
 for(const k of [-1,1])box(g,orange,k*.5,0,0,1.24,.04,.28).rotation.y=-k*.52
 }
 }
 for(let i=0;i<3;i++)for(const k of [-1,1])box(blocks,orange,cx+k*.6,162.04,cz+1+i,1.48,.05,.34).rotation.y=k*.55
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
 area=areas[1];village()
 landmarks()
 area=areas[3];summit()
 area=areas[0]
 platform(0,1.25,-6,3.5,2.7,'crate')
 platform(2.8,2.65,-15,6,6)
 platform(9,4.1,-23,6.5,7)
 platform(10.7,5.35,-32,4.2,8)
 platform(8,6.8,-42,7.5,7,'check')
 platform(-1,5,-44,5,5,'pad',false)
 platform(-12,8.3,-43,6,6)
 flag(-14,22.3,-45)
 for(let i=0;i<5;i++)platform(-7-i*4.7,1.4+i*1.4,-12-i*5,4,4,'rock')
 platform(-24,7.6,-40,5,5)
 platform(-18,7.3,-41,6,1.6)
 for(let i=0;i<6;i++)platform(-13+i*5,.9+i*.7,12,3,3,i===2?'pad':'deck')
 platform(-6,1.1,0,1.3,6,'deck',false).autoStep=true
 platform(6,1.4,-3,2,2,'crate')
 platform(10,2.7,1,4,3)
 platform(14,3.5,-3,3,4,'pad')
 for(let i=0;i<8;i++)platform(-38,1+(i%4)*1.3,4-i*5,4,3,i%2?'crate':'deck')
}
function finishMark(p){
 // Keep the visual footprint exactly inside the collider.
 if(p.pool){
 for(let j=0;j<48;j++){
 const a=j*Math.PI/24
 const m=mesh(blocks,new T.RingGeometry(p.poolRadius-1.65,p.poolRadius,3,1,a,Math.PI/24),
 j%2?white:navy,p.x,p.y+.19,p.z)
 m.rotation.x=-Math.PI/2
 }
 return
 }
 const nx=Math.max(6,Math.round(p.w/1.35)),nz=Math.max(6,Math.round(p.d/1.35))
 const w=(p.w-.32)/nx,d=(p.d-.32)/nz
 box(blocks,orange,p.x,p.y+.11,p.z,p.w,.045,p.d)
 for(let i=0;i<nx;i++)for(let j=0;j<nz;j++){
 box(blocks,(i+j)%2?white:navy,p.x+w*(i+.5-nx/2),p.y+.14,p.z+d*(j+.5-nz/2),w,.025,d)
 }
}
function gate(p,c,across=false){
 for(const k of [-1,1]){
 const x=p.x+(across?0:k*(p.w/2-.42)),z=p.z+(across?k*(p.d/2-.42):0)
 box(blocks,navy,x,p.y+2,z,.23,4,.23)
 box(blocks,c,x,p.y+3,z,.33,2,.33)
 }
}
// Route order determines which gate is active. Only geometry determines
// whether the player is in it, even during a dash, vault or flight.
function gateAt(order=nextGate){
 return route.find(p=>p.order===order)
}
function withinDeck(p){
 const dx=Math.max(0,Math.abs(pos.x-p.x)-p.w/2)
 const dz=Math.max(0,Math.abs(pos.z-p.z)-p.d/2)
 return Math.hypot(dx,dz)<=(p.aerial?4:p.kind==='check'||p.kind==='finish'?2.4:1.75)
}
function nearDeck(p){
 // Allow a sprint jump to clear the lintel. Never pick up a gate from below.
 return pos.y>=p.y-1.25&&pos.y<=p.y+4.75&&withinDeck(p)
}
function gateLanding(from){
 if(!mode||vy>0)return null
 // The proximity trigger may have already fired just above this deck.
 for(const order of [nextGate,nextGate-4]){
 const p=gateAt(order)
 // A gate below a departing wingsuit is no longer a landing candidate.
 if(order<nextGate&&p?.takeoff&&flight)continue
 if(!p||p.kind==='finish'||p.pool||p.wave||p.hoop||from<p.y||pos.y>p.y||inside(p)||!withinDeck(p))continue
 pos.x=T.MathUtils.clamp(pos.x,p.x-p.w/2+.38,p.x+p.w/2-.38)
 pos.z=T.MathUtils.clamp(pos.z,p.z-p.d/2+.38,p.z+p.d/2-.38)
 return p
 }
 return null
}
function reachGate(p){
 if(!p||p!==gateAt()||won)return
 if(p.kind==='finish'){
 // Foot contact, not the expanded gate box or a flight over the deck.
 if(p.pool){
 if(!swimming||Math.hypot(pos.x-p.x,pos.z-p.z)>p.poolRadius)return
 }else if(ground!==p||climb||hover||dash||flight||Math.abs(pos.y-p.y)>.05||
 Math.abs(pos.x-p.x)>p.w/2||Math.abs(pos.z-p.z)>p.d/2)return
 }
 nextGate+=4
 if(p.kind==='check'){
 checkpoint=p;passed++;update()
 toast((p.hoop?'Air checkpoint ':'Checkpoint ')+passed+' / '+checkpoints())
 }else if(p.kind==='finish'){
 collectRings()
 won=true;victoryLeft=victorySeconds
 hideFlow();toast('')
 $('status').textContent='Finished'
 celebrate()
 const firstClear=!best(mode)
 finish(mode,elapsed)
 if(!journey.ready&&mode===journey.last)journey.record(score)
 closet.levelReward(courseInfo(mode),firstClear)
 }else toast('Gate '+p.order/4+' / '+gateCount())
}
function checkProgress(){
 const p=gateAt()
 if(!p||won)return
 const turn=p.airLine?.[p.airIndex]
 if(turn&&flight){
 if(nearHoop(turn))p.airIndex++
 else if((pos.x-turn.x)*turn.nx+(pos.z-turn.z)*turn.nz>3){
 requestRespawn()
 }
 return
 }
 if(p.kind==='finish'){reachGate(p);return}
 if(p.hoop){
 if(nearHoop(p))reachGate(p)
 return
 }
 if((!p.wave||surfTime>0)&&(ground===p||nearDeck(p)))reachGate(p)
}
// Lay a banked line between runway and landing. The exit pad still
// accepts a landing from any side. Each hoop owns its gold collectible.
function slalom(a,b,side){
 const x=b.x-a.x,z=b.z-a.z,len=Math.hypot(x,z)
 const heading=Math.atan2(-x,-z),long=len>165
 const width=Math.min(28,len*(mode===4?.102:.15))
 const high=a.y+(b.liftOff?35:0)
 b.airLine=[];b.airIndex=0;b.runway=a
 for(const [i,t] of (long?[.24,.47,.69]:[.33,.65]).entries()){
 const offset=width*side*Math.sin(Math.PI*t)*(long&&i===2?.32:1)
 const h=high+(b.liftOff?-1:4)-len*t*.29
 const hoop={x:a.x+x*t-offset*z/len,z:a.z+z*t+offset*x/len,y:h,
 radius:mode===4?14:mode===5?11.5:10.5,aerial:true,hoop:true,kind:'hoop'}
 gateHoop(hoop,heading,false)
 collectible(hoop.x,h-1.12,hoop.z);hoop.bonus=rings.at(-1)
 b.airLine.push(hoop)
 }
}
function skyRace(level){
 const mirror=level===5?-1:1
 const sequence=[[0,0],[0,-12],[0,-24],[0,-36]]
 const targets=level===4?[[42,-238],[219,-60],[34,130],[-196,14]]:[[-50,-221],[148,-96],[41,113],[-182,12],[-222,-188]]
 for(let j=0;j<targets.length;j++){
 const [x,z]=targets[j]
 const a=[1.32,2.9,-1.75,-.3,-1.55][j]
 for(let n=0;n<8&&sequence.length<=targets.length*8;n++){
 if(n===0){sequence.push([x,z]);continue}
 const turn=a+Math.sin(n*.83)*.49
 const [px,pz]=sequence.at(-1)
 const r=(n===1?(level===4?14:11.5):4)/Math.max(Math.abs(Math.sin(turn)),Math.abs(Math.cos(turn)))+7.5
 sequence.push([px+Math.sin(turn)*r,pz-Math.cos(turn)*r])
 }
 }
 const launchHeight=level===4?368:507
 const descent=level===4?86:79
 start.y=launchHeight;start.heading=0
 platform(0,launchHeight,0,11,11,'alpine',false)
 
 const end=level===5?40:32
 for(let i=1;i<=end;i++){
 const [raw,z]=sequence[i],x=raw*mirror,stage=Math.floor((i+4)/8)
 const landing=i%8===4,launch=i%8===3,hub=i%8===0
 const y=launchHeight-descent*stage+(landing?0:Math.sin(i*Math.PI/4)*1.15)
 const w=landing?(level===4?28:23):launch?11:hub?10:8
 const p=platform(x,y,z,w,w,'alpine',!landing&&!hub)
 p.order=i;p.aerial=landing;route.push(p)
 if(launch){
 for(const k of [-1,1])box(blocks,orange,x+k*4.8,y+.035,z,.4,.07,10)
 }
 if(hub)p.kind=i===end&&level===4?'finish':'check'
 if(hub||landing)gate(p,landing?0xffb73d:p.kind==='finish'?orange:mint)
 if(landing){
 slalom(route[i-2],p,stage%2?1:-1)
 for(let ring=0;ring<3;ring++){
 const meshRing=mesh(blocks,new T.RingGeometry(3+ring*2,3.65+ring*2,48),ring%2?white:orange,x,y+.07,z)
 meshRing.rotation.x=-Math.PI/2
 }
 }
 if(i<end){
 const [u,v]=sequence[i+1]
 p.heading=Math.atan2(x-u*mirror,z-v)
 const arrow=group(blocks,x,y+.10,z);arrow.rotation.y=p.heading
 for(const k of [-1,1])box(arrow,launch?orange:navy,k*.58,0,-w*.32,1.48,.04,.35).rotation.y=-k*.52
 }
 }
 if(level===5)canyonDive(route.at(-1))
}
// A low, fast S-turn down the east gorge. Keep the last landing of the
// original race as a checkpoint so retries start on the lip of the gorge.
const gorge=[[296,101,-159],[285,87,-111],[254,74,-78],[243,61,-35],
 [268,48,3],[280,35,46],[256,21,88],[214,5,109]]
function canyonDive(launch){
 let prev=launch
 launch.takeoff=true
 for(const [i,[x,y,z]] of gorge.entries()){
 const end=i===gorge.length-1,save=!end&&i%2===1
 const p={x,y,z,order:44+i*4,aerial:true,dive:true,kind:end?'finish':save?'check':'gate'}
 prev.heading=Math.atan2(prev.x-x,prev.z-z)
 if(end){
 Object.assign(p,{pool:true,poolRadius:33,w:66,d:66})
 for(const r of [8,16,24])mesh(blocks,new T.RingGeometry(r,r+1.15,64),r===16?white:orange,x,y+.13,z).rotation.x=-Math.PI/2
 for(let j=0;j<8;j++)flag(x+35*Math.sin(j*Math.PI/4),y,z+35*Math.cos(j*Math.PI/4))
 }else{
 p.hoop=true;p.radius=i===0?13:10.5
 gateHoop(p,prev.heading,save)
 collectible(x,y-1.1,z);p.bonus=rings.at(-1)
 }
 route.push(p);prev=p
 }
 const arrow=group(blocks,launch.x,launch.y+.09,launch.z)
 arrow.rotation.y=launch.heading
 for(const side of [-1,1])for(const offset of [1,2.6]){
 box(arrow,orange,side*.68,0,-offset,1.8,.06,.55).rotation.y=-side*.6
 }
}
function canyonBed(x,z,y){
 if(x<130)return y
 // Carve a continuous ravine under the racing line, opening out into a bay.
 let ax=274,az=-204,ay=112
 for(const [bx,by,bz] of gorge){
 const dx=bx-ax,dz=bz-az
 const t=T.MathUtils.clamp(((x-ax)*dx+(z-az)*dz)/(dx*dx+dz*dz),0,1)
 const dist=Math.hypot(x-ax-t*dx,z-az-t*dz)
 const bed=T.MathUtils.lerp(ay,by,t)-38
 y=T.MathUtils.lerp(Math.min(y,bed),y,T.MathUtils.smoothstep(dist,18,52))
 ax=bx;az=bz;ay=by
 }
 return T.MathUtils.lerp(-10,y,T.MathUtils.smoothstep(Math.hypot(x-ax,z-az),42,75))
}
function superCourse(level){
 const turns=level===6?[0,1,2,1]:level===7?[0,-1,0,1]:[0,1,0,-1,-1]
 const skin=level===6?'alpine':level===7?'rock':'ruin'
 
 start.y=22;start.heading=0
 platform(0,start.y,0,10,10,skin,false)
 let prev=start
 const end=level===8?40:32
 for(let i=1;i<=end;i++){
 const leg=Math.floor((i-1)/8),step=(i-1)%8+1
 const move=level===6||level===8&&leg%2===0?'jump':'dash'
 const main=turns[leg],next=turns[leg+1]??main
 const angle=T.MathUtils.lerp(main,next,Math.max(0,step-5)/3)*Math.PI/2
 const launch=step===3,landing=step===4,hub=step===8
 const lift=move==='jump'?[3.5,12,22,32,33][leg]:[.2,.6,1.25,1.85][leg]
 const gap=move==='dash'?[20,21.5,23,24][leg]:2
 const size=landing?13:launch?10:hub?11:8
 const distance=landing?(prev.w+size)/2+gap:13
 const x=prev.x+distance*Math.sin(angle),z=prev.z-distance*Math.cos(angle)
 const y=prev.y+(landing?lift:1.05*Math.sin(step*Math.PI/2))
 const p=platform(x,y,z,size,size,skin,!landing&&!hub&&!launch)
 prev.heading=-angle
 p.order=i;route.push(p)
 const color=Number.parseInt(types[move].color.slice(1),16)
 const arrow=group(blocks,prev.x,prev.y+.12,prev.z)
 arrow.rotation.y=-angle
 if(prev!==start)for(const k of [-1,1]){
 box(arrow,landing?color:navy,k*.58,0,-prev.w*.31,1.48,.04,.35).rotation.y=-k*.52
 }
 if(launch)abilities.place(move,x,y,z,p)
 if(landing){
 p.required=move
 prev.launch=move==='jump'?'Jump '+lift+' m up':'Dash '+gap+' m from edge'
 for(const k of [-1,1])box(arrow,color,k*4.7,0,0,.42,.05,10)
 box(arrow,color,0,0,-4.54,9.6,.05,.44)
 gate(p,color,Math.abs(main)===1)
 for(let h=3;h<lift;h+=4)for(const side of [-1,1]){
 box(blocks,color,x,y-h,z+side*size/2,size,.22,.08)
 box(blocks,color,x+side*size/2,y-h,z,.08,.22,size)
 }
 }
 if(hub){
 p.kind=i===end?'finish':'check'
 gate(p,i===end?orange:mint,Math.abs(next)===1)
 }
 prev=p
 }
}
// Cliffside relays use four takeoff zones. Each landing has room for a
// range of charge times, measured from the stripe near the front edge.
function airRelay(level){
 const hard=level===12
 const turns=level===9?[0,1,0,-1]:level===10?[0,-1,-2,-1]:[0,1,2,3,2]
 const skin=level===9?'rock':level===10?'alpine':level===12?'ruin':'alpine'
 start.y=hard?142:32
 start.heading=0
 platform(0,start.y,0,11,11,skin,false)
 let prev=start
 const end=hard?40:32
 for(let i=1;i<=end;i++){
 const leg=Math.floor((i-1)/8),n=(i-1)%8+1
 const kind=leg===4?'dash':level===9?'dash':level===10?'jump':(leg+level)%2?'jump':'dash'
 const boost=kind==='jump',launch=n===3,landing=n===4,hub=n===8
 const flightLeg=hard&&leg%2===0&&leg<4,flightEnd=flightLeg&&hub
 const wallGap=hard&&!flightLeg&&leg<4&&n===6
 const main=turns[leg],next=turns[leg+1]??main
 const bend=hard&&!flightLeg?Math.max(0,n-6)/2:Math.max(0,n-5)/3
 const angle=T.MathUtils.lerp(main,next,bend)*Math.PI/2
 const forwardX=Math.sin(angle),forwardZ=-Math.cos(angle)
 const rise=boost?(hard?[24,30,34,36]:[6,15,26,36])[leg]:(hard?[1.1,1.4,1.75,2,2.75]:[.3,.7,1.4,2])[leg]
 const gap=boost?2:(hard?[21,22,23,24,24]:[20,21.5,23,24])[leg]
 const size=flightEnd?18:landing?(hard?10:13):launch?10:hub||flightLeg&&n===7?11:hard?7.5:9
 const span=flightEnd?144:wallGap?24:landing?(prev.w+size)/2+gap:13
 const x=prev.x+forwardX*span,z=prev.z+forwardZ*span
 const y=prev.y+(flightEnd?-58:landing?rise:wallGap?0:.9*Math.sin(n*Math.PI/2))
 const p=platform(x,y,z,size,size,skin,!landing&&!launch&&!hub)
 p.order=i;route.push(p)
 prev.heading=-angle
 const color=boost?0x32bcff:0xbd6aff
 const arrow=group(blocks,prev.x,prev.y+.1,prev.z)
 arrow.rotation.y=-angle
 const half=prev===start?5:prev.w/2
 for(const k of [-1,1]){
 box(arrow,landing?color:flightEnd?orange:navy,k*.55,0,-half*.58,1.45,.05,.35).rotation.y=-k*.52
 }
 if(launch)abilities.place(kind,x,y,z,p)
 if(landing){
 p.required=kind;p.airMove=true
 prev.launch=boost?'Air boost · '+rise+' m':'Dash · '+gap+' m gap'
 for(const k of [-1,1])box(arrow,color,k*4.7,0,0,.38,.055,10)
 box(arrow,color,0,0,-4.45,9.7,.055,.55)
 gate(p,color,Math.abs(main)%2===1)
 if(boost){
 for(let h=2;h<rise;h+=4){
 box(arrow,color,0,rise-h,-half-gap+.02,4,.2,.09)
 for(const side of [-1,1])box(arrow,white,side*.45,rise-h+.5,-half-gap+.04,1.2,.2,.14).rotation.z=-side*.6
 }
 }else{
 // A low crossbeam marks the clearance needed to reach the next shelf.
 const mid=half+gap*.55
 box(arrow,navy,0,rise-.45,-mid,9,.46,.55)
 box(arrow,color,0,rise-.19,-mid,9,.08,.56)
 for(const k of [-1,1]){
 box(arrow,navy,k*4.3,rise-5,-mid,.35,11,.5)
 box(arrow,color,k*4.3,rise+.6,-mid,.4,1.4,.52)
 }
 }
 }
 if(wallGap){
 // Narrow sidewall, set back from the edge so that a parallel approach
 // engages it without a head-on collision.
 const side=leg===1?1:-1
 const wallZ=prev.z+side*3.65
 const wall=platform((x+prev.x)/2,y+9,wallZ,16,2,'rock',false)
 prev.railSide=side;wall.striped=true
 for(let j=-3;j<=3;j++){
 box(blocks,mint,wall.x+2.2*j,y+1.95,wallZ-side*1.04,2.03,.32,.1)
 collectible(wall.x+2.2*j,y+.6,wallZ-side*1.34)
 }
 }
 if(flightEnd){
 prev.takeoff=true;p.aerial=true

 for(const k of [-1,1])box(arrow,orange,k*4.8,0,0,.52,.05,10)
 for(let j=1;j<=3;j++){
 const ring=mesh(blocks,new T.RingGeometry(j*2,j*2+.52,48),j%2?white:orange,x,y+.05,z)
 ring.rotation.x=-Math.PI/2
 }
 }
 if(hub){
 p.kind=i===end?'finish':'check'
 gate(p,i===end?orange:mint,Math.abs(next)%2===1)
 }
 prev=p
 }
}

function gateHoop(p,heading,save){
 const g=group(blocks,p.x,p.y,p.z)
 g.rotation.y=heading
 p.nx=-Math.sin(heading);p.nz=-Math.cos(heading)
 const color=save?mint:0xff991d
 for(const [r,t,c] of [[p.radius+.6,.6,navy],[p.radius,.42,color],[p.radius+1.3,.14,white]]){
 mesh(g,new T.TorusGeometry(r,t,8,64),c,0,0,0)
 }
 for(let a=0;a<12;a++){
 const tab=group(g);tab.rotation.z=a*Math.PI/6
 box(tab,a%3?white:color,0,p.radius+.5,0,a%3?.36:1.2,a%3?1.6:3.1,1.4)
 }
}

// An uninterrupted descent. Only the start and finish have solid floors.
function flightSchool(canopyOnly){
 start.y=canopyOnly?74:125
 start.heading=0;start.takeoff=true
 platform(0,start.y,0,16,14,'alpine',false).takeoff=true
 for(const k of [-1,1])box(blocks,orange,k*6,start.y+.06,0,.45,.1,13)
 const path=canopyOnly?
 [[0,64,-30],[-10,54,-51],[-33,44,-58],[-52,35,-46],[-72,25,-48],[-88,15,-67]]:
 [[0,108,-58],[29,90,-116],[89,71,-142],[154,52,-115],[189,32,-59],[181,5,26]]
 let a=start
 for(const [j,[x,y,z]] of path.entries()){
 const end=j===path.length-1,save=!end&&j%2===1
 const p=end?(canopyOnly?platform(x,y,z,27,27,'alpine',false):{x,y,z,w:65,d:65,pool:true,poolRadius:30}):{x,y,z,hoop:true,radius:canopyOnly?10:18}
 p.aerial=true;p.kind=end?'finish':save?'check':'gate';p.order=(j+1)*4
 a.heading=Math.atan2(a.x-x,a.z-z)
 if(!end){
 gateHoop(p,a.heading,save)
 collectible(x,y-1,z);p.bonus=rings.at(-1)
 for(const side of [-1,1]){
 const u=x+side*p.nz*(p.radius+14),v=z-side*p.nx*(p.radius+14)
 const tower=platform(u,y*(side>0?.72:.83),v,8,8,'ruin',false)
 flag(u,tower.y,v)
 }
 }else{
 for(let k=1;k<=3;k++)mesh(blocks,new T.RingGeometry(k*(canopyOnly?3:10),k*(canopyOnly?3:10)+.8,56),k===2?white:orange,x,y+.13,z).rotation.x=-Math.PI/2
 if(canopyOnly)gate(p,orange)
 }
 route.push(p);a=p
 }
}
function cloudCircuit(){
 start.y=245;start.heading=0;start.takeoff=true
 platform(0,start.y,0,12,14,'alpine',false).takeoff=true
 for(const k of [-1,1])box(blocks,orange,k*5.4,start.y+.05,0,.55,.1,13)
 const path=[[0,211,-90],[34,182,-172],[117,153,-214],[209,124,-186],
 [250,98,-113],[233,72,-26],[169,46,30],[82,11,46]]
 let last=start
 for(const [j,[x,y,z]] of path.entries()){
 const end=j===7,save=j%2===1&&!end
 const p=end?platform(x,y,z,31,31,'rock',false):{x,y,z,hoop:true,radius:j===0?16:14}
 p.aerial=true;p.kind=end?'finish':save?'check':'gate';p.order=4*(j+1)
 last.heading=Math.atan2(last.x-x,last.z-z)
 route.push(p)
 if(end){
 gate(p,orange,true)
 for(let k=1;k<=4;k++)mesh(blocks,new T.RingGeometry(k*3,k*3+.87,64),k%2?white:orange,x,y+.08,z).rotation.x=-Math.PI/2
 }else{
 gateHoop(p,last.heading,save)
 collectible(x,y-1.1,z)
 p.bonus=rings.at(-1)
 }
 last=p
 }
 // Tall stone fins flank the racing line, leaving the gate openings clear.
 for(const p of route.slice(0,-1))for(const side of [-1,1]){
 const x=p.x+side*p.nz*43,z=p.z-side*p.nx*43
 const h=p.y*(side>0?.74:.87)
 platform(x,h,z,13,14,'alpine',false)
 flag(x,h,z)
 }
}
function nearHoop(p){
 // The wingsuit remains deployed while the parachute opens.
 if(flight!=='glide'&&!(flight==='chute'&&suit.visible)&&flight!=='land')return false
 const dx=pos.x-p.x,dz=pos.z-p.z
 if(Math.abs(dx*p.nx+dz*p.nz)>1.5)return false
 const side=dx*p.nz-dz*p.nx,vertical=pos.y+1-p.y
 if(Math.hypot(side,vertical>0?Math.max(0,vertical-2.75):vertical)>p.radius+(mode===27||mode===28?2:1))return false
 if(p.bonus)takeRing(p.bonus)
 return true
}
// Short rehearsals put the first wall and first flight between broad terraces.
function wallLane(a,b,side){
 const dx=Math.round((b.x-a.x)*1e6)*1e-6,dz=Math.round((b.z-a.z)*1e6)*1e-6,span=Math.hypot(dx,dz)
 const nx=-dz/span*side,nz=dx/span*side
 const x=(a.x+b.x)/2+nx*3.65,z=(a.z+b.z)/2+nz*3.65
 platform(x,a.y+8,z,dx?span-8:2,dz?span-8:2,'masonry',false).striped=true
 a.railSide=side;a.rail={nx,nz}
 for(let j=-3;j<=3;j++){
 const u=x+dx/span*j*2,v=z+dz/span*j*2
 box(blocks,mint,u-1.04*nx,a.y+1.7,v-1.04*nz,dx?1.84:.11,.32,dz?1.84:.11)
 collectible(u-1.34*nx,a.y+.6,v-1.34*nz)
 }
}
function lesson(air){
 
 const y=air?118:21
 start.y=y;start.heading=air?0:-Math.PI/2
 platform(0,y,0,13,13,'rock',false)
 let prev=start
 for(let i=1;i<=16;i++){
 const leg=i>8?1:0,n=(i-1)%8+1,transfer=n===4
 const distance=transfer?(air?113:leg?24:20):n===5&&air?21:13
 const curve=!air&&leg&&transfer
 const angle=air?(n===8?Math.PI/4:leg?Math.PI/2:0):leg&&n>4?Math.PI:Math.PI*.5
 const {x,z}=curve?addBend(prev,angle,1,{box,blocks,platforms,collectible,group}):
 {x:prev.x+Math.sin(angle)*distance,z:prev.z-Math.cos(angle)*distance}
 const w=air&&transfer?leg?24:30:transfer||n===3?11:9
 const p=platform(x,prev.y-(air&&transfer?47:0),z,w,w,air?'alpine':'rock',!transfer&&n!==8)
 prev.heading=-angle
 const arrow=group(blocks,prev.x,prev.y+.12,prev.z)
 arrow.rotation.y=-angle
 for(const k of [-1,1])box(arrow,transfer?(air?orange:mint):navy,k*.6,0,-prev.w*.31,1.4,.06,.36).rotation.y=-k*.54
 if(transfer&&air){
 p.aerial=prev.takeoff=true
 for(let r=3;r<=9;r+=3)mesh(blocks,new T.RingGeometry(r,r+.54,40),r===6?white:orange,x,p.y+.08,z).rotation.x=-Math.PI/2
 }else if(transfer&&!curve)wallLane(prev,p,-1)
 if(n===8)p.kind=i===16?'finish':'check'
 if(i%4===0)gate(p,i===8?mint:orange,!air||leg)
 p.order=i;route.push(p);prev=p
 }
}
function course(level){
 if([16,20,21].includes(level))return
 if(level===27||level===28){flightSchool(level===27);return}
 if(level===13||level>=17){
 trial(level,{slalom,start,platform,platforms,blocks,box,group,mesh,route,collectible,abilities,gate,wall:wallLane})
 return
 }
 if(level>=14){lesson(level===15);return}
 if(level===11){cloudCircuit();return}
 if(level>=9){airRelay(level);return}
 if(level>=6){superCourse(level);return}
 if(level>3){skyRace(level);return}
 foothills(level,{start,blocks,platforms,platform,group,box,mesh,flag,gate,route,collectible,wall:wallLane})
}
let nextGate=4,summitStage=0,summitSave=null,mode=0,start,checkpoint,passed=0,score=0,elapsed=0,started=false,paused=false,won=false
let wipe=0,returning=false,pendingLevel=null,pendingGuide=false
function changeMode(level){
 if(tour.active||!journey.ready&&level!==(journey.phase==='tour'?0:journey.next)&&level!==mode)return
 if(wipe||level&&level!==mode&&!canEnter(level))return
 resume()
 hideFlow()
 pendingLevel=level
 wipe=1/120
}
function build(level){
 closet.hideNotice()
 curves.length=0
 descent.reset()
 abilities.reset(level)
 wipe=0;returning=false
 worldIndex=level?0:+selectedWorld
 rift=worldIndex===1;isles=worldIndex===2
 limit=isles?480:320;atlasScale=isles?.455:.68
 xGrid=isles?wideGrid:localX;zGrid=isles?wideGrid:localZ;stride=xGrid.length
 islandRoutes=[]
 descent=isles?isleAir:riftAir
 drawEruption(isles,0)
 scenery.visible=!worldIndex;clouds.position.y=rift?21:0
 clouds.visible=!isles;tradeClouds.visible=isles
 sky.material.uniforms.desert.value=rift;sky.material.uniforms.island.value=isles
 scene.fog.color.set(isles?0x9debee:rift?0xffc494:0xbceafa)
 sun.color.set(isles?0xffefd8:rift?0xffdfbc:0xfff3d9)
 document.body.classList.toggle('rift',rift)
 document.body.classList.toggle('isles',isles)
 document.title='Skybound — '+worlds[worldIndex].name
 toast('');mode=level;document.body.classList.toggle('free',!level)
 $('free').classList.toggle('selected',!level);$('levels').classList.toggle('selected',!!level)
 blocks.children.forEach(o=>{o.geometry.dispose();o.material.dispose()});blocks.clear()
 bolts.forEach(b=>world.remove(b.o));bolts.length=0
 rings.forEach(o=>world.remove(o));rings.length=platforms.length=0
 if(!level&&!worldIndex)for(const a of [...areas,trails])a.found=a.total=0
 if(worldIndex)for(const a of isles?sliceAreas:coinAreas)a.found=0
 runs.length=0;attempt=null
 nextGate=4;summitStage=0;summitSave=null;route.length=0;seed=233
 if(!level)field()
 area=trails
 lowClouds.visible=!level&&!worldIndex
 // The kickback route runs under the first bridge. Its deck, built by trial(), is the only collider here.
 if(level===26)start={x:0,y:22,z:0,w:12,d:12,kind:'start'}
 else if(!worldIndex&&![16,20,21].includes(level))start=platform(0,0,0,6,6,'start',false,level?0:14)
 if(isles){
 mountainPath.length=0
 islandRoutes=buildIsles({blocks,box,mesh,rock,group,height,platforms,practice,abilities,rand,
 slice:(i,x,y,z)=>{area=sliceAreas[i];collectible(x,y,z)}})
 }else if(rift){
 mountainPath.length=0
 buildRift({blocks,box,mesh,rock,group,height,platforms,practice,abilities,flag,stations:mountainPath,rand,
 coin:(i,x,y,z)=>{area=coinAreas[i];collectible(x,y,z)}})
 }else if(!level){
 playground();cloudBatch(lowClouds)
 // Blue pickups are instant springs until the Highland puzzle is solved.
 for(const [kind,x,y,z] of [['jump',-259,66,-244],['jump',208,45,161],['jump',-38,162,-214]]){
 const top=platforms.find(p=>p.x===x&&p.z===z&&p.kind==='house')
 abilities.place(kind,x,top?.y??y,z)
 }
 }
 else{
  document.querySelector('#route div').lastChild.textContent=names[level-1].toUpperCase()
 course(level)
 }
 const launchDeck=park.build(level,isles,{blocks,group,box,mesh,platforms,route,platform,collectible,practice,gate,
 dashPickup:(x,y,z,pad)=>abilities.place('dash',x,y,z,pad),
 runPickup:(x,y,z,refill)=>abilities.placeRun(x,y,z,tide.runToken(),refill),
 token:(x,z,y=5)=>{area=sliceAreas[22];collectible(x,y,z)}})
 if(launchDeck)start=launchDeck
 if(level){
 finishMark(route.at(-1))
 // Trace the takeoff line on the same side as the wall's striped face.
 for(const p of route){
 if(!p.rail&&!p.railSide)continue
 const {nx,nz}=p.rail||{nx:0,nz:p.railSide}
 const lane=group(blocks,p.x+nx*2.34,p.y+.14,p.z+nz*2.34)
 lane.rotation.y=p.heading
 for(let t=1.4;t>-p.w*.5+1;t-=1.3)box(lane,mint,0,0,t,.27,.038,.83)
 for(const side of [-1,1])box(lane,mint,side*.24,0,1-p.w*.5,.86,.05,.28).rotation.y=-side*.74
 }
 document.querySelector('.segments').innerHTML='<b></b>'.repeat(gateCount()/2)
 field()
 }
 if(!level){
 const [x,y,z]=portals[worldIndex]
 portalPad={x,y:y+.29,z,w:10.9,d:10.9,radius:5.45,kind:'portal',heading:isles?.79:rift?-.785:0}
 platforms.push(portalPad)
 if(worldIndex)start=portalPad
 }
 $('map').classList.remove('large');$('map').setAttribute('aria-expanded','false')
 roads();vegetation()
 indexIsles()
 const pieces=level?[]:discoveries(worldIndex,platforms,height,lightning)
 tide.load(level?-1:worldIndex,platforms,pieces,park.buoys)
 if(!mode)makeMap()
 batch(blocks)
 blocks.children[0].castShadow=blocks.children[0].receiveShadow=true
 shadowCenter.set(999,999,999)
 renderer.shadowMap.needsUpdate=true
 $('score').disabled=!!mode
 $('score').title=mode?'Level rings':'View '+worlds[worldIndex].name+' rewards'
 document.querySelector('#score small').textContent='/ '+rings.length
 checkpoint=start;elapsed=passed=0;score=mode?0:closet.restore(rings,worldIndex);portal.place(!mode,worldIndex,closet.counts);started=won=false;update();spawn();resume()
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
 $('status').textContent='Checkpoint '+passed+' / '+checkpoints()
 document.querySelectorAll('.segments b').forEach((b,i)=>b.classList.toggle('active',i<=passed))
}
// Flight and hard landings use clearance above the surface directly below.
const HARD_FALL=16, MIN_FLIGHT=10, OPEN_SUIT=.7, OPEN_CHUTE=.4
let flight='',deploy=0,apex=0,safe=null,crash=null,flowFlash=0,approach=0
const gear=flightGear(body,runner,paint)
const {suit,canopy}=gear,bolts=[]
function clearFlight(){
 flight='';deploy=0;suit.visible=canopy.visible=false
 body.position.set(0,0,0);body.rotation.set(0,0,0);body.scale.setScalar(1)
 for(const {leg,arm} of limbs){leg.rotation.set(0,0,0);arm.rotation.set(0,0,0)}
}
// Static island colliders are shared by the runner, camera and dash preview.
// Preserve insertion order when several decks overlap the same cell.
const cells=new Map(),emptyCell=[]
const cellIndex=(x,z)=>Math.floor(x/16)+128*Math.floor(z/16)
function indexIsles(){
 cells.clear()
 if(!isles)return
 for(const p of platforms){
 const w=p.w*.5+1,d=p.d*.5+1
 for(let x=Math.floor((p.x-w)/16);x<=Math.floor((p.x+w)/16);x++){
 for(let z=Math.floor((p.z-d)/16);z<=Math.floor((p.z+d)/16);z++){
 const key=x+128*z
 if(!cells.has(key))cells.set(key,[])
 cells.get(key).push(p)
 }
 }
 }
}
function localPlatforms(point=pos){
 return isles?cells.get(cellIndex(point.x,point.z))||emptyCell:platforms
}
function below(){
 let top=isles&&atLava(pos.x,pos.z)?lavaY:wet(pos.x,pos.z)?waterAt(pos.x,pos.z):height(pos.x,pos.z)
 for(const p of localPlatforms())if(p.y<=pos.y&&p.y>top&&inside(p))top=p.y
 return top
}
// Flow is banked separately from the current chain and from pickup cooldowns.
const abilities=new Abilities(world)
const tide=createTide(scene,()=>{paused=true;resetInput()},()=>abilities.capacity)
const seaFloor={kind:'surf',y:waterline}
let surfTime=0,surfYaw=0,surfSpan=20,grade=0
let superKicked=false,bankPitch=0
abilities.has=kind=>tide.has(kind)
abilities.sliceCount=()=>closet.slices
// Trial pads loan the required move in levels. World pads instead demonstrate
// a locked power without changing the player's inventory.
abilities.trial=item=>{
 // Only the marked fuel gates on Tidal Lift refill a run in progress.
 if(item.refill&&surfTime>0){
 surfTime=Math.min(surfSpan,surfTime+7)
 chargeFX.fire('surf',.6)
 feedback('Run refilled',.55,true)
 return true
 }
 if(mode||tide.has(item.kind))return false
 if(item.kind==='jump'){
 ground=null;grace=wallTime=buffer=0;apex=pos.y;boostJump=true
 vy=Math.sqrt(48*(item.pad?35:13))
 abilities.burst('jump');chargeFX.fire('jump',.51)
 return true
 }
 const target=item.pad?.dashTo
 const angle=target?Math.atan2(pos.x-target.x,pos.z-target.z):yaw
 const amount=target?Math.min(30,Math.hypot(target.x-pos.x,target.z-pos.z)):17
 abilities.auto={kind:'dash',amount,angle,target}
 powerHold='auto';abilities.charge=0
 holdPower();hoverStep(0)
 return true
}
function startSurf(seconds){
 surfTime=surfSpan=Math.max(surfTime,seconds)
 surfYaw=Math.hypot(vx,vz)>2?Math.atan2(-vx,-vz):yaw
 if(swimming){
 swimming=false;body.rotation.x=body.position.y=0
 pos.y=apex=seaFloor.y=waterAt(pos.x,pos.z);vy=0;ground=seaFloor
 }
 chargeFX.fire('surf',.75)
}
function collectRun(seconds){
 if(!tide.unlocked){startSurf(seconds);return}
 abilities.store('surf')
 feedback('Super Run stored',.65,true)
}
function endSurf(){
 surfTime=grade=0;park.reset()
 if(ground===seaFloor)ground=null
 const slow=Math.min(1,RUN/Math.max(.001,Math.hypot(vx,vz)))
 vx*=slow;vz*=slow
}

const chargeFX=chargeEffect(runner)
let touchSprint=false,sprintKey='',lastForward=null
let hover=null,dash=null,powerHold=null,boostJump=false,autoChute=false
const JUMP_HEIGHT=2.1675
// Starting a charge arrests a fall. Upward velocity finishes its arc.
function holdPower(){
 park.reset()
 hover={x:pos.x,z:pos.z,base:pos.y,rise:Math.max(0,vy),vx,vz,from:ground}
 ground=null
 vx=vy=vz=wallTime=grace=buffer=edgeTime=kickLock=0
 pivot=null
 autoChute=boostJump=false
 body.rotation.x=body.rotation.z=0
}
function hoverStep(dt){
 const h=hover
 h.rise=Math.max(0,h.rise-24*dt)
 h.base+=h.rise*dt
 const lift=abilities.armed==='dash'?(h.from?.85:0)+(h.from?3.35:JUMP_HEIGHT)*T.MathUtils.smoothstep(abilities.charge,0,abilities.duration):0
 let nextY=h.base+lift
 // A charged rise must respect the same overhead arches as a normal jump.
 for(const p of localPlatforms()){
 if(p.bottom===undefined||!inside(p)||pos.y+HEAD_HEIGHT>p.bottom+.001)continue
 if(nextY+HEAD_HEIGHT>=p.bottom){
 nextY=p.bottom-HEAD_HEIGHT
 h.rise=0
 }
 }
 pos.set(h.x,nextY,h.z)
 apex=Math.max(apex,pos.y)
 runner.rotation.y=yaw
 camY=T.MathUtils.damp(camY,pos.y,9,dt)
 for(const {arm,leg,k} of limbs){
 arm.rotation.set(-.25,0,k*(.68+.38*abilities.fraction))
 leg.rotation.x=k*.26
 }
 collectRings()
}
function choose(kind){
 if(!tide.has(kind))return
 if(!paused&&!wipe&&!crash&&!portal.busy&&!powerHold)abilities.choose(kind)
}
function pressJump(){
 if(hover&&!abilities.auto&&!paused&&!wipe&&!portal.busy){
 cancelHold();feedback('Cancelled',.42);return
 }
 if(!paused&&!wipe&&!crash&&!flight&&!hover&&!portal.busy&&!dash)buffer=.19
}
function pressPower(source='keyboard'){
 if(park.riding||!abilities.armed||paused||wipe||crash||climb||flight||dash||hover||portal.busy)return
 if(abilities.armed==='surf'){
 const capacity=mode===16?10.5:20
 if(surfTime>=capacity)return
 abilities.stack.pop();started=true
 startSurf(capacity)
 return
 }
 if(swimming)return
 powerHold=source
 abilities.charge=0
 holdPower()
 hoverStep(0)
}
function releasePower(source=powerHold){
 if(!hover||source!==powerHold||abilities.charge===null)return
 if(portal.cinematic){deferredRelease=true;return}
 if(paused||wipe)return
 powerHold=null
 const kind=abilities.armed,amount=abilities.distance,fraction=abilities.fraction
 const h=hover
 hover=null
 abilities.charge=null
 chargeFX.fire(kind,fraction);abilities.burst(kind)
 const assisted=abilities.auto
 if(mode===13&&surfTime)endSurf()
 if(!assisted)abilities.stack.pop()
 else{
 yaw=assisted.angle
 for(const other of abilities.items)if(other.pad&&other.pad===assisted.target)other.receive=true
 abilities.auto=null
 }
 buffer=grace=edgeTime=wallTime=0
 // Each fired move owns a new fall, even during a long drop.
 apex=pos.y
 if(kind==='jump'){
 // Quick releases carry approach momentum. After a long hover take a fresh line.
 const carry=1-T.MathUtils.smoothstep(fraction,0,.65)
 vx=h.vx*carry;vz=h.vz*carry
 vy=Math.sqrt(48*amount)+.1
 boostJump=true
 }else{
 dash=plotDash(amount,yaw)
 runner.rotation.y=yaw
 vy=0
 }
 collectRings()
}
// Static terrain and platforms let us replay the exact path shown on release.
// Reuse the samples while aiming, then leave them untouched until arrival.
const dashPath=[new T.Vector3()]
function plotDash(amount,heading){
 const ticks=Math.ceil(amount*120/43)
 const dx=-Math.sin(heading)*amount/ticks,dz=-Math.cos(heading)*amount/ticks
 dashPath[0].copy(pos)
 let count=0
 while(count<ticks){
 const from=dashPath[count]
 const point=dashPath[count+1]??=new T.Vector3()
 point.copy(from)
 shiftAxis(point,'x',dx,false)
 shiftAxis(point,'z',dz,false)
 const bed=height(point.x,point.z)
 if(bed>point.y+.5)break
 point.y=Math.max(point.y,bed)
 count++
 if(Math.hypot(point.x-from.x,point.z-from.z)<.01)break
 }
 return {heading,count,index:0}
}
function dashStep(){
 if(dash.index<dash.count)pos.copy(dashPath[++dash.index])
 body.rotation.x=-.65
 for(const {arm,k} of limbs){arm.rotation.z=k*.45;arm.rotation.x=-1}
 collectRings()
 if(dash.index===dash.count){
 dash=null
 }
}
function enoughHeight(){
 if(pos.y-below()>MIN_FLIGHT)return true
 feedback('Need over 10 m')
 return false
}
function openQuickChute(){
 autoChute=false
 if(!enoughHeight())return
 if(surfTime)endSurf()
 boostJump=autoChute=false
 flight='land';deploy=OPEN_CHUTE;vy=-3
 canopy.visible=true;suit.visible=false;canopy.scale.setScalar(1)
}
$('jumpChoice').onclick=()=>choose('jump')
$('dashChoice').onclick=()=>choose('dash')
$('surfChoice').onclick=()=>choose('surf')

function canFly(){
 return !ground&&!swimming&&!climb&&!hover&&!dash&&!crash&&!paused&&!portal.busy&&!wipe
}
function releaseGear(){
 // Only a fully opened glider brakes a lethal fall.
 if(flight==='land')apex=pos.y
 clearFlight();cutAway=true;grace=wallTime=buffer=0
}
function toggleSuit(){
 if(mode===27)return
 if(!canFly())return
 if(flight==='glide'||flight==='opening'){
 releaseGear();feedback('Suit closed');return
 }
 if(!enoughHeight())return
 if(flight)releaseGear()
 if(surfTime)endSurf()
 boostJump=autoChute=cutAway=false
 flight='opening';deploy=0;suit.visible=true
 canopy.visible=false
 if(Math.hypot(vx,vz)>2)yaw=Math.atan2(-vx,-vz)
}
function toggleGlider(){
 if(mode===28)return
 if(!canFly())return
 if(flight==='land'||flight==='chute'){
 releaseGear();feedback('Glider closed');return
 }
 if(boostJump&&vy>0){
 if(autoChute){autoChute=false;return}
 // A queued glider still checks the actual surface at the apex.
 if(pos.y-below()+vy*vy/48>MIN_FLIGHT)autoChute=true
 else feedback('Need over 10 m')
 return
 }
 if(!enoughHeight())return
 if(boostJump){openQuickChute();return}
 if(surfTime)endSurf()
 // Q can open the canopy from free fall as well as from the suit.
 cutAway=false;flight='chute';deploy=0;canopy.scale.setScalar(.01);canopy.visible=true
}
$('fly').onpointerdown=toggleSuit
$('glider').onpointerdown=toggleGlider
function fly(dt,x,z){
 deploy+=dt
 if(flight==='opening'&&deploy>=OPEN_SUIT-1e-8)flight='glide'
 if(flight==='chute'&&deploy>=OPEN_CHUTE-1e-8){flight='land';suit.visible=false}
 const open=flight==='opening'?deploy/OPEN_SUIT:1
 const brake=flight==='land'?1:0
 const falling=flight==='chute'&&!suit.visible
 const roll=T.MathUtils.clamp(x,-1,1)
 yaw-=roll*dt*(1.65-brake*.45)
 const fromSuit=suit.visible
 const speed=fromSuit?(25-5*z)*(1-brake)+(7-5*z)*brake:7-5*z
 if(!falling){
 vx=T.MathUtils.damp(vx,-Math.sin(yaw)*speed,5,dt)
 vz=T.MathUtils.damp(vz,-Math.cos(yaw)*speed,5,dt)
 }
 // Reduce sink on low approaches so a late opening or a wide turn
 // doesn't compound into a missed final landing. Never gain altitude.
 let sink=(-7+2*z)*(1-brake)-3*brake

 const airTarget=mode&&gateAt()
 if(airTarget&&(airSchool()||airTarget.dive)&&flight!=='opening'){
 const distance=Math.hypot(airTarget.x-pos.x,airTarget.z-pos.z)
 const deficit=airTarget.y+distance*.29-pos.y
 const relief=T.MathUtils.smoothstep(deficit,2,13)
 sink*=1-.5*relief
 }
 vy=falling?vy-24*dt:flight==='opening'?vy-22*dt:T.MathUtils.damp(vy,sink,5,dt)
 const from=pos.y
 move('x',vx*dt);move('z',vz*dt);pos.y+=vy*dt
 fieldFloor.y=height(pos.x,pos.z)
 let surface=fieldFloor
 for(const p of localPlatforms())if(inside(p)&&from>=p.y&&p.y>surface.y)surface=p
 runner.rotation.y=yaw;body.rotation.x=fromSuit?-1.33*open*(1-brake):0
 body.position.y=fromSuit?1.05*open*(1-brake):0;body.rotation.z=-roll*.35
 for(const {leg,arm,k} of limbs){arm.rotation.set(0,0,k*(1.62+brake*.92));leg.rotation.set(.2,0,k*.18)}
 suit.scale.setScalar(Math.max(.001,open*(1-brake)))
 // The gathered canopy stays visibly narrow until the landing check switches.
 if(flight==='land')canopy.scale.setScalar(1)
 else if(flight==='chute'){
 const t=deploy/OPEN_CHUTE,spread=.07+.52*t*t
 canopy.scale.set(spread,.34+.63*Math.sqrt(t),spread)
 }
 camY=T.MathUtils.damp(camY,pos.y,12,dt)
 if(surface.y<pos.y)surface=gateLanding(from)||surface
 const level=waterAt(pos.x,pos.z)
 if(pos.y<=level&&surface.y<level&&deepWater(pos.x,pos.z)){
 splash(Math.max(apex-level,vy*vy/48));return
 }
 if(isles&&atLava(pos.x,pos.z)&&pos.y<=lavaY)return
 if(pos.y<=surface.y){
 pos.y=surface.y
 if(flight!=='land'){wreck();return}
 clearFlight();apex=pos.y;finishLanding(surface)
 }
}
// Verlet particles for pelvis, head, hands and feet, constrained to the torso.
function wreck(burning=false){
 if(won)return
 chain=0;hover=powerHold=null
 dash=null;boostJump=autoChute=false
 hideFlow()
 const speed=Math.hypot(vx,vz)
 clearFlight();resetInput();ground=null
 const nodes=[[0,.7,0],[0,1.75,0],[-.65,1,0],[.65,1,0],[-.23,.12,0],[.23,.12,0]].map(([x,y,z],i)=>{
 const p=new T.Vector3(x,y,z)
 const v=new T.Vector3((i%2?1:-1)*1.5,1.5+i*.3,-(speed*.14+y*2))
 return {p,old:p.clone().addScaledVector(v,-1/120)}
 })
 crash={nodes,time:0,burning};vx=vy=vz=0;flowFlash=surfTime=0
 feedback(burning?'Lava':'Hard landing',1.45)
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
 crash.time+=dt
 if(crash.burning)body.position.y-=1.58*T.MathUtils.smoothstep(crash.time,.12,1.91)
 if(crash.time>(crash.burning?2.02:.95))wipe=dt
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
const WALK=9, JOG=11, RUN=15, SURF_SPEED=RUN*1.5, RAMP_SECONDS=1.65
let pace=0
function runIncline(){
 return park.riding?Math.sin(park.tilt):grade/Math.hypot(1,grade)
}
function pickups(dt){
 flowFlash=Math.max(0,flowFlash-dt)
 if(surfTime>0){
 const downhill=Math.max(0,-runIncline())
 surfTime-=dt*(1-.2*downhill)
 if(surfTime<=1e-8){
 if(mode===16&&nextGate>24&&!park.flying&&!superKicked)requestRespawn()
 endSurf()
 }
 }
 tide.step(dt,pos,ground===seaFloor,surfTime>0,!mode&&!flight&&!dash&&!hover,collectRun)
 for(const b of bolts){
 b.cooldown-=dt
 if(b.cooldown<=0&&Math.abs(pos.y+1-b.y)<1.7&&Math.hypot(pos.x-b.o.position.x,pos.z-b.o.position.z)<1.6){
 abilities.gain(6);tide.reveal();flowFlash=.78;b.cooldown=24
 }
 b.o.visible=b.cooldown<=0
 }
}

function requestRespawn(){
 if(!wipe&&!crash&&!won)wipe=1/120
}
function spawn(afterCrash=false){
 victoryLeft=0; spray.clear()
 superKicked=false;bankPitch=0
 park.reset();grade=0;abilities.flash=0
 chargeFX.reset();hover=powerHold=null;deferredRelease=false
 dash=null;boostJump=autoChute=false;abilities.charge=null;abilities.auto=null
 if(mode){abilities.stack.length=0;for(const p of abilities.items){p.cooldown=0;p.claimed=false}}
 wipe=0;returning=false
 pivot=null;lastForward=null;sprintKey=''
 attempt=practiceGate=null;swimming=cutAway=false;clearFlight();crash=null;flowFlash=approach=surfTime=0;tide.clearTrail()

 pace=0;hideFlow();climb=wall=null;runTime=edgeTime=kickLock=actionTime=0
 chain=impact=wallTime=0;contact=1;kicked=false
 const p=afterCrash&&!mode&&summitSave&&nearSummit(pos.x,pos.z)?summitSave:afterCrash&&!mode&&safe?safe:checkpoint
 if(mode){nextGate=(checkpoint.order||0)+4;for(const p of route)if(p.airLine)p.airIndex=0}
 if(p.kind==='portal'||p.surface?.kind==='portal')portal.suppressUntilExit()
 for(const item of abilities.items)item.receive=false
 const heading=mode||p.kind==='portal'?p.heading||0:p===start?0:yaw
 pos.set(p.x,p.y,p.z+(p===start&&!worldIndex?1.25:0));camY=p.y
 apex=pos.y
 ground=p.surface||p
 safe={x:pos.x,y:pos.y,z:pos.z,surface:ground}
 vx=vz=vy=buffer=0;yaw=runner.rotation.y=heading;pitch=.225;grace=.11
 if(p.hoop){
 ground=null;grace=0
 if(mode===27){canopy.visible=true;canopy.scale.setScalar(1);flight='land';deploy=OPEN_CHUTE;vy=-3;vx=-7*Math.sin(yaw);vz=-7*Math.cos(yaw);return}
 flight='glide';deploy=OPEN_SUIT
 suit.visible=true;suit.scale.setScalar(1)
 vx=-25*Math.sin(yaw);vz=-25*Math.cos(yaw);vy=-7
 }
}
function cancelHold(){
 powerHold=null
 if(hover){
 // Cancelling a charge must not keep the extra height of a dash.
 ground=hover.from
 pos.y=hover.base
 vx=hover.vx;vz=hover.vz;vy=hover.rise;hover=null
 }
 abilities.charge=null;abilities.auto=null
}
function resetInput(){
 setTouchSprint(false)
 cancelHold()
 pivot=null;lastForward=null;sprintKey=''
 keys.clear();stickX=stickZ=buffer=0;drag=stickId=null;$('stick').firstChild.style.transform=''
}
function resume(){paused=false;$('overlay').hidden=true;resetInput()}

let autoRun=false
try{autoRun=localStorage.getItem('skybound-auto-run')==='on'}catch{}
function autoAdvancing(){return autoRun&&!flight&&!surfTime}
function showAutoRun(){
 $('sprintKeyHint').textContent=autoRun?'W':'W W'
 $('autorun').setAttribute('aria-pressed',String(autoRun))
 $('autorun').textContent='Auto-run · '+(autoRun?'On  (hold back to stop)':'Off')
}
showAutoRun()
$('autorun').onclick=()=>{
 autoRun=!autoRun
 try{localStorage.setItem('skybound-auto-run',autoRun?'on':'off')}catch{}
 menu()
}
function menu(type){
 if(tour.active||$('lesson').open||type&&!journey.ready)return
 if(won)victoryLeft=0
 paused=true;resetInput()
 const choose=type==='levels',tracking=type==='progress'
 const finalLesson=won&&!journey.ready&&mode===journey.last
 const finished=won&&!choose&&!tracking&&journey.ready&&$('levelLoot').childElementCount>0
 $('levelLoot').hidden=!finished
 $('overlay').classList.toggle('summary',won&&!finished&&!choose&&!tracking)
 $('overlay').classList.toggle('finished',finished)
 $('overlay').classList.toggle('tracking',tracking)
 $('progressView').hidden=!tracking
 $('modes').hidden=!journey.ready||choose||tracking
 $('free').setAttribute('aria-pressed',String(!mode))
 $('levels').setAttribute('aria-pressed',String(!!mode))
 $('autorun').hidden=choose||tracking||won
 showAutoRun()
 $('progress').hidden=!journey.ready||choose||tracking
 $('progress').onclick=()=>menu('progress')
 const guide=hasLesson(mode)?mode:[1,15,6,7,20,14][courseInfo(mode)?.set]
 $('review').hidden=choose||tracking||won||!mode
 $('review').onclick=()=>teach(guide,names[guide-1],()=>{},autoRun)
 if(tracking)progress(closet.counts,tide.stats,abilities.capacity)
 $('overlay').querySelector('section').scrollTop=0
 $('overlay').classList.toggle('selecting',choose)
 $('overlay').hidden=false;$('choices').replaceChildren()
 $('overlay').querySelector('strong').textContent=mode?names[mode-1].toUpperCase():'SKYBOUND'
 $('overlay').querySelector('h1').textContent=tracking?'Progress':choose?'Select level':won?'Level complete':'Paused'
 const touch=matchMedia('(pointer:coarse),(max-width:650px)').matches
 const powers=touch?'Tap Power next to Jump, or hold and release. Tap Jump to cancel.':'Tap Shift to fire, or hold and release. Space cancels a charge.'
 const flightHelp=touch?'Above 10 m, tap Wingsuit or Glider.':'Above 10 m, E opens the wingsuit and Q opens the glider.'
 const advice=mode===1?'Follow the white arrows. Jump on landing to chain Flow.':mode===2?'Sprint to the amber takeoff stripes and jump at the edge.':
 mode===3?'Link the ridges and bridges. Sprint along the mint wall near the summit.':
 mode===13&&nextGate>64?'Collect Dash first, then Run. Ride the ramp and charge Dash in the air to reach the pier.':
 mode===26&&nextGate===16?'Pass below the bridge and jump on the yellow wall to kick back onto it.':
 mode===16&&nextGate>32?'Weave through the lake flags and pass under the finish bridge. '+(touch?'Tap Jump':'Press Space')+' on the yellow wall to kick back onto the bridge.':
 mode===16&&nextGate>24?'Activate Super Run and follow the blue trail. Collect yellow pickups along the slope to keep running to the lake.':
 mode===16||mode===20||mode===21||hasLagoon(mode)&&nextGate<=8?'Collect the floating yellow Super Run on each launch deck. '+(touch?'Tap ≋':'Press Shift')+' to run through the flags and up the ramp.':mode===14?'Aim parallel to the mint wall. Sprint, jump near the stripe and lean into the wall. Jump again to kick off.':mode===27?'Jump from the ledge and open the glider. Steer through the hoops to the terrace.':mode===28?'Open the wingsuit and fly through the hoops. Splash down inside the floating target.':mode===15?'Run off the stripe. '+flightHelp+' Open the glider before the large target.':mode===11?'Jump from the orange edge. Fly through each hoop and open the glider to land. '+flightHelp:
 mode>=6?'Striped pads supply powers for this level. '+powers+'\nDash charges in 0.75s and Jump in 1.25s.':
 mode?'Reach the amber gates and mint checkpoints in order. '+flightHelp:
 (touch?'Toggle Sprint to run. ':autoRun?'Press W to toggle sprint. ':'Double-tap W to sprint. ')+flightHelp+'\n'+
 (abilities.flowEnabled?powers+' '+(abilities.single?'Full Flow stores '+types[abilities.single].name+'.':'Choose a power at full Flow.'):'Complete any puzzle to unlock Flow and a power slot.')+
 '\n'+(touch?'Tap the puzzle icon.':'J opens the puzzle.')+' Flow Charges brighten beacons for 10s.'
 const next=journey.ready?nextLevel(mode):journey.next,trial=won&&openedTrial(mode)
 $('autorun').title='Hold back to stop, including at a portal'
 $('overlay').querySelector('p').textContent=choose?completed()+' / '+names.length+' cleared · Each skill check opens one Master Trial.':won?format(elapsed)+'  •  '+score+' / '+rings.length+' rings\nBest time '+format(best(mode)||elapsed)+(trial?'\nMaster Trial open · '+trial.title:''):advice
 if(choose)levelList(changeMode,format)
 const advance=next&&canEnter(next)
 $('resume').textContent=choose||tracking?'Back':finalLesson?'Continue':won?(advance?'Next level':'Choose level'):'Resume'
 $('resume').onclick=()=>tracking||choose?menu():!won?resume():finalLesson?enterPlayground():advance?changeMode(next):menu('levels')
 $('return').hidden=choose||tracking||won;$('return').onclick=()=>{resume();requestRespawn()}
 $('restart').hidden=choose||tracking||finalLesson;$('restart').onclick=()=>changeMode(mode)
}
let portalPad
const portal=makePortal(scene,destination=>{
 selectedWorld=destination
 build(0)
 // Always arrive at the other portal, including the return to Highland Park.
 pos.set(portalPad.x,portalPad.y,portalPad.z)
 ground=portalPad;safe={...portalPad,surface:portalPad}
 camY=apex=pos.y
 yaw=runner.rotation.y=isles?.79:rift?-.785:-1.59
 pitch=rift?.068:.19
 if(!journey.seen(destination))startTour()
})
const closet=wardrobe([...areas,trails],coinAreas,sliceAreas,(index,pattern)=>{
 wear(index)
 gear.apply(pattern,index)
 showDesign(guide,index)
},()=>won?menu():resume(),()=>{
 try{
 for(const key of practiceRecords)localStorage.removeItem(key)
 for(const key of Object.keys(localStorage))if(key.startsWith('skybound-rift-run-')||key.startsWith('skybound-isles-run-'))localStorage.removeItem(key)
 clearTimes();clearLessons()
 }catch{$('saveWarning').hidden=false}
 tide.reset()
 selectedWorld=0
 journey.reset()
 updateAccess()
 changeMode(1)
},index=>journey.seen(index))
const journey=onboarding(closet.counts,tide.stats)
const tour=worldTour()
function updateAccess(){
 for(const id of ['modes','progress','outfits'])$(id).hidden=!journey.ready
}
function beginGuide(){
 paused=true;resetInput()
 const guide=()=>newLesson(mode)?teach(mode,names[mode-1],resume,autoRun):resume()
 if(journey.phase==='welcome')introduction('welcome',()=>{journey.advance('training');guide()})
 else guide()
}
function enterPlayground(){
 journey.advance('tour')
 changeMode(0)
}
function startTour(){
 paused=true;resetInput()
 wipe=0
 camera.fov=camera.aspect<1?72:56
 tide.showPieces(false)
 tour.start(worldIndex)
}
function playgroundCards(){
 paused=true;resetInput()
 if(journey.phase==='explore')introduction('explore',()=>{journey.advance('modes');playgroundCards()})
 else introduction('modes',()=>{
 journey.advance('ready')
 updateAccess()
 resume()
 })
}
function advanceTour(dt){
 tour.advance(dt)
 if(tour.returning&&portal.busy)portal.tick(dt,pos,false,closet.counts)
 if(tour.active)return
 journey.visited(worldIndex)
 tide.showPieces(true)
 if(journey.ready){
 resume()
 if(worldIndex)closet.arrival(worldIndex)
 }else playgroundCards()
}
function startGame(){
 updateAccess()
 if(journey.phase==='welcome'||journey.phase==='training'){
 if(journey.next){
 build(journey.next)
 beginGuide()
 }else{
 // Closing the game on Wall Garden's result must not skip Continue.
 build(journey.last)
 won=true;elapsed=best(mode);score=journey.rings
 menu()
 }
 return
 }
 build(0)
 if(journey.phase==='tour')startTour()
 else if(!journey.ready)playgroundCards()
}
function openRewards(){
 if(mode||!journey.ready||paused||wipe||crash||portal.busy)return
 paused=true;resetInput()
 closet.rewards(worldIndex)
}
$('score').onclick=openRewards
$('milestones').onclose=()=>{resume();$('score').blur()}
function openOutfits(event){
 if(!journey.ready||wipe||paused||crash||portal.busy)return
 paused=true;resetInput()
 closet.open(event?.currentTarget===$('unlocked')||event?.code==='KeyO',selectedWorld)
}
function openChart(){
 if(mode||wipe||paused||crash||portal.busy)return
 paused=true;resetInput();tide.show()
}
$('puzzle').onclose=()=>{if(!$('puzzle').open)resume()}
$('puzzleButton').onclick=openChart
$('outfits').onclick=openOutfits
$('unlocked').onclick=e=>$('unlocked').dataset.slot?openRewards():openOutfits(e)
$('levels').onclick=()=>{if(!wipe&&!portal.busy)menu('levels')}
$('free').onclick=()=>{if(journey.ready&&!wipe&&!portal.busy)mode?changeMode(0):resume()}
$('pause').onclick=()=>{if(!wipe&&!portal.busy)menu()}
window.onblur=()=>{if(!paused&&started&&!wipe&&!portal.busy)menu();resetInput()}
let pivot=null
function setTouchSprint(active){
 touchSprint=active
 $('sprint').setAttribute('aria-pressed',String(active))
}
function toggleSprint(){setTouchSprint(!touchSprint)}
$('sprint').onclick=toggleSprint
function forwardPress(code,time){
 if(code!=='KeyW'&&code!=='ArrowUp')return
 if(keys.has(code))return
 if(autoRun&&code==='KeyW'){
 // Keep W available for manual steering during flight and Super Run.
 if(autoAdvancing())toggleSprint()
 return
 }
 if(lastForward?.code===code&&time-lastForward.time<=270){
 sprintKey=code;lastForward=null
 }else lastForward={code,time}
}
// A turn at the playable boundary also turns the input frame inland.
function turn(dt){
 const p=pivot
 p.t=Math.min(1,p.t+dt/.165)
 const f=T.MathUtils.smoothstep(p.t,0,1)
 yaw=p.yawStart+f*p.angle
 const angle=p.from+f*p.angle
 const v=Math.min(19,p.speed*(1-.26*Math.sin(f*Math.PI))+1.3*f)
 vx=Math.sin(angle)*v;vz=Math.cos(angle)*v;runner.rotation.y=angle+Math.PI
 if(p.t===1){pivot=null;contact=0}
}
window.onkeydown=e=>{
 if(tour.active||$('lesson').open||$('milestones').open)return
 if(portal.busy)return
 if($('puzzle').open){
 if(e.code==='KeyJ'&&!e.repeat)$('puzzle').close()
 return
 }
 if($('resetPrompt').open)return
 if(closet.active){
 if(e.code==='KeyO'&&!e.repeat)$('wardrobe').close()
 return
 }
 if(e.code==='KeyO'&&!e.repeat){openOutfits(e);return}
 if(wipe&&!paused)return
 if(e.code==='Escape'&&!e.repeat){if(paused&&$('overlay').matches('.tracking,.selecting'))menu();else if(paused&&!won)resume();else menu();return}
 if(paused)return
 if(e.code==='Space')e.preventDefault()
 if(e.repeat)return
 forwardPress(e.code,e.timeStamp)
 keys.add(e.code)
 if(e.code==='KeyE')toggleSuit()
 if(e.code==='KeyQ')toggleGlider()
 if(e.code==='KeyM')$('map').click()
 if(e.code==='Space')pressJump()
 if(e.code==='ShiftLeft'||e.code==='ShiftRight')pressPower(e.code)
 if(e.code==='Digit3'||e.code==='Numpad3')choose('surf')
 if(e.code==='KeyJ')openChart()
 if(e.code==='Digit1'||e.code==='Numpad1')choose('jump')
 if(e.code==='Digit2'||e.code==='Numpad2')choose('dash')
 if(e.code==='KeyR')requestRespawn()
}
window.onkeyup=e=>{
 if(e.code==='ShiftLeft'||e.code==='ShiftRight')releasePower(e.code)
 if(e.code===sprintKey)sprintKey=''
 keys.delete(e.code)
}
const canvas=renderer.domElement
canvas.onpointerdown=e=>{if(wipe||portal.busy)return;drag=e.pointerId;canvas.setPointerCapture(drag)}
canvas.onpointermove=e=>{
 if(e.pointerId!==drag)return
 yaw-=e.movementX*.006;pitch=T.MathUtils.clamp(pitch+e.movementY*.004,-1.18,1.15)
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
$('jump').onpointerdown=pressJump
$('activate').onpointerdown=e=>{
 $('activate').setPointerCapture(e.pointerId)
 pressPower(e.pointerId)
}
$('activate').onpointerup=e=>releasePower(e.pointerId)
$('activate').onpointercancel=$('activate').onlostpointercapture=e=>{
 if(powerHold===e.pointerId&&!deferredRelease)cancelHold()
}
let edgeTime=0,wall=null,runTime=0,kickLock=0,climb=null
let action='',actionTime=0,runMessage=false
function feedback(text,duration=.55,duringRun=false){action=text;actionTime=duration;runMessage=duringRun}
function inside(p,point=pos){if(p.kind==='bend')return inCurve(p,point);if(p.radius)return Math.hypot(point.x-p.x,point.z-p.z)<p.radius;return Math.abs(point.x-p.x)<p.w/2+.23&&Math.abs(point.z-p.z)<p.d/2+.23}
const STEP_HEIGHT=.8, HEAD_HEIGHT=1.96
function canStep(p,feet=pos.y){
 return ground&&vy<=0&&p.kind!=='tree'&&p.y>=feet&&p.y<=feet+(p.autoStep?1.1:STEP_HEIGHT)+.0001
}
function underDeck(p,y){
 return p.bottom!==undefined?y+HEAD_HEIGHT<p.bottom:p.kind==='bridge'&&p.y-y>2.6
}
function shiftAxis(point,axis,delta,allowStep){
 if(!delta)return false
 const old=point[axis]
 point[axis]=T.MathUtils.clamp(old+delta,-limit,limit)
 let blocked=false
 for(const p of localPlatforms(point)){
 if(p.kind==='bend'||p.y<=point.y+.001||allowStep&&canStep(p)||!inside(p,point)||underDeck(p,point.y))continue
 const cross=axis==='x'?'z':'x'
 const extent=p.radius?Math.sqrt(Math.max(0,p.radius**2-(point[cross]-p[cross])**2))+.001:(axis==='x'?p.w:p.d)/2+.231
 const edge=p[axis]-Math.sign(delta)*extent
 if((edge-old)*Math.sign(delta)>=-.002){
 point[axis]=edge
 blocked=true
 }
 }
 return blocked
}
function move(axis,delta){
 if(!shiftAxis(pos,axis,delta,true))return
 approach=Math.max(approach,Math.hypot(vx,vz))
 if(axis==='x')vx=0
 else vz=0
}
function nearbyWall(dx,dz,sprinting=false){
 let best=Infinity,hit=null
 for(const p of localPlatforms()){
 if(p.kind==='bend'||p.kind==='tree'||p.y<pos.y+.025||underDeck(p,pos.y))continue
 const x=pos.x-p.x,z=pos.z-p.z
 const ex=Math.abs(x)-p.w/2,ez=Math.abs(z)-p.d/2
 const axis=ex>ez?'x':'z',gap=Math.max(ex,ez)
 const n=Math.sign(axis==='x'?x:z)
 if(gap<.18||gap>.92||Math.min(ex,ez)>.18)continue
 const inward=-n*(axis==='x'?dx:dz)
 // Extend the catch slightly for a parallel sprint on a high wall.
 // Never extend vault reach or pull a head-on approach onto a wall.
 const assist=sprinting&&p.striped&&p.y-pos.y>HEAD_HEIGHT&&Math.abs(inward)<.55&&Math.abs(axis==='x'?vz:vx)>4.2
 if(inward<-.2||!assist&&(gap>.56||gap>.42&&inward<.2))continue
 // At a corner prefer a reachable lip to a closer sheer wall.
 const reachable=p.y-pos.y<=HEAD_HEIGHT&&apex-pos.y<HARD_FALL
 const rank=gap+(reachable?0:1)
 if(rank>=best)continue
 best=rank;hit={p,axis,n,inward,reachable,gap}
 }
 return hit
}
function edgeReady(speed){
 if(speed<3||!ground)return false
 const x=pos.x+vx/speed*1.18,z=pos.z+vz/speed*1.18
 if(ground===seaFloor)return false
 if(ground===fieldFloor){
 const ahead=height(x+vx/speed*2,z+vz/speed*2)
 return ahead<pos.y-.7
 }
 if(ground.kind==='start')return false
 return Math.abs(x-ground.x)>ground.w/2||Math.abs(z-ground.z)>ground.d/2
}
function finishLanding(floor){
 pos.y=floor.y
 if(boostJump)collectRings()
 hover=null
 boostJump=autoChute=false
 if(!ground&&!mode&&floor.kind!=='ramp'&&floor!==seaFloor&&floor.kind!=='tree'&&floor.kind!=='pad'&&floor.kind!=='field'&&crash===null){
 safe={x:floor.x,y:floor.y,z:floor.z,surface:floor}
 }
 if(!ground){wallTime=runTime=0;kicked=false;contact=0;impact=Math.min(1,Math.abs(vy)/14)}
 vy=0
 const landed=ground!==floor;ground=floor
 if(superKicked){superKicked=false;kickLock=0}
 if(landed){
 if(floor.launch){
 // Grant the course move before the next input event.
 abilities.tick(0,pos,floor,true)
 }
 land(floor)
 cutAway=false
 }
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
 if(won)return
 if(airSchool()&&p!==start&&p.kind!=='finish'&&!p.takeoff){requestRespawn();return}
 if(p.waveLanding){
 endSurf();vx=vz=0
 if(p.waterStart)yaw=runner.rotation.y=p.heading
 }
 if(!mode){
 if(p===seaFloor||p===fieldFloor||p.kind==='tree')return
 if(isles&&p.climbRoute){
 if(p.station&&p!==summitSave){
 summitStage=p.station;summitSave=checkpoint=p
 toast(isleSites[p.climbRoute][0]+' · Checkpoint '+p.station)
 }
 return
 }
 practiceLanding(p)
 if(p.kind==='pad'){vy=15;contact=1;ground=null;grace=buffer=0;return}
 checkpoint=p.summit?summitSave||p:summitSave&&nearSummit(p.x,p.z)?summitSave:p
 }else reachGate(p)
}
function boundaries(dt){
 if(won)return false
 const hoop=mode&&gateAt()
 const missed=hoop?.hoop&&(pos.y<hoop.y-hoop.radius-5||
 hoop.dive&&(pos.x-hoop.x)*hoop.nx+(pos.z-hoop.z)*hoop.nz>8)
 const missedFloor=mode&&ground===fieldFloor&&mode!==16&&pos.distanceToSquared(start)>64
 if(wipe||mode&&!crash&&(missed||missedFloor||outside(pos,start,route,mode))){
 const before=wipe
 wipe+=dt
 if(before<.47&&wipe>=.47){
 const time=wipe
 spawn(!!crash)
 wipe=time
 }
 if(wipe>=.95){
 wipe=0
 if(pendingGuide){
 pendingGuide=false;beginGuide()
 }
 }
 return true
 }
 if(hover)return false
 const edge=Math.max(Math.abs(pos.x),Math.abs(pos.z))
 if(edge<limit-9)returning=false
 if(edge<limit-7||pivot?.edge||crash||climb)return false
 if(returning&&edge<limit-4)return false
 if(!(Math.abs(pos.x)>=limit-7&&pos.x*vx>0||Math.abs(pos.z)>=limit-7&&pos.z*vz>0))return false
 returning=true
 const speed=Math.hypot(vx,vz)
 // Rotate the input frame too, so holding forward continues back inland.
 if(flight||swimming){
 yaw+=Math.PI;vx=-vx;vz=-vz
 }else{
 pivot={from:Math.atan2(vx,vz),angle:Math.PI,speed,t:0,edge:true,yawStart:yaw}
 feedback('Turn back',.65)
 }
 return false
}
let deferredRelease=false
function step(dt){
 if(portal.cinematic){
 portal.tick(dt,pos,false,closet.counts)
 if(!portal.cinematic){
 closet.afterReveal()
 if(deferredRelease){deferredRelease=false;releasePower()}
 }
 return
 }
 if(boundaries(dt))return
 if(won){
 victoryLeft=Math.max(0,victoryLeft-dt)
 if(!victoryLeft){menu();return}
 }
 if(!mode){
 const still=ground===portalPad&&!crash&&!hover&&!climb&&!pivot&&!buffer&&Math.hypot(vx,vz)<.08&&
 !stickX&&!['KeyA','KeyD','ArrowLeft','ArrowRight'].some(k=>keys.has(k))&&
 (autoRun?keys.has('KeyS')||keys.has('ArrowDown')||stickZ>.3:!stickZ&&!['KeyW','KeyS','ArrowUp','ArrowDown'].some(k=>keys.has(k)))
 portal.tick(dt,pos,still,closet.counts)
 if(portal.busy){resetInput();return}
 }
 movePlayer(dt)
 const water=waterAt(pos.x,pos.z)
 spray.step(dt,pos,water,ground===fieldFloor&&pos.y<water-.015&&wet(pos.x,pos.z),swimming&&pos.y>=water-1.1,vx,vz)
 if(isles&&atLava(pos.x,pos.z)&&pos.y<=lavaY&&!wipe&&!crash){
 pos.y=lavaY;camY=pos.y;wreck(true)
 }
 if(!wipe&&!crash&&!won){
 if(worldIndex)descent.step(dt,pos,flight==='glide'||flight==='land'||flight==='chute'&&suit.visible,toast)
 if(mode)checkProgress()
 else checkPracticeGates()
 }
}
// Take the contact normal as the new forward direction. Preserve the
// outbound arc even with forward held, until the runner is clear of the wall.
function superWallKick(nx,nz){
 park.reset()
 const up=Math.min(26.4,Math.max(24,Math.hypot(vx,vy,vz)*1.18))
 yaw=surfYaw=runner.rotation.y=Math.atan2(-nx,-nz)
 vx=18*nx;vz=18*nz;vy=up
 apex=pos.y;ground=wall=null
 grade=wallTime=runTime=buffer=edgeTime=grace=0
 superKicked=kicked=true;kickLock=1.18
 chargeFX.fire('surf',1)
 feedback('Super wall kick',.82,true)
}
// Ride a continuous tangent. A jump or a head-on impact never starts a climb.
function rideRamp(dt,dx,dz){
 if(!surfTime)return false
 if(park.flying&&park.catchReturn(pos,vy))yaw+=Math.PI
 if(!park.riding&&(!ground||ground!==seaFloor||!park.enter(pos,vx,vz)))return false
 const v=park.advance(pos,dt,dx,dz,buffer>0)
 surfTime=Math.max(.001,surfTime-dt*Math.max(0,Math.sin(v.tilt))*1.65)
 ground=null;grace=wallTime=edgeTime=buffer=0
 apex=pos.y;camY=T.MathUtils.damp(camY,pos.y,18,dt)
 if(v.kick){
 superWallKick(v.nx,v.nz)
 body.rotation.x=0
 return true
 }
 vx=v.x;vz=v.z;vy=v.y;surfYaw=runner.rotation.y=Math.atan2(-vx,-vz)
 phase+=dt*32
 body.rotation.x=v.launch?0:v.tilt-.18
 for(const {leg,arm,k} of limbs){leg.rotation.x=k*Math.sin(phase);arm.rotation.x=-k*Math.sin(phase)}
 collectRings()
 return true
}
function movePlayer(dt){
 const down=(a,b)=>Number(keys.has(a)||keys.has(b))
 yaw+=(down('KeyZ')-down('KeyX'))*dt*2.5
 const x=down('KeyD','ArrowRight')-down('KeyA','ArrowLeft')+stickX
 const back=down('KeyS','ArrowDown')+stickZ
 const z=autoAdvancing()?(back>.3?0:-1):back-down('KeyW','ArrowUp')
 const input=Math.hypot(x,z)
 const dx=input?(x*Math.cos(yaw)+z*Math.sin(yaw))/input:0
 const dz=input?(z*Math.cos(yaw)-x*Math.sin(yaw))/input:0
 if(input||buffer>0)started=true
 if(started&&mode&&!won)elapsed+=dt
 actionTime-=dt;kickLock-=dt
 if(crash){tumble(dt);return}
 if(!mode&&summitStage<mountainPath.length){
 const p=mountainPath[summitStage]
 if(pos.distanceTo(new T.Vector3(p.x,p.y,p.z))<(rift?5.4:7.5)){
 summitStage++;summitSave=checkpoint=p
 toast(p.name+'  '+summitStage+' / 5')
 }
 }
 if(attempt){
 const q=attempt.run.points[attempt.next]
 if(Math.hypot(pos.x-q.x,pos.z-q.z)>(q.wave?60:47))attempt=null
 else attempt.time+=dt
 }
 pickups(dt)
 abilities.tick(dt,pos,ground,!swimming&&!flight&&!hover)
 if(hover){
 if(abilities.auto)yaw=abilities.auto.angle
 hoverStep(dt)
 if(abilities.auto&&abilities.charge>=abilities.duration-1e-8)releasePower('auto')
 return
 }
 if(dash){dashStep();return}
 if(autoChute&&vy<=0)openQuickChute()
 if(swimming){
 if(mode&&!won){requestRespawn();return}
 swim(dt,dx,dz)
 if(won)camY=Math.max(camY,waterline)
 collectRings();return
 }
 if(flight){fly(dt,x,z);if(!crash)collectRings();return}
 if(rideRamp(dt,dx,dz))return
 if(ground){
 apex=pos.y
 if(!mode&&ground.kind!=='ramp'&&ground!==seaFloor&&ground.kind!=='tree'&&ground.kind!=='pad'){
 const p=ground
 if(p===fieldFloor||Math.abs(pos.x-p.x)<p.w/2-.14&&Math.abs(pos.z-p.z)<p.d/2-.14)safe={x:pos.x,y:pos.y,z:pos.z,surface:p}
 }
 }else apex=Math.max(apex,pos.y)
 approach=Math.max(0,approach-dt*9)
 if(climb){mantle(dt);return}
 let speed=Math.hypot(vx,vz)
 const alignment=speed?(vx*dx+vz*dz)/speed:1
 // Hold the pace through jumps. Letting go, a
 // reversal or getting blocked sheds the run-up for precision movement.
 const sprint=touchSprint||keys.has(sprintKey)
 if(!sprint)pace=0
 else if(surfTime>0)pace=1
 else if(!pivot){
 if(!input||alignment<0||ground&&speed<2)pace=Math.max(0,pace-5*dt)
 else if(speed>6&&alignment>.55)pace=Math.min(1,pace+dt/RAMP_SECONDS)
 }
 const target=(sprint?T.MathUtils.lerp(JOG,RUN,pace):WALK)*Math.min(1,input)
 if(pivot)turn(dt)
 else if(surfTime>0&&park.flying){
 // Keep the launch vector. Steering only adds a small correction in the air.
 if(input&&(!park.vertical||x||z>0)){vx+=dx*dt*2.4;vz+=dz*dt*2.4}
 }
 else if(surfTime>0&&kickLock<=0){
 const heading=input?Math.atan2(-dx,-dz):yaw
 const angle=heading-surfYaw
 const turnLimit=(ground?4.7:3.65)*dt
 surfYaw+=T.MathUtils.clamp(Math.atan2(Math.sin(angle),Math.cos(angle)),-turnLimit,turnLimit)
 speed=SURF_SPEED*(1+.18*T.MathUtils.clamp(grade,0,1))
 vx=-Math.sin(surfYaw)*speed;vz=-Math.cos(surfYaw)*speed
 }
 else if(kickLock<=0&&!ground){
 // Steering is a bounded acceleration perpendicular to travel. Opposing
 // input brakes along the existing heading before any reversal.
 const strength=Math.min(1,input)
 if(speed<7){
 const blend=1-Math.exp(-6.4*dt)
 vx+=(dx*target-vx)*blend;vz+=(dz*target-vz)*blend
 }else{
 const lateral=(vx*dz-vz*dx)/speed
 const angle=lateral*strength*dt*(speed>11?12:26)/speed
 const gain=Math.max(0,alignment)*Math.min(32,Math.max(0,target-speed)*6.4)
 const carry=speed+dt*(strength*(gain+Math.min(0,alignment)*12)-(1-strength)*speed*.85)
 const heading=Math.atan2(vz,vx)+angle
 vx=Math.cos(heading)*carry;vz=Math.sin(heading)*carry
 }
 }else if(input&&kickLock<=0){
 const blend=1-Math.exp(-16*dt)
 const carry=!sprint||contact>.18||input<.7?target:Math.max(speed,target)
 vx+=(dx*carry-vx)*blend
 vz+=(dz*carry-vz)*blend
 if(speed>target&&alignment<.55){
 const brake=Math.exp(-dt*4)
 vx*=brake;vz*=brake
 }
 }else if(kickLock<=0){
 const drag=Math.exp(-17*dt)
 vx*=drag;vz*=drag
 }
 if(ground){grace=.14;contact+=dt}
 edgeTime=Math.max(0,edgeTime-dt)
 if(edgeReady(speed))edgeTime=.15
 const bend=!ground&&curves.length?contactCurve(pos,sprint):null
 const hit=!ground?nearbyWall(dx,dz,sprint):null
 // Do not let the wall-kick grace period steal a buffered vault.
 if(wall&&wall.p.y-pos.y<=HEAD_HEIGHT)wallTime=0
 if(hit?.reachable){
 wallTime=0
 const into=-hit.n*(hit.axis==='x'?vx:vz)
 const rise=hit.p.y-pos.y
 // A rising jump which already clears the lip keeps its natural arc.
 if(vy<=3&&(hit.inward>.2||into>1||buffer>0&&!input)){
 const carry=Math.max(speed,approach,5)*.97
 const duration=.09+.038*rise
 const travel=Math.min(2.3,Math.max(.85,carry*duration*.9),hit.axis==='x'?hit.p.w:hit.p.d)
 climb={...hit,t:0,y:pos.y,from:pos[hit.axis],duration,travel}
 const forward=Math.max(.45,hit.inward)
 const side=hit.axis==='x'?dz:dx
 const scale=carry/Math.hypot(forward,side)
 vx=(hit.axis==='x'?-hit.n*forward:side)*scale
 vz=(hit.axis==='z'?-hit.n*forward:side)*scale
 vy=buffer=grace=edgeTime=0
 feedback('Vault',.25);return
 }
 }else if(bend&&!kicked){
 wall=bend;wallTime=.16
 const {tx,tz,nx,nz,p}=bend
 const tangent=vx*tx+vz*tz,along=dx*tx+dz*tz
 if(sprint&&Math.abs(tangent)>4.2&&Math.abs(tangent)>=speed*.55&&along*Math.sign(tangent)>.55&&runTime<1.3){
 const carry=Math.sign(tangent)*Math.max(9,Math.abs(tangent))
 // Keep the camera and the runner tangent to the inside of the arc.
 yaw-=p.side*carry*dt/(p.r-.27)
 vx=carry*tx;vz=carry*tz
 runTime+=dt;vy=Math.max(vy,2.4-3.4*runTime)
 feedback('Wall run',.14)
 }
 }else if(hit&&!kicked){
 wall=hit;wallTime=.16
 const tangent=wall.axis==='x'?vz:vx
 const along=wall.axis==='x'?dz:dx
 if(sprint&&Math.abs(tangent)>4.2&&along*Math.sign(tangent)>.55&&Math.abs(tangent)>=speed*.55&&wall.inward<.84&&runTime<1.3){
 runTime+=dt
 vy=Math.max(vy,2.4-3.4*runTime)
 const pull=wall.p.striped?-wall.n*Math.max(0,wall.gap-.31)*10:0
 if(wall.axis==='x'){vx=pull;vz=Math.sign(along)*Math.max(9,Math.abs(tangent))}
 else{vz=pull;vx=Math.sign(along)*Math.max(9,Math.abs(tangent))}
 feedback('Wall run',.14)
 }else if(vy<0&&apex-pos.y<3)vy=Math.max(vy,-6)
 }
 if(buffer>0&&surfTime&&!kicked){
 const face=ground?nearbyWall(vx/speed,vz/speed):hit
 if(face&&!face.reachable&&face.p.kind!=='ramp'&&(ground||runTime>0||face.inward>.35)){
 superWallKick(face.axis==='x'?face.n:0,face.axis==='z'?face.n:0)
 }else if(ground===fieldFloor&&grade>1.5){
 const nx=height(pos.x-.26,pos.z)-height(pos.x+.26,pos.z)
 const nz=height(pos.x,pos.z-.26)-height(pos.x,pos.z+.26)
 const n=Math.hypot(nx,nz)
 if(n>.65)superWallKick(nx/n,nz/n)
 }
 }
 if(buffer>0&&grace>0){
 const fast=contact<(speed>11?.32:.18)&&speed>6.6&&alignment>.65
 const edge=edgeTime>0&&alignment>.3
 const v=Math.hypot(vx,vz)
 if(!surfTime&&v>0&&(fast||edge)){
 const gain=Math.min(19,v+(fast?1.55:0)+(edge?1.9:0))/v
 vx*=gain;vz*=gain
 }
 chain=fast?chain+1:0
 if(chain){showFlow(chain);if(!mode)abilities.link(chain)}
 vy=T.MathUtils.lerp(10.3,8.65,T.MathUtils.smoothstep(speed,WALK,RUN))+(edge?2.3:0)
 // Flatten a high-speed jump onto the next close landing. Aiming
 // across the inside of a bend still leaves the player a free jump.
 const line=ground?.fastLine&&runs[ground.practice-1]
 const dir=line&&attempt?.run===line?attempt.dir:1
 const next=line?line.points[ground.stage+dir]:
 mode&&ground&&!ground.rail&&!ground.railSide&&!ground.launch&&!ground.takeoff&&!airSchool()?route[ground.order||0]:null
 if(next&&alignment>.8&&speed>(mode?10:8)){
 const range=Math.hypot(next.x-pos.x,next.z-pos.z)
 const along=((next.x-pos.x)*dx+(next.z-pos.z)*dz)/range
 if(along>.72&&(!mode||!next.aerial&&!next.wave&&range<15.6)){
 const seconds=T.MathUtils.clamp(range/Math.hypot(vx,vz),.57,.93)
 vy=T.MathUtils.clamp(12*seconds+(next.y-pos.y)/seconds,5.6,dir<0?14.9:11.2)
 }
 }
 if(edge)feedback('Edge jump')
 ground=null;grace=buffer=edgeTime=0
 }else if(buffer>0&&wallTime>0&&!kicked){
 if(wall.p.kind==='bend'){vx+=wall.nx*9;vz+=wall.nz*9}
 else if(wall.axis==='x')vx=wall.n*9
 else vz=wall.n*9
 vy=11.4;kicked=true;kickLock=.19;wallTime=buffer=0
 feedback(runTime?'Wall leap':'Wall kick')
 }
 wallTime=Math.max(0,wallTime-dt)
 if(contact>.34||speed<4)chain=0
 impact=Math.max(0,impact-dt*5)
 buffer=Math.max(0,buffer-dt);grace-=dt
 const lastY=pos.y,lastX=pos.x,lastZ=pos.z
 // Project a grounded stride onto the terrain, including the descent.
 // The speed budget is measured along the slope, not in map coordinates.
 // Use the next triangle's grade directly so changes of mesh resolution
 // can't make a traversable face suddenly block the run.
 const follow=surfTime>0&&ground&&(
 ground===fieldFloor||ground===seaFloor||Math.abs(lastY-height(lastX,lastZ))<=STEP_HEIGHT)
 let stride=dt
 const distance=Math.hypot(vx,vz)*dt
 if(follow&&distance>.001){
 const x=lastX+vx*dt,z=lastZ+vz*dt
 const y=wet(x,z)?waterAt(x,z):height(x,z)
 const startY=ground===seaFloor?ground.y:height(lastX,lastZ)
 const slope=(y-startY)/distance
 if(Math.abs(slope)<=9)stride/=Math.hypot(1,slope)
 }
 move('x',vx*stride);move('z',vz*stride)
 if(curves.length)slideCurve(pos,lastX,lastZ)
 vy-=24*dt;pos.y+=vy*dt
 fieldFloor.y=height(pos.x,pos.z)
 const strideDistance=Math.hypot(pos.x-lastX,pos.z-lastZ)
 const level=waterAt(pos.x,pos.z)
 const overWater=fieldFloor.y<level&&wet(pos.x,pos.z)
 const rise=(overWater?level:fieldFloor.y)-lastY
 const slope=rise/Math.max(.001,strideDistance)
 // True wall faces still collide in shiftAxis. A near-vertical cliff or an
 // airborne approach never enters ground grip. Water ramps have their own arc.
 const grip=follow&&strideDistance>.001&&Math.abs(slope)<=9
 grade=grip?T.MathUtils.damp(grade,slope,19,dt):0
 if(grip&&rise>0)surfTime=Math.max(.001,surfTime-rise*.085)
 if(!grip&&(!mode||mode>3)&&fieldFloor.y>Math.max(lastY,pos.y)+1.15*strideDistance+.001&&(mode||worldIndex||highlandDetail(pos.x,pos.z).distance>3.2)){
 // Check beyond this physics tick so a steep hillside cannot become
 // an endless succession of tiny steps.
 const dist=Math.max(.001,Math.hypot(pos.x-lastX,pos.z-lastZ))
 const lowLip=ground&&vy<=0&&fieldFloor.y-lastY<=STEP_HEIGHT&&
 height(pos.x+(pos.x-lastX)*.85/dist,pos.z+(pos.z-lastZ)*.85/dist)<=lastY+STEP_HEIGHT
 if(!lowLip){
 pos.x=lastX;pos.z=lastZ;vx=vz=0
 fieldFloor.y=height(lastX,lastZ)
 }
 }
 let floor=null
 for(const p of localPlatforms()){
 if(!inside(p))continue
 if(p.bottom!==undefined&&lastY+HEAD_HEIGHT<=p.bottom&&pos.y+HEAD_HEIGHT>p.bottom){
 pos.y=p.bottom-HEAD_HEIGHT;vy=0
 }
 const walking=ground&&vy<=0&&(p.road&&Math.abs(lastY-p.y)<.55||p.y>lastY&&canStep(p,lastY))&&fieldFloor.y<=p.y+.02
 if((walking||lastY>=p.y&&pos.y<=p.y)&&(!floor||p.y>floor.y))floor=p
 }
 if(isles&&atLava(pos.x,pos.z)&&pos.y<=lavaY)return
 if(!floor&&!ground)floor=gateLanding(lastY)
 if(vy<=0&&(pos.y<=level||grip)&&(!floor||floor.y<level)&&overWater){
 if(surfTime>0){seaFloor.y=level;floor=seaFloor}
 else if(deepWater(pos.x,pos.z)){splash(apex-level);return}
 }
 if(!floor&&(grip||pos.y<=fieldFloor.y||ground===fieldFloor&&vy<=0&&lastY-fieldFloor.y<.19))floor=fieldFloor
 if(floor){
 if(park.flying)park.reset()
 if(!ground&&floor!==seaFloor&&apex-floor.y>=HARD_FALL){pos.y=floor.y;wreck();return}
 finishLanding(floor)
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
 body.rotation.x=Math.atan(grade)*.81-velocity*.015
 body.rotation.z=pivot?.angle?Math.sign(pivot.angle)*Math.sin(pivot.t*Math.PI)*.27:0
 for(const {leg,arm,k} of limbs){
 leg.rotation.x=swing*k;arm.rotation.x=-swing*k
 arm.rotation.z=k*(ground?.1:.86)
 }
 collectRings()
 camY=T.MathUtils.damp(camY,ground?pos.y:Math.max(pos.y-1,Math.min(camY,pos.y+.6)),9,dt)
}
function takeRing(r){
 if(!r.visible)return
 r.visible=false;score++;update()
 if(r.area)r.area.found++
 if(score===rings.length)toast(isles?'All slices collected!':rift?'All coins collected!':'All rings collected!')
 if(!mode){
 if(!isles&&score===threshold){portal.reveal();drag=null}
 closet.collect(r);portal.update(closet.counts)
 if(isles&&score===worlds[2].goal)toast('350 slices · Outer ring charged')
 }
}
function collectRings(){
 if(won)return
 const landed=ground&&contact<.36
 const radius=boostJump&&!dash?4:landed?2.85:2.25
 const vertical=dash?4:2.12
 for(const r of rings){
 if(!r.visible||Math.abs(pos.y+1-r.position.y)>vertical)continue
 if((pos.x-r.position.x)**2+(pos.z-r.position.z)**2<=radius*radius)takeRing(r)
 }
}
const chart=document.createElement('canvas')
chart.width=chart.height=1840
function makeMap(){
 const ctx=chart.getContext('2d')
 ctx.setTransform(4,0,0,4,0,0)
 for(let x=0;x<460;x+=.75)for(let z=0;z<460;z+=.75){
 const u=(x-230)/atlasScale,v=(z-230)/atlasScale
 const y=height(u,v)
 ctx.fillStyle=isles?(atLava(u,v)?'#ff6426':y<5?(y< -4?'#1267a2':'#20bcce'):y<9?'#ffd17e':y<23?'#6ac765':y<50?'#268f61':y<112?'#814f45':'#54374d'):wet(u,v)?'#31c8e6':rift?['#398e91','#b46a48','#d88857','#ebac6c','#dc8058','#be5641','#7e4058','#563856'][Math.min(7,Math.floor(y/16))]:Math.hypot(u+216,v-135)<65?'#966247':['#315750','#386459','#427661','#578966','#74a77a','#99ba9a','#bbd5ce'][Math.max(0,Math.min(6,Math.floor(y/19)))]
 ctx.fillRect(x,z,.75,.75)
 }
 ctx.save();ctx.translate(230,230);ctx.scale(atlasScale,atlasScale)
 ctx.strokeStyle='#ffdfaa99';ctx.lineWidth=2.4;ctx.setLineDash([5,7])
 ctx.setLineDash([]);ctx.lineWidth=4
 for(const path of isles?islandPaths:rift?paths:routes){
 ctx.beginPath();for(const p of path)ctx.lineTo(p.x,p.z);ctx.stroke()
 }
 ctx.setLineDash([]);ctx.beginPath()
 for(const p of isles?islandRoutes[0]:rift?platforms.filter(p=>p.summit):traverse)ctx.lineTo(p.x,p.z)
 ctx.strokeStyle='#674332';ctx.lineWidth=4;ctx.stroke()
 ctx.strokeStyle='#ffdf98';ctx.lineWidth=2;ctx.stroke()
 ctx.strokeStyle='#7af2ce';ctx.lineWidth=1.35;ctx.setLineDash([2,2])
 for(const run of runs){
 ctx.beginPath();for(const p of run.points)ctx.lineTo(p.x,p.z);ctx.stroke()
 }
 ctx.setLineDash([])
 for(const p of platforms){
 if(p.kind==='tree'||p.kind==='start')continue
 ctx.fillStyle=p.kind==='house'?'#ffac77':p.kind==='pad'?'#52ffc9':p.kind==='bridge'?'#e8bc78':'#a5ccd2'
 ctx.strokeStyle='#193543';ctx.lineWidth=.85
 ctx.strokeRect(p.x-p.w/2,p.z-p.d/2,p.w,p.d)
 ctx.fillRect(p.x-p.w/2,p.z-p.d/2,p.w,p.d)
 }
 ctx.restore()
}
// Badge centres in chart coordinates, offset so the paths remain visible.
const labels=[[224,196],[346,145],[120,131],[204,52],[387,369],[70,292],[182,424],[390,34],[63,34],[140,259],[276,282],[359,207],[283,396],[52,187],[66,414]]
function mapBadges(ctx,resolution){
 ctx.save();ctx.setTransform(resolution,0,0,resolution,0,0)
 ctx.textAlign='center';ctx.textBaseline='middle'
 ;(isles?sliceAreas:rift?coinAreas:[...areas,trails]).forEach((a,i)=>{
 const [x,y]=isles?isleSites[i].slice(5):rift?riftSites[i].slice(6):labels[i]
 ctx.font='700 14px Barlow'
 const w=Math.max(77,ctx.measureText(a.name).width+18)
 ctx.fillStyle='#102039f2'
 ctx.beginPath();ctx.roundRect(x-w/2,y-20,w,40,9);ctx.fill()
 ctx.fillStyle='white';ctx.fillText(a.name,x,y-8)
 ctx.font='700 14px Barlow'
 const count=a.found+' / '+a.total
 ctx.beginPath();ctx.arc(x-ctx.measureText(count).width/2-4,y+9,4.5,0,2*Math.PI)
 if(worldIndex){ctx.fillStyle=a.color;ctx.fill()}else{ctx.strokeStyle=a.color;ctx.lineWidth=3;ctx.stroke()}
 ctx.fillStyle=a.found===a.total?'#50ffd2':'#dfedf5';ctx.fillText(count,x+8,y+9)
 })
 ctx.restore()
}
const radar=$('radar').getContext('2d')
$('map').onclick=()=>{
 const expanded=$('map').classList.toggle('large')
 $('map').setAttribute('aria-expanded',String(expanded))
}
const flow=$('flow')
let popup
function hideFlow(){
 popup?.cancel()
 flow.hidden=true
}
function showFlow(n){
 hideFlow()
 flow.hidden=false
 flow.textContent='×'+n+'  FLOW'
 flow.style.color='hsl('+((n*47+128)%360)+' 100% 72%)'
 popup=flow.animate([
 {opacity:0,transform:'translate(-50%,8px) scale(.75)'},
 {opacity:1,transform:'translate(-50%,-2px) scale(1.08)',offset:.14},
 {opacity:1,transform:'translate(-50%,-5px)',offset:.63},
 {opacity:0,transform:'translate(-50%,-18px)'}
 ],{duration:950,easing:'ease-out',fill:'forwards'})
}

const dashTrail=group(scene)
guide.renderOrder=dashTrail.renderOrder=3
const dotShape=new T.SphereGeometry(.086,8,6)
const dotInk=new T.MeshBasicMaterial({color:0xc38aff,transparent:true,opacity:.52,depthWrite:false})
const dashDots=Array.from({length:14},()=>{
 const dot=new T.Mesh(dotShape,dotInk)
 dashTrail.add(dot)
 return dot
})
// The ghost sweeps out to minimum range during the initial charge grace period.
// Once released it stays in world space, even if the camera turns.
function showDashAim(){
 dashTrail.visible=guide.visible=!!(hover&&abilities.armed==='dash'||dash)&&!won
 $('ready').classList.remove('aligned')
 if(!guide.visible)return
 const path=dash||plotDash(abilities.distance,yaw)
 const end=dashPath[path.count]
 guide.rotation.y=path.heading
 const progress=dash?path.count:T.MathUtils.smoothstep(abilities.charge,0,.1)*path.count
 const i=Math.floor(progress)
 guide.position.lerpVectors(dashPath[i],dashPath[Math.min(i+1,path.count)],progress-i)
 // Sample the actual path so dots follow slopes and disappear as we pass them.
 dashDots.forEach((dot,n)=>{
 const t=progress*(n+1)/(dashDots.length+1)
 dot.visible=t>path.index
 if(!dot.visible)return
 const j=Math.floor(t)
 dot.position.lerpVectors(dashPath[j],dashPath[j+1],t-j)
 dot.position.y+=.13
 })
 if(dash)return
 const goal=mode&&(hover?.from?.dashTo||route[nextGate-1])
 const {x,z}=end
 if(!goal||(!goal.sequence&&goal.required!=='dash'))return
 if(Math.abs(x-goal.x)<goal.w/2&&Math.abs(z-goal.z)<goal.d/2&&end.y>=goal.y){
 $('ready').classList.add('aligned')
 }
}

function flightButton(button,on,label){
 if(button.title===label)return
 button.title=label
 button.setAttribute('aria-label',label)
 button.setAttribute('aria-pressed',String(on))
}
function hud(){
 document.body.classList.toggle('aiming',!!hover)
 abilities.draw(yaw,chain,surfTime,surfSpan,runIncline())
 const actionButton=$('activate'),kind=abilities.armed
 actionButton.hidden=!kind||!!flight||!!abilities.auto
 if(kind&&actionButton.dataset.power!==kind){
 actionButton.dataset.power=kind
 actionButton.style.setProperty('--power',types[kind].color)
 actionButton.innerHTML=powerIcon(kind)
 actionButton.setAttribute('aria-label',types[kind].name)
 }
 practiceHUD()
 showDashAim()
 const marker=$('target')
 marker.hidden=true
 let pull=false
 if(mode&&nextGate<=gateCount()*4){
 const dest=gateAt()
 const goal=dest.airLine?.[dest.airIndex]||dest
 const dist=Math.hypot(goal.x-pos.x,goal.z-pos.z)
 if(goal.aerial&&!crash&&dist>6){
 const drop=pos.y-goal.y
 const heading=Math.atan2(pos.x-goal.x,pos.z-goal.z)
 const angle=yaw-heading
 const point=new T.Vector3(goal.x,goal.y+(goal.hoop?0:4),goal.z)
 camera.updateMatrixWorld()
 point.project(camera)
 const ahead=Math.cos(angle)>0
 const side=Math.sign(Math.sin(angle))
 const x=ahead?T.MathUtils.clamp(point.x,-.76,.76):side*.76
 marker.hidden=false
 marker.style.left=(50+50*x)+'%'
 marker.style.top=(ahead?T.MathUtils.clamp(42-50*point.y,32,73):50)+'%'
 marker.textContent=(ahead&&Math.abs(point.x)<.76?'◆':side>0?'▶':'◀')+' '+Math.round(dist)+' m · ↓ '+Math.round(drop)+' m'
 pull=!goal.pool&&!goal.hoop&&flight==='glide'&&(dist<drop*2.15+14||drop<18)
 }
 const hint=goal.pool?'Splashdown':goal.kind==='finish'?'Land to finish':goal.kind==='check'?'Checkpoint':goal.hoop?'Hoop':'Gate'
 $('status').textContent=hint+' · '+Math.round(dist)+' m'
 }
 const clearance=pos.y-below()
 const surfaceLevel=waterAt(pos.x,pos.z)
 const afloat=deepWater(pos.x,pos.z)&&below()===surfaceLevel
 const safeDrop=clearance<HARD_FALL||afloat
 const goalHeight=flight?HARD_FALL:MIN_FLIGHT
 const gauge=$('gauge')
 const base=ground&&ground!==fieldFloor?Math.max(height(pos.x,pos.z),wet(pos.x,pos.z)?surfaceLevel:-Infinity):pos.y-clearance
 const value=swimming?Math.max(0,surfaceLevel-pos.y):Math.max(0,pos.y-base)
 const color=swimming||afloat?'#62e4ff':flight?(safeDrop?'#65ffd0':'#ff8757'):value>MIN_FLIGHT?'#6affd9':'#ffcb65'
 gauge.style.setProperty('--tint',color)
 gauge.style.setProperty('--fill',Math.min(100,value/goalHeight*100)+'%')
 $('alt').textContent=(value<100?value.toFixed(1):Math.round(value))+' m'
 $('zone').textContent=swimming?'DEPTH':afloat?'WATER':flight?(safeDrop?'SAFE <16 m':'RISK ≥16 m'):'FLY >10 m'
 $('datum').textContent=swimming?'SURFACE':afloat?'SURFACE':ground&&ground!==fieldFloor?'TERRAIN':'GROUND'
 const suitOn=flight==='opening'||flight==='glide',chuteOn=flight==='chute'||flight==='land'
 const launch=ground&&(ground.takeoff||!mode&&pos.y>=161&&!ground.launch&&!ground.sailRun&&ground.gallery===undefined||(mode===4||mode===5)&&ground.order%8===3)
 const canQueue=boostJump&&vy>0&&clearance+vy*vy/48>MIN_FLIGHT
 const compact=matchMedia('(pointer:coarse),(max-width:650px)').matches
 const label=compact||hover||dash||swimming||crash||won||mode===5&&gateAt()?.dive&&!flight?'':mode&&gateAt()?.liftOff&&boostJump?'E · Wingsuit at the apex':
 mode===28&&!flight?'Jump · E for wingsuit':mode===28&&flight==='glide'?(gateAt()?.pool?'Dive into the water':'Steer through the hoops'):
 boostJump&&(canQueue||autoChute||clearance>MIN_FLIGHT)?(autoChute?'Q · Cancel apex glider':'Q · Quick glider'):
 mode===27&&!flight?'Jump · Q to glide':launch&&!ground?.launch?'Jump · E to fly':flight==='opening'?'Wingsuit · '+(OPEN_SUIT-deploy).toFixed(1)+' s':
 flight==='glide'?(clearance<=MIN_FLIGHT?'E · Fold suit':pull?'Q · Open glider now':'E · Fold suit    Q · Glider'):
 flight==='chute'?'Glider · '+(Math.ceil((OPEN_CHUTE-deploy)*10)/10).toFixed(1)+' s':
 flight==='land'?(safeDrop?'Glider open · Q to release':'Glider open · Risky release'):
 !ground&&clearance>MIN_FLIGHT?'E · Wingsuit    Q · Glider':''
 $('air').hidden=!label;$('air').textContent=!label?'':label+(ground?'':'   '+Math.max(0,Math.round(clearance))+' m')
 const flying=canFly()
 $('fly').hidden=mode===27||!flying||!suitOn&&clearance<=MIN_FLIGHT
 $('glider').hidden=mode===28||!flying||!autoChute&&!canQueue&&!chuteOn&&clearance<=MIN_FLIGHT
 flightButton($('fly'),suitOn,suitOn?'Fold wingsuit':'Wingsuit')
 flightButton($('glider'),chuteOn||autoChute,chuteOn?'Release glider':autoChute?'Cancel glider':'Glider')
 $('boost').classList.toggle('injured',!!crash)
 $('boost').classList.toggle('burning',!!crash?.burning)
 $('boost').style.opacity=crash?1:flowFlash>0?Math.sin(Math.PI*(flowFlash/.78)**3):0
 for(const b of bolts){b.o.position.y=b.y+.17*Math.sin(performance.now()*.004);b.o.rotation.y=yaw+.4*Math.sin(performance.now()*.003)}

 $('combo').textContent=actionTime>0&&(!surfTime||runMessage)?action:''
 const ctx=radar,large=$('map').classList.contains('large')
 // Keep the island chart crisp when enlarged, and the small radar inexpensive.
 const resolution=large?2:1
 if(ctx.canvas.width!==460*resolution)ctx.canvas.width=ctx.canvas.height=460*resolution
 ctx.setTransform(resolution,0,0,resolution,0,0)
 ctx.fillStyle='#263f4d';ctx.fillRect(0,0,460,460)
 ctx.save()
 ctx.translate(230,230)
 // The 460px radar follows the player. M keeps the whole route in view.
 const overviewScale=mode>3 ? .70 : mode ? 1.51 : atlasScale
 const scale=large?overviewScale:isles?(flight?2.65:5.45):mode===11?1.6:flight?1.85:3.6
 ctx.scale(scale,scale)
 if(!large)ctx.translate(-pos.x,-pos.z)
 else if(mode&&mode<=3)ctx.translate(...[[0,0],[-54,16],[60,-32],[-42,94]][mode])
 if(!mode)ctx.drawImage(chart,-230/atlasScale,-230/atlasScale,460/atlasScale,460/atlasScale)
 const dot=(x,z,r,c)=>{ctx.beginPath();ctx.arc(x,z,r,0,Math.PI*2);ctx.fillStyle=c;ctx.fill()}
 if(mode){
 ctx.beginPath();ctx.moveTo(start.x,start.z)
 for(const p of route){
 if(p.airLine)for(const h of p.airLine)ctx.lineTo(h.x,h.z)
 ctx.lineTo(p.x,p.z)
 }
 ctx.strokeStyle='#86b8c2';ctx.lineWidth=Math.max(2,3/scale);ctx.stroke()
 for(const p of route){
 if(p.airLine)for(const [i,h] of p.airLine.entries()){
 const goal=p.order===nextGate&&i===p.airIndex
 dot(h.x,h.z,(goal?11:5)/scale,goal?'#ffaf39':p.order<nextGate||i<p.airIndex?'#39efc3':'#dbedee')
 }
 const active=p.order===nextGate&&!p.airLine?.[p.airIndex]
 const radius=active?5:p.order%4?2.5:4
 dot(p.x,p.z,Math.max(radius,(active?7:3)/scale),active?'#ffaf39':p.order<nextGate||p.kind==='check'?'#39efc3':'#dbedee')
 }
 $('place').style.color='white'
 $('place').textContent='Gate '+Math.min(gateCount(),nextGate/4)+' / '+gateCount()+' · '+Math.round(pos.y)+' m'
 }else{
 if(descent.target){
 dot(descent.target.x,descent.target.z,large?9:5,'#ff7523')
 }else if(attempt){
 const q=attempt.run.points[attempt.next]
 dot(q.x,q.z,large?8:4,'#ff7523')
 }else if(!large)for(const r of runs){
 for(const q of [r.points[0],r.points.at(-1)])dot(q.x,q.z,3,'#22ffbc')
 }
 for(const p of mountainPath)dot(p.x,p.z,large?6:3,p.summit<=summitStage?'#6bffd8':p.summit===summitStage+1?'#ff8732':'#fff')
 for(const p of abilities.items){
 dot(p.x,p.z,large?9:3.6,'#12213f')
 dot(p.x,p.z,large?6:2.6,p.cooldown?'#919caa':types[p.kind].color)
 }
 if(!large)for(const r of rings){
 if(!r.visible||Math.abs(pos.x-r.position.x)>130||Math.abs(pos.z-r.position.z)>130)continue
 dot(r.position.x,r.position.z,1.55,'#102436')
 dot(r.position.x,r.position.z,1.12,r.area.color)
 }
 for(const a of isles?sliceAreas.filter(a=>a.index!==21):rift?coinAreas.slice(0,-1):areas){
 dot(a.x,a.z,large?11:3,'#132634');dot(a.x,a.z,large?7:2,a.color)
 }
 if(large){
 for(const run of runs)for(const p of [run.points[0],run.points.at(-1)]){
 dot(p.x,p.z,6,'#102039');dot(p.x,p.z,4,'#38ffba')
 }
 mapBadges(ctx,resolution)
 }
 const {x:gx,z:gz}=portalPad
 const pr=large?8:3.4
 dot(gx,gz,pr,'#121b38');dot(gx,gz,pr*.79,portal.active?'#ff972a':'#d9e0ef');dot(gx,gz,pr*.44,'#172942')
 if(large){
 ctx.fillStyle='#142037';ctx.fillRect(gx-32,gz+19,64,21)
 ctx.textAlign='center';ctx.fillStyle='#ffcf87';ctx.font='bold 16px Barlow';ctx.fillText('Portal',gx,gz+35)
 }
 const here=localArea()
 $('place').textContent=large?(isles?'Solara Isles  ·  Slices   ':rift?'Saffron Rift  ·  Coins   ':'World rings   ')+score+' / '+rings.length:here.name+(!isles&&here===(rift?coinAreas:areas)[3]?' '+summitStage+'/5':'')+' · '+here.found+'/'+here.total
 $('place').style.color=large?'white':here.color
 }
 const arrow=(large?.57:1.43)/scale
 ctx.translate(pos.x,pos.z);ctx.rotate(-yaw);ctx.scale(arrow,arrow)
 ctx.beginPath();ctx.moveTo(0,-24);ctx.lineTo(-16,17);ctx.lineTo(0,10);ctx.lineTo(16,17);ctx.closePath()
 ctx.strokeStyle='#11253b';ctx.lineWidth=6;ctx.stroke();ctx.fillStyle='white';ctx.fill();ctx.restore()
}

// Screen-space streaks stay at the periphery and behind all controls.
const wind=document.createElement('canvas')
wind.id='wind'
document.body.prepend(wind)
const air=wind.getContext('2d')
let airflow=0,drift=0,zoomPose=0,dashShoulder=0
function speedEffects(speed,dt){
 chargeFX.draw(dt,abilities)
 const base=camera.aspect<1?72:56
 const intensity=T.MathUtils.smoothstep(speed,8.6,17)
 const boost=3*T.MathUtils.smoothstep(speed,0,9)+15*intensity
 // Fast lens pull, then a gradual squeeze over the three-second charge.
 const portrait=camera.aspect<1
 const tight=(portrait?46:34)-(portrait?16:13)*abilities.fraction
 zoomPose=T.MathUtils.damp(zoomPose,hover?1:0,hover?21:10,dt)
 // A vertical charge stays on the centre line, even after chaining from a dash.
 const shoulderTarget=hover&&abilities.armed==='dash'?1.94-.42*abilities.fraction:0
 dashShoulder=hover&&!shoulderTarget?0:T.MathUtils.damp(dashShoulder,shoulderTarget,hover?21:10,dt)
 camera.fov=T.MathUtils.damp(camera.fov,hover?tight:base+boost+(surfTime?21:0)-portal.zoom,hover?21:10,dt)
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
 waterMaterial.uniforms.time.value=now*.001
 const dt=Math.min(.1,(now-previous)/1000);previous=now
 // Paint one fully covered frame before constructing the new scene.
 if(pendingLevel!==null){
 if(wipe<.47){
 wipe=Math.min(.47,wipe+dt)
 drawWipe(wipe)
 requestAnimationFrame(frame)
 return
 }
 const level=pendingLevel
 pendingLevel=null
 build(level)
 pendingGuide=newLesson(level)
 acc=0;wipe=.48
 if(!level&&journey.phase==='tour')startTour()
 }else if(tour.active){advanceTour(dt)}else if(!paused){
 acc+=dt
 while(acc>=1/120&&!paused){step(1/120);acc-=1/120}
 if(mode)$('time').textContent=format(elapsed)
 rings.forEach((r,i)=>r.rotation.y=isles?yaw+.61*Math.sin(now*.0024+i):rift?now*.002+i:Math.sin(now*.002+i)*.76)
 }
 fieldFloor.y=height(pos.x,pos.z)
 let floor=fieldFloor
 for(const p of localPlatforms())if(inside(p)&&p.y<=pos.y&&p.y>floor.y)floor=p
 if(ground===seaFloor)floor=seaFloor
 shadow.visible=!!floor
 if(floor){
 shadow.position.set(pos.x+.1,floor.y+.065,pos.z+.08)
 shadow.scale.set(.55,.39,1)
 }
 const speed=dash?43:park.riding?24:Math.hypot(vx,vz)
 $('speed').textContent=speed.toFixed(1)
 speedEffects(speed,paused||portal.cinematic?0:dt)
 const normalFov=camera.fov
 const distance=(flight?11:camera.aspect<1?7.8:6.4)*(1+1.12*portal.pull+.105*zoomPose)
 // Offset the camera just enough to keep the ghost in sight at full zoom.
 const incline=park.riding?park.tilt:Math.atan(grade)
 bankPitch=T.MathUtils.damp(bankPitch,surfTime?incline:0,12,paused?0:dt)
 const angle=T.MathUtils.lerp(pitch-bankPitch*.82,.074,zoomPose)+.014*dashShoulder
 const orbit=bankPitch>.1?Math.max(-1.12,angle):Math.max(-.19,Math.min(1.42,angle))
 const radius=distance*Math.cos(orbit)
 camera.position.set(pos.x+radius*Math.sin(yaw),camY+1.73-impact*.14+distance*Math.sin(orbit),pos.z+radius*Math.cos(yaw))
 // Preserve a clear sightline past the raised arms and the flame at every
 // distance. The narrower portrait camera turns farther back towards the runner.
 const shoulder=dashShoulder
 const aimTurn=shoulder*T.MathUtils.lerp(.073,.041,T.MathUtils.smoothstep(camera.aspect,.48,1.4))
 camera.position.x+=shoulder*Math.cos(yaw)
 camera.position.z-=shoulder*Math.sin(yaw)
 camera.position.y-=zoomPose*.715
 const aim=new T.Vector3(pos.x,pos.y+1.4,pos.z)
 const full=camera.position.clone()
 for(let i=1;i<=22;i++){
 const sample=aim.clone().lerp(full,i/22)
 if(sample.y<height(sample.x,sample.z)+.25||localPlatforms(sample).some(p=>p.kind!=='tree'&&!(p.bottom!==undefined?sample.y<p.bottom:p.kind==='bridge'&&sample.y<p.y-1)&&sample.y<p.y+.16&&inside(p,sample))){
 const fraction=Math.max(.07,(i-1)/22)
 camera.position.copy(aim).lerp(full,fraction)
 // In a tight space, keep the runner from filling the entire view.
 if(zoomPose>.01){
 const widen=2*Math.atan(Math.tan(normalFov*Math.PI/360)/fraction)*180/Math.PI
 camera.fov=T.MathUtils.lerp(normalFov,Math.min(85,widen),zoomPose)
 camera.updateProjectionMatrix()
 }
 break
 }
 }
 camera.rotation.set(-angle,yaw+aimTurn,0,'YXZ')
 runner.visible=camera.position.distanceTo(aim)>1.18
 portal.draw(paused?0:dt,runner,shadow,camera)
 if(tour.active)tour.frame(camera,aim,runner,shadow)
 else if(portal.cutaway)portal.frameCamera(camera)
 else if(portal.pull){camera.fov+=14*portal.pull;camera.updateProjectionMatrix()}
 drawEruption(isles,now*.001)
 motionTrail(paused?0:dt,surfTime>0&&!crash&&!hover&&!dash)
 tide.draw(now*.001,pos,yaw,surfTime,crash?.burning?crash.time:null)
 const altitude=tour.active?camera.position.y:pos.y
 scene.fog.density=mode?T.MathUtils.lerp(mode<=3?.0062:.0045,.00245,T.MathUtils.smoothstep(pos.y,40,220)):isles?T.MathUtils.lerp(.0068,.00152,T.MathUtils.smoothstep(altitude,60,176)):(rift?.00285:.0034)-.0021*T.MathUtils.smoothstep(altitude,60,150)
 waterMaterial.uniforms.mist.value=scene.fog.density
 sky.position.copy(camera.position)
 const focus=tour.active?camera.position:portal.cutaway?portal.root.position:pos
 if(shadowCenter.distanceTo(focus)>24){
 shadowCenter.copy(focus);sun.target.position.copy(focus);sun.position.copy(focus).add(new T.Vector3(-32,65,30));renderer.shadowMap.needsUpdate=true
 }
 hud()
 if(portal.cutaway)dashTrail.visible=guide.visible=false
 drawCelebration(victoryLeft)
 drawWipe(tour.active?tour.wipe:portal.wipe||wipe)
 renderer.render(scene,camera)
 camera.fov=normalFov
 requestAnimationFrame(frame)
}
startGame()
requestAnimationFrame(frame)

