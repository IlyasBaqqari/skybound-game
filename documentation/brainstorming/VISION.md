---
model: "GPT-6.3 Astra"
effort: "High"
metadata_source: "User-supplied model and effort labels"
created_at: "2026-12-19T03:20:54Z"
updated_at: "2026-12-22T21:00:57Z"
status: vision
formerly: Plan 4
---

> The owner's long-term vision, formerly Plan 4. It is a collection of ideas, not permission to build. When the owner picks a piece, give it its own small [plan](../plans/README.md) and read only the sections it needs.
>
> **Built so far:** see [progress](PROGRESS.md).

# Skybound — Movement, progression and world design

## Summary

A new player sees a mountain and wonders how to climb it. An experienced player on a fresh save can find a faster line with the same basic moves. A returning player might use that mountain as a takeoff point, climb a previously inaccessible face or skate down the road. The final world asks them to cross open sky with no safe ground below.

Skybound is a parkour adventure. The player starts by running and jumping and ends by flying free. There is no combat, boss fight, hero, villain or dialogue. Let the places players reach and the things they learn to do there carry the experience. Leave the origins of the worlds and the Heavy Artefact unexplained.

Build that progression through **player skill, permanent discoveries and limited resources**. Flow rewards good movement. Equipment changes how the player travels. Badges teach the player to control powers found in the world. The order in which players collect those powers matters. Keep failure quick and often funny so they try again.

