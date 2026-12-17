import * as T from 'three'
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'

// Each place has its own half-panel illustration. Mirror it from the spine
// to the tips of both pieces of gear, and reuse it for the wardrobe swatch.
const prints=new Map()
export function fabric(area){
 if(prints.has(area.name))return prints.get(area.name)
 const canvas=document.createElement('canvas')
 canvas.width=512;canvas.height=192
 const ctx=canvas.getContext('2d')
 const ink='#101c3b',ice='#f3faff',color=area.color
 function fill(c,d){ctx.fillStyle=c;ctx.fill(new Path2D(d))}
 function line(c,width,d){
 ctx.strokeStyle=c;ctx.lineWidth=width;ctx.stroke(new Path2D(d))
 }
 function disc(c,x,y,r){
 ctx.fillStyle=c;ctx.beginPath();ctx.arc(x,y,r,0,2*Math.PI);ctx.fill()
 }
 ctx.fillStyle=color;ctx.fillRect(0,0,512,192)
 ctx.translate(256,0)
 for(const sign of [1,-1]){
 ctx.save();ctx.scale(sign,1)
 ctx.beginPath();ctx.rect(0,0,256,192);ctx.clip()
 if(area.set!==undefined){
 switch(area.design){
 case 0:
 fill(ink,'M0 0H256V34L135 136H45L0 174Z')
 for(let j=0;j<3;j++)line(j===1?ice:color,16,'M0 '+(50+j*33)+'L120 '+(84+j*33)+'L264 '+(-35+j*33))
 break
 case 1:
 fill(ink,'M0 0L84 64H256V150H78L0 192Z')
 for(let i=0;i<3;i++){
 const y=79+i*26
 line(i===1?ice:color,5,'M0 103L58 '+y+'H199L227 '+(y-27)+'H256')
 disc(color,146+i*19,y,8);disc(ink,146+i*19,y,4)
 }
 break
 case 2:
 fill(ink,'M0 0H256Q157 205 0 192Z')
 for(let i=0;i<6;i++){
 ctx.save();ctx.translate(38*i,25)
 fill(i%2?ice:color,'M-37 142Q-11 31 49 -15Q43 64 -37 142')
 ctx.restore()
 }
 break
 case 3:
 fill(ink,'M0 0H256L173 128L198 90L93 169L110 124L0 188Z')
 fill(color,'M11 37L250 7L142 70L156 48L46 109Z')
 fill(ice,'M46 54L165 32L77 82Z')
 break
 case 4:
 fill(ink,'M0 0H256V55Q180 33 119 114T0 136Z')
 for(let j=0;j<3;j++)line(j===0?ice:j===1?color:ink,10,'M0 '+(67+j*35)+'q50 44 117 -9T260 '+(32+j*32))
 disc(ice,181,119,14);disc(ink,224,144,7)
 break
 case 5:{
 const gold=area.variant===5?'#ffe182':'#ffcf70'
 fill('#160f33','M0 0H256V192H0Z')
 for(let j=0;j<6;j++){
 const a=j*27
 fill(j%2?gold:color,'M0 101L256 '+a+'L224 '+(a+15)+'Z')
 }
 line(ice,4,'M0 182L120 138L246 182')
 disc(ink,0,93,68);disc(gold,0,93,58);disc(ink,0,93,49)
 fill(color,'M0 27L17 79L57 94L14 107L0 161Z')
 for(const x of [96,168,228]){
 ctx.save();ctx.translate(x,37);ctx.rotate(.785)
 ctx.fillStyle=ice;ctx.fillRect(-7,-7,14,14);ctx.restore()
 }
 break
 }
 }
 }else switch(area.name){
 case 'Cala Verde':
 for(const x of [0,178]){
 disc(ice,x,103,84);disc('#fc7421',x,103,74)
 for(let j=0;j<10;j++)line('#fff388',5,'M'+x+' 103l'+72*Math.sin(j*.628)+' '+72*Math.cos(j*.628))
 }
 fill('#087f68','M66 38Q128 -25 153 6Q122 52 66 38')
 break
 case 'Mango Grove':
 fill('#063f48','M-10 -5H260V200H-10Z')
 for(let j=0;j<6;j++){
 ctx.save();ctx.translate(j*48,90);ctx.rotate(j%2?.57:-.57)
 fill(j%2?color:'#ffb222','M0 70Q-53 11 0 -104Q53 -4 0 70')
 line(ink,4,'M0 -40V85');ctx.restore()
 }
 break
 case 'Mosaic Port':
 for(let j=0;j<5;j++)for(let k=0;k<4;k++){
 const x=j*55,y=k*52
 fill([ink,'#ffbb23',ice,'#27c9eb'][(k+j)%4],'M'+x+' '+y+'h52v49Z')
 }
 break
 case 'Mt Brasa':
 fill(ink,'M0 47H35L172 157L256 118V192H0Z')
 fill('#ffb02a','M0 54L16 159L29 75L104 135L44 48Z')
 disc('#fff9a9',0,36,24)
 for(let j=0;j<6;j++)line('#fffcca',8,'M'+(80+j*28)+' 79l27 -54')
 break
 case 'Ember Vault':
 fill('#48143b','M0 0H256V192H0Z')
 for(let j=0;j<4;j++){
 const d='M'+(j*77-20)+' 201l31 -61 -13 -46 39 -32 -3 -78'
 line('#ff380c',28,d);line(color,8,d)
 }
 break
 case 'Vila Sol':
 for(let j=0;j<6;j++)for(let k=0;k<3;k++){
 const x=j*46,y=7+k*65+j%2*23
 fill([ice,'#f7691c','#7142af','#1a86ab','#ffd13f'][(j*3+k)%5],'M'+x+' '+y+'h45v64h-45Z')
 fill(ink,'M'+(12+x)+' '+(12+y)+'h19v27h-19Z')
 }
 break
 case 'West Fort':
 for(const x of [0,120,240]){
 fill('#422961','M'+x+' 192V38h23v26h29V38h23v26h22V38h23V192Z')
 fill('#fff7af','M'+(x+38)+' 195v-74a22 22 0 0 1 44 0v74')
 }
 break
 case 'Ash Coast':
 for(let j=0;j<6;j++)fill(j%2?ink:'#be4d42','M'+(j*54)+' 0l54 89 -62 104h-35l62 -104 -54 -89Z')
 break
 case 'Mist Falls':
 for(let j=0;j<6;j++){
 line(j%2?ice:'#0875ca',19,'M'+(j*46)+' -20q44 48 11 114t5 114')
 disc(ink,j*46,125+j%2*39,8)
 }
 break
 case 'Sky Garden':
 fill('#069f83','M0 0H256V192H0Z')
 for(const x of [0,128,256]){
 for(let j=0;j<7;j++)disc(j%2?color:'#ff76b5',x+39*Math.cos(j*.898),93+40*Math.sin(j*.898),23)
 disc('#ffbd00',x,93,21)
 }
 break
 case 'Sail Loft':
 for(const x of [0,130]){
 fill(ice,'M'+x+' 123l76 -103v103Z')
 fill('#ff7028','M'+(x+82)+' 22l35 102h-35Z')
 fill(ink,'M'+x+' 132h127l-20 22h-86Z')
 }
 line(ice,8,'M0 174q24 -20 48 0t48 0t48 0t48 0t48 0')
 break
 case 'Tide Pools':
 for(let j=0;j<6;j++){
 const x=j*49,y=63+j%2*69
 disc('#0d5596',x,y,47);disc('#56c4ff',x,y,35);disc(ice,x-12,y-11,12)
 }
 break
 case 'Gale Point':
 fill(ink,'M0 0H256V192H0Z')
 fill(color,'M0 43L256 10V135L0 80Z')
 fill('#fe6540','M0 46H32L52 195H0Z')
 fill(ice,'M0 72H36L40 112H0ZM0 139H44L50 175H0Z')
 break
 case 'Wreck Bay':
 fill(ink,'M0 0H256V192H0Z')
 for(const x of [0,156]){
 disc(ice,x,43,28);disc(ink,x,43,12)
 line(color,15,'M'+x+' 61v100m-57 -48q52 101 114 0M'+(x-41)+' 91h82')
 }
 break
 case 'Drum Cove':
 for(let j=0;j<5;j++){
 disc(ink,j*60,96,61);disc('#d63462',j*60,96,48);disc(color,j*60,96,32);disc(ice,j*60,96,13)
 }
 break
 case 'Sun Temple':
 disc('#ffec71',0,91,77)
 for(let j=0;j<5;j++)fill(ink,'M'+(30+j*46)+' 191v-'+(32+j*30)+'h47v192Z')
 line(ice,7,'M0 143L188 8M119 192L256 89')
 break
 case 'Pearl Banks':
 fill('#59216e','M0 0H256V192H0Z')
 for(let j=0;j<10;j++){
 const x=j*28,y=92+61*Math.sin(j*.76)
 disc(color,x,y,24);disc(ice,x-7,y-6,10)
 }
 break
 case 'Storm Wall':
 for(let j=0;j<4;j++)fill(j%2?ice:ink,'M'+(j*77)+' 0h59l-46 72h43l-107 120 39 -86h-38Z')
 break
 case 'Stilt Market':
 for(const x of [0,96,192]){
 line(ink,9,'M'+x+' 0v192')
 disc('#ff5259',x,92,46)
 fill('#ffce39','M'+x+' 43q-54 46 0 100q54 -54 0 -100')
 }
 break
 case 'Kelp Keys':
 for(let j=0;j<5;j++)line(j%2?'#17653c':'#064956',24,'M'+(j*63)+' 210q-66 -104 0 -131t-9 -98')
 break
 case 'Kite Reef':
 fill('#ff4e6d','M0 0L114 92 0 192ZM114 92L256 0V192Z')
 fill('#ffcd28','M114 92L184 44L256 92L184 144Z')
 line(ice,7,'M0 0L256 192M256 0L0 192')
 break
 case 'Sunbreak':
 fill(ink,'M0 0H256V192H0Z')
 disc(color,114,91,76)
 for(let j=0;j<3;j++)line(j===1?ice:'#0acacc',15,'M0 '+(107+j*33)+'q52 -39 116 0t154 -4')
 break
 case 'Sea lanes':
 fill('#0062a6','M0 0H256V192H0Z')
 for(let j=0;j<4;j++)line(j%2?ice:color,19,'M0 '+(j*49+20)+'q36 -27 72 0t72 0t72 0t72 0')
 break

 case 'Amber Gate':
 fill(ink,'M0 192V87L65 20V192H102V25H193V192H231V0H0Z')
 line('#ffdf79',14,'M0 60L84 8V192M137 188V80L165 55V192')
 break
 case 'Silk Bazaar':
 for(let i=0;i<6;i++){
 const x=i*48
 fill(i%2?'#8e2661':ice,'M'+x+' 0h48v80q-24 62-48 0Z')
 disc(ink,x,146,12)
 }
 fill(ink,'M0 185L42 154 90 185 138 154 186 185 234 154 270 185V200H0Z')
 break
 case 'Palm Reach':
 disc('#fff1a2',0,76,55)
 line(ink,12,'M90 192Q145 85 113 55')
 for(let j=-2;j<4;j++){
 ctx.save();ctx.translate(113,59);ctx.rotate(j*.9)
 fill(ink,'M0 0Q44 -53 90 8Q42 -8 0 0');ctx.restore()
 }
 line(ice,7,'M0 131h58M0 153h36')
 break
 case 'Sunspire':
 disc('#ffb52c',0,90,73)
 for(let j=0;j<7;j++){
 ctx.save();ctx.translate(0,90);ctx.rotate(j*.51-1.5)
 fill('#ee622e','M84 -6L164 0 84 6Z');ctx.restore()
 }
 fill(ink,'M0 192V77h21v19h30v27h31v26h37v20h58v23Z')
 line('#ffebad',8,'M0 108h20M0 138h49M0 172h83')
 break
 case 'Wind Dunes':
 for(let j=0;j<4;j++)fill(j%2?ink:'#ffd8b2','M0 '+(j*47)+'q57 54 115 0t150 0v61q-92 -54-150 0t-115 0Z')
 break
 case 'Split Crown':
 fill(ink,'M0 11L94 110 154 44 177 109 256 0V192H0Z')
 fill('#ffd278','M0 76L96 156 150 98 182 163 256 89V122L185 197 143 147 95 185 0 117Z')
 break
 case 'Jade Steps':
 for(let j=-1;j<4;j++)line(j%2?'#166054':ice,23,'M'+(j*85)+' 205v-62h43V91h43V39h43V-20')
 break
 case 'Starwatch':
 fill(ink,'M0 0H256L157 37 69 170 0 192Z')
 for(const [x,y,r] of [[0,73,49],[80,50,18],[150,98,34],[220,143,20]]){
 ctx.save();ctx.translate(x,y);ctx.scale(r,r)
 fill('#fff4b4','M0 -1L.2 -.2 1 0 .2 .2 0 1 -.2 .2 -1 0 -.2 -.2Z')
 ctx.restore()
 }
 break
 case 'Sand Vault':
 for(const x of [0,99,198]){
 fill('#4e324d','M'+x+' 0h75v22h-8v12h-9v124h9v12h8v24h-75v-24h8v-12h9V34H'+(x+8)+'V22h-8Z')
 line('#f5c45c',8,'M'+(x+38)+' 40v112')
 }
 break
 case 'Copper Mine':
 fill('#9e4439','M0 0H47L213 192H166Z')
 for(let j=0;j<5;j++)line(ink,13,'M'+(j*49-10)+' 0L'+(j*49-150)+' 195')
 line(ice,6,'M0 18L136 192M48 0L213 192')
 break
 case 'Blue Locks':
 for(const x of [0,156]){
 disc(ink,x,96,72);disc(color,x,96,55)
 for(let j=0;j<4;j++){
 ctx.save();ctx.translate(x,96);ctx.rotate(j*.785)
 line(ink,10,'M-80 0H80');ctx.restore()
 }
 disc(ice,x,96,14)
 }
 break
 case 'Prism Beds':
 for(const [x,y] of [[0,21],[74,79],[143,7],[211,61]]){
 fill('#442377','M'+x+' '+y+'l33 36v155h-66V'+(y+36)+'Z')
 fill(ice,'M'+x+' '+y+'l-33 36 33 94Z')
 }
 break
 case 'Sailport':
 disc('#ff8254',0,63,53)
 fill(ink,'M98 9L54 132H162ZM14 141H204L155 179H48Z')
 fill(ice,'M115 10L187 125H237Z')
 line('#337695',10,'M0 180q22 -16 44 0t44 0t44 0t44 0t44 0t44 0')
 break
 case 'Moonwell':
 fill('#33214a','M0 192V147Q184 240 256 13V192Z')
 disc('#fff6df',70,76,66);disc(color,99,56,57)
 fill(ice,'M119 45L127 75 155 85 127 94 119 124 110 94 85 85 110 75Z')
 break
 case 'Caravan trails':
 for(let n=0;n<3;n++){
 const x=54+n*87
 fill(ink,'M'+x+' 8l38 88-38 88-38-88Z')
 fill(n%2?color:ice,'M'+x+' 47l19 49-19 49-19-49Z')
 }
 break
 case 'Basecamp':
 for(const x of [0,80,160])line(x===80?ice:ink,37,'M'+x+' -10l66 106-66 106')
 break
 case 'Sunset Town':
 disc('#ffcd5d',0,69,63)
 for(let y=86;y<130;y+=14)line(color,5,'M0 '+y+'h70')
 fill('#652779','M0 192V137h39v-31h23v35h30V63h32v77h19v-32h25v-66h32v98h24v-39h32v91Z')
 fill(ink,'M0 192v-44h28v-21h23v33h64v-33h43v-37h29v69h23V76h32v81h14v35Z')
 break
 case 'Pine Ridge':
 fill('#087975','M0 122L90 28l70 74 65-44 40 30v114H0Z')
 for(const [x,y] of [[0,63],[55,88],[110,46],[172,71],[225,22]]){
 fill(ink,'M'+x+' '+y+'l31 55h-13l23 36h-17l22 35h-92l22-35h-17l23-36h-13Z')
 }
 line(ice,9,'M0 26L55 58 128 4')
 break
 case 'High Peak':
 fill('#5996fc','M0 192V78l65 34L173 21l88 96v75Z')
 fill('#283667','M0 192V12l113 116 54-33 92 71v26Z')
 fill(ice,'M0 12v71l23-14 22 26 8-29ZM173 21l-41 35 37-7 31 13Z')
 break
 case 'Windmill Hill':
 for(let i=0;i<4;i++){
 ctx.save();ctx.translate(98,95);ctx.rotate(i*Math.PI/2+.25)
 fill(i%2?ice:ink,'M0 0L15 -85 56 -104 27 -23Z');ctx.restore()
 }
 disc('#ffe37f',98,95,17)
 fill(ink,'M218 0H256V192H202L234 98Z')
 break
 case 'Red Canyon':
 fill('#ffb44d','M0 152L47 88l28 32 50-103 47 100 51-78 36 48v110H0Z')
 fill('#93234b','M0 192v-85l38 17 22-18 40 34 76-94 28 44 52-73v175Z')
 line(ink,31,'M0 167L123 186 215 98 259 133')
 break
 case 'Orchard Farm':
 for(const x of [10,120])for(const y of [0,96]){
 ctx.save();ctx.translate(x,y)
 fill('#166c56','M16 84Q-6 18 83 12Q95 79 16 84')
 line('#dbff90',7,'M14 91L62 40')
 ctx.restore()
 }
 break
 case 'Sky Beacon':
 for(const r of [50,104,160,218]){
 ctx.beginPath();ctx.arc(0,96,r,0,Math.PI*2)
 ctx.strokeStyle=r%4===0?ice:'#0f245c';ctx.lineWidth=19;ctx.stroke()
 }
 disc('#ffdd32',0,96,24)
 break
 case 'Hollow Keep':
 fill('#a24b49','M0 160V51h36v39h38V51h35v39h40V51h40v39h32V51h39v134Z')
 fill('#392945','M0 192V80h17v38h40V80h35v38h40V80h35v38h40V80h32v38h19v74Z')
 fill('#f9cb6b','M0 46l34 56-34 60Z')
 break
 case 'Switchyard':
 for(let i=-2;i<5;i++)line(i%2?ink:ice,24,'M'+i*70+' 205l110-220')
 break
 case 'Breakwater':
 for(let y=12;y<205;y+=55)line(y===67?ice:'#15409e',22,'M0 '+y+'q32 -40 64 0t64 0t64 0t64 0')
 break
 case 'Sunken Court':
 for(let i=0;i<6;i++)for(let j=0;j<4;j++){
 if((i+j)%2)continue
 ctx.fillStyle=i===2?ice:'#44265c';ctx.fillRect(i*48,j*48,48,48)
 }
 break
 case 'Kite Bluff':
 for(const x of [32,113,194]){
 fill(x===113?'#f44b69':'#19437b','M'+x+' 10l38 57-38 97-38-97Z')
 fill(ice,'M'+x+' 10l38 57h-38Z')
 }
 break
 case 'Mirror Lake':
 for(const y of [0,192]){
 ctx.save();ctx.translate(0,y);if(y)ctx.scale(1,-1)
 fill('#561544','M0 27L75 75 133 22 200 74 256 8V0H0Z')
 line('#ffc376',9,'M0 84H83L129 55 165 82H256')
 ctx.restore()
 }
 break
 case 'Trails':
 fill(ink,'M0 0h86L35 78h63L0 192Z')
 fill('#fff4b0','M0 0h56L0 85Z')
 line(ice,18,'M210 -15L143 91H212L135 208')
 break
 }
 ctx.restore()
 }
 const map=new T.CanvasTexture(canvas)
 map.colorSpace=T.SRGBColorSpace
 prints.set(area.name,map)
 return map
}

