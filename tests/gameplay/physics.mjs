import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
const browser=await launchBrowser()
const page=await browser.newPage()
await page.addInitScript(existingPlayer,{puzzles:'jumpDash',gear:true})
page.on('pageerror',console.error)
await injectMain(page,'window.test='+run.toString())
function run(){
 const flow=$('flow')
 const results=[]
 const tick=(n=1)=>{for(let i=0;i<n;i++)step(1/120)}
 const assert=(condition,name)=>{if(!condition)throw Error(name+' '+JSON.stringify({pos,vx:player.vx,vy:player.vy,vz:player.vz,contact:player.contact,ground:player.ground,climb:player.climb,wallTime:player.wallTime}))}
 function setup(x,y,z,p=fieldFloor){
 resetInput();spawn();player.yaw=0;pos.set(x,y+(Math.hypot(x,z)<54&&(!p||p===fieldFloor)?14:0),z);player.ground=p;player.grace=p?.14:0
 }
 function trial(sprint,edge){
 const base=platforms.find(p=>p.x===0&&p.z===-6)
 setup(0,edge?base.y:0,edge?-6.95:21,edge?base:fieldFloor)
 keys.add('KeyW');if(sprint){setTouchSprint(true);player.pace=1}
 player.vz=sprint?-15:-9
 const z=pos.z,y=pos.y
 let peak=0;player.buffer=.15
 for(let i=0;i<160;i++){
 tick();peak=Math.max(peak,pos.y-y)
 if(pos.y<=y&&player.vy<=0)break
 }
 return [z-pos.z,peak]
 }
 const groups=[...areas,trails]
 assert(groups.length===15&&groups.every(a=>a.total>0),'location rings')
 assert(groups.reduce((n,a)=>n+a.total,0)===rings.length,'ring totals')
 assert(new Set(groups.map(a=>a.color)).size===groups.length&&trails.material===gold,'unique colors and yellow trails')
 for(const a of groups){
 const sample=rings.find(r=>r.area===a)
 assert(sample.material===a.material,'material '+a.name)
 pos.copy(sample.position);pos.y-=1.13
 collectRings();collectRings()
 assert(a.found===1,'collection '+a.name)
 }
 assert(race.score===groups.length,'no double count')
 results.push(['locations',groups.length,'rings',rings.length,'trails',trails.total])
 build(0)
 assert(race.score===groups.length&&groups.every(a=>a.found===1),'world rings saved')
 for(const sprint of [true,false])for(const {name} of courses){
 const run=runs.find(r=>r.name===name)
 const first=run.points[0]
 const second=run.points[1]
 const angle=Math.atan2(second.x-first.x,second.z-first.z)
 setup(first.x-3*Math.sin(angle),first.y,first.z-3*Math.cos(angle),first)
 if(sprint)setTouchSprint(true)
 else bolts.forEach(b=>b.cooldown=200)
 land(first)
 let slow=100
 for(const target of run.points.slice(1)){
 let jumped=false
 for(let n=0;n<300;n++){
 const aim=target.airLine?.[target.airIndex]||target
 const dx=aim.x-pos.x,dz=aim.z-pos.z,d=Math.hypot(dx,dz)
 const prev=run.points[target.stage-1],length=Math.hypot(target.x-prev.x,target.z-prev.z)
 const aimX=dx+6*(target.x-prev.x)/length,aimZ=dz+6*(target.z-prev.z)/length
 controls.stickX=aimX/Math.hypot(aimX,aimZ);controls.stickZ=aimZ/Math.hypot(aimX,aimZ)
 if(player.ground&&!jumped&&edgeReady(Math.hypot(player.vx,player.vz))){player.buffer=.14;jumped=true}
 tick()
 if(target.stage>1)slow=Math.min(slow,Math.hypot(player.vx,player.vz))
 if(player.ground===target)break
 if(player.crash||player.swimming)break
 }
 assert(player.ground===target,'miss '+name+' '+target.stage)
 }
 assert(!trials.attempt,'finish '+name)
 assert(slow>(sprint?10:8),'pace lost '+name)
 results.push([name,Math.round(slow)])
 }

 build(0)
 setup(313,height(313,10),10);player.vx=15;setTouchSprint(true);keys.add('KeyD');tick(45)
 assert(pos.x<313&&player.vx< -12&&Math.cos(player.yaw)<-.98,'edge pivot')
 build(0)
 for(const source of ['key','menu']){
 setup(0,0,25)
 if(source==='key'){
 window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyR'}))
 window.dispatchEvent(new KeyboardEvent('keyup',{code:'KeyR'}))
 }else{
 menu();$('return').click()
 }
 tick(28);assert(transition.wipe>0&&!session.paused&&pos.z===25,'manual wipe starts '+source)
 tick(30);assert(transition.wipe>.47&&transition.wipe<.55&&player.ground===race.start&&pos.z===1.25,'manual spawn under cover '+source)
 tick(60);assert(!transition.wipe,'manual wipe complete '+source)
 }
 hud();const local=radar.getImageData(0,0,460,460).data
 assert(radar.canvas.width===460&&$('place').firstChild.textContent==='Basecamp','local map after respawn')
 $("map").click();hud();const overview=radar.getImageData(0,0,460,460).data
 assert(local.some((v,i)=>v!==overview[i]),"map toggle")
 assert(radar.canvas.width===1380&&$('place').lastChild.textContent===race.score+' / '+rings.length+' rings','overview count and scale')
 $("map").click();hud()
 assert(radar.canvas.width===460&&$('map').getAttribute('aria-expanded')==='false','return to local map')
 const fov=camera.fov
 speedEffects(15,1)
 assert(camera.fov>fov+12&&effects.airflow>.7,'sprint effects')
 speedEffects(0,1)
 assert(Math.abs(camera.fov-fov)<.1&&effects.airflow<.005,'slowdown')
 const normal=trial(false,false),fast=trial(true,false)
 assert(fast[0]>normal[0]&&fast[1]<normal[1],'sprint arc')
 results.push({normal,fast})
 setup(46,0,0);keys.add('KeyW')
 tick(300);assert(Math.abs(player.vz+9)<.01,'base speed')
 keys.add('ShiftRight');tick(5);assert(-player.vz<9.1,'shift no longer sprints')
 keys.clear()
 const signal=(code,up=false)=>window.dispatchEvent(new KeyboardEvent(up?'keyup':'keydown',{code}))
 signal('KeyW');signal('KeyW',true);signal('KeyW')
 tick(30);const early=-player.vz
 tick(75);const mid=-player.vz
 tick(155);const full=-player.vz
 assert(early>10.8&&early<mid&&mid<full&&Math.abs(full-15)<.05,'acceleration '+[early,mid,full])
 tick(380);assert(Math.abs(player.vz+15)<.1,'sustained speed')
 signal('KeyW',true);signal('KeyW');tick(60);assert(Math.abs(player.vz+9)<.01,'release sprint')
 keys.clear();tick(45);assert(!player.pace&&Math.hypot(player.vx,player.vz)<.1,'stop')
 results.push(['acceleration',early,mid,full])
 setup(46,0,0)
 menu();$('autorun').click();resume()
 tick(60);assert(Math.abs(player.vz+9)<.01,'auto-run starts at base speed')
 signal('KeyW')
 window.dispatchEvent(new KeyboardEvent('keydown',{code:'KeyW',repeat:true}))
 signal('KeyW',true)
 tick(260);assert(Math.abs(player.vz+15)<.05,'sprint stays on after W release')
 signal('KeyW');signal('KeyW',true)
 tick(60);assert(Math.abs(player.vz+9)<.01,'next W tap returns to auto-run')
 signal('KeyS');signal('KeyW');tick(50)
 assert(Math.abs(player.vz)<.02,'S still brakes with W down')
 signal('KeyW',true);signal('KeyS',true)
 menu();$('autorun').click();resume()
 signal('KeyW');tick(60);assert(Math.abs(player.vz+9)<.01,'manual mode clears sprint toggle')
 signal('KeyW',true)
 results.push('Auto-run sprint toggle and manual mode passed')
 const base=platforms.find(p=>p.x===0&&p.z===-6)
 setup(0,base.y,-7,base);player.vz=-9;keys.add('KeyW');player.buffer=.15;tick()
 assert(player.vy>11&&player.vz< -10,'edge')
 setup(22.65,2,-10,null);keys.add('KeyW');player.vz=-10;tick(25)
 assert(!player.runTime,'wall run needs sprint')
 setup(22.65,2,-10,null);setTouchSprint(true);keys.add('KeyW');player.vz=-10;tick(65)
 assert(player.runTime>.45&&player.vy> -1,'wall run')
 player.buffer=.15;tick(8);assert(player.kicked&&player.vx< -7&&player.vy>9,'wall leap')
 setup(22.65,2,-10,null);keys.add('KeyD');tick(5);player.buffer=.1;tick(8)
 assert(player.kicked&&player.vx< -7,'kick')
 setup(0,.4,-4.41,null);keys.add('KeyW');tick(45)
 assert(player.ground===base,'climb')
 // A Space press beside a reachable lip must be consumed by the vault.
 const lip={x:35,z:17,w:5,d:4,kind:'deck',y:16.8}
 platforms.push(lip);collision.indexPlatforms()
 setup(35,1,19.4,null);player.vz=-14;keys.add('KeyW');player.buffer=.15;tick()
 assert(player.climb&&player.climb.p===lip&&!player.kicked&&!player.buffer,'prioritize vault')
 tick(48);assert(player.ground===lip&&player.vz< -11,'carry through vault')
 setup(35,.1,19.4,null);player.vz=-12;keys.add('KeyW');player.buffer=.15;tick()
 assert(player.kicked&&!player.climb&&player.vz>8,'kick above reach')
 // Running along a lip, a vault carries on along it instead of pulling the runner straight in.
 {const wide=lip.w;lip.w=14;collision.indexPlatforms()
 setup(31,1.2,19.4,null);player.yaw=-1.3;player.vx=10.6;player.vz=-2.9;keys.add('KeyW');tick()
 const c=player.climb;assert(c,'glancing vault');const {x,z}=c.from
 for(let n=0;n<90&&player.climb;n++)tick()
 assert(player.ground===lip&&pos.x-x>2.5&&z-pos.z<1.6,'glancing vault keeps its line')
 // Anything standing on the platform stops it going further in.
 const crate={x:35,z:16,w:14,d:2,kind:'deck',y:19};platforms.push(crate);collision.indexPlatforms()
 setup(35,1.2,19.4,null);player.vz=-14;keys.add('KeyW');tick();assert(player.climb,'vault before a crate')
 for(let n=0;n<90&&player.climb;n++)tick();assert(pos.z>17.2,'vault stops short of a crate')
 platforms.pop();lip.w=wide;collision.indexPlatforms()}
 lip.y=14.8
 setup(35,0,20);setTouchSprint(true);keys.add('KeyW');player.pace=1;player.vz=-15;tick(13)
 assert(player.ground===lip&&player.vz< -14.8&&!player.climb,'automatic step')
 platforms.pop();collision.indexPlatforms()
 // Holding forward against a wall a little off square faces it and stays put, on foot or in a
 // jump. Coming in at a real angle still slides along it.
 {const wall={x:35,z:15,w:30,d:4,kind:'deck',y:24};platforms.push(wall);collision.indexPlatforms()
 const press=(yaw,jump)=>{setup(35,0,18.2);player.yaw=runner.rotation.y=yaw;keys.add('KeyW');tick(60)
 if(jump)player.buffer=.15;const {x}=pos;let turned=0
 for(let i=0;i<36;i++){tick();turned=Math.max(turned,Math.abs(runner.rotation.y-yaw))}
 return {turned,slid:Math.abs(pos.x-x)}}
 for(const jump of [false,true]){
 for(const yaw of [.1,-.2,.4]){const {turned,slid}=press(yaw,jump);assert(turned<.45&&slid<.03,'face a wall '+[yaw,jump,turned,slid])}
 assert(press(1,jump).slid>1.5,'slide along a wall')}
 platforms.pop();collision.indexPlatforms()}
 // Walking or running into a waist-high ledge climbs it, and never just lifts the runner onto it.
 {const deck={x:35,z:17,w:8,d:4,kind:'bridge',y:15.3};platforms.push(deck);collision.indexPlatforms()
 const walk=(y,n)=>{deck.y=y;setup(35,0,20.4);keys.add('KeyW');for(let i=0;i<n&&!player.climb;i++)tick()}
 walk(15.3,60);assert(player.climb?.p===deck,'climb on foot')
 for(let i=0;i<90&&player.climb;i++)tick();assert(player.ground===deck,'climb on foot ends on top')
 walk(15.6,60);assert(!player.climb&&pos.y<14.1,'too high to climb on foot')
 // A jump reaches a much higher edge with their arms up, holding forward or not. With room
 // underneath, they still end up on top of it.
 for(const [held,z] of [[true,20.4],[true,19.7],[false,19.8],[false,19.4]]){
 deck.y=17.6;setup(35,0,z);runner.rotation.y=0;player.buffer=.15;if(held)keys.add('KeyW')
 let up=false;for(let i=0;i<150&&player.ground!==deck;i++){tick();up||=player.reaching}
 assert(up&&player.ground===deck,'reach a high ledge '+(held?'forward ':'still ')+z)}
 // Straight up under the middle of it, their head stops at the beams.
 deck.y=16.8;setup(35,0,17);player.buffer=.15;let top=0
 for(let i=0;i<120;i++){tick();top=Math.max(top,pos.y)}
 assert(player.ground!==deck&&pos.y<14.1&&top>14.05&&top<14.6,'the underside stops a jump')
 // Too narrow to stop on: they carry on over it at the speed they came.
 Object.assign(deck,{w:6,d:1.3,kind:'deck',y:15.1});collision.indexPlatforms()
 setup(35,0,21);setTouchSprint(true);keys.add('KeyW');player.pace=1;player.vz=-15
 let climbed=false,jump=0;for(let i=0;i<90;i++){const y=pos.y;tick();climbed||=!!player.climb;jump=Math.max(jump,pos.y-y)}
 assert(climbed&&jump<.2&&pos.z<16&&player.vz< -13,'vault a bench')
 // A Super Jump goes under a deck far overhead, and there's no wall in the air to kick off.
 platforms.pop();const high={x:35,z:17,w:12,d:6,kind:'bridge',y:34};platforms.push(high);collision.indexPlatforms()
 setup(35,0,21.5);keys.add('KeyW');powerState.boostJump=true;player.ground=null;player.grace=0;player.vy=46;player.vz=-9
 for(let i=0;i<30;i++){if(i===8)player.buffer=.15;tick()}
 assert(!player.kicked&&pos.z<20&&player.vz< -8,'under a high deck')
 powerState.boostJump=false
 // A ledge with no room to stand on it is still a wall to kick off.
 Object.assign(high,{w:8,d:4,kind:'deck',y:40})
 const plinth={x:35,z:17,w:8,d:4.4,kind:'deck',y:16};platforms.push(plinth);collision.indexPlatforms()
 for(const late of [0,4,8]){
 setup(35,.4,19.9,null);player.apex=pos.y;player.vz=-8;player.vy=2;keys.add('KeyW');tick(6+late);player.buffer=.1;tick(4)
 assert(player.kicked&&!player.climb&&player.vz>4,'kick off a wall with a plinth '+late)}
 // So is what holds up a ledge that's still overhead.
 Object.assign(high,{y:17.7,bottom:17.1});Object.assign(plinth,{d:4,y:17.1});collision.indexPlatforms()
 setup(35,0,19.35);keys.add('KeyW');player.buffer=.15;tick(5)
 assert(player.vy>3&&!player.kicked&&pos.y+1.96<high.bottom,'under a ledge')
 player.buffer=.1;tick(3);assert(player.kicked,'kick off the wall under a ledge')
 platforms.pop()
 platforms.pop();collision.indexPlatforms()}
 // Running downhill at the lip of High Peak should also prime an edge jump.
 let ridge=false
 for(let z=-204;z<-150;z+=2){
 setup(-38,height(-38,z),z);player.vz=9
 if(edgeReady(9)){ridge=true;break}
 }
 assert(ridge,'terrain edge')
 setup(0,0,21);keys.add('KeyW');player.vz=-9;player.buffer=.15;tick()
 for(let n=0;n<150&&!player.ground;n++)tick()
 player.buffer=.15;tick();assert(player.chain===1&&-player.vz>10,'momentum chain')
 // The newest count is in front of the ones still waiting.
 const newest=()=>[...flow.children].filter(c=>!c.hidden).sort((a,b)=>b.style.zIndex-a.style.zIndex)[0]
 assert(!flow.hidden&&newest().textContent==='×1FLOW','first combo')
 for(let n=0;n<150&&!player.ground;n++)tick()
 player.buffer=.14;tick();assert(player.chain===2&&newest().textContent==='×2FLOW'&&flow.textContent.includes('×1'),'first two counts wait together')
 setup(35,0,22);player.vz=-9
 for(const code of ['KeyS','KeyD','KeyA']){
 signal(code);signal(code,true);signal(code);signal(code,true)
 assert(!player.pivot&&!controls.sprintKey,'no manual pivot '+code)
 }
 $('sprint').click();assert(controls.touchSprint,'mobile toggle')
 $('sprint').click();assert(!controls.touchSprint,'stop sprint')
 const charge=bolts.find(b=>b.o.position.x===19)
 abilities.points=0
 setup(19,15.5,-7,platforms.find(p=>p.x===19&&p.z===-6));tick()
 assert(abilities.points===4&&charge.cooldown>20&&effects.flowFlash>0,'lightning adds four Flow')
 keys.add('KeyW');tick(55)
 assert(Math.abs(player.vz+9)<.1&&effects.flowFlash>0,'no forced sprint')
 tick(60);assert(!effects.flowFlash,'flash ends')
 setup(0,.4,-4.41,null);keys.add('KeyW');player.vz=-12;tick(36)
 assert(player.ground===base&&-player.vz>9,'vault carries speed')
 setup(0,0,28);tick();const origin=pos.clone()
 player.ground=null;pos.y=32;player.apex=32
 for(let i=0;i<160&&!player.crash;i++)tick()
 tick(13);assert(player.crash,'hard fall')
 tick(124);assert(player.crash&&transition.wipe>0,'impact wipe')
 tick(66);assert(!player.crash&&transition.wipe&&pos.distanceTo(origin)<.01,'safe return')
 tick(70);assert(!transition.wipe,'wipe clears')
 setup(0,10,27,null);readySuit();tick();assert(!player.flight,'at minimum')
 setup(0,64,27,null);readySuit();tick();assert(player.flight==='opening','over minimum')
 tick(82);assert(player.flight==='opening','0.7 second delay')
 tick();assert(player.flight==='glide','wingsuit')
 for(let i=0;i<900&&!player.crash;i++)tick()
 hud();assert(player.crash&&$('boost').classList.contains('injured'),'unsafe landing')
 for(let i=0;i<290&&!transition.wipe;i++)tick()
 assert(player.crash&&transition.wipe,'wingsuit wipe')
 tick(120);hud();assert(!player.crash&&!$('boost').classList.contains('injured'),'clear red')
 // Coming down on a deck soon keeps the suit folded.
 const shelf={x:0,z:20,w:12,d:12,kind:'deck',y:40}
 platforms.push(shelf);collision.indexPlatforms()
 setup(0,30,24,null);readySuit();player.vz=-9
 for(let i=0;i<90&&!player.ground;i++){tick();assert(!player.flight,'suit waits for a deck')}
 assert(player.ground===shelf&&player.prepared,'still ready after landing')
 platforms.pop();collision.indexPlatforms()
 setup(0,12,27,null);player.vy=-37;openGlider()
 tick(18);assert(player.flight==='chute'&&player.vy< -40,'unbraked until deployment')
 for(let i=0;i<230&&!player.crash;i++)tick()
 assert(player.crash,'late chute');for(let i=0;i<290&&!transition.wipe;i++)tick()
 assert(player.crash&&transition.wipe,'chute wipe')
 setup(22.65,2,-10,null);keys.add('KeyD');player.vx=12;tick(15)
 assert(!player.runTime,'head on collision')
 // An early release resets the fall origin, not the landing tolerance.
 for(const h of [15.9,16.1]){
 setup(0,h,27,null);wear('glider');player.apex=120;player.flight='land';player.vy=-3
 hud();assert($('zone').textContent===(h<16?'Safe to land':'Too high to land'),'drop gauge')
 useEquipment();assert(!player.flight&&player.cutAway&&player.apex===h+14,'cut away')
 for(let i=0;i<240&&!player.ground&&!player.crash;i++)tick()
 assert(h<16?!!player.ground:!!player.crash,'cutaway landing '+h)
 }
 // Each generated water vertex lies on or above the rendered bed, and
 // is part of the basin flooded from Mirror Lake.
 for(const [x,z] of [[-216,136],[-220,12],[60,100],[-111,268],[274,9],[-287,-157],[97,-117],[-46,152],[280,128]]){
 assert(wet(x,z),'disconnected water '+x+' '+z)
 }
 const water=waterMesh.geometry.attributes.position
 for(let i=0;i<water.count;i++){
 const x=water.getX(i),z=water.getZ(i)
 assert(height(x,z)<=waterline+.001,'shore clip '+x+' '+z)
 assert(Math.hypot(x-62,z-120)<61||Math.abs(x-riverX(z))<15&&Math.abs(z-135)<70||bankDistance(x,z)<4||lakeRadius(x,z)<1.2||Math.hypot(x+111,z-268)<43||Math.hypot(x-274,z-9)<45,'stray water '+x+' '+z)
 }
 assert(routes.every(path=>path.every(p=>!wet(p.x,p.z)||platforms.some(q=>q.kind==='bridge'&&Math.abs(q.x-p.x)<q.w/2&&Math.abs(q.z-p.z)<q.d/2))),'submerged road')
 results.push(['shore vertices',water.count])
 const depths=[]
 for(const drop of [3,75]){
 setup(60,waterline+drop,106,null);player.apex=pos.y
 for(let n=0;n<500&&!player.swimming&&!player.crash;n++)tick()
 assert(player.swimming&&!player.crash,'lake entry')
 keys.add('KeyD');let min=pos.y
 for(let n=0;n<215;n++){tick();min=Math.min(min,pos.y)}
 hud();assert($('air').hidden&&Math.abs(player.vx-9)<.01,'swimming speed and HUD')
 keys.clear();tick(100)
 assert(player.swimming&&pos.x>73&&pos.y>=4&&pos.y<5,'swim and rise')
 depths.push(waterline-min)
 keys.clear();keys.add('KeyW')
 for(let i=0;i<1300&&player.swimming;i++)tick()
 assert(player.ground&&!player.swimming,'exit beach')
 }
 assert(depths[1]>depths[0]+2,'depth scaling')
 results.push(['swimming',depths])
 setup(riverX(112),72,112,null);player.apex=72
 for(let i=0;i<500&&!player.swimming&&!player.crash;i++)tick()
 assert(player.swimming&&!player.crash,'canyon splash')
 for(const [x,z,y,length] of [[-250,137,24,70]]){
 setup(x,height(x,z),z);keys.add('KeyD')
 for(let i=0;i<(length+5)*120/9;i++)tick()
 assert(!player.swimming&&pos.x>=x+length,'cross bridge '+z)
 }
 for(const name of ['Breakwater','Switchyard']){
 const run=runs.find(r=>r.name===name)
 const first=run.points[0]
 setup(first.x,first.y,first.z,first);land(first)
 for(const target of run.points.slice(1)){
 let jumped=false
 for(let n=0;n<260;n++){
 const aim=target.airLine?.[target.airIndex]||target
 const dx=aim.x-pos.x,dz=aim.z-pos.z,d=Math.hypot(dx,dz)
 const scale=Math.min(8.8/(WALK+(RUN-WALK)*player.pace), d/3)/Math.max(.01,d)
 controls.stickX=dx*scale;controls.stickZ=dz*scale
 if(!jumped&&player.ground&&(edgeReady(Math.hypot(player.vx,player.vz))||d<6)){player.buffer=.18;jumped=true}
 tick()
 if(player.ground===target&&d<1.1){controls.stickX=controls.stickZ=0;tick(35);break}
 }
 assert(player.ground===target,'miss '+name+' '+target.stage)
 }
 assert(!trials.attempt,'did not finish '+name)
 results.push([name,run.points.length])
 }
 const court=runs.find(r=>r.name==='Sunken Court')
 for(const k of [1,-1]){
 const i=k===1?0:2,p=court.points[i]
 setup(153+k*7.45,p.y,14+11*k,p)
 if(i===0)land(p)
 setTouchSprint(true);player.vz=-k*14;player.buffer=.14
 let longest=0
 for(let j=0;j<360;j++){
 const dz=court.points[i+1].z-pos.z
 controls.stickZ=Math.sign(dz)*Math.min(1,Math.abs(dz)*.45)
 tick();longest=Math.max(longest,player.runTime)
 if(player.ground===court.points[i+1])break
 }
 assert(longest>.5&&player.ground===court.points[i+1],'court '+k+' wall '+longest)
 }
 const board=platforms.find(p=>p.x===66&&p.z===173)
 setup(66,board.y,178,board);keys.add('KeyW')
 for(let n=0;n<320&&pos.z>164;n++)tick()
 player.buffer=.16
 for(let n=0;n<440&&!player.swimming&&!player.crash;n++)tick()
 assert(player.swimming,'jump into lake')
 setup(-255,46,-221)
 const climbRoute=runs.find(r=>r.name==='Hollow Keep').points
 for(const target of climbRoute){
 let jumped=false
 for(let i=0;i<350;i++){
 const aim=target.airLine?.[target.airIndex]||target
 const dx=aim.x-pos.x,dz=aim.z-pos.z,d=Math.hypot(dx,dz)
 const scale=Math.min(8.6/(WALK+(RUN-WALK)*player.pace),d/3)/Math.max(.01,d)
 controls.stickX=dx*scale;controls.stickZ=dz*scale
 if(!jumped&&player.ground&&(edgeReady(Math.hypot(player.vx,player.vz))||d<6)){player.buffer=.15;jumped=true}
 tick()
 if(player.ground===target&&d<1.3){controls.stickX=controls.stickZ=0;tick(35);break}
 }
 assert(player.ground===target,'castle '+target.x+' '+target.z)
 }
 results.push(['keep',pos.y])
 // Use real movement from the forest trailhead up to the last overlook.
 setup(-148,38,-98);setTouchSprint(true)
 let s=0
 for(let n=0;n<22000&&race.summitStage<5;n++){
 const point=highland.getPointAt(Math.min(1,(s+2)/pathLength))
 const dx=point.x-pos.x,dz=point.z-pos.z,d=Math.hypot(dx,dz)
 controls.stickX=dx/Math.max(.5,d);controls.stickZ=dz/Math.max(.5,d)
 s=highlandDetail(pos.x,pos.z).t*pathLength
 if(player.ground&&breaks.some((t,i)=>i%3!==2&&Math.abs(t*pathLength-s-(i%3===0?8:7.2))<.12))player.buffer=.16
 if(player.ground&&player.ground!==fieldFloor&&player.ground.kind!=='pad'&&player.contact>.08&&breaks.some((t,i)=>i%3!==2&&Math.abs(t*pathLength-s)<5))player.buffer=.16
 tick()
 assert(!player.crash,'mountain fall '+s)
 }
 assert(race.summitStage===5,'climb '+s+'/'+pathLength+' stage '+race.summitStage)
 results.push(['summit',s,pos.y])
 resetInput();spawn()
 player.ground=fieldFloor
 player.yaw=-2.32;keys.add('KeyW');tick(22);player.buffer=.18
 for(let n=0;n<140&&pos.y-below()<12;n++)tick()
 readySuit()
 for(let n=0;n<240&&!player.flight;n++)tick()
 assert(player.flight==='opening','summit launch')
 tick(181);assert(player.flight==='glide','flight')
 keys.clear();tick(320)
 useEquipment();assert(gear.dome.visible,'released from the pack');tick(Math.round(OPEN_DOME*120)-1);assert(player.flight==='chute','still gathered before safe landing')
 tick(1);assert(player.flight==='land','safe exactly at full span')
 for(let n=0;n<8000&&player.flight;n++)tick()
 assert(!player.crash&&(player.ground||player.swimming)&&!player.flight,'safe landing')
 results.push(['landing',pos.toArray()])
 for(let l=1;l<=3;l++){
 build(l)
 // Leaving only counts once they've been on the course.
 tick();pos.set(280,0,280);tick(35)
 assert(transition.wipe&&pos.x===280,'bounds wipe')
 tick(25);assert(transition.wipe&&pos.x===0&&player.ground===race.start,'bounds reset')
 tick(70);assert(!transition.wipe,'bounds reveal');setTouchSprint(true)

 // course-test.mjs traverses all the turns and sprint walls. Isolate
 // checkpoint recovery here, including a fall onto the opening terrace.
 race.checkpoint=route[7];race.passed=1;race.nextGate=12
 pos.set(0,23,2);player.ground=null;player.vx=player.vy=player.vz=0;player.apex=23
 for(let i=0;i<500&&!player.ground;i++)tick()
 assert(player.ground===race.checkpoint&&transition.wipe,'checkpoint wipe')
 tick(90);pos.set(280,0,-280);tick(66)
 assert(transition.wipe&&player.ground===race.checkpoint,'bounds checkpoint')
 }
 // Test the extended landing zones without changing the physics collider.
 build(1)
 for(const order of [4,8]){
 const target=route[order-1]
 const offset=order===4?1.5:2.2
 pos.set(target.x+target.w/2+offset,target.y+.02,target.z)
 player.apex=pos.y;player.ground=null;player.vy=-4
 tick()
 assert(player.ground===target&&race.nextGate===order+4,'near landing '+order)
 }
 assert(race.checkpoint===route[7],'saved extended checkpoint')
 player.contact=.04;player.buffer=.12;controls.stickZ=-1;player.vz=-9;player.yaw=0;tick();hud()
 assert(!flow.hidden&&player.chain===1&&!abilities.points,'level combo')
 return results
}
try{
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.goto(baseURL)
 console.log(await page.evaluate(()=>window.test()))
}finally{await browser.close()}
