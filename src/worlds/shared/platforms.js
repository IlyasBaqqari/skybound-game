import * as T from 'three'

export function createPlatforms({
 region,collections,session,world,rings,platforms,geometry,blocks,wood,plank,stone,cream
}){
 const {coinGeometry,ringGeometry,gold,areas}=collections
 const {group,box,white,mesh,rand,navy,orange,mint}=geometry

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
 return {collectible,platform,flag}
}