export function flightGear(body,runner,paint){
 const suit=new T.Group(),canopy=new T.Group()
 suit.position.y=1.07;body.add(suit);runner.add(canopy)
 suit.visible=canopy.visible=false
 const cloth=new T.MeshStandardMaterial({side:T.DoubleSide,roughness:.74})
 const cable=new T.MeshStandardMaterial({color:0x172942})
 const wings=[],borders=[],panels=[],cords=[]
 const add=(parent,geometry,material,x,y,z)=>{
 const mesh=new T.Mesh(geometry,material)
 mesh.position.set(x,y,z);parent.add(mesh);return mesh
 }
 paint.shell.side=T.DoubleSide
 for(const side of [-1,1]){
 const geo=new T.BufferGeometry()
 geo.setAttribute('position',new T.Float32BufferAttribute([0,.25,0,side*1.08,.16,0,side*.3,-.93,0,0,-.83,0],3))
 geo.setAttribute('uv',new T.Float32BufferAttribute([.5,1,.5+side*.5,1,.5+side*.14,0,.5,0],2))
 geo.setIndex([0,1,2,2,3,0]);geo.computeVertexNormals()
 wings.push(add(suit,geo,paint.shell,0,0,0))
 const stripe=add(suit,new T.BoxGeometry(.07,1.32,.035),paint.plate,side*.64,-.4,0)
 stripe.rotation.z=-side*.61;borders.push(stripe)
 for(const depth of [-1,1]){
 const start=new T.Vector3(side*.36,1.35,depth*.12),end=new T.Vector3(side*2.7,4.6,depth*.84)
 const cord=add(canopy,new T.BoxGeometry(.028,start.distanceTo(end),.028),cable,0,0,0)
 cords.push({cord,start,side,depth,length:start.distanceTo(end)})
 cord.position.lerpVectors(start,end,.5)
 cord.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize())
 }
 }
 for(let i=-6;i<=6;i++){
 const x=i*.48
 const geo=new RoundedBoxGeometry(.56,.52,2.35,1,.14)
 const {position,uv}=geo.attributes
 // Wrap the art around the rear lip so it's visible to the chase camera.
 for(let j=0;j<position.count;j++){
 const u=.5+(x+position.getX(j))/6.32
 const v=j>=geo.groups[4].start?uv.getY(j):.5-position.getZ(j)/2.35
 uv.setXY(j,u,v)
 }
 const original=Math.abs(i)===4?paint.plate:Math.abs(i)>4?paint.base:paint.shell
 const panel=add(canopy,geo,original,x,5.55-x*x*.115,0)
 panel.rotation.z=-x*.205
 panels.push({panel,original})
 }
 // Cut, camber and sweep belong to the equipped set across all worlds.
 function apply(area,look=0){
 const map=area?fabric(area):null
 if(map!==cloth.map){cloth.map=map;cloth.needsUpdate=true}
 const shape=area?(area.set!==undefined?3+area.design:area.coin?1:area.slice?2:0):look>=19?look-16:look>=10?2:look>=5?1:0
 const variant=area?.set===undefined?(area?.variant??0):0
 const [reach,tail,tip,sweep,bow,scallop]=[
 [1.08,.30,-.93,0,.115,0],[1.21,.39,-1.13,.52,.164,.03],[1.29,.55,-.97,-.36,.072,.17],
 [1.14,.32,-.86,.21,.097,.05],[1.28,.51,-1.04,.69,.125,.016],
 [1.22,.33,-1.22,-.46,.176,.094],[1.39,.42,-1.16,.81,.143,.14],
 [1.34,.62,-1.05,-.57,.105,.095],[1.53,.43,-1.29,1.09,.164,.246]
 ][shape]
 const width=reach+variant*.042,drop=tip-variant*.042
 wings.forEach((wing,i)=>{
 const side=i?1:-1,geo=wing.geometry,edge=borders[i]
 const v=geo.attributes.position
 v.setXYZ(1,side*width,.16,0);v.setXYZ(2,side*tail,drop,0)
 v.needsUpdate=true;geo.computeVertexNormals();geo.computeBoundingSphere()
 wing.material=area?cloth:paint.shell
 edge.material=area?cable:paint.plate
 if(shape){
 edge.position.set(side*(width+tail)/2,(.16+drop)/2,0)
 edge.rotation.z=-side*Math.atan2(width-tail,.16-drop)
 edge.scale.y=Math.hypot(width-tail,.16-drop)/1.32
 }else{edge.position.set(side*.64,-.4,0);edge.rotation.z=-side*.61;edge.scale.y=1}
 })
 const arch=bow+variant*.008
 for(const [j,{panel,original}] of panels.entries()){
 const i=j-6,x=i*.48,u=Math.abs(i)/6
 panel.material=area?cloth:original
 panel.position.set(x,5.55-x*x*arch,u*u*sweep)
 panel.rotation.z=shape?-Math.atan(2*x*arch):-x*.205
 panel.scale.z=1+(i%2?scallop:0)+u*(variant*.044-Math.abs(sweep)*.32)
 }
 for(const {cord,start,side,depth,length} of cords){
 const end=new T.Vector3(side*2.7,shape?5.44-7.29*arch:4.6,depth*.84+sweep*.87)
 cord.scale.y=start.distanceTo(end)/length
 cord.position.lerpVectors(start,end,.5)
 cord.quaternion.setFromUnitVectors(new T.Vector3(0,1,0),end.sub(start).normalize())
 }
 }
 return {suit,canopy,apply}
}
