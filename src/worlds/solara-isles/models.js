import * as T from 'three'
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js'
const {cos,sin,PI}=Math

// One solid wedge per collectible. All locations share the vertex positions
// and normals. Only the colour buffer changes between fruit varieties.
export function sliceGeometry(){
 const parts=[],tones=[]
 function slab(shape,depth,bevel,shade,cream){
 const part=new T.ExtrudeGeometry(shape,{depth,bevelThickness:bevel,bevelSize:bevel,bevelSegments:1,curveSegments:8})
 part.translate(0,0,-depth/2)
 parts.push(part)
 tones.push([part.attributes.position.count,shade,cream])
 }
 function half(r,offset){
 const shape=new T.Shape()
 shape.absarc(0,offset,r,PI,2*PI,false);shape.closePath()
 return shape
 }
 slab(half(.728,0),.27,.044,.55,0)
 slab(half(.679,-.018),.342,.013,1,.89)
 for(let i=0;i<6;i++){
 const mid=PI+(i+.5)*PI/6
 const point=(radius,offset)=>[radius*cos(mid+offset),radius*sin(mid+offset)-.047]
 const shape=new T.Shape()
 shape.moveTo(...point(.077,0))
 shape.lineTo(...point(.54,-.179))
 shape.lineTo(...point(.576,-.14))
 shape.lineTo(...point(.59,0))
 shape.lineTo(...point(.576,.14))
 shape.lineTo(...point(.54,.179))
 shape.closePath()
 slab(shape,.38,.019,i%2?1:.82,0)
 // Tiny faceted juice glints on both faces.
 const glint=new T.Shape()
 glint.moveTo(...point(.34,-.08))
 glint.lineTo(...point(.46,-.095))
 glint.lineTo(...point(.49,-.045))
 glint.lineTo(...point(.404,-.02))
 glint.closePath()
 slab(glint,.424,.002,1,.56)
 }
 const body=mergeGeometries(parts).translate(0,.33,0).rotateZ(-.29)
 const pith=new T.Color(0xfff2bc)
 return tint=>{
 const fruit=new T.BufferGeometry()
 for(const name of ['position','normal'])fruit.setAttribute(name,body.getAttribute(name))
 const colors=new Float32Array(body.attributes.position.count*3)
 let index=0
 for(const [count,shade,cream] of tones){
 const c=new T.Color(tint).multiplyScalar(shade).lerp(pith,cream)
 for(let i=0;i<count;i++)c.toArray(colors,3*index++)
 }
 return fruit.setAttribute('color',new T.BufferAttribute(colors,3))
 }
}
export function plantIsles(t,g,kit,palm){
 const {box,rock,mesh}=kit
 if(t<2)return palm(t,g,kit)
 if(t<6){
 box(g,0x844534,0,.33,0,.083,.68,.081)
 for(let i=0;i<5;i++){
 const a=i*2.4
 rock(g,t===3?0xe9466f:t===4?0x72b92d:t===5?0x147950:0x339858,.22*sin(a),.69+.11*(i%3),.22*cos(a),.33,.235,.31)
 if(t===4)rock(g,0xff8f12,.29*sin(a),.56,.29*cos(a),.055,.065,.055)
 }
 return
 }
 if(t===8){rock(g,0x665366,0,.22,0,.64,.46,.57);return}
 for(let i=0;i<6;i++){
 const a=i*2.4
 const leaf=mesh(g,new T.ConeGeometry(.13,.86,5),i%2?0x209660:0x95c838,0,.28,0)
 leaf.rotation.order='YXZ';leaf.rotation.y=a;leaf.rotation.z=.89
 if(t!==6)rock(g,t===7?0xff4769:0xffb613,.21*cos(a),.58,.21*sin(a),.14,.17,.14)
 }
}
