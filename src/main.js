import {celebrate,drawCelebration,victorySeconds} from './effects/finish.js'
import {waterSpray} from './effects/spray.js'
import {worldTour} from './worlds/shared/tour.js'
import {introduction,hasLesson,newLesson,clearLessons,teach} from './levels/lessons.js'
import {curves,inCurve,contactCurve,slideCurve} from './core/curves.js'
import {foothillHeight} from './levels/foothills.js'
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
import {HARD_FALL,MIN_FLIGHT,OPEN_SUIT,OPEN_CHUTE} from './player/flight-limits.js'
import {toast,formatTime,drawProgress,showFlow,hideFlow,drawPowerButton,drawPractice,drawTarget,drawFlight,drawFeedback} from './ui/hud.js'
import {buildAtlas,drawMap} from './ui/map.js'
import {Abilities,types} from './player/abilities.js'
import {courses,approachTerrain} from './worlds/highland-park/speedways.js'
import {FollowCamera,baseFov} from './core/camera.js'
import {outside,drawWipe} from './core/boundaries.js'
import {roads as routes,nearRoad,riverX,waterline,bankDistance,lakeRadius,relief,valleyFloor,yards} from './worlds/highland-park/valley.js'
import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
import '@fontsource/barlow/latin-600.css'
import '@fontsource/barlow/latin-700.css'
import '@fontsource/barlow-condensed/latin-800-italic.css'
import '../styles/style.css'
import '../styles/tide.css'
import {createRoads} from './worlds/highland-park/roads.js'
import {createSettlements} from './worlds/highland-park/settlements.js'
import {createMountain} from './worlds/highland-park/mountain.js'
import {createLandmarks} from './worlds/highland-park/landmarks.js'
import {createMarkers} from './levels/markers.js'
import {createSkyRaces} from './levels/sky-races.js'
import {createRelays} from './levels/relays.js'
import {createFlightSchool} from './levels/flight-school.js'
import {createCourses} from './levels/layout.js'

