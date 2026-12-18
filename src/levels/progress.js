import {drawProgress} from '../ui/hud.js'

export function createProgress({session,route,race}){
const gateCount=()=>session.mode?(route.at(-1)?.order||0)/4:0
const checkpoints=()=>gateCount()/2-1
function update(){drawProgress(race.score,race.elapsed,race.passed,checkpoints())}
 return {gateCount,checkpoints,update}
}
