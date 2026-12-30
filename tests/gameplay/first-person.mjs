// The first person view: its switch, a still camera while the runner fidgets, steps that show,
// the view turning with kicks and slides, portal trips, going under with a dive, and following the face in a
// crash.
import { existingPlayer } from '../helpers/existing-player.mjs'
import { baseURL, injectMain, launchBrowser } from '../helpers/browser.mjs'
import { undersideOf } from '../../src/core/open-decks.js'
import assert from 'node:assert/strict'
const { abs } = Math
const browser = await launchBrowser()
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.addInitScript(existingPlayer, { puzzles: 'all', gear: true })
  // Only Highland Park has been visited.
  await page.addInitScript(() =>
    localStorage.setItem('skybound-onboarding-v1', JSON.stringify({ phase: 'ready', seen: 1 })),
  )
  await page.addInitScript(() => {
    const next = requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (f) => (f.name === 'frame' ? 1 : next(f))
  })
  await injectMain(
    page,
    'window.qa=(' + harness.toString() + ')(' + -undersideOf({ kind: 'bridge', y: 0 }) + ')',
  )
  await page.goto(baseURL)
  const run = (m, ...a) => page.evaluate(([m, a]) => window.qa[m](...a), [m, a])
  assert.equal((await run('go', 30)).on, false, 'third person to begin with')
  const outside = await run('go', 1)
  assert(abs(await run('kick')) < 1e-6, 'a wall kick leaves the outside view alone')
  assert.equal(await run('fades', 'boost'), '0s', 'a wall hit flashes at once')
  assert.equal(await run('flip'), 'true')
  const inside = await run('go', 30)
  assert(inside.on && inside.away < 0.6 && outside.away > 4, 'the view moves to the eyes')
  // Long enough for an idle habit to start and finish.
  const idle = await run('idle', 1500)
  assert(idle.head > 0.01, 'the runner still fidgets')
  assert(idle.eye < 1e-3 && idle.turn < 1e-6, 'and the view does not: ' + JSON.stringify(idle))
  assert((await run('look', 0.7, 0.4)) < 1e-6, 'the player can look round meanwhile')
  const [walk, superRun] = [await run('stride', 9), await run('stride', 22, true)]
  assert(
    walk.bob > 0.015 && superRun.bob > 0.02,
    'steps show: ' + JSON.stringify({ walk, superRun }),
  )
  assert(superRun.steps > walk.steps * 1.5, 'quicker in a Super Run')
  // The view swings round to a kick or a slide, unless the player looks the other way.
  assert(abs(await run('kick')) > 2.9, 'a wall kick turns the view round')
  assert(abs(await run('kick', -0.1)) < 1.2, 'unless they turn against it')
  const slides = await run('slides')
  assert(slides.length > 4, 'enough slides: ' + slides.length)
  for (const { off, ahead } of slides) {
    assert(off < 0.35, 'a slide faces downhill: ' + JSON.stringify(slides))
    assert(ahead > 0.4, 'past the collar: ' + JSON.stringify(slides))
  }
  // A turn that's under way stops at a respawn.
  const respawns = await run('respawns')
  assert(respawns.length > 4, 'enough respawns: ' + respawns.length)
  for (const { turning, after } of respawns)
    assert(turning > 0.01 && after < 1e-6, 'a respawn settles: ' + JSON.stringify(respawns))
  // Wading in only leaves droplets. Water runs down the view after a jump in, then stops.
  const wade = await run('swim', -0.9, 0)
  assert(wade.most === 0 && wade.drops === 1, 'droplets alone when wading: ' + JSON.stringify(wade))
  assert(wade.lowest > 0, 'the view stays up when wading: ' + wade.lowest)
  const dive = await run('swim', 1, -9)
  assert(dive.lowest < -0.15 && dive.height > 0.1, 'under with a dive: ' + JSON.stringify(dive))
  assert(
    dive.most > 0.9 && dive.wet === 0 && dive.drops === 1,
    'running water after a dive: ' + JSON.stringify(dive),
  )
  // A Super Run throws spray at the view over water and none over land.
  const spray = await run('spray')
  assert(spray.sea > 0.9 && spray.land === 0, 'spray over water: ' + JSON.stringify(spray))
  // Each power tints the view for as long as it carries the runner.
  const tints = await run('tints')
  for (const [move, { during, after }] of Object.entries(tints))
    assert(
      during > 0.15 && during < 0.25 && after < 0.003,
      move + ' tint: ' + JSON.stringify(tints[move]),
    )
  const crash = await run('crash')
  assert(crash.off < 0.05, 'the view faces where the face does: ' + crash.off)
  // Face down on anything solid, the whole front of the picture stays outside it.
  const landings = await run('landings')
  assert(landings.length > 6, 'enough crashes: ' + landings.length)
  for (const { spot, gap, away } of landings)
    assert(
      gap > 0 && away < 0.6,
      'clear of the surface and with the head: ' + JSON.stringify({ spot, gap, away }),
    )
  // Lava closes over the view, in place of the glow used from outside, and goes on respawning.
  assert.deepEqual(await run('lava'), { early: false, covered: true, glow: '0', after: false })
  // A portal squeezes the view to nothing and springs it open again, and never moves the eyes.
  for (const button of ['stay', 'travel']) {
    const trip = await run('portal', button)
    const said = button + ': ' + JSON.stringify(trip)
    assert(trip.on && trip.dark === 1 && !trip.left, 'black behind the world menu, ' + said)
    assert.equal(trip.toured, button === 'travel', 'a first visit has its tour, ' + said)
    for (const { frames, eyes, tall, hidden } of [trip.out, trip.back]) {
      assert(frames > 15 && frames < 40, 'quick, ' + said)
      assert(eyes < 0.02, 'the eyes stay put, ' + said)
      assert(tall < 0.01 && hidden > 10, 'down to a line, with nothing left over it, ' + said)
    }
  }
  assert.equal(await run('flip'), 'false')
  assert.equal((await run('go', 2)).on, false)
  assert.equal(await run('headSize'), 1, 'the head is back')
  assert.deepEqual(errors, [])
  console.log('First person passed')
} finally {
  await browser.close()
}
function harness(thick) {
  let clock = previous
  const { max, min, floor, hypot, abs } = Math,
    turn = new T.Quaternion(),
    spot = new T.Vector3()
  const step = () => frame((clock += 1000 / 60))
  const range = (list) => max(...list) - Math.min(...list)
  return {
    go(n) {
      for (let i = 0; i < n; i++) step()
      return {
        on: firstPerson.on,
        away: hypot(camera.position.x - pos.x, camera.position.z - pos.z),
      }
    },
    flip() {
      $('firstPerson').click()
      return $('firstPerson').getAttribute('aria-pressed')
    },
    fades: (id) => getComputedStyle($(id)).transitionDuration,
    headSize: () => avatar.head.scale.x,
    idle(n) {
      const seen = []
      for (let i = 0; i < n; i++) {
        step()
        seen.push([
          ...camera.position.toArray(),
          camera.rotation.x,
          camera.rotation.y,
          avatar.head.getWorldPosition(spot).y,
          avatar.head.rotation.y,
        ])
      }
      const spread = (i) => range(seen.map((v) => v[i]))
      return {
        eye: max(spread(0), spread(1), spread(2)),
        turn: max(spread(3), spread(4)),
        head: max(spread(5), spread(6)),
      }
    },
    look(yaw, pitch) {
      player.yaw = yaw
      player.pitch = pitch
      step()
      return abs(camera.rotation.y - yaw)
    },
    // Height over a flat deck, with the runner held at a speed.
    stride(speed, racing) {
      const heights = [],
        from = player.phase
      player.pitch = 0.13
      for (let i = 0; i < 70; i++) {
        if (racing) powerState.surfTime = 3
        const x = pos.x,
          y = pos.y,
          z = pos.z
        dispatchEvent(new KeyboardEvent('keydown', { code: 'KeyW' }))
        player.vx = -Math.sin(player.yaw) * speed
        player.vz = -Math.cos(player.yaw) * speed
        step()
        if (i > 40) heights.push(camera.position.y - pos.y)
        pos.set(x, y, z)
      }
      dispatchEvent(new KeyboardEvent('keyup', { code: 'KeyW' }))
      powerState.surfTime = 0
      const steps = player.phase - from
      for (let i = 0; i < 60; i++) step()
      return { bob: range(heights), steps }
    },
    // Straight into a tall wall and off it. Returns how far the view turned, less any looking
    // the player did against it.
    kick(own = 0) {
      const wall = platforms.find(
        (p) => p.kind === 'house' && p.y - height(p.x + p.w / 2 + 1, p.z) > 7,
      )
      const press = (code, on) =>
        dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code }))
      spawn()
      step()
      const x = wall.x + wall.w / 2 + 0.45
      pos.set(x, min(wall.y - 3, height(x, wall.z) + 4), wall.z)
      player.apex = player.camY = pos.y
      player.ground = null
      player.vx = player.vy = player.vz = player.grace = 0
      const from = (player.yaw = Math.PI / 2 - 0.01)
      press('KeyW', true)
      for (let i = 0; i < 4; i++) step()
      press('Space', true)
      for (let i = 0; i < 30; i++) {
        step()
        if (i > 2 && i < 14) player.yaw -= own
      }
      press('Space', false)
      press('KeyW', false)
      const turned = player.yaw - from
      if (!player.kicked) throw Error('no kick')
      spawn()
      for (let i = 0; i < 30; i++) step()
      return turned
    },
    // From Highland Park, through the portal and out again, or on to a world for the first time.
    portal(button) {
      region.selectedWorld = 0
      build(0)
      for (const r of rings) {
        if (race.score >= 200) break
        takeRing(r)
      }
      for (let i = 0; i < 9000 && (i < 150 || portal.cinematic); i++) step()
      const pad = navigation.portalPad
      pos.set(pad.x + 12, pad.y + 20, pad.z)
      step()
      pos.set(pad.x, pad.y, pad.z)
      player.vx = player.vy = player.vz = 0
      player.apex = player.camY = pos.y
      player.ground = pad
      for (let i = 0; i < 400 && !portal.busy; i++) step()
      const lens = scene.children.find((m) => m.material?.uniforms?.dark)
      const trip = () => {
        const seen = { frames: 0, eyes: [], tall: [], hidden: 0 }
        while (portal.trip && portal.trip[0] !== 'menu' && seen.frames < 200) {
          seen.frames++
          seen.eyes.push(camera.position.y - pos.y)
          if (lens.visible) seen.tall.push(lens.material.uniforms.tall.value)
          seen.hidden += document.body.classList.contains('zipped')
          step()
        }
        return { ...seen, eyes: range(seen.eyes), tall: min(...seen.tall) }
      }
      const out = trip()
      const dark = lens.visible && lens.material.uniforms.dark.value
      $(button).click()
      const toured = tour.active
      for (let i = 0; i < 3000 && tour.active; i++) step()
      const back = trip()
      return { out, dark, back, toured, left: lens.visible, on: firstPerson.on }
    },
    // Drops the runner onto steep hills facing up them.
    hills(count, visit) {
      for (let i = 1, found = 0; i < 40000 && found < count; i++) {
        const x = (((i * 0.754877) % 1) * 2 - 1) * 300,
          z = (((i * 0.569841) % 1) * 2 - 1) * 300
        const slope = (r) => [
          (height(x + r, z) - height(x - r, z)) / 2 / r,
          (height(x, z + r) - height(x, z - r)) / 2 / r,
        ]
        if (water.wet(x, z)) continue
        if (![0.3, 1, 2, 4].every((r) => abs(hypot(...slope(r)) - 1.8) < 0.4)) continue
        if (platforms.some((p) => hypot(p.x - x, p.z - z) < p.w / 2 + p.d / 2 + 6)) continue
        spawn()
        step()
        pos.set(x, height(x, z) + 0.05, z)
        player.apex = player.camY = pos.y
        player.vx = player.vy = player.vz = 0
        player.yaw = Math.atan2(-slope(1)[0], -slope(1)[1])
        found += visit()
      }
      spawn()
      for (let i = 0; i < 30; i++) step()
    },
    // Returns how far off downhill the view ends up.
    slides() {
      const result = []
      this.hills(8, () => {
        let held = 0,
          off = 0
        for (let k = 0; k < 150 && held < 60; k++) {
          step()
          held = player.sliding ? held + 1 : 0
          const { x, z } = player.fall
          off = Math.acos(min(1, -x * Math.sin(player.yaw) - z * Math.cos(player.yaw)))
        }
        const neck = avatar.head.getWorldPosition(new T.Vector3()).sub(camera.position)
        const ahead = neck.x * Math.sin(player.yaw) + neck.z * Math.cos(player.yaw)
        if (held === 60) result.push({ off, ahead })
        return held === 60
      })
      return result
    },
    // Respawned a moment into a slide. Returns how fast the view was turning and how far it
    // turned afterwards.
    respawns() {
      const result = []
      this.hills(6, () => {
        for (let k = 0; k < 60 && !player.sliding; k++) step()
        if (!player.sliding) return false
        for (let k = 0; k < 6; k++) step()
        const was = player.yaw
        step()
        const turning = abs(player.yaw - was)
        spawn()
        const from = player.yaw
        for (let k = 0; k < 40; k++) step()
        result.push({ turning, after: abs(player.yaw - from) })
        return true
      })
      return result
    },
    // Into Mirror Lake from a height above the surface, then a few seconds of treading water.
    swim(above, vy) {
      const from = pos.clone()
      let lens
      scene.traverse((m) => {
        if (m.material?.uniforms?.drops) lens = m.material.uniforms
      })
      pos.set(-250, 0, 15)
      pos.y = water.waterAt(pos.x, pos.z) + above
      player.vx = player.vz = 0
      player.vy = vy
      player.apex = pos.y
      player.ground = null
      let most = 0,
        lowest = Infinity,
        height = 0
      for (let i = 0; i < 400; i++) {
        step()
        most = max(most, lens.wet.value)
        height = camera.position.y - water.waterAt(camera.position.x, camera.position.z)
        lowest = min(lowest, height)
      }
      if (!player.swimming) throw Error('not swimming')
      const result = { most, lowest, height, wet: lens.wet.value, drops: lens.drops.value }
      pos.copy(from)
      player.vx = player.vy = player.vz = 0
      player.apex = pos.y
      for (let i = 0; i < 240; i++) step()
      if (lens.drops.value) throw Error('the droplets did not dry')
      return result
    },
    spray() {
      const from = pos.clone()
      let lens
      scene.traverse((m) => {
        if (m.material?.uniforms?.rush) lens = m.material.uniforms
      })
      const most = (x, z) => {
        pos.set(x, max(height(x, z), water.wet(x, z) ? water.waterAt(x, z) : -Infinity) + 0.1, z)
        player.apex = player.camY = pos.y
        player.vx = player.vy = player.vz = 0
        startSurf(12)
        let most = 0
        for (let i = 0; i < 40; i++) {
          step()
          most = max(most, lens.drops.value)
        }
        powerState.surfTime = 0
        return most
      }
      const result = { land: most(60, 60), sea: most(-250, 15) }
      pos.copy(from)
      player.vx = player.vy = player.vz = 0
      player.apex = pos.y
      for (let i = 0; i < 240; i++) step()
      return result
    },
    tints() {
      let wash
      scene.traverse((m) => {
        if (m.material?.uniforms?.washTint) wash = m.material.uniforms.wash
      })
      const settle = () => {
        for (let i = 0; i < 90; i++) step()
        return wash.value
      }
      const result = {}
      const from = pos.clone()
      for (const kind of ['jump', 'dash']) {
        spawn()
        settle()
        abilities.stack.length = 0
        abilities.store(kind)
        dispatchEvent(new KeyboardEvent('keydown', { code: 'ShiftLeft' }))
        for (let i = 0; i < 40; i++) step()
        if (wash.value > 0.003) throw Error('tinted while charging ' + kind)
        dispatchEvent(new KeyboardEvent('keyup', { code: 'ShiftLeft' }))
        let during = 0,
          falling = 0,
          top = 0
        for (let i = 0; i < 400; i++) {
          step()
          during = max(during, wash.value)
          // A jump's is held for the whole climb, then fades from the top.
          if (kind === 'jump' && powerState.boostJump && player.vy > 0 && player.vy < 3)
            top = wash.value
          if (kind === 'jump' && powerState.boostJump && player.vy < -20)
            falling = max(falling, wash.value)
        }
        if (kind === 'jump' && top < 0.18) throw Error('faded before the top: ' + top)
        if (falling > 0.02) throw Error('still tinted on the way down: ' + falling)
        result[kind] = { during, after: settle() }
      }
      spawn()
      settle()
      // Open meadow, with nothing to run into.
      pos.set(60, height(60, 60) + 0.1, 60)
      player.apex = player.camY = pos.y
      player.yaw = 2.6
      settle()
      const press = (code, on) =>
        dispatchEvent(new KeyboardEvent(on ? 'keydown' : 'keyup', { code }))
      abilities.stack.length = 0
      abilities.store('surf')
      press('ShiftLeft', true)
      for (let i = 0; i < 3; i++) step()
      press('ShiftLeft', false)
      press('KeyW', true)
      for (let i = 0; i < 40; i++) step()
      press('KeyW', false)
      const during = wash.value
      powerState.surfTime = 0
      result.surf = { during, after: settle() }
      pos.copy(from)
      player.vx = player.vy = player.vz = 0
      player.apex = pos.y
      settle()
      return result
    },
    // Falls onto decks, crates and bridges and beside them. The gap is the smallest between the
    // front corners of the picture and anything solid.
    landings() {
      const solid = platforms.filter(
        (p) =>
          !p.radius &&
          !['ramp', 'start', 'tree', 'pad', 'bend'].includes(p.kind) &&
          min(p.w, p.d) > 1.5,
      )
      const corner = new T.Vector3()
      const result = []
      for (let i = 0; i < 10; i++) {
        const p = solid[floor((i * solid.length) / 10)]
        spawn()
        step()
        pos.set(p.x + p.w * (i % 2 ? 0.5 : 0.3), p.y + 27, p.z)
        player.vx = player.vy = player.vz = 0
        player.apex = pos.y
        player.ground = null
        player.yaw = i
        for (let k = 0; k < 200 && !player.crash; k++) step()
        if (!player.crash) continue
        let gap = Infinity,
          away = 0
        for (let k = 0; k < 60 && player.crash; k++) {
          step()
          if (!player.crash) break
          camera.updateMatrixWorld()
          away = max(
            away,
            k > 10 ? camera.position.distanceTo(avatar.head.getWorldPosition(spot)) : 0,
          )
          for (const [x, y] of [
            [-1, -1],
            [-1, 1],
            [1, -1],
            [1, 1],
            [0, 0],
          ]) {
            corner.set(x, y, -1).unproject(camera)
            gap = min(gap, corner.y - height(corner.x, corner.z))
            for (const q of solid) {
              const bottom = q.bottom ?? (q.kind === 'bridge' ? q.y - thick : -Infinity)
              gap = min(
                gap,
                max(
                  corner.y - q.y,
                  bottom - corner.y,
                  abs(corner.x - q.x) - q.w / 2,
                  abs(corner.z - q.z) - q.d / 2,
                ),
              )
            }
          }
        }
        result.push({ spot: p.kind || 'deck', gap, away })
      }
      return result
    },
    lava() {
      region.selectedWorld = 2
      build(0)
      for (let i = 0; i < 30; i++) step()
      let lens
      scene.traverse((m) => {
        if (m.material?.uniforms?.dim && m.material.uniforms.open) lens = m
      })
      const early = lens.visible
      pos.set(-262, 24, -270)
      player.apex = pos.y
      player.ground = null
      for (let i = 0; i < 200 && !player.crash; i++) step()
      if (!player.crash?.burning) throw Error('missed the lava')
      for (let i = 0; i < 60; i++) step()
      const covered = lens.visible && lens.material.uniforms.open.value < -1,
        glow = $('boost').style.opacity
      for (let i = 0; i < 300; i++) step()
      return { early, covered, glow, after: lens.visible }
    },
    crash() {
      const y = pos.y
      pos.y += 30
      player.apex = pos.y
      player.ground = null
      for (let i = 0; i < 300 && !player.crash; i++) step()
      for (let i = 0; i < 66; i++) {
        player.yaw += 0.05
        step()
      }
      if (!player.crash) throw Error('no crash')
      return { off: camera.quaternion.angleTo(avatar.head.getWorldQuaternion(turn)) }
    },
  }
}
