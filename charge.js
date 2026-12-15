import * as T from 'three'
import {types} from './abilities.js'

// The halo sits behind the runner's opaque meshes. Depth testing also keeps
// the light and particles hidden behind nearby walls.
export function chargeEffect(runner){
 const root=new T.Group()
 root.position.y=1
 runner.add(root)
 const canvas=document.createElement('canvas')
 canvas.width=canvas.height=128
 const ctx=canvas.getContext('2d')
 const gradient=ctx.createRadialGradient(64,64,0,64,64,64)
 for(const [r,a] of [[0,1],[.32,.86],[.55,.48],[.8,.12],[1,0]])
 gradient.addColorStop(r,'rgba(255,255,255,'+a+')')
 ctx.fillStyle=gradient;ctx.fillRect(0,0,128,128)
 const texture=new T.CanvasTexture(canvas)
 const halo=new T.Sprite(new T.SpriteMaterial({map:texture,depthWrite:false,transparent:true,blending:T.NormalBlending}))
 halo.position.y=.17
 const core=new T.Sprite(halo.material.clone())
 core.material.blending=T.AdditiveBlending
 core.renderOrder=1
 root.add(halo,core)
 const sparks=new T.Group()
 root.add(sparks)
 const ink=new T.MeshBasicMaterial({transparent:true,depthWrite:false})
 const shard=new T.OctahedronGeometry(1)
 const particles=Array.from({length:26},()=>{
 const p=new T.Mesh(shard,ink);sparks.add(p);return p
 })
 const wave=new T.Mesh(new T.TorusGeometry(1,.022,5,64),ink)
 wave.rotation.x=Math.PI/2
 root.add(wave)
 let clock=0,remaining=0,burst=0
 root.visible=false
 function tint(kind){
 halo.material.color.set(types[kind].color)
 core.material.color.copy(halo.material.color)
 ink.color.copy(halo.material.color).lerp(new T.Color(0xffffff),.35)
 }
 return {
 reset(){remaining=0;root.visible=false},
 fire(kind,fraction){
 tint(kind);burst=fraction;remaining=.42
 },
 draw(dt,ability){
 clock+=dt
 remaining=Math.max(0,remaining-dt)
 const firing=remaining>0
 root.visible=firing||ability.charge!==null
 if(!root.visible)return
 if(!firing)tint(ability.armed)
 const t=1-remaining/.42,fade=firing?(1-t)**1.6:1
 const f=firing?burst:ability.fraction
 const radius=firing?.7+(1.6+f)*t:.58+.16*f
 const size=firing?3.6+3*t+f:2.2+1.22*f+.09*Math.sin(clock*8)
 halo.scale.set(size,size,1)
 halo.material.opacity=fade*(firing?.94:.24+.61*f)
 core.scale.set(size*.72,size*.81,1)
 core.material.opacity=fade*(firing?.88:.18+.45*f)
 ink.opacity=fade*(firing?1:.55+.45*f)
 wave.visible=firing
 wave.scale.setScalar(radius)
 wave.position.y=-.65+t*.55
 particles.forEach((p,i)=>{
 p.visible=firing||i<6+20*f
 const a=i*2.4+clock*(1.8+f)
 const y=(clock*.8+i*.237)%1
 p.position.set(radius*Math.cos(a),(y-.5)*(firing?2+3*t:2.1),radius*Math.sin(a))
 p.scale.set(.028,.08+.1*f,.028).multiplyScalar(firing?1:Math.sin(y*Math.PI))
 if(firing)p.quaternion.setFromUnitVectors(p.up,p.position.clone().normalize())
 else p.quaternion.identity()
 })
 }
 }
}

// Clone before flight gear and charge effects are attached. Keep geometry shared
// with the runner, but give the projection its own pose and materials.
export function dashGhost(body,limbs){
 const ghost=body.clone()
 ghost.visible=false
 const palette=new Map()
 ghost.traverse(part=>{
 if(!part.isMesh)return
 const {r,b}=part.material.color
 const tone=b>0.8?0xe4bcff:r>.5?0x9b39ff:0x5414ad
 if(!palette.has(tone)){
 const material=new T.MeshStandardMaterial({
 color:tone,emissive:tone,emissiveIntensity:.45,flatShading:true,
 transparent:true,opacity:.86
 })
 // Screen-space stippling keeps the holes aligned through overlapping parts.
 material.onBeforeCompile=shader=>{
 shader.fragmentShader=shader.fragmentShader.replace('#include <clipping_planes_fragment>',`
 #include <clipping_planes_fragment>
 if(mod(floor(gl_FragCoord.x),2.)+mod(floor(gl_FragCoord.y),2.)==0.) discard;
 `)
 }
 palette.set(tone,material)
 }
 part.material=palette.get(tone)
 })
 for(const {leg,arm,k} of limbs){
 ghost.children[body.children.indexOf(leg)].rotation.x=.5*k
 ghost.children[body.children.indexOf(arm)].rotation.set(-.5*k,0,k*.32)
 }
 return ghost
}