const $=id=>document.getElementById(id)
const scene=new T.Scene(), camera=new T.PerspectiveCamera(56,1,.17,940)
const chase=new FollowCamera(camera,{height,localPlatforms,inside})
const renderer=new T.WebGLRenderer({antialias:true})
renderer.domElement.id='game'
document.body.append(renderer.domElement)
function resize(){
 camera.aspect=innerWidth/innerHeight
 camera.fov=baseFov(camera.aspect)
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
const region={area:trails,rift:false,isles:false,selectedWorld:0,worldIndex:0,limit:320,islandRoutes:[]}

const drawEruption=islandEffects(scene)
function nearSummit(x,z){return region.isles?Math.hypot(x+276,z+278)<136:region.rift?Math.hypot(x,z)<116:Math.hypot(x-peakX,z-peakZ)<144}

function localArea(){
 if(region.isles){
 for(const r of rings)if(r.position.distanceToSquared(pos)<34)return r.area
 if(atLava(pos.x,pos.z))return sliceAreas[4]
 if(pos.z>430&&pos.x<340&&pos.x>-114)return sliceAreas[22]
 return sliceAreas.find(a=>Math.hypot(pos.x-a.x,pos.z-a.z)<a.radius)||sliceAreas[21]
 }
 if(region.rift){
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
 if(region.isles)return (x+540)/2.25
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
 const u=x+session.mode*57,v=z-session.mode*23
 const inlet=Math.abs(x+23*Math.sin(z*.034+session.mode)-42)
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
 const peak=airSchool()||session.mode===15?19:session.mode===4||session.mode===5?104:session.mode===14?46:72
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
 if(session.mode>0&&session.mode<4)return -.65
 return session.mode===16&&inTarn(x,z)?lakeLevel:waterline
}
function fillWater(geo){
 waterMaterial.uniforms.ocean.value=region.isles||!!session.mode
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
 if(region.rift||region.isles||session.mode){for(let k=0;k<stride*zGrid.length;k++)flood(k)}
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
 if(region.isles||session.mode){
 // Carry open sea past the playable bounds to the hazy horizon.
 function openSea(x,z,u,v){
 for(const [a,b] of [[x,z],[x,v],[u,z],[x,v],[u,v],[u,z]]){
 points.push(a,waterAt(a,b),b);depth.push(17)
 }
 }
 const edge=region.isles?wideGrid.at(-1):400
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
 const span=region.isles?1080:800
 geo.attributes.uv.setXY(i,.5+x/span,.5-z/span)
 if(region.isles){
 const y=islandFloor(x,z)
 heights[i]=y;coords.setY(i,y)
 islandColor(x,y,z).toArray(colors,i*3)
 continue
 }
 if(region.rift){
 const y=basin(x,z)
 heights[i]=y;coords.setY(i,y)
 sandColor(x,y,z).multiplyScalar(.94+rand()*.095).toArray(colors,i*3)
 continue
 }
 let y
 if(session.mode)y=hasLagoon(session.mode)?-7+2*Math.cos(x*.043)*Math.sin(z*.072):session.mode>3?ridgeFloor(x,z):foothillHeight(session.mode,x,z)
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
 if(hasLagoon(session.mode))for(const [u,v,r,h] of [[-78,82,37,40],[-255,-88,58,61],[184,123,52,35],[129,-226,48,39],[-245,221,39,28]]){
 const q=Math.hypot(x-u,z-v)/r
 if(q<1)y=Math.max(y,h*(1-q)+Math.sin(x*.42)*2-4)
 }
 if(session.mode===5)y=canyonBed(x,z,y)
 if(session.mode===28)y=-8+Math.min(1,Math.max(0,(Math.hypot(x-181,z-26)-48)/32))*(y+8)
 if(session.mode===16)y=tidalHeight(x,z,y)
 if(session.mode){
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
 if(!session.mode&&Math.hypot(x+128,z+115)<90)c.lerp(new T.Color(0x277542),.46)
 if(!session.mode&&Math.hypot(x+216,z-135)<65)c.set(0xe3ae70)
 if(session.mode>3&&y<8)c.lerp(new T.Color(0xe6c780),1-T.MathUtils.smoothstep(y,5,8))
 if(!session.mode&&(Math.hypot((x-62)*.82,z-120)<54||lakeRadius(x,z)<1.16||bankDistance(x,z)<3))c.lerp(new T.Color(0xe6c780),1-T.MathUtils.smoothstep(y,5,7.6))
 if(session.mode===2)c.set(0xd69b5e).lerp(new T.Color(0xb65a37),T.MathUtils.smoothstep(y,6,24))
 if(session.mode===3)c.set(0x97b9c6).lerp(new T.Color(0xf2f7ff),T.MathUtils.smoothstep(y,1,16))
 c.multiplyScalar(.94+rand()*.1).toArray(colors,i*3)
 }
 fillWater(geo)
 geo.computeVertexNormals()
 for(let i=0;i<coords.count;i++){
 const ny=geo.attributes.normal.getY(i)
 if(region.isles){
 if(ny<.78)islandColor(coords.getX(i),coords.getY(i),coords.getZ(i),ny).toArray(colors,i*3)
 continue
 }
 if(region.rift){
 if(ny<.77)sandColor(coords.getX(i),coords.getY(i),coords.getZ(i),ny).toArray(colors,i*3)
 continue
 }
 if(ny<.69){
 const c=new T.Color(0x556077).lerp(new T.Color(0x938b80),ny)
 if(session.mode===2)c.set(0xa54a2a)
 if(!session.mode&&Math.abs(coords.getX(i)+216)<50&&Math.abs(coords.getZ(i)-135)<90)c.set(0xb15d3a)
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
 if(region.isles){c.scale(800/1080,800/1080);paintIsles(c);paving.needsUpdate=true;return}
 if(region.rift){paintPaths(c);paving.needsUpdate=true;return}
 function line(x,z,u,v,width,color){
 c.beginPath();c.moveTo(x,z);c.lineTo(u,v);c.lineWidth=width;c.strokeStyle=color;c.stroke()
 }
 if(!session.mode){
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
 if(session.mode===16)paintAscent(c)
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
 const lavaRock=region.isles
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
 if(session.mode)return route.some(p=>Math.hypot(p.x-x,p.z-z)<9)
 return nearRoad(x,z)
 }
 const species=Array.from({length:10},()=>[])
 function plant(x,z,h,type){
 const y=height(x,z)
 if(session.mode&&(wet(x,z)||session.mode>3&&session.mode!==16&&y>60))return
 if(!session.mode&&!region.worldIndex&&(wet(x,z)||y>88||z< -90&&highlandDetail(x,z).distance<4))return
 species[type].push([x,y-h*.05,z,h])
 if(type<6)platforms.push({x,z,y:y+h*.63,w:h*.084,d:h*.084,kind:'tree'})
 }
 if(region.isles){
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
 }else if(region.rift){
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
 if(!session.mode){
 for(const [x,z] of [[25,119],[55,125],[89,116]])plant(x,z,5.6,2)
 for(let i=0;i<90;i++){
 const a=i*2.4,r=56+Math.sin(i*35)*6
 const x=62+r*Math.cos(a)*1.14,z=120+r*Math.sin(a)*.87
 if(z>154||nearRoad(x,z)||near(x,z,4)||Math.abs(z-120)<9)continue
 plant(x,z,3.7+2.2*Math.sin(i),i%3)
 }
 }
 if(!session.mode)for(let i=0;i<105;i++){
 const a=i*2.4,x=-220+Math.cos(a)*(65+7*Math.sin(i)),z=10+Math.sin(a)*61
 if(near(x,z,4)||nearRoad(x,z)||wet(x,z))continue
 plant(x,z,5+2*Math.sin(i*2),i%4)
 }
 if(!session.mode)for(const [x,z,h,t] of [[-9,-7,8,2],[11,-10,8,0],[-15,-18,8,4],[15,-22,7,3],[-14,6,7,0],[16,4,7,2],[-29,-34,8,5]])plant(x,z,h,t)
 for(let i=0;i<(session.mode?2000:6500);i++){
 const x=(rand()-.5)*(session.mode?305:646),z=(rand()-.5)*(session.mode?285:646)
 const forest=!session.mode&&Math.hypot((x+128)*1.12,z+116)<94
 const desert=session.mode===2||!session.mode&&Math.hypot(x+216,z-135)<72
 const pine=forest||z< -168||session.mode===3
 const tree=i%4===0||forest&&i%3===0
 if(!session.mode&&(Math.hypot(x+255,z+242)<24||Math.hypot(x-66,z-180)<18||Math.abs(x-164)<36&&Math.abs(z+80)<36||Math.abs(x+38)<34&&Math.abs(z+246)<36))continue
 if(airSchool()&&route.slice(1).some(p=>Math.hypot(x-p.x,z-p.z)<44))continue
 if(near(x,z,tree?3:.42)||onRoad(x,z)||!session.mode&&Math.hypot(x+21,z+2)<6)continue
 if(tree){
 if(!session.mode&&!forest&&(Math.sin(x*.057)+Math.cos(z*.05)<-.48||Math.hypot(x,z)<36))continue
 if(desert){plant(x,z,1+rand()*2,9);continue}
 plant(x,z,(pine?8:5)+rand()*(forest?11:7),pine?Math.floor(rand()*2):session.mode===2?3+Math.floor(rand()*2):2+Math.floor(rand()*4))
 }else plant(x,z,desert?1+rand():.45+rand()*.9,desert?9:6+Math.floor(rand()*3))
 }
 if(session.mode===16)for(let i=0;i<900;i++){
 const x=rand()*260-56,z=-320+rand()*159
 const y=height(x,z)
 if(y<38||wet(x,z)||near(x,z,3)||onRoad(x,z)||Math.abs(x-1)<14&&z> -276)continue
 if(Math.abs(y-height(x+1,z))+Math.abs(y-height(x,z+1))>1.85)continue
 plant(x,z,4+rand()*7,i%2)
 }
 // Concentrate tall pines on both sides of the mountain approach.
 if(!session.mode)for(let i=0;i<580;i++){
 const t=rand(),side=(rand()-.5)*100,x=-148+110*t+side,z=-98-148*t+side*.7
 if(t>.79||near(x,z,3)||onRoad(x,z))continue
 plant(x,z,7+rand()*13,i%2)
 }
 }
 for(let t=0;t<10;t++){
 const g=new T.Group()
 if(region.isles)plantIsles(t,g,{mesh,box,rock},riftPlant)
 else if(region.rift)riftPlant(t,g,{mesh,box,rock})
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
 const r=new T.Mesh(region.isles?region.area.geometry:region.rift?coinGeometry:ringGeometry,session.mode?gold:region.area.material)
 if(!session.mode){r.area=region.area;if(!region.worldIndex)region.area.total++}
 r.position.set(x,y+1.13,z);world.add(r);rings.push(r)
}
function platform(x,y,z,w=4,d=4,kind='deck',collect=true,base=!session.mode&&region.area===areas[0]?14:0){
 const p={x,y:y+base,z,w,d,kind};platforms.push(p)
 const g=group(blocks,x,base,z)
 if(session.mode&&session.mode<4&&kind!=='start'){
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
 box(g,session.mode===3?0xe9f8ff:session.mode===2?0xc59245:0x82b345,0,y-.105,0,w+.06,.22,d+.06,.104)
 }else if(kind==='house'){
 box(g,[0xe7af69,0xe38153,0xffe0a6,0xd67556][Math.floor(rand()*4)],0,y/2-.085,0,w,y-.17,d)
 box(g,0xad452b,0,y-.22,0,w+.32,.32,d+.32)
 box(g,session.mode===3?0x6386ab:0xe87942,0,y-.05,0,w+.37,.12,d+.37)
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

// Optional local runs. Start at either mint gate. Each direction has its own record.
// Leaving the area clears the attempt without interrupting exploration.
const riftAir=riftFlights(scene),isleAir=islandFlights(scene)
let descent=riftAir
const runs=[]
// Keep the exact record keys even when a level unloads the playground.
const practiceRecords=new Set()
const practiceKey=(name,dir)=>(region.isles?'skybound-isles-run-':region.rift?'skybound-rift-run-':'valley-')+name+(dir<0?'-reverse':'')
const airSchool=()=>session.mode===11||session.mode===27||session.mode===28
const gateCount=()=>session.mode?(route.at(-1)?.order||0)/4:0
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
 if(region.isles&&surfTime>0){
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

const lowClouds=group(scene)

// Route order determines which gate is active. Only geometry determines
// whether the player is in it, even during a dash, vault or flight.
function gateAt(order=race.nextGate){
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
 if(!session.mode||vy>0)return null
 // The proximity trigger may have already fired just above this deck.
 for(const order of [race.nextGate,race.nextGate-4]){
 const p=gateAt(order)
 // A gate below a departing wingsuit is no longer a landing candidate.
 if(order<race.nextGate&&p?.takeoff&&flight)continue
 if(!p||p.kind==='finish'||p.pool||p.wave||p.hoop||from<p.y||pos.y>p.y||inside(p)||!withinDeck(p))continue
 pos.x=T.MathUtils.clamp(pos.x,p.x-p.w/2+.38,p.x+p.w/2-.38)
 pos.z=T.MathUtils.clamp(pos.z,p.z-p.d/2+.38,p.z+p.d/2-.38)
 return p
 }
 return null
}
function reachGate(p){
 if(!p||p!==gateAt()||race.won)return
 if(p.kind==='finish'){
 // Foot contact, not the expanded gate box or a flight over the deck.
 if(p.pool){
 if(!swimming||Math.hypot(pos.x-p.x,pos.z-p.z)>p.poolRadius)return
 }else if(ground!==p||climb||hover||dash||flight||Math.abs(pos.y-p.y)>.05||
 Math.abs(pos.x-p.x)>p.w/2||Math.abs(pos.z-p.z)>p.d/2)return
 }
 race.nextGate+=4
 if(p.kind==='check'){
 race.checkpoint=p;race.passed++;update()
 toast((p.hoop?'Air checkpoint ':'Checkpoint ')+race.passed+' / '+checkpoints())
 }else if(p.kind==='finish'){
 collectRings()
 race.won=true;victoryLeft=victorySeconds
 hideFlow();toast('')
 $('status').textContent='Finished'
 celebrate()
 const firstClear=!best(session.mode)
 finish(session.mode,race.elapsed)
 if(!journey.ready&&session.mode===journey.last)journey.record(race.score)
 closet.levelReward(courseInfo(session.mode),firstClear)
 }else toast('Gate '+p.order/4+' / '+gateCount())
}
function checkProgress(){
 const p=gateAt()
 if(!p||race.won)return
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

function nearHoop(p){
 // The wingsuit remains deployed while the parachute opens.
 if(flight!=='glide'&&!(flight==='chute'&&suit.visible)&&flight!=='land')return false
 const dx=pos.x-p.x,dz=pos.z-p.z
 if(Math.abs(dx*p.nx+dz*p.nz)>1.5)return false
 const side=dx*p.nz-dz*p.nx,vertical=pos.y+1-p.y
 if(Math.hypot(side,vertical>0?Math.max(0,vertical-2.75):vertical)>p.radius+(session.mode===27||session.mode===28?2:1))return false
 if(p.bonus)takeRing(p.bonus)
 return true
}

const race={nextGate:4,summitStage:0,summitSave:null,start:undefined,checkpoint:undefined,passed:0,score:0,elapsed:0,started:false,won:false}
const session={mode:0,paused:false}

let wipe=0,returning=false,pendingLevel=null,pendingGuide=false
function changeMode(level){
 if(tour.active||!journey.ready&&level!==(journey.phase==='tour'?0:journey.next)&&level!==session.mode)return
 if(wipe||level&&level!==session.mode&&!canEnter(level))return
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
 region.worldIndex=level?0:+region.selectedWorld
 region.rift=region.worldIndex===1;region.isles=region.worldIndex===2
 region.limit=region.isles?480:320
 xGrid=region.isles?wideGrid:localX;zGrid=region.isles?wideGrid:localZ;stride=xGrid.length
 region.islandRoutes=[]
 descent=region.isles?isleAir:riftAir
 drawEruption(region.isles,0)
 scenery.visible=!region.worldIndex;clouds.position.y=region.rift?21:0
 clouds.visible=!region.isles;tradeClouds.visible=region.isles
 sky.material.uniforms.desert.value=region.rift;sky.material.uniforms.island.value=region.isles
 scene.fog.color.set(region.isles?0x9debee:region.rift?0xffc494:0xbceafa)
 sun.color.set(region.isles?0xffefd8:region.rift?0xffdfbc:0xfff3d9)
 document.body.classList.toggle('rift',region.rift)
 document.body.classList.toggle('isles',region.isles)
 document.title='Skybound — '+worlds[region.worldIndex].name
 toast('');session.mode=level;document.body.classList.toggle('free',!level)
 $('free').classList.toggle('selected',!level);$('levels').classList.toggle('selected',!!level)
 blocks.children.forEach(o=>{o.geometry.dispose();o.material.dispose()});blocks.clear()
 bolts.forEach(b=>world.remove(b.o));bolts.length=0
 rings.forEach(o=>world.remove(o));rings.length=platforms.length=0
 if(!level&&!region.worldIndex)for(const a of [...areas,trails])a.found=a.total=0
 if(region.worldIndex)for(const a of region.isles?sliceAreas:coinAreas)a.found=0
 runs.length=0;attempt=null
 race.nextGate=4;race.summitStage=0;race.summitSave=null;route.length=0;seed=233
 if(!level)field()
 region.area=trails
 lowClouds.visible=!level&&!region.worldIndex
 // The kickback route runs under the first bridge. Its deck, built by trial(), is the only collider here.
 if(level===26)race.start={x:0,y:22,z:0,w:12,d:12,kind:'start'}
 else if(!region.worldIndex&&![16,20,21].includes(level))race.start=platform(0,0,0,6,6,'start',false,level?0:14)
 if(region.isles){
 mountainPath.length=0
 region.islandRoutes=buildIsles({blocks,box,mesh,rock,group,height,platforms,practice,abilities,rand,
 slice:(i,x,y,z)=>{region.area=sliceAreas[i];collectible(x,y,z)}})
 }else if(region.rift){
 mountainPath.length=0
 buildRift({blocks,box,mesh,rock,group,height,platforms,practice,abilities,flag,stations:mountainPath,rand,
 coin:(i,x,y,z)=>{region.area=coinAreas[i];collectible(x,y,z)}})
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
 const launchDeck=park.build(level,region.isles,{blocks,group,box,mesh,platforms,route,platform,collectible,practice,gate,
 dashPickup:(x,y,z,pad)=>abilities.place('dash',x,y,z,pad),
 runPickup:(x,y,z,refill)=>abilities.placeRun(x,y,z,tide.runToken(),refill),
 token:(x,z,y=5)=>{region.area=sliceAreas[22];collectible(x,y,z)}})
 if(launchDeck)race.start=launchDeck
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
 const [x,y,z]=portals[region.worldIndex]
 portalPad={x,y:y+.29,z,w:10.9,d:10.9,radius:5.45,kind:'portal',heading:region.isles?.79:region.rift?-.785:0}
 platforms.push(portalPad)
 if(region.worldIndex)race.start=portalPad
 }
 $('map').classList.remove('large');$('map').setAttribute('aria-expanded','false')
 roads();vegetation()
 indexIsles()
 const pieces=level?[]:discoveries(region.worldIndex,platforms,height,lightning)
 tide.load(level?-1:region.worldIndex,platforms,pieces,park.buoys)
 atlas=session.mode?null:buildAtlas(chart,{
  isles:region.isles,rift:region.rift,height,wet,atLava,platforms,runs,portalPad,mountainPath,
  paths:region.isles?islandPaths:region.rift?paths:routes,
  summit:region.isles?region.islandRoutes[0]:region.rift?platforms.filter(p=>p.summit):traverse,
  areas:region.isles?sliceAreas:region.rift?coinAreas:[...areas,trails],
  labels:region.isles?isleSites.map(site=>site.slice(5,7)):region.rift?riftSites.map(site=>site.slice(6)):undefined
 })
 batch(blocks)
 blocks.children[0].castShadow=blocks.children[0].receiveShadow=true
 shadowCenter.set(999,999,999)
 renderer.shadowMap.needsUpdate=true
 $('score').disabled=!!session.mode
 $('score').title=session.mode?'Level rings':'View '+worlds[region.worldIndex].name+' rewards'
 document.querySelector('#score small').textContent='/ '+rings.length
 race.checkpoint=race.start;race.elapsed=race.passed=0;race.score=session.mode?0:closet.restore(rings,region.worldIndex);portal.place(!session.mode,region.worldIndex,closet.counts);race.started=race.won=false;update();spawn();resume()
}
const pos=runner.position,keys=new Set()
let wallTime=0,kicked=false
let chain=0,impact=0,contact=1
let vx,vz,vy,yaw,pitch,ground,grace,buffer,phase=0,camY,stickX=0,stickZ=0,drag,stickId
function update(){drawProgress(race.score,race.elapsed,race.passed,checkpoints())}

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
 if(!region.isles)return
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
 return region.isles?cells.get(cellIndex(point.x,point.z))||emptyCell:platforms
}
function below(){
 let top=region.isles&&atLava(pos.x,pos.z)?lavaY:wet(pos.x,pos.z)?waterAt(pos.x,pos.z):height(pos.x,pos.z)
 for(const p of localPlatforms())if(p.y<=pos.y&&p.y>top&&inside(p))top=p.y
 return top
}
// Flow is banked separately from the current chain and from pickup cooldowns.
const abilities=new Abilities(world)
const tide=createTide(scene,()=>{session.paused=true;resetInput()},()=>abilities.capacity)
const seaFloor={kind:'surf',y:waterline}
let surfTime=0,surfYaw=0,surfSpan=20,grade=0
let superKicked=false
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
 if(session.mode||tide.has(item.kind))return false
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
 if(!session.paused&&!wipe&&!crash&&!portal.busy&&!powerHold)abilities.choose(kind)
}
function pressJump(){
 if(hover&&!abilities.auto&&!session.paused&&!wipe&&!portal.busy){
 cancelHold();feedback('Cancelled',.42);return
 }
 if(!session.paused&&!wipe&&!crash&&!flight&&!hover&&!portal.busy&&!dash)buffer=.19
}
function pressPower(source='keyboard'){
 if(park.riding||!abilities.armed||session.paused||wipe||crash||climb||flight||dash||hover||portal.busy)return
 if(abilities.armed==='surf'){
 const capacity=session.mode===16?10.5:20
 if(surfTime>=capacity)return
 abilities.stack.pop();race.started=true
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
 if(session.paused||wipe)return
 powerHold=null
 const kind=abilities.armed,amount=abilities.distance,fraction=abilities.fraction
 const h=hover
 hover=null
 abilities.charge=null
 chargeFX.fire(kind,fraction);abilities.burst(kind)
 const assisted=abilities.auto
 if(session.mode===13&&surfTime)endSurf()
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
 return !ground&&!swimming&&!climb&&!hover&&!dash&&!crash&&!session.paused&&!portal.busy&&!wipe
}
function releaseGear(){
 // Only a fully opened glider brakes a lethal fall.
 if(flight==='land')apex=pos.y
 clearFlight();cutAway=true;grace=wallTime=buffer=0
}
function toggleSuit(){
 if(session.mode===27)return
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
 if(session.mode===28)return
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

 const airTarget=session.mode&&gateAt()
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
 if(region.isles&&atLava(pos.x,pos.z)&&pos.y<=lavaY)return
 if(pos.y<=surface.y){
 pos.y=surface.y
 if(flight!=='land'){wreck();return}
 clearFlight();apex=pos.y;finishLanding(surface)
 }
}
// Verlet particles for pelvis, head, hands and feet, constrained to the torso.
function wreck(burning=false){
 if(race.won)return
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
 if(session.mode===16&&race.nextGate>24&&!park.flying&&!superKicked)requestRespawn()
 endSurf()
 }
 }
 tide.step(dt,pos,ground===seaFloor,surfTime>0,!session.mode&&!flight&&!dash&&!hover,collectRun)
 for(const b of bolts){
 b.cooldown-=dt
 if(b.cooldown<=0&&Math.abs(pos.y+1-b.y)<1.7&&Math.hypot(pos.x-b.o.position.x,pos.z-b.o.position.z)<1.6){
 abilities.gain(6);tide.reveal();flowFlash=.78;b.cooldown=24
 }
 b.o.visible=b.cooldown<=0
 }
}

function requestRespawn(){
 if(!wipe&&!crash&&!race.won)wipe=1/120
}
function spawn(afterCrash=false){
 victoryLeft=0; spray.clear()
 superKicked=false;chase.bankPitch=0
 park.reset();grade=0;abilities.flash=0
 chargeFX.reset();hover=powerHold=null;deferredRelease=false
 dash=null;boostJump=autoChute=false;abilities.charge=null;abilities.auto=null
 if(session.mode){abilities.stack.length=0;for(const p of abilities.items){p.cooldown=0;p.claimed=false}}
 wipe=0;returning=false
 pivot=null;lastForward=null;sprintKey=''
 attempt=practiceGate=null;swimming=cutAway=false;clearFlight();crash=null;flowFlash=approach=surfTime=0;tide.clearTrail()

 pace=0;hideFlow();climb=wall=null;runTime=edgeTime=kickLock=actionTime=0
 chain=impact=wallTime=0;contact=1;kicked=false
 const p=afterCrash&&!session.mode&&race.summitSave&&nearSummit(pos.x,pos.z)?race.summitSave:afterCrash&&!session.mode&&safe?safe:race.checkpoint
 if(session.mode){race.nextGate=(race.checkpoint.order||0)+4;for(const p of route)if(p.airLine)p.airIndex=0}
 if(p.kind==='portal'||p.surface?.kind==='portal')portal.suppressUntilExit()
 for(const item of abilities.items)item.receive=false
 const heading=session.mode||p.kind==='portal'?p.heading||0:p===race.start?0:yaw
 pos.set(p.x,p.y,p.z+(p===race.start&&!region.worldIndex?1.25:0));camY=p.y
 apex=pos.y
 ground=p.surface||p
 safe={x:pos.x,y:pos.y,z:pos.z,surface:ground}
 vx=vz=vy=buffer=0;yaw=runner.rotation.y=heading;pitch=.225;grace=.11
 if(p.hoop){
 ground=null;grace=0
 if(session.mode===27){canopy.visible=true;canopy.scale.setScalar(1);flight='land';deploy=OPEN_CHUTE;vy=-3;vx=-7*Math.sin(yaw);vz=-7*Math.cos(yaw);return}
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
function resume(){session.paused=false;$('overlay').hidden=true;resetInput()}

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
 if(race.won)victoryLeft=0
 session.paused=true;resetInput()
 const choose=type==='levels',tracking=type==='progress'
 const finalLesson=race.won&&!journey.ready&&session.mode===journey.last
 const finished=race.won&&!choose&&!tracking&&journey.ready&&$('levelLoot').childElementCount>0
 $('levelLoot').hidden=!finished
 $('overlay').classList.toggle('summary',race.won&&!finished&&!choose&&!tracking)
 $('overlay').classList.toggle('finished',finished)
 $('overlay').classList.toggle('tracking',tracking)
 $('progressView').hidden=!tracking
 $('modes').hidden=!journey.ready||choose||tracking
 $('free').setAttribute('aria-pressed',String(!session.mode))
 $('levels').setAttribute('aria-pressed',String(!!session.mode))
 $('autorun').hidden=choose||tracking||race.won
 showAutoRun()
 $('progress').hidden=!journey.ready||choose||tracking
 $('progress').onclick=()=>menu('progress')
 const guide=hasLesson(session.mode)?session.mode:[1,15,6,7,20,14][courseInfo(session.mode)?.set]
 $('review').hidden=choose||tracking||race.won||!session.mode
 $('review').onclick=()=>teach(guide,names[guide-1],()=>{},autoRun)
 if(tracking)progress(closet.counts,tide.stats,abilities.capacity)
 $('overlay').querySelector('section').scrollTop=0
 $('overlay').classList.toggle('selecting',choose)
 $('overlay').hidden=false;$('choices').replaceChildren()
 $('overlay').querySelector('strong').textContent=session.mode?names[session.mode-1].toUpperCase():'SKYBOUND'
 $('overlay').querySelector('h1').textContent=tracking?'Progress':choose?'Select level':race.won?'Level complete':'Paused'
 const touch=matchMedia('(pointer:coarse),(max-width:650px)').matches
 const powers=touch?'Tap Power next to Jump, or hold and release. Tap Jump to cancel.':'Tap Shift to fire, or hold and release. Space cancels a charge.'
 const flightHelp=touch?'Above 10 m, tap Wingsuit or Glider.':'Above 10 m, E opens the wingsuit and Q opens the glider.'
 const advice=session.mode===1?'Follow the white arrows. Jump on landing to chain Flow.':session.mode===2?'Sprint to the amber takeoff stripes and jump at the edge.':
 session.mode===3?'Link the ridges and bridges. Sprint along the mint wall near the summit.':
 session.mode===13&&race.nextGate>64?'Collect Dash first, then Run. Ride the ramp and charge Dash in the air to reach the pier.':
 session.mode===26&&race.nextGate===16?'Pass below the bridge and jump on the yellow wall to kick back onto it.':
 session.mode===16&&race.nextGate>32?'Weave through the lake flags and pass under the finish bridge. '+(touch?'Tap Jump':'Press Space')+' on the yellow wall to kick back onto the bridge.':
 session.mode===16&&race.nextGate>24?'Activate Super Run and follow the blue trail. Collect yellow pickups along the slope to keep running to the lake.':
 session.mode===16||session.mode===20||session.mode===21||hasLagoon(session.mode)&&race.nextGate<=8?'Collect the floating yellow Super Run on each launch deck. '+(touch?'Tap ≋':'Press Shift')+' to run through the flags and up the ramp.':session.mode===14?'Aim parallel to the mint wall. Sprint, jump near the stripe and lean into the wall. Jump again to kick off.':session.mode===27?'Jump from the ledge and open the glider. Steer through the hoops to the terrace.':session.mode===28?'Open the wingsuit and fly through the hoops. Splash down inside the floating target.':session.mode===15?'Run off the stripe. '+flightHelp+' Open the glider before the large target.':session.mode===11?'Jump from the orange edge. Fly through each hoop and open the glider to land. '+flightHelp:
 session.mode>=6?'Striped pads supply powers for this level. '+powers+'\nDash charges in 0.75s and Jump in 1.25s.':
 session.mode?'Reach the amber gates and mint checkpoints in order. '+flightHelp:
 (touch?'Toggle Sprint to run. ':autoRun?'Press W to toggle sprint. ':'Double-tap W to sprint. ')+flightHelp+'\n'+
 (abilities.flowEnabled?powers+' '+(abilities.single?'Full Flow stores '+types[abilities.single].name+'.':'Choose a power at full Flow.'):'Complete any puzzle to unlock Flow and a power slot.')+
 '\n'+(touch?'Tap the puzzle icon.':'J opens the puzzle.')+' Flow Charges brighten beacons for 10s.'
 const next=journey.ready?nextLevel(session.mode):journey.next,trial=race.won&&openedTrial(session.mode)
 $('autorun').title='Hold back to stop, including at a portal'
 $('overlay').querySelector('p').textContent=choose?completed()+' / '+names.length+' cleared · Each skill check opens one Master Trial.':race.won?formatTime(race.elapsed)+'  •  '+race.score+' / '+rings.length+' rings\nBest time '+formatTime(best(session.mode)||race.elapsed)+(trial?'\nMaster Trial open · '+trial.title:''):advice
 if(choose)levelList(changeMode,formatTime)
 const advance=next&&canEnter(next)
 $('resume').textContent=choose||tracking?'Back':finalLesson?'Continue':race.won?(advance?'Next level':'Choose level'):'Resume'
 $('resume').onclick=()=>tracking||choose?menu():!race.won?resume():finalLesson?enterPlayground():advance?changeMode(next):menu('levels')
 $('return').hidden=choose||tracking||race.won;$('return').onclick=()=>{resume();requestRespawn()}
 $('restart').hidden=choose||tracking||finalLesson;$('restart').onclick=()=>changeMode(session.mode)
}
let portalPad
const portal=makePortal(scene,destination=>{
 region.selectedWorld=destination
 build(0)
 // Always arrive at the other portal, including the return to Highland Park.
 pos.set(portalPad.x,portalPad.y,portalPad.z)
 ground=portalPad;safe={...portalPad,surface:portalPad}
 camY=apex=pos.y
 yaw=runner.rotation.y=region.isles?.79:region.rift?-.785:-1.59
 pitch=region.rift?.068:.19
 if(!journey.seen(destination))startTour()
})
const closet=wardrobe([...areas,trails],coinAreas,sliceAreas,(index,pattern)=>{
 wear(index)
 gear.apply(pattern,index)
 showDesign(guide,index)
},()=>race.won?menu():resume(),()=>{
 try{
 for(const key of practiceRecords)localStorage.removeItem(key)
 for(const key of Object.keys(localStorage))if(key.startsWith('skybound-rift-run-')||key.startsWith('skybound-isles-run-'))localStorage.removeItem(key)
 clearTimes();clearLessons()
 }catch{$('saveWarning').hidden=false}
 tide.reset()
 region.selectedWorld=0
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
 session.paused=true;resetInput()
 const guide=()=>newLesson(session.mode)?teach(session.mode,names[session.mode-1],resume,autoRun):resume()
 if(journey.phase==='welcome')introduction('welcome',()=>{journey.advance('training');guide()})
 else guide()
}
function enterPlayground(){
 journey.advance('tour')
 changeMode(0)
}
function startTour(){
 session.paused=true;resetInput()
 wipe=0
 camera.fov=baseFov(camera.aspect)
 tide.showPieces(false)
 tour.start(region.worldIndex)
}
function playgroundCards(){
 session.paused=true;resetInput()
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
 journey.visited(region.worldIndex)
 tide.showPieces(true)
 if(journey.ready){
 resume()
 if(region.worldIndex)closet.arrival(region.worldIndex)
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
 race.won=true;race.elapsed=best(session.mode);race.score=journey.rings
 menu()
 }
 return
 }
 build(0)
 if(journey.phase==='tour')startTour()
 else if(!journey.ready)playgroundCards()
}
function openRewards(){
 if(session.mode||!journey.ready||session.paused||wipe||crash||portal.busy)return
 session.paused=true;resetInput()
 closet.rewards(region.worldIndex)
}
$('score').onclick=openRewards
$('milestones').onclose=()=>{resume();$('score').blur()}
function openOutfits(event){
 if(!journey.ready||wipe||session.paused||crash||portal.busy)return
 session.paused=true;resetInput()
 closet.open(event?.currentTarget===$('unlocked')||event?.code==='KeyO',region.selectedWorld)
}
function openChart(){
 if(session.mode||wipe||session.paused||crash||portal.busy)return
 session.paused=true;resetInput();tide.show()
}
$('puzzle').onclose=()=>{if(!$('puzzle').open)resume()}
$('puzzleButton').onclick=openChart
$('outfits').onclick=openOutfits
$('unlocked').onclick=e=>$('unlocked').dataset.slot?openRewards():openOutfits(e)
$('levels').onclick=()=>{if(!wipe&&!portal.busy)menu('levels')}
$('free').onclick=()=>{if(journey.ready&&!wipe&&!portal.busy)session.mode?changeMode(0):resume()}
$('pause').onclick=()=>{if(!wipe&&!portal.busy)menu()}
window.onblur=()=>{if(!session.paused&&race.started&&!wipe&&!portal.busy)menu();resetInput()}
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
 if(wipe&&!session.paused)return
 if(e.code==='Escape'&&!e.repeat){if(session.paused&&$('overlay').matches('.tracking,.selecting'))menu();else if(session.paused&&!race.won)resume();else menu();return}
 if(session.paused)return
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
 point[axis]=T.MathUtils.clamp(old+delta,-region.limit,region.limit)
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
 if(!ground&&!session.mode&&floor.kind!=='ramp'&&floor!==seaFloor&&floor.kind!=='tree'&&floor.kind!=='pad'&&floor.kind!=='field'&&crash===null){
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
 if(race.won)return
 if(airSchool()&&p!==race.start&&p.kind!=='finish'&&!p.takeoff){requestRespawn();return}
 if(p.waveLanding){
 endSurf();vx=vz=0
 if(p.waterStart)yaw=runner.rotation.y=p.heading
 }
 if(!session.mode){
 if(p===seaFloor||p===fieldFloor||p.kind==='tree')return
 if(region.isles&&p.climbRoute){
 if(p.station&&p!==race.summitSave){
 race.summitStage=p.station;race.summitSave=race.checkpoint=p
 toast(isleSites[p.climbRoute][0]+' · Checkpoint '+p.station)
 }
 return
 }
 practiceLanding(p)
 if(p.kind==='pad'){vy=15;contact=1;ground=null;grace=buffer=0;return}
 race.checkpoint=p.summit?race.summitSave||p:race.summitSave&&nearSummit(p.x,p.z)?race.summitSave:p
 }else reachGate(p)
}
function boundaries(dt){
 if(race.won)return false
 const hoop=session.mode&&gateAt()
 const missed=hoop?.hoop&&(pos.y<hoop.y-hoop.radius-5||
 hoop.dive&&(pos.x-hoop.x)*hoop.nx+(pos.z-hoop.z)*hoop.nz>8)
 const missedFloor=session.mode&&ground===fieldFloor&&session.mode!==16&&pos.distanceToSquared(race.start)>64
 if(wipe||session.mode&&!crash&&(missed||missedFloor||outside(pos,race.start,route,session.mode))){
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
 if(edge<region.limit-9)returning=false
 if(edge<region.limit-7||pivot?.edge||crash||climb)return false
 if(returning&&edge<region.limit-4)return false
 if(!(Math.abs(pos.x)>=region.limit-7&&pos.x*vx>0||Math.abs(pos.z)>=region.limit-7&&pos.z*vz>0))return false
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
 if(race.won){
 victoryLeft=Math.max(0,victoryLeft-dt)
 if(!victoryLeft){menu();return}
 }
 if(!session.mode){
 const still=ground===portalPad&&!crash&&!hover&&!climb&&!pivot&&!buffer&&Math.hypot(vx,vz)<.08&&
 !stickX&&!['KeyA','KeyD','ArrowLeft','ArrowRight'].some(k=>keys.has(k))&&
 (autoRun?keys.has('KeyS')||keys.has('ArrowDown')||stickZ>.3:!stickZ&&!['KeyW','KeyS','ArrowUp','ArrowDown'].some(k=>keys.has(k)))
 portal.tick(dt,pos,still,closet.counts)
 if(portal.busy){resetInput();return}
 }
 movePlayer(dt)
 const water=waterAt(pos.x,pos.z)
 spray.step(dt,pos,water,ground===fieldFloor&&pos.y<water-.015&&wet(pos.x,pos.z),swimming&&pos.y>=water-1.1,vx,vz)
 if(region.isles&&atLava(pos.x,pos.z)&&pos.y<=lavaY&&!wipe&&!crash){
 pos.y=lavaY;camY=pos.y;wreck(true)
 }
 if(!wipe&&!crash&&!race.won){
 if(region.worldIndex)descent.step(dt,pos,flight==='glide'||flight==='land'||flight==='chute'&&suit.visible,toast)
 if(session.mode)checkProgress()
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
 if(input||buffer>0)race.started=true
 if(race.started&&session.mode&&!race.won)race.elapsed+=dt
 actionTime-=dt;kickLock-=dt
 if(crash){tumble(dt);return}
 if(!session.mode&&race.summitStage<mountainPath.length){
 const p=mountainPath[race.summitStage]
 if(pos.distanceTo(new T.Vector3(p.x,p.y,p.z))<(region.rift?5.4:7.5)){
 race.summitStage++;race.summitSave=race.checkpoint=p
 toast(p.name+'  '+race.summitStage+' / 5')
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
 if(session.mode&&!race.won){requestRespawn();return}
 swim(dt,dx,dz)
 if(race.won)camY=Math.max(camY,waterline)
 collectRings();return
 }
 if(flight){fly(dt,x,z);if(!crash)collectRings();return}
 if(rideRamp(dt,dx,dz))return
 if(ground){
 apex=pos.y
 if(!session.mode&&ground.kind!=='ramp'&&ground!==seaFloor&&ground.kind!=='tree'&&ground.kind!=='pad'){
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
 if(chain){showFlow(chain);if(!session.mode)abilities.link(chain)}
 vy=T.MathUtils.lerp(10.3,8.65,T.MathUtils.smoothstep(speed,WALK,RUN))+(edge?2.3:0)
 // Flatten a high-speed jump onto the next close landing. Aiming
 // across the inside of a bend still leaves the player a free jump.
 const line=ground?.fastLine&&runs[ground.practice-1]
 const dir=line&&attempt?.run===line?attempt.dir:1
 const next=line?line.points[ground.stage+dir]:
 session.mode&&ground&&!ground.rail&&!ground.railSide&&!ground.launch&&!ground.takeoff&&!airSchool()?route[ground.order||0]:null
 if(next&&alignment>.8&&speed>(session.mode?10:8)){
 const range=Math.hypot(next.x-pos.x,next.z-pos.z)
 const along=((next.x-pos.x)*dx+(next.z-pos.z)*dz)/range
 if(along>.72&&(!session.mode||!next.aerial&&!next.wave&&range<15.6)){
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
 if(!grip&&(!session.mode||session.mode>3)&&fieldFloor.y>Math.max(lastY,pos.y)+1.15*strideDistance+.001&&(session.mode||region.worldIndex||highlandDetail(pos.x,pos.z).distance>3.2)){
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
 if(region.isles&&atLava(pos.x,pos.z)&&pos.y<=lavaY)return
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
 r.visible=false;race.score++;update()
 if(r.area)r.area.found++
 if(race.score===rings.length)toast(region.isles?'All slices collected!':region.rift?'All coins collected!':'All rings collected!')
 if(!session.mode){
 if(!region.isles&&race.score===threshold){portal.reveal();drag=null}
 closet.collect(r);portal.update(closet.counts)
 if(region.isles&&race.score===worlds[2].goal)toast('350 slices · Outer ring charged')
 }
}
function collectRings(){
 if(race.won)return
 const landed=ground&&contact<.36
 const radius=boostJump&&!dash?4:landed?2.85:2.25
 const vertical=dash?4:2.12
 for(const r of rings){
 if(!r.visible||Math.abs(pos.y+1-r.position.y)>vertical)continue
 if((pos.x-r.position.x)**2+(pos.z-r.position.z)**2<=radius*radius)takeRing(r)
 }
}
const chart=document.createElement('canvas')
let atlas
const radar=$('radar').getContext('2d')
$('map').onclick=()=>{
 const expanded=$('map').classList.toggle('large')
 $('map').setAttribute('aria-expanded',String(expanded))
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
 dashTrail.visible=guide.visible=!!(hover&&abilities.armed==='dash'||dash)&&!race.won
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
 const goal=session.mode&&(hover?.from?.dashTo||route[race.nextGate-1])
 const {x,z}=end
 if(!goal||(!goal.sequence&&goal.required!=='dash'))return
 if(Math.abs(x-goal.x)<goal.w/2&&Math.abs(z-goal.z)<goal.d/2&&end.y>=goal.y){
 $('ready').classList.add('aligned')
 }
}

function hud(){
 document.body.classList.toggle('aiming',!!hover)
 abilities.draw(yaw,chain,surfTime,surfSpan,runIncline())
 drawPowerButton(abilities.armed,flight,abilities.auto)
 const gate=session.mode?gateAt():null
 const compact=matchMedia('(pointer:coarse),(max-width:650px)').matches
 const context={mode:session.mode,gate,won:race.won,ground,flight,boostJump,compact,usingPower:!!(hover||dash)}
 drawPractice(context,{
  nextGate:race.nextGate,surfTime,superKicked,park,
  armed:abilities.armed,stack:abilities.stack,launch:!!ground?.waterStart&&hasLagoon(session.mode),
  attempt,worldIndex:region.worldIndex,descentLabel:descent.label,
  climbSite:region.isles&&ground?.climbRoute&&sliceAreas[ground.climbRoute]
 })
 showDashAim()
 const pull=drawTarget({gate,pos,yaw,camera,crash,flight})
 const floor=below()
 const surfaceLevel=waterAt(pos.x,pos.z)
 const elevated=ground&&ground!==fieldFloor
 drawFlight(context,{
  deploy,autoChute,vy,swimming,crash,pull,canFly:canFly(),
  y:pos.y,clearance:pos.y-floor,surfaceLevel,
  afloat:deepWater(pos.x,pos.z)&&floor===surfaceLevel,
  terrain:elevated?Math.max(height(pos.x,pos.z),wet(pos.x,pos.z)?surfaceLevel:-Infinity):null
 })
 drawFeedback({crash,flowFlash,action,actionTime,surfTime,runMessage})
 for(const b of bolts){b.o.position.y=b.y+.17*Math.sin(performance.now()*.004);b.o.rotation.y=yaw+.4*Math.sin(performance.now()*.003)}

 drawMap(radar,$('place'),{pos,yaw,flight,large:$('map').classList.contains('large')},
  session.mode?{mode:session.mode,start:race.start,route,nextGate:race.nextGate,total:gateCount()}:{
   atlas,here:localArea(),target:descent.target,attempt,summitStage:race.summitStage,items:abilities.items,
   rings,score:race.score,portalActive:portal.active
  })
}

// Screen-space streaks stay at the periphery and behind all controls.
const wind=document.createElement('canvas')
wind.id='wind'
document.body.prepend(wind)
const air=wind.getContext('2d')
let airflow=0,drift=0
function speedEffects(speed,dt){
 chargeFX.draw(dt,abilities)
 const intensity=T.MathUtils.smoothstep(speed,8.6,17)
 chase.updateLens(dt,{
  speed,intensity,hover,armed:abilities.armed,fraction:abilities.fraction,
  running:surfTime>0,zoom:portal.zoom
 })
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
 }else if(tour.active){advanceTour(dt)}else if(!session.paused){
 acc+=dt
 while(acc>=1/120&&!session.paused){step(1/120);acc-=1/120}
 if(session.mode)$('time').textContent=formatTime(race.elapsed)
 rings.forEach((r,i)=>r.rotation.y=region.isles?yaw+.61*Math.sin(now*.0024+i):region.rift?now*.002+i:Math.sin(now*.002+i)*.76)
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
 speedEffects(speed,session.paused||portal.cinematic?0:dt)
 const normalFov=camera.fov
 const aim=chase.follow(session.paused?0:dt,{
  pos,camY,yaw,pitch,impact,flight,pull:portal.pull,
  incline:surfTime?(park.riding?park.tilt:Math.atan(grade)):0
 })
 runner.visible=camera.position.distanceTo(aim)>1.18
 portal.draw(session.paused?0:dt,runner,shadow,camera)
 if(tour.active)tour.frame(camera,aim,runner,shadow)
 else if(portal.cutaway)portal.frameCamera(camera)
 else if(portal.pull){camera.fov+=14*portal.pull;camera.updateProjectionMatrix()}
 drawEruption(region.isles,now*.001)
 motionTrail(session.paused?0:dt,surfTime>0&&!crash&&!hover&&!dash)
 tide.draw(now*.001,pos,yaw,surfTime,crash?.burning?crash.time:null)
 const altitude=tour.active?camera.position.y:pos.y
 scene.fog.density=session.mode?T.MathUtils.lerp(session.mode<=3?.0062:.0045,.00245,T.MathUtils.smoothstep(pos.y,40,220)):region.isles?T.MathUtils.lerp(.0068,.00152,T.MathUtils.smoothstep(altitude,60,176)):(region.rift?.00285:.0034)-.0021*T.MathUtils.smoothstep(altitude,60,150)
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
 // Obstructions and cinematics only override the lens for this render.
 camera.fov=normalFov
 requestAnimationFrame(frame)
}
const {roadBridge,smallSpans,speedways}=createRoads({
 platforms,box,blocks,cream,navy,orange,wood,mesh,group,plank,region,areas,trails,height,
 mint,rock,collectible,practice
})
const {castle,waterfront,village}=createSettlements({
 platform,box,blocks,rock,collectible,practice,platforms,flag,region,trails,group,mesh,
 wood,plank,navy,orange,cream,height
})
const {canyon,summit}=createMountain({
 collectible,height,platform,roadBridge,peakX,peakZ,mountainPath,stations,fieldFloor,
 group,blocks,highland,stationDistances,box,navy,mint,orange,breaks,pathLength,wood,
 lowClouds,rand,rock,white
})
const {playground}=createLandmarks({
 waterfront,speedways,smallSpans,region,areas,platform,box,blocks,mint,collectible,
 platforms,practice,flag,mesh,rock,height,wood,orange,trails,castle,canyon,white,regions,
 group,cream,village,summit
})
const {finishMark,gate,gateHoop}=createMarkers({mesh,blocks,white,navy,box,orange,group,mint})
const {slalom,skyRace,canyonBed}=createSkyRaces({
 session,gateHoop,collectible,rings,race,platform,route,box,blocks,orange,gate,mint,
 mesh,white,group,navy,flag
})
const {superCourse,airRelay}=createRelays({
 race,platform,route,group,blocks,box,navy,abilities,gate,orange,mint,white,collectible,
 mesh
})
const {flightSchool,cloudCircuit}=createFlightSchool({
 race,platform,box,blocks,orange,gateHoop,collectible,rings,flag,mesh,white,gate,route
})
const {course}=createCourses({
 platform,box,blocks,mint,collectible,race,platforms,group,orange,navy,mesh,white,gate,
 route,flightSchool,slalom,abilities,cloudCircuit,airRelay,superCourse,skyRace,flag
})

startGame()
requestAnimationFrame(frame)

