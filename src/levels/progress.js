import {drawProgress} from '../ui/hud.js'

export function createProgress({session,route,race}){
 const airSchool=()=>session.mode===11||session.mode===27||session.mode===28
 const gateCount=()=>session.mode?(route.at(-1)?.order||0)/4:0
 const checkpoints=()=>gateCount()/2-1

 function update(){drawProgress(race.score,race.elapsed,race.passed,checkpoints())}
 return {airSchool,gateCount,checkpoints,update}
}
