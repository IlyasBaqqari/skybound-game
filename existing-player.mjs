// Independent gameplay tests start past onboarding, without granting course
// records, puzzles or collectibles. New saves are exercised by onboarding-test.
export function existingPlayer(){
 const key='skybound-onboarding-v1'
 if(!localStorage.getItem(key))localStorage.setItem(key,JSON.stringify({phase:'ready',seen:7}))
}
