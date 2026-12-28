// The first person view: its switch, a still camera while the runner fidgets, steps that show,
// and the face leading the view in a crash.
import { existingPlayer } from '../helpers/existing-player.mjs'
import { baseURL, injectMain, launchBrowser } from '../helpers/browser.mjs'
import assert from 'node:assert/strict'
const browser = await launchBrowser()
try {
  const page = await browser.newPage()
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text())
  })
  await page.addInitScript(existingPlayer, { puzzles: 'all', gear: true })
  await page.addInitScript(() => {
    const next = requestAnimationFrame.bind(window)
    window.requestAnimationFrame = (f) => (f.name === 'frame' ? 1 : next(f))
  })
  await injectMain(page, 'window.qa=(' + harness.toString() + ')()')
  await page.goto(baseURL)
  const run = (m, ...a) => page.evaluate(([m, a]) => window.qa[m](...a), [m, a])
  assert.equal((await run('go', 30)).on, false, 'third person to begin with')
  const outside = await run('go', 1)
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
  // Wading in only leaves droplets. Water runs down the view after a jump in, then stops.
  const wade = await run('swim', -0.9, 0)
  assert(wade.most === 0 && wade.drops === 1, 'droplets alone when wading: ' + JSON.stringify(wade))
  const dive = await run('swim', 1, -9)
  assert(
    dive.most > 0.9 && dive.wet === 0 && dive.drops === 1,
    'running water after a dive: ' + JSON.stringify(dive),
  )
  // Each power tints the view for as long as it carries the runner.
  const tints = await run('tints')
  for (const [move, { during, after }] of Object.entries(tints))
    assert(
      during > 0.05 && during < 0.2 && after < 0.003,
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
  assert.equal(await run('flip'), 'false')
  assert.equal((await run('go', 2)).on, false)
  assert.equal(await run('headSize'), 1, 'the head is back')
  assert.deepEqual(errors, [])
  console.log('First person passed')
} finally {
  await browser.close()
}
function harness() {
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
      let most = 0
      for (let i = 0; i < 400; i++) {
        step()
        most = max(most, lens.wet.value)
      }
      if (!player.swimming) throw Error('not swimming')
      const result = { most, wet: lens.wet.value, drops: lens.drops.value }
      pos.copy(from)
      player.vx = player.vy = player.vz = 0
      player.apex = pos.y
      for (let i = 0; i < 240; i++) step()
      if (lens.drops.value) throw Error('the droplets did not dry')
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
        if (kind === 'jump' && top < 0.1) throw Error('faded before the top: ' + top)
        if (falling > 0.01) throw Error('still tinted on the way down: ' + falling)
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
              const bottom = q.bottom ?? (q.kind === 'bridge' ? q.y - 0.6 : -Infinity)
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