| Read about | Sections |
| --- | --- |
| First play and everyday movement | [Controls and physics](#controls-and-physics) · [Flow](#flow) |
| Power economy | [Pickups and storage](#pickups-and-storage) · [Badge proficiency](#badge-proficiency) |
| Unlocks | [Gear and flight](#gear-and-flight) · [Future equipment](#future-equipment) · [Levels and rewards](#levels-and-rewards) |
| Places | [Inhabitants](#inhabitants) · [Existing worlds](#existing-worlds) · [Future worlds](#future-worlds) · [Above the clouds](#above-the-clouds) |
| Delivery | [Proposed work](#proposed-work) · [Risks and open questions](#risks-and-open-questions) · [Acceptance checks](#acceptance-checks) · [Decisions](#decisions) |

## Scope and constraints

This is a design record for future work. The [game README](../../README.md) describes the playable build. Publishing this draft changes no gameplay and grants no implementation approval.

The rules below capture the agreed direction. **Tuning candidates** are starting values for playtests. **Future concepts** preserve ideas without committing to a release, exact layout or production schedule. Keep unresolved choices in [Risks and open questions](#risks-and-open-questions). Add dated changes and reviews here.

When a change makes older saves wrong, [reset them](#save-reset) instead of migrating them. Keep Playground progression separate from the inventory and checkpoint rules supplied by each level. Preserve offline play, touch parity, readable routes and quiet moments of discovery.

### Save reset

Plan 4 changes how the game is progressed, so everyone starts it from the beginning. The first time a Plan 4 build loads with an older save, it clears the old progress and opens as a new game. The project owner is currently the only player.

- **Cleared:** collectibles, puzzle pieces, powers and capacity, outfits and gear, level times and unlocks, practice and flight records, lessons and onboarding.
- **Once only:** store a save version after clearing. Later loads keep Plan 4 progress. If storage is unavailable, the game still starts normally.
- **Before anything reads the save:** `src/core/save.js` runs first, so old rewards cannot carry over.
- **Skybound keys only:** leave unrelated storage on the same origin untouched.
- **From then on:** a later update that breaks saves raises the version and resets them again. Decided 2026-12-25, while the owner is the only player.

The auto-run setting stays, since it is a control preference. Suggested, not yet decided: show a short notice that progress was reset.

## Controls and physics

Start with ordinary parkour, no equipment and access to Flow. Keep advanced techniques on familiar inputs.

| Input | Intended action |
| --- | --- |
| WASD or arrows | Move, approach and steer |
| Space | Jump, edge jump or kick away where appropriate |
| Shift | Use the newest stored power |
| Q | Operate the one selected piece of equipment |
| E | Activate Flow Charge |

Support the same decisions on touch, including directional input at dash release. Replace existing E wingsuit prompts and separate flight buttons when these controls ship. Check lessons, controller hints, auto-run and both touch orientations together.

| Movement | Current baseline | Target |
| --- | ---: | ---: |
| Ordinary gravity | 24 m/s² | 36 m/s² (1.5×) |
| Flow Charge gravity | — | 30 m/s² (1.25×) |
| Super Run gravity | 24 m/s² | 24 m/s² (1×) |
| Wall run duration | 1.3 s | 0.65 s |

Heavier jumps should reward approach speed, timing and edge takeoffs. Mix clean landings with purposeful ledge grabs that preserve rhythm. Check jump assistance, landing detection and grab reach together. Make dedicated wall-run sections require the wall, with time to kick away before dropping. Keep edge jumps and wall kicks available as contextual techniques outside lessons.

**Steep terrain.** Unstable slopes cannot grant a fresh grounded jump, allow indefinite sideways travel at constant elevation or support a stationary player. Slide downhill with limited sideways influence. Kicking away should commit the player to moving away and losing height before turning back. Preserve intentional wall-to-wall routes. When Super Run ends on a slope, apply ordinary traction immediately. First solve the exploits. More elaborate downhill momentum can wait.

## Flow

**Passive Flow** rewards consecutive successful movement with speed and a stronger takeoff. Keep normal gravity at 36 m/s². Raise the jump arc until a chain around ×3 reaches roughly the height of a jump under 1.25× gravity. Test whether vaults, ledge grabs and wall runs preserve a natural chain.

| Chain | Equivalent gravity for jump height only, as a tuning candidate |
| --- | ---: |
| ×0 | 1.50× |
| ×1 | 1.42× |
| ×2 | 1.33× |
| ×3 and above | 1.25× |

**Flow Charge** uses the existing green gauge from the start. Earn nine points through movement and green lightning bolts. A bolt grants four points and retains its puzzle-reveal function. Flow can no longer buy powers.

Press E with a full gauge anywhere, grounded or airborne. Apply reduced gravity immediately for four seconds. Passive jump bonuses stack with it, bringing a well-timed chained jump close to the old ordinary jump height. If the timer expires in the air, keep reduced gravity until landing. A jump begun just before expiry should finish predictably. No time extensions in the initial version. A later minor badge could revisit this.

## Pickups and storage

Playground supplies consumable powers through environmental pickups. Before earning a power's badge, contact triggers the immediate demonstration. Place it to teach an achievable route. After earning the badge, collect that power for manual use. The badge records permanent proficiency. The pickup supplies a single use.

| Puzzle | Pieces | Permanent badge |
| --- | --- | --- |
| Highland Park | 8 blue | Super Jump |
| Saffron Rift | 8 purple | Super Dash |
| Solara Isles | 12 yellow | Super Run |

The first solved puzzle opens one shared slot. Keep that limit for a substantial part of the game. A later milestone adds a second slot and a near-endgame milestone adds a third. The exact milestones remain open.

- Use last in, first out (LIFO). The HUD puts the newest item first and emphasises it. Shift always acts on that item. No selection or reordering.
- Full storage drops the oldest power to make room for a new one. Each power has a cap of one until its own Tier III badge permits two. The total cap stays three. Two Jumps and a Dash are possible at mastery. Three Jumps are never possible in Playground.
- Death preserves unused items in order. A power used during a failed attempt stays spent. Changing worlds or switching modes clears the queue. Equipment and badges persist.
- Levels can loan powers, capacity and proficiency independently, including duplicate chains. Restore the course inventory at its checkpoints. Keep these grants out of Playground saves.

For example, collecting Jump, Dash and Run commits the player to the reverse order. After spending Run and dying, the next respawn still offers Dash followed by Jump.

## Badge proficiency

Badges are always active. Tier I comes from the puzzle, Tier II becomes available from World 4 and Tier III near the endgame. A candidate format is a set of about six progressively harder courses per power for an advancement. Loan the technique during training and award permanent proficiency on completion. Further puzzles are unnecessary.

### Fixed charges

Jump and Dash have discrete stages. Release before the first threshold to cancel without spending. Between thresholds fire stage I. At the second threshold fire stage II. Make each transition unmistakable through the HUD, character effects and sound, including for players watching the landing.

| Power | Stage I | Stage II | Charge times I / II |
| --- | ---: | ---: | ---: |
| Super Jump | About 15 m | **30 m** | 0.625 / 1.25 s |
| Super Dash | About 13–15 m | About 26–27 m | 0.375 / 0.75 s |

The first Jump height and both Dash distances are tuning candidates. The 30 m Jump is the intended rise under revised gravity. Measure actual travel rather than trusting old launch constants. Dash speed stays constant across stages. Longer range means more time travelling.

### Super Jump

1. **Tier I** allows a grounded launch from stable footing. Remove airborne initiation and suspension during ordinary charging. A poorly planned descent can still cause fall damage.
2. **Tier II** adds the full 30 m launch.
3. **Tier III** permits two stored Jumps, a banked launch and an aerial follow-up. Fully charge on the ground, then start moving to bank it. First movement starts one five-second window. Stopping and moving again never refreshes it. Press Shift before expiry to launch, even after leaving the ground. Expiry loses the banked charge.

A second stored Jump can charge during a Super Jump trajectory. Gravity continues throughout. Start charging while rising to preserve height. The airborne charge cannot be banked. Measure the resulting combined rise at different timings and design advanced ledges around demonstrated reach.

### Super Dash

1. **Tier I** gives a short horizontal dash. Keep the aiming hover, including in mid-air.
2. **Tier II** adds a longer horizontal dash at the same speed.
3. **Tier III** permits two stored Dashes and vertical aiming. Test a limit of 45° above and below horizontal, with 50° as an alternative.

At completion, holding forwards carries enhanced momentum similar to chained movement, decaying to sprint speed. Neutral or backward input gives no residual dash momentum. Match this on touch. Distinguish where the dash ends from where momentum carries the player.

Teach a simple crossing, then a running jump into a dash, an airborne automatic pickup, an edge jump, a precision ledge grab and finally chained dashes. Use placement and sightlines to communicate when to leap first. Check both automatic and manually aimed distances.

### Super Run

Activation is instantaneous at full speed. Use 1× gravity. Proficiency adds techniques instead of prolonging a committed run.

1. **Tier I** covers ground and water. A half-pipe launch consumes the remaining run.
2. **Tier II** adds steep slope traversal with launch costs.
3. **Tier III** permits two stored Runs and a voluntary long, arcing jump away from a traversable slope.

Contact with any solid wall or barrier kills the player, including a glancing hit. No vertical-wall kick, speed exception or breakable wall. Keep traversable slopes, small passable obstacles and ramps visually distinct. Check collision boundaries at full speed. Use a brief yellow flash and flame burst, remove the character, then play the usual red death feedback and respawn promptly.

## Gear and flight

Add a Gear screen alongside Cosmetics. Show owned equipment and the selected item, active badges with current techniques and next requirements, and the storage queue. Consider evolving each badge from a simple puzzle emblem to a decorated, subtly animated version at mastery. Avoid adding a second equipment or badge loadout system.

Only one item can be selected. Require stationary footing on stable ground to change it. Active flight and skating block stored powers. A brief discovery card explains Q and announces new training levels. Give control back immediately.

| | Paraglider | Wingsuit and emergency parachute |
| --- | --- | --- |
| Discovery | Snowy summit in Highland Park | Sunspire summit in Saffron Rift |
| Entry | Deploy with Q in the air | Prepare with Q on the ground, then leave the edge |
| Flight | Controlled descent, forward travel and precise steering | Fast, committed flight with safe entry into suitable water |
| Landing | Controlled approach | Q opens a rounded dome for emergency descent |

The paraglider should deploy with its ordinary timing and animation after Super Jump. Let players choose their first destination from the summit. Avoid a compulsory tutorial or a ring trail steering that first flight.

The wingsuit cannot be prepared in free fall. Its emergency parachute goes straight down with neutral input, has very little horizontal control and descends slightly faster than the paraglider. Deploying high costs time. Deploying late risks impact. Once the dome opens, stay under it until landing. No release, wingsuit re-entry or mid-air gear swap. Preserve existing safe dives into water.

## Future equipment

These are concepts for later design. Each item should offer ordinary utility, a specialised application and a limitation that makes choosing another item worthwhile.

### Grappling hook and climbing picks

**Hook.** Attach to readable anchors, swing with existing momentum, release and chain swings. Explore changing rope length, climbing, lateral movement and abseiling. Test swinging beneath bridges, dashing into a latch and releasing into a dash. Keep the swing distinct from directly pulling the player to the target. A horizontal bar that converts Super Run speed into a full rotation is a possible one-off challenge.

**Picks.** Communicate grip through rough stone, ice or visible holds. Allow upward and lateral movement, lunges, transfers and deliberate detachment. Smooth glass and concrete deny purchase throughout the game. Challenge route selection and timing without a stamina meter. Explore moving-wall puzzles later. Leave rope descent to the hook.

### Maglev roller skates

Ordinary surfaces support fast skating, downhill speed gain, wider turns, limited jumps, braking and speed-dependent stopping distance. Test camera-relative acceleration and S or backward stick to brake. Preserve enough look freedom to read the next turn. Require a stationary stop to take them off. Disable all stored powers while skating.

Use rails, half-pipes, banked turns, transfers and launches on familiar terrain. Reserve magnetic adhesion for clearly compatible surfaces. Carry speed through wall transitions, ceilings, loops and cylinders. Each magnetic route has an entrance and an exit back to stable ground.

Keep the camera upright relative to the player as the world rotates around them. Check comfort and visibility during entry, inversion, detachment and landing. Test a minimum grip speed with a visible warning before detachment. Braking too much on the ceiling should send the player falling.

| Event | Intended response |
| --- | --- |
| Slow impact on ordinary ground | Stumble or stop |
| Slow impact on a magnetic surface | Lose adhesion and fall |
| Excessive impact speed | Comic flattening against the wall and respawn |
| Drop below adhesion speed | Detach and fall |
| Jump off a compatible surface | Carry momentum into the air |

A candidate course starts with a downhill run, curves onto the ceiling, demands braking for a narrow gap while retaining grip, then launches onto a grinding rail.

## Levels and rewards

Keep Levels directly accessible as sets open through progression. Playground discoveries open equipment training, badge techniques and later mastery courses. Levels feed proficiency and optional cosmetics back into Playground. Expand the course catalogue. A player should recognise new routes in familiar places after practising a technique.

Keep puzzle pieces exploration-based. Shelve mini portals and local collectible requirements for entering course sets. Later worlds could award an occasional piece through a challenge played in place. Avoid requiring full completion of unrelated areas.

Grade completed runs by time, from C for completion through B and A to S for exceptional mastery. **Completion alone earns the actual rewards.** Show personal best, improvement, grade and next target. Tune thresholds separately per course once routes and physics settle.

Hide undiscovered world names and revealing imagery. Keep locked outfit silhouettes, obscure their names and extend the treatment to gear. Show requirements and broad reward categories consistently in the wardrobe, progress screens and unlock previews. Open gear cosmetics on the paraglider and allow switching categories. Let harder rewards vary the equipment shape, with restrained ribbons, tassels, contrails or animated details.

Give major portal unlocks more screen time. Rename Playground's Restart Run action to **Return to Portal**. Reserve prominent cards and cinematics for meaningful discoveries.

## Inhabitants

Give settled places a quiet everyday life. Use small, simple figures with two eyes, minimal features and subtle variation in shape, colour or accessories between worlds. Keep movement casual and unhurried, without exaggerated bouncing or gestures.

| Place | Examples of everyday activity |
| --- | --- |
| Highland Park | Walk around town, sit by the water, sail or swim in the lake. |
| Saffron Rift | Cross a settlement or rest in the shade. |
| Solara Isles | Fish from a pier, sail between islands or sit by the waterfront. |

Their only response to a nearby player is a brief glance before resuming their activity. Even a spectacular jump earns no special reaction. No prompts, conversations, quests, cheers or rewards. Keep their paths clear of takeoffs, landing zones, swimming lines and other traversal routes. They never block the player or act as springboards.

Leave the entire cave world, including the ginkgo grove, the abandoned mall and city, and the final sky world uninhabited. Let players notice the absence for themselves.

## Existing worlds

Review where each route starts, what makes the destination worthwhile and how a fall leads back to play. Keep open areas and scenic pauses. Design intentional routes for the earliest equipment available and opportunities to revisit later with different gear.

**Water edges.** Decide which banks can be climbed. Give those a flat, shallow shelf leading out. Steep banks act as walls to a swimmer, so make them look like it. Every body of water needs at least one obvious way out. Keep steep shorelines smooth, because swimmers glide along them and catch in tight notches.

**Gradients.** Use sliding deliberately. Walkable ground, slides and drops should be easy to tell apart, with clear changes in gradient between them. The current limits are about 50° for sliding and 70° for falling. Smooth ground that steepens into a slide is fine where that is the intention. Avoid long stretches close to either limit. Make ledges meant for standing at least two metres wide.

### 1. Highland Park

Target roughly 40–60 minutes of natural first exploration, with more in larger worlds. Keep onboarding approachable. Observe time spent discovering routes separately from time lost to confusion.

- Build an equipment-free ascent through woodland, rocks, narrow paths, exposed ledges and snow. Make the paraglider the summit reward. Leave the valley view uninterrupted.
- Rework Red Canyon around a modest waterfall from the southern side, preserving the broad shape and outward water flow. Add a larger pool, rocks and varied jumps. Replace repetitive parkour.
- Give the town fountain the newer water treatment with flowing streams and splashes.
- Revisit the path from the lighthouse towards the mountain and other dead ends. Give weak landmarks a destination, connection, discovery or worthwhile view.

### 2. Saffron Rift

Preserve the desert, existing lower landmarks and tall mesas. Widen selected dips, improve canyon-floor destinations and connect them to the plateaus. Provide routes back up without advanced equipment, such as winding paths and technical parkour alternatives. Leave opportunities for later climbing or swinging. Recheck all major faces after sliding changes. Several canyon pools now have only steep banks, so a swimmer has to respawn to leave. Give each one a flat exit. They are near (-173, -308), (129, -308), (308, -173), (-280, -167), (-139, 82), (284, 147), (216, 221) and (159, 299). Reward the Sunspire climb with the wingsuit and a clear first flight opportunity.

### 3. Solara Isles

Teach Super Run through ocean routes and half-pipes. Keep ordinary ascents achievable through parkour. Fix any unintended dependence on Tier II slope running. Revisit water entries, pickup order, consumptive ramps and fatal barriers. Explore skating on the waterfront, rails and half-pipes later.

## Future worlds

Working concepts follow. The locations illustrate different progression objectives. Names, layouts and precise acquisition points remain open.

### 4. Vertical cave

Start at the bottom of a vast shaft with daylight hundreds of metres above. A central pool leaves dry terrain and paths around it. A handful of golden ginkgo leaves float only where the sunlight hits the water. Very occasionally a single leaf drifts down within the beam. Keep the rest of the cave free of leaves. Give the player a reason to look up without a marker, explanation or trail of collectibles.

Every underground layer stays dark, even just below the surface. Distinguish layers through geology, scale, water, colour and local illumination. Let a route leave the central shaft and later reveal the familiar column of sunlight from a new height. Reserve broad daylight and the discovery of the trees for the surface.

Build distinct chambers branching out from the shaft. Candidates include crystals, waterfalls, ruins, mining structures and natural rock faces. Reaching each successive layer activates a permanent shortcut from below using Highland-style stationary jump pads. Let players chain pads back up without repeating the climb. Keep the centre clear for the return dive.

At the surface, give the player a small, quiet grove of golden ginkgos, a natural shrine, open views and optional ring challenges for cosmetics. Activating the shrine opens the portal at the bottom regardless of collectible totals. The ascent is the mandatory challenge. If activation needs a cue, consider light travelling down the shaft. Keep the falling leaves sparse throughout. Let players follow it back to the water. Introduce Tier II mastery opportunities around this world.

### 5. Abandoned mall and city

Introduce an expansive enclosed mall with broken escalators, balconies, overgrown shops, skylights and maintenance passages. Keep the first cinematic and map inside. Overall collectible counts may hint at more. Hide the skyline and wider identity in previews.

After the mall objective, let the player walk through the doors into the old parking lot. Start a second cinematic from their viewpoint and pull back to reveal the city. Expand the map outdoors and restore the detailed floor plan when they re-enter.

Use one continuous city on a common ground level. Create vertical routes through decayed interiors, collapsed beams, cranes, bridges, rooftops and reclaimed vegetation. Route players between buildings through damage and architecture. Give the hook useful anchors while keeping smooth facades unsuitable for climbing picks.

Maintain constant rain, grey skies, wet surfaces and atmospheric fog. Reduce particle density, splashes, reflections and vegetation motion in optimised modes while retaining the impression of rainfall.

### 6. Maglev world

Treat this as the next major progression milestone. Build the world around skating skill, speed management, rails, half-pipes and magnetic transitions. Use readable starts and exits, curved surfaces, cylindrical rooms and the player-relative camera. Give players reasons to take the skates back to older roads, ravines and waterfronts. Theme, geography, acquisition and completion conditions remain open.

### Above the clouds

Place the last world beyond visibility from earlier worlds. A serene, seemingly infinite cloud sea stretches to the horizon below sparse floating terrain, suspended structures and waterfalls. During ordinary traversal, falling into the cloud sea is fatal. Even Super Run cannot cross it. Give players time to explore the peaceful world before the storm.

Alternate demanding combinations with stretches of aerial freedom. For example, build Flow, edge jump towards a pickup, launch above a structure, dash towards a ledge and deploy the selected gear where allowed. Check each sequence against FIFO, one-item selection and activation restrictions. Give frequent recovery points. The world number remains open.

#### The Heavy Artefact and the storm

1. **Discovery.** At the final checkpoint the player collects a stone orb. Crystal inlays, metallic elements or a faint aura could distinguish it before collection. Use only the name **Heavy Artefact** in the pickup notice. In a brief scene the blocky character lifts it, turns it in their hands and tilts their head. It sits completely inert. Give it no usable action, inventory bonus or explanation.
2. **Storm.** Collection triggers the change. A distant flash beneath the cloud sea breaks the stillness. Wind, rain and lightning build as the sky darkens and suspended structures break apart. Return control for the final parkour gauntlet.
3. **Gauntlet.** This is the peak of mandatory difficulty. Test timing, Flow, wall runs, advanced Jump and Dash chains, water running and prepared flight in a connected route. Allow retries from generous checkpoints up to the transformation. Keep one distant ray of sunlight visible through occasional gaps in the storm.
4. **The last jump.** The player reaches a crumbling platform. The light is impossibly far above. Let them jump, slow at the apex and begin to fall. The artefact finally lights up, dissolves into energy and is absorbed into the character. Wings unfold, arrest the fall and propel them upwards.

#### Playable ascent

**From the moment the wings appear, there is no failure state.** The player has already cleared the hardest challenge. Hide the ordinary inventory and movement HUD. The game controls forward travel and camera framing while the player steers within the flight path.

| Moment | Player control and response |
| --- | --- |
| First flight | WASD, arrows or the touch stick move vertically and horizontally. Introduce steering in open space between falling ruins. |
| Dodging | Space plus a direction performs a quick barrel roll that moves the player aside. Provide the same directional dodge on touch. Telegraph lightning and leave lanes between tornadoes and debris. An impact may cause a brief tumble with automatic recovery. |
| Apparent escape | The ray grows brighter and closer. A large tornado suddenly strikes from the side and knocks the character unconscious. Make this a clearly scripted interruption that happens even after perfect dodges. |
| Falling | The wings fold, the character goes limp and the light recedes. Let the storm sound fade. A faint pulse in the chest and a familiar Space or touch prompt invite input. |
| Recovery | Each press strengthens the pulse, spreading light from the chest into the wings. The character wakes, the fall slows and the wings open fully. Use pose, silhouette and light for the blocky figure. No countdown, lost progress or rapid-tapping requirement. |
| Final ascent | The last pulse launches the character towards the light. Follow the accelerating wingbeats through the storm until the screen fills with daylight. |

Above the storm, the blue deepens towards the edge of the atmosphere. Let the character slow down, take a breath and look back at the storm far below. Hold the quiet view. They turn towards the horizon and fly away until only a small silhouette remains. Show **SKYBOUND**, then the credits. No explanation, conversation or result screen interrupts that moment.

The wings belong to this sequence and never become selectable Playground gear. Possible postgame additions include a dedicated flight course set, a commemorative cosmetic and a finale replay from a peaceful sky world. Keep these optional ideas separate from the ending itself.

## Proposed work

The sequence below separates near-term dependencies from later concepts. Verify affected routes during each step. A later world review should deepen the design rather than postpone basic playability.

- [ ] 1. Establish one equipment slot, grounded switching and baseline flight state transitions.
- [ ] 1a. Add the one-time [save reset](#save-reset) in the first Plan 4 build that players receive, alongside step 1.
- [ ] 2. Retune gravity, wall running and sliding. Measure takeoffs, catches, falls, slope exits and respawns.
- [ ] 3. Separate passive Flow from the four-second charge. Update bindings, green bolts and HUD.
- [ ] 4. Introduce environmental supply, LIFO, badge ownership and separate level inventories.
- [ ] 5. Implement fixed charges, mastery techniques and Super Run collision rules. Rebuild affected routes and cues.
- [ ] 6. Connect the Gear screen, puzzle rewards, discoveries and training unlocks. Verify new and returning players.
- [ ] 7. Rework Highland Park and observe a complete first visit.
- [ ] 8. Audit Saffron Rift, canyon exits and the first wingsuit flight.
- [ ] 9. Validate Solara Isles at Tier I in both directions on ocean routes.
- [ ] 10. Review the campaign, expand training and mastery sets, preserve course IDs and calibrate optional grades.
- [ ] 11. Polish concealed rewards, cosmetic categories, animations, portal presentation and navigation.
- [ ] 12. Develop the cave, shrine, return dive and Tier II progression.
- [ ] 13. Explore new equipment and the mall-to-city reveal.
- [ ] 14. Prototype skates, local camera orientation and World 6. Revisit later proficiency and the sky finale once these mechanics have been tested.
- [ ] 15. Place ambient inhabitants in settled areas, preserving empty routes and uninhabited worlds. Prototype the transition from the storm gauntlet to guided flight, recovery and the final title.

## Risks and open questions

### Compatibility checks for the current branch

The [current course descriptions](../../README.md) and [trial definitions](../../src/levels/trials.js) expose specific conflicts. These are review targets, not completed playtests.

| Existing content | What to verify or revise |
| --- | --- |
| Second Wind and its final 36 m climb | Replace dependence on ordinary mid-air charging. Check whether a 30 m jump plus a legal catch is sufficient. |
| Double Jump trial rising 61 m | Two ideal 30 m rises already fall short of the top. Measure actual timing losses and grab reach. Adjust geometry and guide rings together. |
| Mixed Jump and Dash trials | Pickups appear in reverse firing order, since the newest fires first. Keep pickups, hints and checkpoint reloads in step. |
| Double Dash crossings spanning 48 m | Check approach, stage, exit input, remaining momentum, landing and checkpoint inventories. Reposition old 30 m dash cues. |
| Cloud Circuit, Tailwind and airborne flight restarts | Update E prompts, preflight preparation, checkpoint state and dome deployment. Preserve safe water finishes. |
| Crown Ascent, Night Express and Grandmaster | Check launches that previously opened the wingsuit at the apex. Teach preparation before leaving the ground or change the sequence. |
| Sunbreak and Outer Reef | Check replacement fuel between consumptive ramps, both route directions and the high puzzle piece. |
| Existing saves | No reconciliation needed. Old progress is cleared by the [save reset](#save-reset). |
| Older progress conversion in `src/levels/campaign.js` | Check that the reset runs first and that no earlier rewards or course access return. |

### Keep these choices open

| Area | Questions for the next review |
| --- | --- |
| Movement | Which slope angles, slide speeds, steering limits and kick recovery prevent exploits while preserving intentional climbs? How should jump assistance and Flow bonuses interact? |
| Flow Charge | What counts as landing in water, on a climb or during equipment transitions? How does it interact with active powers, skates, flight and course rules? Can points accrue during the effect? |
| Power tuning | What are the final first Jump height, Dash distances, angle, exit speed and charge feedback? Does expiry spend the banked pickup or only clear its charge? What exact window allows an aerial follow-up? |
| Supply | How fast do pickups return? How does an automatic pre-badge demonstration behave when other stored powers fill all slots? What are Run duration, refresh and ramp costs at each tier? |
| Progression | Which milestones award slots two and three? How many courses teach each advancement? When does Tier III open? Are minor movement badges worthwhile later? |
| Gear and interface | How should Gear, Cosmetics, queue and touch controls fit together? Where are later items found? Which surfaces and anchors qualify? What are the adhesion and impact limits? |
| Levels | Which courses need replacement, what cross-mode prerequisites preserve freedom, and how should times and grades be calibrated? |
| Worlds | Which landmarks need new routes? What are the cave layers, mall objective, city landmarks and World 6 theme? Which worlds precede the finale? |
| Finale | Where is the orb, how do retries resume during the storm and how long should each flight beat last? Tune dodge distance, camera comfort and pulse count. Test an accessible hold alternative. Decide how replay, peaceful exploration after credits and optional wing courses work. |
| Returning players | **Resolved, 2026-12-22:** Existing flight access, solved puzzles, extra capacity and course progress do not carry over. There is one automatic [save reset](#save-reset). |
| Technical work | Which development tools and isolated profiles will cover each progression stage? What camera, weather and battery settings preserve comfort, performance and offline play? |

## Acceptance checks

These are future implementation checks. For each stage, record measurements, affected courses, evidence and remaining gaps before marking it complete.

- [ ] Compare an isolated fresh profile, first gear, first badge, each existing world completed, Tier II, Tier III and endgame loadouts.
- [ ] Load a completed pre-Plan 4 save in an isolated profile. Verify it opens as a new game with no old rewards or course access. Earn progress, reload and confirm it stays. Check that a fresh profile and unrelated storage are unaffected.
- [ ] Measure ordinary and edge jump arcs at several chain counts. Test E on ground, mid-ascent and descent, a final takeoff just before expiry, then landing. Verify four-point bolts, nine-point activation and no power generation.
- [ ] Try repeated uphill jumps, sideways movement, wall kicks and a mid-slope Run timeout. Verify downhill recovery, alternate legitimate paths and respawns.
- [ ] Exercise LIFO at every capacity, duplicate caps, rejection when full, a spent power followed by death, unused inventory after respawn and both transition resets. Check course grants never leak.
- [ ] Test release immediately before and after each charge threshold. Check first movement, stopping, expiry and a second Jump under gravity. Compare neutral, forward and backward Dash releases on keyboard and touch.
- [ ] Verify fatal solid contact at glancing and direct angles, slope launches, ramps, water recovery and the brief death effect. Check collision boundaries at speed.
- [ ] Play the first ascent without gear, the first glide, grounded wingsuit preparation, irreversible dome descent and water entry. Check touch layouts in both orientations and desktop HUD, map and discovery spoilers.
- [ ] Replay affected routes and checkpoint restarts, including early and late chains. Complete each level at C and verify full rewards. Verify optional grades and personal bests independently.
- [ ] For later worlds test every shortcut, the shrine with incomplete collections, the mall reveal and map changes, magnetic loss of grip and cloud contact. Inspect reduced weather effects and camera comfort.
- [ ] Pass inhabitants on foot, in water and at speed. Verify only a glance, no collisions and no interruption to routes. Check the empty worlds, dark cave layers and sparse leaves confined to the beam and its reflection on the pool.
- [ ] Play the gauntlet through a checkpoint retry. Confirm the inert pickup, storm trigger, unreachable light and transformation. Test both flawless dodging and repeated impacts on keyboard and touch. Both reach the scripted tornado without death or reset.
- [ ] Pause between recovery presses. Verify increasingly strong pulses and no time pressure. Check the quiet atmospheric shot, flight into the distance, title and credits in order. Confirm wings never appear in the Playground equipment list.
- [ ] Follow [repository verification guidance](../../AGENTS.md) for game changes. Use `npm test` and the relevant suites from `npm run test:campaign`, `npm run test:chains`, `npm run test:isles`, `npm run test:refinements` and `npm run test:views`. Update player instructions when behaviours ship. Run `npm run build` and `npm run test:bundle` with Vite running.

## Decisions

Dates record when the design was entered into this plan. Append later changes here with the decision they supersede.

| UTC | Decided by | Decision | Reason and trade-offs |
| --- | --- | --- | --- |
| 2026-12-19 | Project owner | Use heavier movement and a four-second green Flow Charge available from the start. Remove Flow purchases and initial extensions. | Reward skilful chains without generating unlimited altitude or distance. |
| 2026-12-19 | Project owner | Puzzles grant permanent badges. Pickups supply FIFO consumables. No discard, bypass or manual reorder. | Planning matters even when it costs a pickup. |
| 2026-12-19 | Project owner | Use fixed charge stages, a 30 m full Jump, five-second nonrenewable bank and forward-only Dash carry. | Keep outcomes learnable and preserve timing decisions. |
| 2026-12-19 | Project owner | Solid walls always kill a Super Run. Drop breakable barriers, glancing exceptions and vertical-wall kicks. Leave drifting to skating. | One readable rule at speed. |
| 2026-12-19 | Project owner | Start without equipment. Select one item while stationary on stable ground. Commit to the wingsuit landing decision. | Preserve meaningful equipment choices and first discoveries. |
| 2026-12-19 | Project owner | Shelve mini portals, extra mandatory puzzles, timed reward gates and forced summit training. | Keep exploration voluntary and completion sufficient for rewards. |
| 2026-12-19 | Project owner | Use cave jump pads and shrine activation. Conceal the city until the exit and keep the finale invisible from earlier worlds. | Let each world reveal itself through travel. |
| 2026-12-19 | Project owner | Keep the adventure free of combat, bosses and exposition. Inhabitants only glance at the player. | Everyday activity gives settlements life while leaving traversal uninterrupted. |
| 2026-12-19 | Project owner | Keep the cave dark and the ginkgo leaves sparse, only in the sunbeam and the lit patch of water. | Preserve the question of what lies above until the grove reveals it. |
| 2026-12-19 | Project owner | Resolve the previously open ending with the Heavy Artefact, storm, wings and playable ascent. End failure at the transformation. | The gauntlet tests mastery. The flight lets the player experience the freedom they earned. |
| 2026-12-22 | Project owner | Reset saves from before Plan 4 once, on first load. Supersedes the requirements to migrate them or keep them usable, and "Avoid automatic resets". | A major update warrants a fresh start, and the owner is the only current player. Avoids building and testing a migration. Old progress is lost. |
| 2026-12-30 | Project owner | Stored powers fire newest first (LIFO). A power taken in a world returns after 30 seconds. Only the first puzzle and 450 slices grant slots. Supersedes FIFO consumables. | Stops one pickup filling every slot. |
| 2026-12-30 | Project owner | Before its badge, a power is held for four seconds at level I instead of firing at once. Charging pauses the countdown. The pickup returns about two seconds after it's used or lost. | Lets players aim and time a power they haven't earned. |
| 2026-12-30 | Project owner | A new power always takes the first slot and moves the others along. The oldest is dropped when there's no room. A borrowed power is lost at the next pickup instead of moving along. Supersedes "Full storage rejects collection". | The newest pickup is always the one in hand. |
| 2027-01-01 | Project owner | A pickup returns only after the power it gave is used or lost, in worlds and levels. The wait starts then. Supersedes returning 30 seconds after it's taken. | Stops players camping at one pickup to hoard powers. |

## Reviews

| UTC | Reviewer | Finding | Response or follow-up |
| --- | --- | --- | --- |

## Progress and handoff

Design captured for review, including the inhabitants and finale. See [progress](PROGRESS.md) for what has been built and where it differs. Keep the current build and future design clearly separated in player-facing documentation.
