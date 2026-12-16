// Puzzle order is the saved bit order. Anchor each find to a landmark, not
// to the order or quantity of route collectibles. Heights follow the scenery.
export function discoveries(world,platforms,height,lightning){
 const finds=[]
 function surface(x,z){
 let y=height(x,z)
 for(const p of platforms){
 if(p.kind==='tree'||p.y<=y)continue
 if(p.radius?Math.hypot(x-p.x,z-p.z)<p.radius:Math.abs(x-p.x)<p.w/2&&Math.abs(z-p.z)<p.d/2)y=p.y
 }
 return y
 }
 function hide(hint,x,z,y=surface(x,z)){
 finds.push({hint,x,y,z})
 }
 function scan(...spots){
 for(const [x,z] of spots)lightning(x,surface(x,z),z)
 }
 if(world===0){
 hide('Look across the highest roof in Sunset Town.',187,-103)
 hide('Climb to the flag on the Pine Ridge treehouse.',-174,-95)
 hide('Walk the summit ridge of High Peak.',-42.5,-214)
 hide('Look behind the sails on the Windmill Hill roof.',211.5,158.5)
 hide('Follow the first Basecamp climb to its orange flag.',-13.8,-42)
 hide('Search the orchard barn roof above the fruit trees.',-5,243)
 hide('Check the terrace beside the Sky Beacon lamp.',260,-231)
 hide('Explore the broken gatehouse at Hollow Keep.',-271,-225)
 // Entry side of the wall lesson, fountain, trailhead, last mountain
 // station, orchard stacks, mill yard, signal bridge and castle approach.
 scan([19,-7.8],[164,-87],[-169,-83],[-72,-253],[-12,255],[187,171],[225,-237],[-262.5,-233.3])
 }else if(world===1){
 hide('Look behind the northern domes of Silk Bazaar.',-264,62)
 hide('Descend below the arches of Moonwell.',-137,90)
 hide('Follow the mine all the way to its flooded loading dock.',223,235)
 hide('Stand inside the Sunspire crown of gold crystals.',0,0)
 hide('Circle the telescope to the north side of Starwatch.',80,-252)
 hide('Search the recess behind the last arch of Sand Vault.',-82,-266)
 hide('Follow both jade channels to the garden altar.',285,-229)
 hide('Find the little sail between the two rows of ships at Sailport.',238,-76)
 // Collect before the descent or the last switchback so the scan
 // reveals the goal from a useful vantage point.
 scan([-225,92],[-143,110],[211,263],[-13,-27],[95,-266],[-94,-231],[243,-213],[198,-64])
 }else{
 hide('Look beyond the last pair of flags on the lip of Mt Brasa.',-206,-275)
 hide('Climb above the clock faces of Vila Sol.',-216.8,-152)
 hide('Search the bow of the ship outside Mosaic Port.',425,74)
 hide('Circle the lantern at Gale Point.',-351,351)
 hide('Cross the broken gangway to the wreck in Wreck Bay.',-397,99)
 hide('Slip behind the curtain at Mist Falls.',-105,-330)
 hide('Look for a wooden nest just below the tallest branches of Sky Garden.',12,-61)
 hide('Follow the orange braces to the hidden balcony over the lava in Ember Vault.',-264,-291)
 hide('Ride the north ramp at Outer Reef and stay centred as you rise.',-453,-166,29.5)
 hide('Search the striped awnings of Stilt Market.',123.4,105)
 hide('Jump beyond the northern battlements of West Fort.',-420,-316)
 hide('Follow the gold arrows behind the sundial at Sun Temple.',144,-235)
 // The two Brasa lines have independent scouts. The ocean scan is
 // on the final approach rather than on a distant island.
 scan([-222,-243],[-248,-142],[380,122],[-353,334],[-362,134],[-125,-305],
      [-28,-43],[-297,-295],[117.8,116],[-438,-290],[130.8,-211.5])
 lightning(-455,5,-92)
 }
 return finds
}
