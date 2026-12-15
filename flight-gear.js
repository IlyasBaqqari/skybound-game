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
 switch(area.name){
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
 const wings=[],borders=[],panels=[]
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
 function apply(area){
 const map=area?fabric(area):null
 if(map!==cloth.map){cloth.map=map;cloth.needsUpdate=true}
 for(const wing of wings)wing.material=area?cloth:paint.shell
 for(const stripe of borders)stripe.material=area?cable:paint.plate
 for(const {panel,original} of panels)panel.material=area?cloth:original
 }
 return {suit,canopy,apply}
}
