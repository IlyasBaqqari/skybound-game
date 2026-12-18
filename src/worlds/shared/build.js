import {curves} from '../../core/curves.js'
import {discoveries} from '../../progression/discoveries.js'
import {names} from '../../levels/campaign.js'
import {isleSites,buildIsles,islandPaths,atLava} from '../solara-isles/isles.js'
import {portals,worlds} from './portal.js'
import {riftSites,paths,buildRift} from '../saffron-rift/rift.js'
import {toast} from '../../ui/hud.js'
import {buildAtlas} from '../../ui/map.js'
import {roads as routes} from '../highland-park/valley.js'

export function createWorldBuilder({
 closet,trials,abilities,transition,region,surface,isleAir,riftAir,drawEruption,skyLayers,
 lighting,scene,session,$,blocks,bolts,world,rings,platforms,collections,runs,race,route,
 random,field,lowClouds,decks,mountain,geometry,practice,playground,course,park,markers,tide,
 gateCount,navigation,roads,vegetation,collision,lightning,chart,water,avatar,renderer,
 portal,update,recovery,resume
}){
 const {grid,wideGrid,localX,localZ,height}=surface
 const {scenery,clouds,tradeClouds,cloudBatch}=skyLayers
 const {sky,sun}=lighting
 const {areas,trails,sliceAreas,coinAreas}=collections
 const {platform,collectible,flag}=decks
 const {mountainPath,traverse}=mountain
 const {box,mesh,rock,group,rand,mint,batch}=geometry
 const {gate,finishMark}=markers
 const {indexIsles}=collision
 const {wet}=water
 const {shadowCenter}=avatar
 const {spawn}=recovery

 function build(level){
  closet.hideNotice()
  curves.length=0
  trials.descent.reset()
  abilities.reset(level)
  transition.wipe=0;transition.returning=false
  region.worldIndex=level?0:+region.selectedWorld
  region.rift=region.worldIndex===1;region.isles=region.worldIndex===2
  region.limit=region.isles?480:320
  grid.xGrid=region.isles?wideGrid:localX;grid.zGrid=region.isles?wideGrid:localZ;grid.stride=grid.xGrid.length
  region.islandRoutes=[]
  trials.descent=region.isles?isleAir:riftAir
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
  runs.length=0;trials.attempt=null
  race.nextGate=4;race.summitStage=0;race.summitSave=null;route.length=0;random.seed=233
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
   navigation.portalPad={x,y:y+.29,z,w:10.9,d:10.9,radius:5.45,kind:'portal',heading:region.isles?.79:region.rift?-.785:0}
   platforms.push(navigation.portalPad)
   if(region.worldIndex)race.start=navigation.portalPad
  }
  $('map').classList.remove('large');$('map').setAttribute('aria-expanded','false')
  roads();vegetation()
  indexIsles()
  const pieces=level?[]:discoveries(region.worldIndex,platforms,height,lightning)
  tide.load(level?-1:region.worldIndex,platforms,pieces,park.buoys)
  navigation.atlas=session.mode?null:buildAtlas(chart,{
   isles:region.isles,rift:region.rift,height,wet,atLava,platforms,runs,portalPad:navigation.portalPad,mountainPath,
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
 return {build}
}
