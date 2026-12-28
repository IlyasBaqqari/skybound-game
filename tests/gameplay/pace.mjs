import assert from 'node:assert/strict'
import {createPace} from '../../src/core/pace.js'

// Plays refreshes through the pacer and gives the share that was drawn.
function play(pace,refresh,count,late=()=>false){
 let drawn=0
 for(let i=0;i<count;i++){play.now+=refresh*(late(i)?2:1);if(!pace.skip(play.now))drawn++}
 return drawn/count
}
play.now=1000
const often=i=>i%3===0

let pace=createPace()
assert.equal(play(pace,8.33,1200),1,'a steady 120 Hz stays at full rate')
assert.equal(play(pace,8.33,1200,i=>i%60===0),1,'a rare late frame changes nothing')
assert.equal(play(pace,8.33,240,often),1,'it takes a few seconds to decide')
assert.equal(play(pace,8.33,600),.5,'an uneven 120 Hz settles at half')
pace.reset()
assert.equal(play(pace,8.33,600),1,'a new world tries the full rate again')

pace=createPace()
assert.equal(play(pace,16.7,1200,often),1,'60 Hz is never halved')
play(pace,8.33,480,often)
play(pace,16.7,240)
assert.equal(play(pace,16.7,600),1,'moving to a 60 Hz display draws every refresh')
console.log('Pace passed: steady, uneven, retry and slower displays')
