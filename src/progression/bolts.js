import * as T from 'three'

export function createBolts({world,bolts}){
 const boltShape=new T.Shape()
 boltShape.moveTo(.3,.87);for(const [x,y] of [[-.52,-.06],[-.08,-.06],[-.3,-.87],[.54,.15],[.12,.15]])boltShape.lineTo(x,y)
 boltShape.closePath()
 const boltGeo=new T.ExtrudeGeometry(boltShape,{depth:.09,bevelThickness:.035,bevelSize:.035,bevelSegments:1})
 const boltMat=new T.MeshBasicMaterial({color:0x9dff45})

 function lightning(x,y,z){
  const o=new T.Mesh(boltGeo,boltMat);o.position.set(x,y+1.15,z);world.add(o)
  bolts.push({o,y:y+1.15,cooldown:0})
 }
 return {lightning}
}
