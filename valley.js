import {CatmullRomCurve3, Vector3, MathUtils} from 'three'
const {smoothstep,lerp}=MathUtils

// Roads meet at junctions on the edge of each settlement. The same samples
// clear trees, draw the paving and mark the map.
const routes=[
 [[-43,8],[-76,3],[-99,-38],[-136,-52],[-148,-98],[-161,-139],[-209,-148],[-236,-191],[-255,-211]],
 [[-99,-38],[-159,-30],[-197,4],[-174,48],[-176,104],[-166,137]],
 [[-166,137],[-131,182],[-75,173],[-47,213],[-25,249],[-14,268],[0,273],[66,263],[111,218],[168,214],[208,185]],
 [[38,8],[76,12],[111,-8],[134,-50]],
 [[134,-110],[133,-148],[191,-164],[208,-209],[246,-218]],
 [[194,-50],[230,-20],[244,22],[216,70],[233,111],[232,161],[208,185]],
 [[76,12],[49,42],[-6,67],[-13,104]],
 [[-13,104],[-56,99],[-97,119],[-132,111],[-166,137]],
 [[49,42],[78,61],[111,59],[132,81],[176,63],[216,70]],
 [[132,81],[134,102],[124,120],[156,146],[184,161]],
 [[-13,104],[-18,141],[5,179],[-25,249]],
 [[-166,137],[-190,137],[-240,137],[-263,137],[-291,93],[-282,13],[-304,-54],[-269,-105],[-209,-148]]
]
export const roads=routes.map(points=>{
 const curve=new CatmullRomCurve3(points.map(([x,z])=>new Vector3(x,0,z)))
 return curve.getSpacedPoints(Math.ceil(curve.getLength()/1.6))
})
const mask=new Uint8Array(801*801)
for(const road of roads)for(const p of road){
 const x=Math.round(p.x)+400,z=Math.round(p.z)+400
 for(let i=-6;i<=6;i++)for(let j=-6;j<=6;j++)if(i*i+j*j<=36)mask[x+i+(z+j)*801]=1
}
export function nearRoad(x,z){return mask[Math.round(x)+400+(Math.round(z)+400)*801]}
export function riverX(z){return -216+10*Math.sin((z-135)*.068)+3*Math.sin(z*.17)}
export const waterline=5
// Layer broad folds and small knolls, easing off around roads and POIs.
function noise(x,z){
 const a=Math.floor(x),b=Math.floor(z)
 const sample=(i,j)=>{
 const v=Math.sin(i*127.1+j*311.7)*43758.5453
 return (v-Math.floor(v))*2-1
 }
 const u=smoothstep(x-a,0,1),v=smoothstep(z-b,0,1)
 return lerp(lerp(sample(a,b),sample(a+1,b),u),lerp(sample(a,b+1),sample(a+1,b+1),u),v)
}
export function relief(x,z){
 const bend=9*noise(x/51,z/51)
 const u=x+.34*z+bend,v=z-.37*x
 const swell=8*noise(u/33,v/42)+3.3*noise(x/17,z/14)+1.15*noise(u/8,v/10)
 return swell+3.5*Math.sin(u*.072)*Math.cos(v*.044)
}
export const crossing=[
 [8,120,7.7,'bridge'],[17,120,8.4,'log'],[25,116,8.9,'isle'],
 [33,112,8.25,'stone'],[42,113,7,'log'],[50,117,7.8,'stone'],
 [57,122,9.1,'isle'],[64,128,9.4,'stone'],[73,129,8.4,'log'],
 [81,125,8.8,'stone'],[88,119,9.3,'isle'],[96,115,8.1,'stone'],
 [105,116,7.5,'log'],[114,120,7.8,'bridge']
]
export const yards=[
 ['Switchyard',-94,48,9,30],['Breakwater',62,120,7,29],
 ['Sunken Court',153,14,12,26],['Kite Bluff',66,198,13,25],
]
export function valleyFloor(x,z,y){
 for(const [,cx,cz,h,r] of yards){
 if(cx===62)continue
 y=lerp(h,y,smoothstep(Math.hypot(x-cx,z-cz),r,r+15))
 }
 if(Math.abs(x-62)<105&&Math.abs(z-120)<83){
 const r=Math.hypot((x-62)/52,(z-120)/39)+.075*Math.sin(x*.16+z*.07)+.046*Math.cos(z*.24)
 const shore=7+1.85*noise(x/12,z/13)+2.6*noise(x/20,z/29)
 y=lerp(lerp(-7,Math.max(6.6,shore),smoothstep(r,.45,1.02)),y,smoothstep(r,1.08,1.83))
 for(const [u,v,h,kind] of crossing)if(kind==='isle'){
 const d=Math.hypot((x-u)*.93,z-v)
 y=Math.max(y,h-.34-Math.max(0,d-2)*1.28)
 }
 const bank=Math.abs(x-62)
 if(x>116)y=lerp(y,7+Math.max(0,x-123)*.54,(1-smoothstep(Math.abs(z-120),20,38))*(1-smoothstep(x,152,178)))
 y=lerp(y,7,(1-smoothstep(Math.abs(z-120),4,12))*smoothstep(bank,47,57)*(1-smoothstep(bank,60,72)))
 if(r>1.09)y=Math.max(y,6.45-12*smoothstep(r,1.3,1.75))
 }
 if(Math.abs(z-135)<90){
 const r=Math.abs(x-riverX(z)),end=smoothstep(Math.abs(z-135),54,69)
 const bed=lerp(-4+13*smoothstep(r,2,12)+15*smoothstep(r,12,25)+noise(x/9,z/16)*3*smoothstep(r,8,14)*(1-smoothstep(r,19,25)),24,end)
 y=lerp(y,bed,(1-smoothstep(r,30,54))*(1-smoothstep(Math.abs(z-135),70,89)))
 }
 // Long, climbable southern shoulder with a sheer lake-facing scarp.
 if(x>22&&x<116&&z>151&&z<225){
 const u=x-66,v=z-179
 const ridge=Math.hypot(u*.86,v*.89)
 const spur=Math.hypot((u-13)*.83,v-13)
 const rim=38-1.04*Math.max(0,ridge-6)+1.6*Math.sin(u*.45)*Math.sin(v*.28)
 const shelf=25-.67*Math.max(0,spur-5)
 y=lerp(y,Math.max(y,rim,shelf),smoothstep(z+2*Math.sin(x*.29),156,173)*(1-smoothstep(z,209,222)))
 }
 return y
}
