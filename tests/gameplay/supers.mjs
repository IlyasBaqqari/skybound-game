import {existingPlayer} from '../helpers/existing-player.mjs'
import {baseURL,injectMain,launchBrowser} from '../helpers/browser.mjs'
const browser=await launchBrowser()
const page=await browser.newPage()
await page.addInitScript(existingPlayer,{puzzles:'all'})
page.on('pageerror',console.error)
await injectMain(page,'window.test='+run.toString())
function run(){
 // One more slot than the game gives, so all three powers fit.
 abilities.sliceCount=()=>450;mechanics.storage.extraSlots=1
 const results=[]
 const tick=(n=1)=>{for(let i=0;i<n;i++)step(1/120)}
 const assert=(condition,name)=>{if(!condition)throw Error(name+' '+JSON.stringify({pos,vx:player.vx,vy:player.vy,vz:player.vz,contact:player.contact,ground:player.ground,climb:player.climb,wallTime:player.wallTime}))}
 function setup(x,y,z,p=fieldFloor){
 resetInput();spawn();player.yaw=0;pos.set(x,y+(Math.hypot(x,z)<54&&(!p||p===fieldFloor)?14:0),z);player.ground=p;player.grace=p?.14:0
 }
 const key=(code,up=false)=>window.dispatchEvent(new KeyboardEvent(up?'keyup':'keydown',{code}))
 const tap=code=>{key(code);key(code,true)}
 const pad=()=>setup(35,0,23)
 for(const source of ['blur','pause']){
 pad();race.started=true
 abilities.stack.push('dash')
 key('ShiftLeft');tick(20)
 assert(powerState.hover&&abilities.charge>0,'charge before '+source)
 if(source==='blur')window.dispatchEvent(new Event('blur'))
 else tap('Escape')
 key('ShiftLeft',true)
 assert(session.paused&&!powerState.hover&&!powerState.powerHold&&abilities.charge===null&&abilities.armed==='dash','cancel on '+source)
 tap('Escape')
 assert(!session.paused&&!keys.size&&!powerState.dash,'resume after '+source)
 abilities.stack.pop()
 }
 race.started=false
 pad()
 for(const p of abilities.items){
 const top=Math.max(height(p.x,p.z),...platforms.filter(q=>Math.abs(q.x-p.x)<q.w/2&&Math.abs(q.z-p.z)<q.d/2).map(q=>q.y))
 assert(Math.abs(top-p.y+(p.kind==='surf'?1.95:1.55))<.05,'floating or buried pickup')
 results.push([p.kind,p.x,p.z,top])
 }
 for(const kind of ['jump','dash','surf'])assert(abilities.items.some(p=>p.kind===kind),'pickups after the puzzles '+kind)
 const item=abilities.items.find(p=>p.kind==='jump')
 abilities.tick(.01,new T.Vector3(item.x,item.y-1.55,item.z),null,true)
 const visit=(d=0)=>abilities.tick(.01,new T.Vector3(item.x+d,item.y-1.55,item.z),null,true)
 // Whether the orb is open to be taken, seen from d metres away.
 const openAt=(d,orb=item)=>{abilities.draw(0,0,20,0,0,0,new T.Vector3(orb.x+d,orb.y,orb.z));return orb.open}
 const {powerReturn,quickReturn}=mechanics.pickups
 assert(item.held&&abilities.armed===item.kind,'pickup')
 // Shut until it's back, but its ember still marks the place.
 assert(!openAt(0)&&!openAt(76)&&item.root.visible,'shuts without room')
 assert(!openAt(200)&&!item.root.visible,'not drawn far away')
 // It stays away for as long as its power is held, even with room for another. Using the power
 // starts its time, and after that it takes a step away to collect again.
 const wait=(seconds,d)=>abilities.tick(seconds,new T.Vector3(item.x+d,item.y-1.55,item.z),null,true)
 abilities.badges.set('jump',3);wait(powerReturn*3,8);visit();assert(abilities.stack.length===1&&!openAt(5),'no waiting for a second');abilities.badges.reset()
 abilities.spend();assert(!item.held&&item.cooldown===powerReturn,'used')
 wait(powerReturn-1,0);assert(!openAt(5)&&!abilities.stack.length,'an empty slot is not enough')
 wait(1,0);assert(openAt(5)&&item.root.visible&&!abilities.stack.length,'back, but still standing on it')
 visit(8);visit();assert(abilities.armed===item.kind,'collected again')
 // A second of the same kind comes from another pickup, and the newest is used first.
 {const other=abilities.items.find(p=>p.kind==='jump'&&p!==item)
 abilities.badges.set('jump',3);abilities.tick(.01,new T.Vector3(other.x,other.y-1.55,other.z),null,true)
 assert(abilities.stack.join()==='jump,jump'&&other.held,'a second from elsewhere')
 abilities.spend();assert(!other.held&&item.held,'only the one used comes back');abilities.badges.reset()
 // One dropped to make room comes back too.
 abilities.store('dash');abilities.store('surf');abilities.store('jump');abilities.clear();assert(!item.held,'dropped')}
 wait(powerReturn,8)
 // One that's needed to get on is back soon, whatever badge is held.
 item.essential=true;visit();abilities.spend();assert(item.cooldown===quickReturn,'essential')
 wait(quickReturn,8);assert(openAt(5),'an essential one is back soon');item.essential=false
 // Every orb shares one material, and only the kind that's stored shuts.
 {const run=abilities.items.find(i=>i.kind==='surf')
 assert(new Set(abilities.items.map(i=>i.root.material)).size===1,'one material for every orb')
 abilities.stack=['surf'];assert(!openAt(5,run)&&item.open,'only the stored kind shuts')
 abilities.stack.length=0;assert(openAt(5,run),'and opens again')}
 // The bar catches up with the Flow over a few frames.
 function bars(n,bank){
 player.chain=n
 for(let i=0;i<12;i++){abilities.drawn=performance.now()-100;hud()}
 assert(abilities.points===bank&&document.querySelectorAll('#lit .set').length===bank,'bank '+n)
 }
 abilities.link(1);bars(1,0)
 abilities.link(2);bars(2,0)
 tick();assert(player.chain===0,'stopped chain');bars(player.chain,0)
 abilities.link(3);bars(3,3)
 abilities.link(1);bars(1,3)
 abilities.link(2);bars(2,3)
 bars(0,3)
 for(let i=4;i<17;i++)abilities.link(i)
 abilities.draw(0)
 assert(!session.paused&&abilities.full&&abilities.points===9&&!abilities.armed,'full gauge')
 // Flow Charge spends the gauge on four seconds of light gravity, never a power.
 pad();abilities.points=8;tap('KeyE');assert(!powerState.flowTime,'needs a full gauge')
 abilities.points=9;tap('KeyE')
 assert(powerState.flowTime===4&&!abilities.points&&!abilities.armed,'Flow Charge')
 abilities.gain(5);tick(60);assert(!abilities.points,'no charging while powered')
 tap('Space');tick();const up=player.vy;tick(12)
 assert(Math.abs(up-player.vy-2.52)<.01,'lighter gravity')
 pos.y+=60;player.vy=0;player.apex=pos.y;powerState.flowTime=.05;tick(10)
 const slow=player.vy;tick(12)
 assert(!powerState.flowTime&&Math.abs(slow-player.vy-2.52)<.01,'stays light until landing')
 pad();abilities.points=5;recovery.wreck();assert(!abilities.points,'crash empties Flow')
 player.crash=null
 // The Playground stores one of each power, newest first, and turns repeats away.
 pad();abilities.stack.length=0
 for(const kind of ['surf','jump','dash'])assert(abilities.store(kind),'store '+kind)
 for(const kind of ['dash','jump','surf'])assert(!abilities.store(kind),'refuse '+kind)
 item.taken=false
 abilities.tick(0,new T.Vector3(item.x,item.y-1.55,item.z),null,true)
 assert(!openAt(5)&&abilities.stack.join()==='dash,jump,surf','full pickup shuts')
 // Both charge stages, until the badge checks at the end.
 abilities.badges.set('jump',2);abilities.badges.set('dash',2)
 const hold=()=>key('ShiftLeft')
 const release=()=>key('ShiftLeft',true)
 // Several taps in a frame, near-threshold presses, and buffered landings
 // must all leave the entire stack untouched.
 tap('Space');tap('Space');tick()
 assert(!player.ground&&player.vy>0&&!powerState.dash&&!powerState.hover,'immediate normal jump')
 let rebounds=0
 for(let i=0;i<420;i++){
 if(i%10===0)key('Space')
 if(i%10===7)key('Space',true)
 const wasDown=player.vy<0
 tick()
 if(wasDown&&player.vy>=0)rebounds++
 assert(!powerState.hover&&!powerState.dash&&!powerState.boostJump&&abilities.stack.length===3,'rapid jumps keep powers')
 }
 assert(rebounds>=4,'buffered jumps on landing')
 // Run through Basecamp with all slots full and tap before each landing.
 setup(0,0,21);keys.add('KeyW');player.vz=-9
 tap('Space');tick()
 for(let i=1;i<=2;i++){
 for(let n=0;n<135&&!player.ground;n++){if(player.vy<0&&n%8===0)tap('Space');tick()}
 assert(player.ground&&player.buffer>0,'pre-landing jump buffered')
 tick()
 assert(!player.ground&&player.chain===i&&abilities.stack.length===3,'chain with powers on standby')
 }
 pad()
 key('Space');tick(145);key('Space',true)
 assert(!powerState.hover&&!powerState.dash&&abilities.stack.length===3,'holding jump leaves powers untouched')
 pad();hold()
 assert(powerState.hover&&abilities.charge===0,'instant Shift activation')
 tick(20);release();assert(!powerState.dash&&abilities.stack.length===3,'short hold cancels')
 tick(60);hold();tick(50);release();assert(powerState.dash&&abilities.armed==='jump','newest power first')
 tap('Space');tick()
 assert(!powerState.powerHold,'tap during dash does not queue a power')
 while(powerState.dash)tick()
 player.ground=null;player.grace=0;pos.y=30;hold();assert(!powerState.hover&&abilities.armed==='jump','Super Jump needs solid ground')
 release();pad();hold();tick(80);release()
 assert(powerState.boostJump&&player.vy>0&&abilities.armed==='surf','second power')
 abilities.stack=['dash'];tick(8);hold();tick(50);release();assert(powerState.dash&&!abilities.armed,'last charge used in air')
 while(powerState.dash)tick()
 tap('Space');tick(3);assert(!powerState.hover&&player.vy<0,'no free midair power')
 const select=kind=>{abilities.stack=[kind]}
 wear('glider')
 for(const duration of [80,360]){
 pad();select('jump')
 hold()
 const baseY=pos.y
 tick(duration)
 assert(powerState.hover&&Math.abs(pos.y-baseY)<.001&&player.vy===0,'jump hover')
 showDashAim();assert(!guide.visible,'jump hides dash marker')
 release()
 while(player.vy>0)tick()
 assert(Math.abs(pos.y-baseY-(duration===360?30:15))<.2,'jump height')
 results.push(['jump',pos.y-baseY])
 tap('KeyQ');tick();assert(player.flight==='chute','glider opens normally after a Super Jump')
 pad();select('dash')
 hold()
 key('KeyW');tick(duration);key('KeyW',true)
 assert(powerState.hover&&Math.abs(pos.z-23)<.001,'dash anchor')
 release()
 while(powerState.dash)tick()
 assert(Math.abs(23-pos.z-(duration===360?27:15))<.01,'dash length')
 results.push(['dash',23-pos.z])
 }
 pad();select('dash')
 hold();tick(10)
 speedEffects(0,10/120);const early=camera.fov
 tick(350);speedEffects(0,1)
 assert(early<40&&early>28&&camera.fov<22,'progressive zoom')
 const fixed=pos.clone()
 assert(powerState.hover&&fixed.y-14>4.1&&fixed.y-14<4.4,'stationary apex')
 key('KeyW');key('KeyA');key('KeyX');tick(60)
 assert(powerState.hover&&fixed.equals(pos)&&player.vy===0&&player.vx===0&&player.vz===0,'no hover drift')
 keys.clear();player.yaw=0
 showDashAim()
 const end=guide.position.clone()
 assert(dashTrail.visible&&dashDots.every(d=>d.visible&&d.position.z<pos.z&&d.position.z>end.z),'dotted aim path')
 const skins=root=>{const found=[];root.traverse(part=>part.isSkinnedMesh&&found.push(part));return found}
 const ghost=skins(guide),glow=ghost.find(part=>part.material.uniforms?.tint)
 assert(guide.visible&&glow,'runner ghost')
 assert(ghost.every(part=>part.geometry===skins(avatar.body)[0].geometry),'ghost wears the outfit')
 assert(glow.material.uniforms.tint.value.b>.9&&ghost.some(part=>part.material.colorWrite===false),'glowing purple with its depth filled in')
 assert(Math.abs(pos.distanceTo(end)-27)<.001,'charged destination')
 release();assert(powerState.dash&&abilities.armed===null,'air dash')
 player.yaw=1.1
 while(powerState.dash){
 showDashAim()
 assert(dashTrail.visible&&dashDots.every(d=>d.visible===(d.position.z<pos.z-1e-6)),'trim dots behind player')
 assert(guide.visible===(pos.distanceTo(end)>1.4)&&guide.position.equals(end)&&guide.rotation.y===0,'locked ghost')
 tick()
 }
 showDashAim()
 assert(!dashTrail.visible&&!guide.visible&&pos.equals(end),'arrived at ghost')
 speedEffects(0,1);assert(camera.fov>55.9,'restore fov')
 // A low dash clears a previous lethal fall. A high dash still has a lethal drop.
 for(const h of [1,19]){
 pad();select('dash');player.ground=null;player.grace=0;pos.y=14+h;player.apex=90;player.vy=-40
 hold();tick(50);release();assert(powerState.dash&&player.apex===pos.y&&player.apex-14-h<4.4,'dash resets damage height')
 for(let n=0;n<300&&!player.ground&&!player.crash;n++)tick()
 assert(h<16?!!player.ground:!!player.crash,'dash fall '+h)
 }
 pad();select('jump');hold();tick(360);release();tap('KeyQ')
 assert(powerState.autoChute&&!player.flight,'queued ascent')
 while(!player.flight)tick()
 assert(player.flight==='chute'&&player.vy<=0&&canopy.visible,'open at apex')
 tick(50);assert(player.flight==='land','normal glider opening')
 pad();player.ground=null;player.grace=0;pos.y=24;player.apex=24;tap('KeyQ')
 assert(!player.flight,'low deployment refused at 10 m')
 pos.y=24.01;tap('KeyQ');assert(!!player.flight,'high deployment accepted')
 pad();player.ground=null;player.grace=0;pos.y=110;player.apex=115
 tap('KeyQ');tick(240);assert(player.flight==='land'&&!suit.visible,'paraglider')
 tap('KeyQ');assert(!player.flight&&player.apex===pos.y,'release glider')
 // The suit is readied on the ground, opens itself, and ends in its parachute.
 wear('wingsuit');player.ground=null;pos.y=110;tap('KeyQ');assert(!player.prepared,'ready on the ground only')
 pad();tap('KeyQ');assert(player.prepared,'suit ready')
 tap('KeyQ');assert(!player.prepared,'suit stowed');tap('KeyQ')
 player.ground=null;player.grace=0;pos.y=110;player.apex=110
 tick(86);assert(player.flight==='glide'&&suit.visible,'suit opens itself')
 tap('KeyQ');tick(Math.ceil(OPEN_DOME*120)+1);assert(player.flight==='land'&&player.dome&&gear.dome.visible&&player.prepared,'parachute')
 for(let n=0;n<4000&&!player.ground;n++)tick()
 assert(!player.crash&&player.prepared,'still ready after landing')
 const edge=platforms.find(p=>p.x===0&&p.z===-6)
 setup(0,edge.y,-7,edge);player.vz=-15;player.pace=1;keys.add('KeyW');tap('Space');tick()
 assert(player.vy>9.5&&player.vz< -15.4,'edge launch')
 keys.clear();keys.add('KeyA');tick(23)
 assert(player.vz< -15&&player.vx< -1&&player.vx> -4,'edge correction')
 for(const boost of [0,5]){
 pad();player.vz=-15;player.pace=1;effects.flowFlash=boost;keys.add('KeyW');tap('Space');tick(2)
 keys.clear();keys.add('KeyD');tick(30)
 assert(player.vz< -13&&player.vx>1&&player.vx<5,'steering')
 keys.clear();keys.add('KeyS');tick(22)
 assert(player.vz< -10,'braking')
 }
 // Test isolated pickups at a known height above the playground.
 function airPad(kind){
 pad();pos.y=50;player.apex=50;player.ground=null;abilities.stack=[kind];player.grace=0;hold()
 }
 function ring(x,y,z){
 collectible(pos.x+x,pos.y+1+y-1.13,pos.z+z)
 return rings.at(-1)
 }
 airPad('dash')
 showDashAim()
 assert(!guide.visible&&dashTrail.visible&&guide.position.equals(pos),'ghost starts inside the runner, unseen')
 tick(8);showDashAim()
 assert(guide.position.z<pos.z&&guide.position.z>pos.z-8,'ghost moves out')
 tick(37);showDashAim()
 assert(Math.abs(pos.distanceTo(guide.position)-15)<.001,'stage one range')
 const upper=ring(0,4,-3),lower=ring(0,-4,-6),last=ring(0,3.9,-9)
 const high=ring(0,4.1,-5),wide=ring(2.4,3,-5)
 const found=upper.area.found,initial=race.score
 collectRings()
 assert(upper.visible&&lower.visible&&last.visible,'no preview collection')
 release()
 while(powerState.dash)tick()
 assert(!upper.visible&&!lower.visible&&!last.visible&&high.visible&&wide.visible,'dash reach')
 assert(race.score===initial+3&&upper.area.found===found+3,'count once per ring and area')
 airPad('dash')
 platforms.push({x:35,y:60,z:18,w:8,d:2,kind:'wall'});collision.indexPlatforms()
 tick(50);showDashAim()
 const blocked=guide.position.clone()
 assert(Math.abs(blocked.z-19.231)<.001,'solid wall preview')
 release();while(powerState.dash)tick()
 assert(pos.equals(blocked),'solid wall arrival')
 platforms.pop();collision.indexPlatforms()
 // A short hold drops from the raised height, and can't be repeated in the air.
 build(0);resume()
 const grounded=()=>{pad();abilities.stack=['dash'];abilities.badges.reset()}
 mechanics.storage.needsPuzzle=false
 grounded();hold();tick(30);const lifted=pos.y;release()
 assert(!player.ground&&Math.abs(pos.y-lifted)<.001&&lifted>14.5&&abilities.armed==='dash','short hold leaves the player raised')
 tick(6);assert(pos.y<lifted&&player.vy<0,'then drops')
 hold();assert(!powerState.hover,'one hover before landing');release()
 tick(120);assert(player.ground,'landed');hold();assert(powerState.hover,'ready again');release()
 // Badge level I has one stage. Level II adds the second.
 grounded();hold();tick(150)
 assert(abilities.chargeStage===1&&Math.abs(abilities.reach-15)<.01,'level I dash');tap('Space')
 grounded();abilities.badges.set('dash',2);hold();tick(150)
 assert(abilities.chargeStage===2&&Math.abs(abilities.reach-27)<.01,'level II dash');tap('Space')
 // Level III carries two of the same power, and only of that one.
 grounded();assert(abilities.refuses('dash')&&!abilities.badges.set('dash',3)&&!abilities.refuses('dash'),'level III holds two')
 abilities.badges.reset()
 // A marked launch pad lends the second stage, as its landing needs it.
 grounded();abilities.items.push({kind:'dash',pad:player.ground,fullCharge:true,root:new T.Group(),x:0,y:0,z:0,cooldown:9});hold()
 assert(abilities.twoStage,'marked pad');tap('Space');assert(!abilities.twoStage,'only while charging')
 // Without its flag a pad lends nothing. Without a pad, the flag works beside the pickup.
 const marked=abilities.items.at(-1);marked.fullCharge=false;grounded();hold();assert(!abilities.twoStage,'no flag');tap('Space')
 for(const [away,lent] of [[3,true],[5,false]]){
 grounded();Object.assign(marked,{pad:null,fullCharge:true,x:pos.x+away,y:pos.y+1.55,z:pos.z});hold()
 assert(abilities.twoStage===lent,'lent from '+away+' m');tap('Space')}
 abilities.items.pop()
  // Level III jump: standing still at full charge, then moving, banks it.
 const master=stack=>{pad();player.pitch=.13;for(const kind of ['jump','dash','surf'])abilities.badges.set(kind,3);abilities.stack=stack}
 master(['jump','jump']);hold();tick(155);keys.add('KeyW');tick(2)
 assert(powerState.banked>4.9&&!powerState.hover&&player.ground,'banked by moving');release();keys.clear();tick(60);keys.add('KeyW');tick(20)
 assert(powerState.banked<4.4&&abilities.stack.length===2,'moving again does not refresh it')
 keys.clear();const from=pos.y;hold();release();assert(!powerState.banked&&player.vy>0&&abilities.stack.length===1,'banked launch')
 let peak=0;while(player.vy>0){tick();peak=pos.y-from}
 assert(Math.abs(peak-30)<.5,'banked height')
 master(['jump','dash']);hold();tick(155);keys.add('KeyW');tick(2);keys.clear();release();tick(610)
 assert(!powerState.banked&&abilities.stack.join()==='dash','an unused bank is lost')
 // A power taken while one is charging or banked waits its turn.
 master(['jump']);hold();tick(155);abilities.store('surf');assert(abilities.armed==='jump','charging keeps its place')
 keys.add('KeyW');tick(2);keys.clear();release();abilities.store('dash')
 assert(powerState.banked&&abilities.stack.join()==='jump,dash,surf','so does a banked jump');tick(610)
 assert(abilities.stack.join()==='dash,surf','and only the bank is lost')
 master(['jump']);keys.add('KeyW');hold();tick(170);assert(powerState.hover&&!powerState.banked,'holding a direction never banks');keys.clear();tap('Space')
 // The second jump charges in flight, with gravity still pulling.
 master(['jump','jump']);const start=pos.y;hold();tick(151);release();hold();tick(151)
 assert(powerState.airCharge&&!powerState.hover&&abilities.chargeStage===2&&player.vy<3,'aerial charge');release()
 peak=0;while(player.vy>0){tick();peak=pos.y-start}
 assert(peak>58&&peak<61,'aerial follow-up height')
 // It replaces a paraglider that was queued for the top.
 master(['jump','jump']);hold();tick(151);release();powerState.autoChute=true;hold();assert(powerState.airCharge&&!powerState.autoChute,'one plan at a time');release()
 master(['jump']);tap('Space');tick(8);hold();assert(!powerState.airCharge&&abilities.charge===null,'only during a Super Jump');release()
 // Level III dash aims up and down, to 45 degrees.
 for(const [pitch,rise] of [[.13,0],[-1.1,19.09],[1.1,-19.09]]){
 master(['dash']);player.ground=null;pos.y+=60;player.apex=pos.y;player.pitch=pitch;hold();tick(112);const at=pos.y;release()
 while(powerState.dash)tick();assert(Math.abs(pos.y-at-rise)<.05,'dash rise '+rise)
 }
 for(const kind of ['jump','dash','surf'])abilities.badges.set(kind,2)
 pad();player.ground=null;pos.y+=60;abilities.stack=['dash'];player.pitch=-1.1;hold();tick(112);const flat=pos.y;release();while(powerState.dash)tick()
 assert(Math.abs(pos.y-flat)<.05,'level II dashes flat');player.pitch=.13
 // A Flow Charge lightens a Super Jump like any other jump, until landing.
 abilities.badges.reset()
 const calm=()=>{powerState.flowTime=powerState.surfTime=0;powerState.floating=false}
 const gravityOf=()=>{const v=player.vy;tick();return (v-player.vy)*120}
 // Returns the rise and whether the landing was survived.
 function flowJump({before=0,during=0,after=0,surf=0,ticks=76,level=1}){
 abilities.badges.set('jump',level);pad();calm();abilities.stack=['jump'];powerState.flowTime=before;powerState.surfTime=surf
 hold();tick(ticks>>1);if(during)powerState.flowTime=during;tick(ticks-(ticks>>1));release();if(after)powerState.flowTime=after
 const base=pos.y;let top=0;for(let i=0;i<900&&!player.ground&&!player.crash;i++){tick();top=Math.max(top,pos.y-base)}
 const safe=!player.crash;player.crash=null;calm();return [Math.round(top*10)/10,safe]
 }
 for(const [name,options,top,safe] of [
 ['plain',{},15,true],
 ['charged in the window',{before:4},21.4,true],
 ['expires in flight',{before:.8},21.4,true],
 ['expires while charging',{before:.3},15,true],
 ['Flow pressed mid-charge',{during:4},21.4,true],
 ['Flow pressed after launch',{after:4},21.4,true],
 ['in a Super Run',{surf:20},15,true],
 ['full',{ticks:152,level:2},30,false],
 ['full in the window',{before:4,ticks:152,level:2},42.9,false],
 ]){
 const [rise,lived]=flowJump(options)
 assert(Math.abs(rise-top)<.4&&lived===safe,'Super Jump '+name+' '+[rise,lived])
 }
 // Pressing E on the way up works too, and the aura stays after the timer ends.
 pad();calm();abilities.stack=['jump'];hold();tick(76);release();tick(20);abilities.points=mechanics.flow.gaugeSize;charging.pressFlow()
 assert(powerState.flowTime>3.9&&Math.abs(gravityOf()-25.2)<.01,'light at once');powerState.flowTime=.05;tick(20)
 assert(!powerState.flowTime&&powerState.floating&&abilities.flowing&&Math.abs(gravityOf()-25.2)<.01,'light until landing')
 for(let i=0;i<900&&!player.ground;i++)tick();tick(2);assert(!player.crash&&!powerState.floating&&!abilities.flowing,'landing ends it');calm()
 // A banked jump goes by the Flow Charge it launches in.
 for(const [flow,top] of [[4,42.9],[1.6,30]]){
 master(['jump']);calm();powerState.flowTime=flow;hold();tick(152);keys.add('KeyW');tick();keys.clear();release();tick(60);assert(powerState.banked,'banked in the window')
 const base=pos.y;hold();let rise=0;while(player.vy>0){tick();rise=pos.y-base}release();assert(Math.abs(rise-top)<.4,'banked rise '+rise);recovery.spawn();calm()
 }
 // Light gravity allows a 25 m drop instead of 16 m.
 abilities.badges.reset()
 for(const [light,h,safe] of [['',15.8,true],['',16.2,false],['flowTime',24.8,true],['flowTime',25.2,false],['surfTime',24.8,true],['surfTime',25.2,false]]){
 pad();calm();player.ground=null;pos.y+=h;player.apex=pos.y;if(light)powerState[light]=20
 for(let i=0;i<600&&!player.ground&&!player.crash;i++)tick()
 assert(!player.crash===safe,'drop '+[light,h]);player.crash=null
 }
 // The runner stirs just before a fall gets too long, and flails once it has.
 // Returns the drop where it began, where it took over, and its strength at the limit.
 const flailFrom=({light,h=40,x=35,z=23,each=()=>{}})=>{
 setup(x,0,z);calm();player.flail=0;player.ground=null;player.grace=0;pos.y+=h;player.apex=pos.y;if(light)powerState[light]=20
 let from=null,full=null,atLimit=0;const limit=light?25:16;for(let i=0;i<900&&!player.ground&&!player.crash&&!player.swimming;i++){each();tick();const drop=player.apex-pos.y;if(player.flail&&from===null)from=drop;if(player.flail>.7&&full===null)full=drop;if(drop<limit)atLimit=player.flail}
 player.crash=null;return from===null?null:[from,full,atLimit]
 }
 for(const [light,limit] of [['',16],['flowTime',25],['surfTime',25]]){const [from,full,strength]=flailFrom({light});assert(from>limit-5&&from<limit-3&&full>limit&&full<limit+5&&strength>.1&&strength<.4,'flail '+[light,from,full,strength])}
 assert(flailFrom({h:10.5})===null,'safe falls stay calm')
 assert(flailFrom({x:60,z:106})===null,'deep water is a safe landing')
 assert(flailFrom({each:()=>{mechanics.falling.canCrash=false}})===null,'no fall damage, no flail');mechanics.falling.canCrash=true
 // Charging a second jump, or a dash, takes over from it.
 abilities.badges.set('jump',3);pad();calm();player.ground=null;pos.y+=60;player.apex=pos.y;powerState.boostJump=true;tick(150);assert(player.flail>.5,'falling fast')
 abilities.stack=['jump'];hold();tick(60);assert(powerState.airCharge&&player.flail<.1,'charging in the air calms it');release()
 pad();calm();player.ground=null;pos.y+=60;player.apex=pos.y;tick(150);abilities.stack=['dash'];hold();tick(5);assert(powerState.hover&&!player.flail,'a dash charge calms it');release()
 // A Super Run that runs out in the air keeps its gravity and longer drop until landing.
 for(const [h,safe] of [[24,true],[25.5,false]]){
 pad();calm();player.ground=null;player.grace=0;pos.y+=h;player.apex=pos.y;powerState.surfTime=.2;tick(40)
 assert(!powerState.surfTime&&powerState.coasting,'run ends in the air');const v=player.vy;tick(12);assert(Math.abs(v-player.vy-2.4)<.01,'same gravity')
 for(let i=0;i<600&&!player.ground&&!player.crash;i++)tick()
 assert(!player.crash===safe,'after a run, drop '+h);player.crash=null;recovery.spawn();assert(!powerState.coasting,'landing ends it')
 }
 pad();calm();powerState.surfTime=.05;tick(20);assert(!powerState.coasting,'only in the air')
 pad();calm();abilities.stack=['dash'];powerState.surfTime=.1;hold();tick(30);assert(powerState.hover?.from&&!powerState.surfTime&&!powerState.coasting,'a charge held on the ground is not the air');release();calm();recovery.spawn()
 // Each orb is one square, drawn in the shader.
 assert(abilities.items.every(i=>i.root.isMesh&&!i.root.children.length),'cheap orbs')
 abilities.badges.reset();abilities.stack.length=0
 recovery.spawn();calm()
 mechanics.storage.needsPuzzle=true
 // Full level traversal lives in course-test.mjs (including walls and water).
  return results
}
try{
 await page.addInitScript(()=>{window.requestAnimationFrame=()=>0})
 await page.goto(baseURL)
 console.log(await page.evaluate(()=>window.test()))
}finally{await browser.close()}
