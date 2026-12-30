import * as T from 'three'
export {T}
export {hasLesson,teach,newLesson} from '../../src/levels/lessons.js'
export {lakeLevel} from '../../src/worlds/solara-isles/wave-park.js'
export {names,levelKey,canEnter,finish,best,clearTimes,completed} from '../../src/levels/campaign.js'
export {lavaY} from '../../src/worlds/solara-isles/isles.js'
// The full check also loads this on the version it compares with, which may not have them all.
import * as limits from '../../src/player/flight-limits.js'
export const {OPEN_SUIT,OPEN_CHUTE,OPEN_DOME,parachuteCarry}=limits
export {toast,formatTime} from '../../src/ui/hud.js'
export {courses} from '../../src/worlds/highland-park/speedways.js'
export {roads as routes,nearRoad,waterline,riverX,bankDistance,lakeRadius} from '../../src/worlds/highland-park/valley.js'
export {RUN,WALK} from '../../src/player/speeds.js'
