# Skybound animation playbook

[The vision](#the-vision) · [The rules](#the-rules) · [How much is enough](#how-much-is-enough) · [Move by move](#move-by-move) · [Transitions](#transitions) · [Effects](#effects) · [Interface motion](#interface-motion) · [How it works in code](#how-it-works-in-code) · [Coding a move](#coding-a-move) · [Before handing over](#before-handing-over) · [Still open](#still-open)

How animation in Skybound should look and feel, taken from the owner's feedback during the graphics overhaul in December 2026. Quotes are his words. Read the rules, then the section for the move you're changing.

Numbers here are from the code on 27 December 2026. If they differ from the code, trust the code. A new instruction from the owner always beats this page.

## The vision

> "There should be squash and stretch (subtle but present) fluidity and continuity in the animation and it should feel alive and grounded in reality somewhat."

The runner is a small, solid robot who moves like a real athlete. Everyday movement is natural and easy on the eye. Powers are where it gets bold. Every move grows out of the one before it, and nothing gets in the way of playing.

## The rules

1. **Flow through poses. Never stop at them.** Limbs swing, overlap and settle at different times. An even back-and-forth swing was called "weirdly linear and robotic".
2. **Join every move at both ends.** Getting in and out matters as much as the move itself. More feedback was about bad transitions than about bad poses.
3. **Keep what repeats small, and save the big shapes for powers.** The run is on screen all the time, so its squash is tiny. A Super Jump is rare, so it can stretch a lot.
4. **Let the situation shape the move.** Jumps answer to speed and height first, with the Flow chain as "a factor". Running gains energy as it speeds up.
5. **Show where the force comes from.** Crouch before a launch, push off the ground, give on landing. Momentum carries into whatever comes next.
6. **Give every power its own silhouette, and its charge another.** "Charging should look distinct from being thrown forwards by the dash".
7. **Touch the world properly.** Feet plant, hands hold the real ledge, the body tilts to the slope. The player shouldn't look "as if they're mantling thin air".
8. **Keep the player readable.** Effects follow the body's angle and never cover it.
9. **Prefer natural to showy.** Spins, somersaults, windmilling arms and emotes were all rejected.
10. **Refine what works.** "It's good so far, so I wouldn't overhaul it massively". Change what was asked for and leave the rest alone.
11. **Keep it smooth and cheap.** Jitter or lost frames cancel out any amount of polish.

## How much is enough

The usual mistake was going too far, then needing to be pulled back. These are the changes that settled it.

| Move | Too much | Now |
| --- | --- | --- |
| Run squash per footfall | 3.6% at a jog, 4.5% at a sprint: "a little too much, it makes it weird to look at while playing" | 1.4% and 1.7% |
| Outfit idles, stretch | Up to 13%: "far too much squash and stretch" | Up to 1.4% |
| Outfit idles, timing | First after 2.6 s, then a 5.5 s gap: "far too quickly and too often" | First after 10 s, then a 15 s gap |
| Wall run contact | 20% on a slow spring over 0.24 s: "far too slow and looks really rough" | 5%, applied directly, over 0.13 s |
| Ledge climb | 0.12 s plus 0.09 s per metre: "so instant and quick and jittery" | 0.18 s plus 0.12 s per metre |

**Two lessons**

- Squash has to be quick as well as small. Slow squash looks like rubber.
- Bold is right for the instant a power is released. The Super Jump holds about 17% stretch until it nears the top. The dash starts at about 43% and drops to about 15% within half a second.

Start at the "Now" size for anything new that repeats. Go bigger only for a rare, powerful moment or when asked.

## Move by move

**Status:** *liked* means the owner said so. *Quiet* means it was changed after his last comment and he hasn't mentioned it since, so don't treat it as approved.

### On the ground

**Run** (liked: "Running also looks great so far while running")

- Long, bounding strides with a real knee drive. The foot snaps back, trails, folds and swings through.
- Arms pump from the shoulder and pass the hips, with elbows that drag behind. Keep them clear of the body without spreading them like a "macho man".
- More speed means longer strides, more lean and more air, not only faster legs.
- **Avoid:** arms glued to the sides, the torso "violently turning" side to side, short shuffling steps, and hips that bob in jerks.

**Idle** (quiet since the last rework)

- Breathing, blinking, glances and small shifts of weight.
- Each base outfit has its own habit, shared by outfits cut from it. "It should be a subtle idle animation, not an emote."
- Ease out over about a second. Moving or jumping drops it at once and restarts the full wait.
- **Avoid:** flapping, big gestures, and hands near a head that can turn.

**Ledges and climbs** (quiet)

- A low ledge is a big step with one hand down. A high one is caught with both hands, pulled to the chest, then stepped onto.
- Hands lock to the real edge, arrival speed carries in, and the run resumes from the planted foot.
- **Avoid:** "just rotating the player's model".

**Wall run** (quiet)

- Feet on the wall, body leaning out, one hand skimming the surface.
- The pose fades in quickly and out more slowly over what the runner was already doing.

### In the air

**Ordinary jumps** (quiet)

- Build from a light hop, to a long bound, to a wide soaring leap. A standing jump goes straight up.
- Land as the next step of the run, with the arms already swinging into it.
- **Avoid:** arms that "flail weirdly forward", and one pose for every height. No spins or somersaults: he'll "think about where sommersaults and spins belong later", so wait to be asked.

**Long falls** (quiet)

- Arms ride high and legs trail, building to windmilling arms and pedalling legs only when the drop is dangerously long. This is the one place for a flail.

**Edge jump** (quiet)

- "a launch type jump. Not too insane": both arms behind, then forward to land, with feet that look like a really good jump was made.

**Super Jump** (liked: "looks far better now")

- **Charge:** crouch in and sink lower as power builds. No raised hands.
- **Release:** "shot from a cannon". Arms tight, legs together, looking up, body stretched.
- **Top:** knees gather, arms drift out, and it returns to a normal fall.
- It must look the same from the ground, from the air and from a stored charge. Mid-air use once skipped the launch pose.

### Powers

**Super Dash** (quiet)

- **Charge:** braced low, leaning away from the target, hands drawn back to one hip. Electricity runs forward in a cone toward the aim.
- **Release:** snaps out long and flat behind one fist, with strong forward stretch, then gathers its legs to land.

**Super Run** (liked, then refined: "looks better since your last change")

- Legs run super quickly while the arms trail "like a cloth behind them in waves". The head hangs back from the speed.
- On a hill, run "as if the wall is the floor", with the aura and trails tilted to match.
- A jump is one huge, tight stride that leaves from the run and lands back in it.
- **How it got here:** he first asked for "more flaily", then found the result too much. Ribbons in a gale is the answer. Flailing isn't.

### Flight

**Wingsuit** (liked: "that looks great")

- **Stowed:** drapes like a cape from the back and arms.
- **Opening:** hands take the cape's edges, arms whip out, heels clip in, legs snap straight, and the cloth twangs tight.
- **Flying:** pulled taut with a small ripple. "Not fixed as in non moving but more taut".
- **Steering:** forward points down into a dart, back spreads wide and tips up, and banking leads with the shoulders. A dive rolls hard over, and a slow suit stays flatter and swings its nose round. Fun, "but still realistic and not too over the top".
- **Avoid:** Superman.

**Glider and parachute** (glider liked: "your glider looks better")

- Bursts from the backpack, fills with air and swings overhead. On closing it zips quickly back in.
- The wingsuit's parachute takes longer: both hands reach back and throw it, it trails out behind as a tube, catches a little air at the crown, then bursts open and hauls the runner upright.
- The wing tips first and the runner swings after it like a weight on a string. Hands stay on the handles.

### Water

**Swimming** (liked: "It's looking good so far")

- Tread water with circling legs and sculling hands. Moving is a front crawl with body roll.
- On entry, sink in proportion to the fall, push back up, then swim. Never "sit for a moment" on the surface.
- Bigger falls go deeper and splash bigger.
- Drips and wet footprints stay sparse, and the prints match the outfit's shoes. The first version was "a little excessive and weird".
- Water slows every change of pose. Going in, coming out and jumping out each need their own join.

### Crashes

**Ragdoll** (launches liked: "I liked that aspect")

- A straight drop crumples in place. A fast crash throws the body and carries it on.
- The body has weight, meets terrain and platforms, and doesn't fold through itself.
- It grips flat ground, rolls on slopes by how steep they are, and settles in dips.
- In water it splashes, floats and keeps swaying, so it never looks stuck.
- **Avoid:** sliding on solid ground.

### Clothing and loose parts

- Scarves, capes and cloth flow, and react to speed, falls and turns.
- Haloes and other floating parts drift, lag behind a jump or sprint, and swing back. "Really subtle here".
- Hard armour stays moulded to the body.
- All five fingers stay relaxed. Claws were rejected.

## Transitions

Check every way into and out of a move, including the awkward ones:

- Walk to sprint to stop, and jump to landing to run.
- Run to wall to jump, and run to climb to run.
- Fall to water to swim, and swim to jump to water again.
- Super Run to jump to Super Run, including on a slope.
- Any flight opening, closing, or being cut off halfway.
- A power used on the ground, in the air, and from storage.
- A crash or an idle interrupted by anything, and every respawn.

**What makes a good one**

- Start from the pose and speed the body has now, and let go of the difference over a few frames.
- Match the feet. A landing should start the stride on the foot that lands.
- Never swap a pose, height or lean in one frame.
- Clear the old state on respawn. A leftover slope tilt was reported as "jitters into a sloped position".

## Effects

> "Effects should feel volumetric even if they are simpler and cell shaded they should have some real gravitas"

- **Volume:** no flat drawings, and nothing that "just looks like a PNG of a fire". It has to hold up from every angle.
- **Meaning:** Flow is green electricity. The Super Run is a yellow aura, not fire, and turns orange when the hill burns extra power.
- **Direction:** energy goes where the force goes. A dash flows forward. A Super Run's boom is an upright ring that stays where it started and is over quickly.
- **Trails:** long yellow ghosts behind a Super Run. After a crash they finish and fade as if still running, instead of freezing.
- **Scale:** grow with what earned them. Flow sparks are a few at 1 to 2, more at 3, and fullest at 9: "visible but not overwhelming".
- **Aftermath:** a big hit leaves something behind, such as fire on the ground.
- **Water:** actual splashing, not "comical drops".
- **World:** clouds and scenery drift gently and never distract.
- **Edges:** no cut-off glows, visible squares, popping in, or effects over the player's body.

## Interface motion

- Appear, move and leave playfully, and get livelier only as the player earns it.
- Animate a change of size with one consistent amount. Don't jump.
- Stay up long enough to read, with the newest always in front.
- Pickups shrink almost instantly on contact (0.11 s).
- Keep effects inside their shape. The Flow bar's electricity went through several busy versions and was dropped for looking messy and lagging the game.
- Keep honouring the reduced motion setting where the interface already does.

## How it works in code

A move sets a target pose. A shared layer of springs then turns it into movement, so most fixes belong in one of these places.

| To change | Look in |
| --- | --- |
| Stride shape, bounce and run squash | [gait.js](../src/player/gait.js) |
| How any move is posed | [poses.js](../src/player/poses.js) |
| The fixed poses in jumps, climbs and big launches | [key-poses.js](../src/player/key-poses.js) |
| Being taken by a portal | [travel-pose.js](../src/player/travel-pose.js) |
| Outfit idles | [idles.js](../src/player/idles.js) |
| Springs, foot planting, landings, head, eyes and floating parts | [motion.js](../src/cosmetics/motion.js) |
| Which jump plays, wall runs and Super Run posing | [locomotion.js](../src/player/locomotion.js) |
| Climb path and timing | [landing.js](../src/player/landing.js) and [walls.js](../src/player/walls.js) |
| Wingsuit opening stages | [suit-opening.js](../src/player/suit-opening.js) |
| Swing and banking in flight | [hanging.js](../src/player/hanging.js) |
| Swimming, and crashes | [swimming.js](../src/player/swimming.js), [ragdoll.js](../src/player/ragdoll.js) and [recovery.js](../src/player/recovery.js) |
| Which movement mode the body is in | [view.js](../src/core/view.js) |
| Gameplay and shared timings | [mechanics.js](../src/core/mechanics.js) |

**Habits that worked**

- Build a one-off move as a short list of timed poses the body passes through without stopping.
- Use uneven strides. A plain sine wave for arms and legs is what looked robotic.
- Tune how joints answer in the `feel` table in `src/cosmetics/motion.js`. Each pair is how quickly a joint gets there, then how firmly it settles. A second number well under 1 swings past, and close to 1 lands without a wobble.
- Use `stretch` for one-off shapes. Use `give` for contacts that repeat, because the squash spring is too slow for them.
- Let the hips ride one smooth line and fold the legs to meet the ground. Hips that corrected for each foot caused the run's jitter.
- Drive the cloth and the body from the same timing, as the wingsuit opening does, so they always meet.
- Add new looks without changing speeds, heights or controls unless asked. If a smoother move needs more time, say so in the handover.

**Performance**

- Reuse objects and pools. Don't create things every frame.
- Get first-use costs out of the way behind the loading screen. The first Flow Charge froze the game for about a quarter of a second until its audio start-up moved there.
- Compare frame times before and after on the same view, with no other copy of the game running.

## Coding a move

### What happens each step

1. **Choose.** [locomotion.js](../src/player/locomotion.js) and the other movement files decide what the runner is doing, and call one function in [poses.js](../src/player/poses.js) such as `poses.stride` or `poses.jump`.
2. **Pose.** That function sets the target: `body.rotation`, `body.position`, and a call to `hold(kind, {...})` for everything else.
3. **Name the mode.** [view.js](../src/core/view.js) tells `avatar.articulate` which mode the runner is in.
4. **Move.** [motion.js](../src/cosmetics/motion.js) swings each joint to the target on springs, plants the feet, and adds landings, breathing, eyes and cloth.

**The mode and the pose's `kind` must match.** If they don't, `motion.js` ignores knees, elbows, soles, stretch and the rest without an error, and the move looks stiff.

Set targets only. Don't write to the knees, elbows, chest or head directly, because `motion.js` overwrites them each frame.

### Which way is which

The runner faces -Z. Angles are in radians, and lists go left then right. Jump poses are the exception: they go leading side then trailing side, and `mirror` sorts out which is which.

| Value | Positive means |
| --- | --- |
| `legs`, `arms`: `[swing, lift, turn]` | Forward, away from the body, turned inwards |
| `knees`, `elbows` | Folded more |
| `soles` | Toes up |
| `body.rotation.x`, `pitch`, `fold`, `gaze` | **Back or up.** Leaning forward and looking down are negative |
| `look`, `twist` | Turned left |
| `coil` | Chest turned right, with the eyes staying ahead |
| `stretch`, `give` | Taller, as a share of full height. 0.1 is 10% |
| `hips`, `sway` | Up, and to the right, in metres |

### Common jobs

**Change a pose that exists.** Find its numbers in the table above and change one or two at a time. Shoulders and hips move less than you'd expect before they look wrong: 0.1 is about 6 degrees.

**Add a one-off move.**

1. List its poses as `[when, ...]` from 0 to 1, with uneven gaps. Fast parts sit close together. Four or five are usually enough: take-off, reach, top, gather, landing.
2. Make the first one match how the body leaves the last move, and the last match how the next one starts. Jumps share `touch`, the pose that lands as a running step.
3. Play it with `flow(track, t)`, which passes through every pose without stopping. Use `blend` to mix two moves and `cover` to fade one over whatever is already there.
4. If it needs a new mode, add it in `view.js`, use the same name in `hold`, and give it a row in `feel`. Without a row it uses `other`.

**Add a jump.** Add its poses to `jumps` in `key-poses.js`, choose it in `takeOff` in `locomotion.js`, and play it in `jump` in `poses.js`.

**Add an outfit idle.** Add a habit to [idles.js](../src/player/idles.js) and give it to a base outfit in the `habits` map in [outfits.js](../src/cosmetics/outfits.js). Leave out anything that doesn't move. Easing in and out is already done.

**Add a hit or a landing.** Use `squash.kick` and `dip.kick` where `articulate` handles a change of mode. For anything that repeats every step, use `give`.

**Make a hand hold something.** Set `pose.grips` to a point in the world for each hand, as `climb` does. `hold` clears it, so set it afterwards.

### Rules for the code

- **Use the time you're given.** Pass `dt` in and drive everything from it. Don't count frames or read the clock, or the move will change speed on a faster screen and carry on through a pause.
- **Fade with `damp(value, goal, rate, dt)`.** A fixed share per frame depends on the frame rate.
- **Keep numbers where they belong.** Poses go in `key-poses.js`, `idles.js` or `travel-pose.js`, strides in `gait.js`, joint feel in `motion.js`, and anything that affects play in `mechanics.js`.
- **Keep looks out of play.** An animation change shouldn't alter speed, height or collision.
- **Reset on respawn.** If you keep a value between steps, clear it in `spawn` too.
- **Comment the reason, not the numbers.** "Reaches for the ground" helps the next person. "Sets the arm to 0.4" doesn't.

### Seeing it

Run `npm run dev:tools`. `F` gives a free camera, `V` changes view, `H` hides the HUD, and `skyboundDev.warp` goes anywhere. `skyboundDev.switches.set('timeScale', 0.25)` plays in slow motion. See [developer tools](DEVELOPMENT.md#developer-tools).

- **For the shape:** take 8 to 12 pictures through the move from the side and from behind, and look at them in a row.
- **For the flow:** watch it at full speed. Pictures hide jitter.
- **For jitter:** log the value each frame and look for a jump. It's usually the hips, the body's lean or the camera.
- **For a tidy-up that shouldn't change anything:** feed the old and new `createPoses` the same inputs and compare the results exactly.

## Before handing over

Watch it in the game at full speed, then frame by frame. A good still proves very little.

1. **Read:** is the move clear from behind, where the player usually sees it, and from the side?
2. **Flow:** are all its transitions smooth, including when it's interrupted?
3. **Size:** would it still look good the hundredth time? If unsure, make it smaller.
4. **Weight:** can you see the push, the carry and the landing?
5. **Contact:** do feet and hands meet real surfaces, on slopes too?
6. **Clipping:** do hands, head, cape and gear stay apart, on a bulky outfit as well as a slim one?
7. **Effects:** do they match the body's angle, and can you still see the player?
8. **Smoothness:** no jitter, popping or dropped frames?
9. **Scope:** is anything there that wasn't asked for? Take it out. A landing marker added this way got "I never ever asked for it".

Then hand over a playable build for the owner to try, and say plainly what you didn't watch. His play-test decides. Hold the test suites when he says to.

**When feedback comes back**

- Fix the thing named, at its cause. "Jittery" usually means a value jumps between frames. "Stiff" usually means even timing or no overlap.
- "Too much" means cut it by half or more. The run squash needed a cut of about 60%.
- If something got worse, go back to the last version he liked and take a smaller step.

## Still open

These were built on 27 December 2026. He called the branch "the graphics release" afterwards but hasn't commented on them one by one.

- **Portals:** squash and stretch in the build-up, the zip out and the zip back in. The player reacts to the portal before being pulled through.
- **Super Run respawn:** the leftover slope tilt described in [Transitions](#transitions) is cleared.
- **Wingsuit rings:** already in place on respawn.
- **Camera:** eases round walls. Fix jitter only: "Don't do a camera system overhaul".
