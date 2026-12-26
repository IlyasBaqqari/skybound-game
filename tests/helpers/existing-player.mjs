// Playwright serialises these functions into isolated pages. A returning player
// skips onboarding but has no rewards unless the test requests them.
export function existingPlayer({puzzles,gear}={}){
 localStorage.setItem('skybound-save-version','1')
 const key='skybound-onboarding-v1'
 if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({phase:'ready',seen:7}))
 if(puzzles==='jumpDash'||puzzles==='all'){
  localStorage.setItem('skybound-highland-jigsaw-v1','255')
  localStorage.setItem('skybound-rift-jigsaw-v1','255')
 }
 if(gear&&!localStorage.getItem('skybound-equipment-v1'))localStorage.setItem('skybound-equipment-v1',JSON.stringify({owned:['glider','wingsuit'],selected:'glider'}))
 if(puzzles==='all')localStorage.setItem('skybound-solara-jigsaw-v1','4095')
}

export function campaignSave({levels,time,allLessons=false}){
 localStorage.setItem('skybound-save-version','1')
 localStorage.setItem('skybound-onboarding-v1',JSON.stringify({phase:'ready',seen:1}))
 for(let id=1;id<=levels;id++)localStorage.setItem('skybound-trails-'+id,time)
 if(allLessons){
  localStorage.setItem('skybound-master-storm',time)
  localStorage.setItem('skybound-lessons-1',JSON.stringify(Array.from({length:levels},(_,i)=>i+1)))
 }
}
