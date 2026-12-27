import { names } from '../levels/campaign.js'
import { mechanics } from '../core/mechanics.js'
import { worlds } from '../worlds/shared/portal.js'
import { active as activeSwitches, switches } from './switches.js'

const HUD_KEY = 'skybound-dev-hud-v1'

export const DEFAULT_HUD_CONFIG = Object.freeze({
  enabled: false,
  position: 'top-left',
  compact: false,
  fps: true,
  coords: true,
  velocity: true,
  state: true,
  flow: false,
  progress: false,
  camera: false,
  overrides: true,
})

const OVERRIDE_LABELS = {
  infinitePowers: () => 'Inf Powers',
  infiniteSurf: () => 'Inf Run',
  surfDuration: (v) => 'Run ' + v + 's',
  surfSpeedScale: (v) => 'RunSpd ' + v + 'x',
  surfDrainScale: (v) => 'RunDrain ' + v + 'x',
  jumpChargeScale: (v) => 'JumpChg ' + v + 'x',
  jumpHeightScale: (v) => 'JumpH ' + v + 'x',
  dashChargeScale: (v) => 'DashChg ' + v + 'x',
  dashDistanceScale: (v) => 'DashDist ' + v + 'x',
  alwaysFullFlow: () => 'Full Flow',
  flowAlwaysEnabled: () => 'Flow Always On',
  flowMax: (v) => 'FlowMax ' + v,
  flowGainScale: (v) => 'FlowGain ' + v + 'x',
  flowBoltGain: (v) => 'Bolt +' + v,
  chainWindowScale: (v) => 'ChainWin ' + v + 'x',
  chainAirTime: (v) => 'ChainAir ' + v + 's',
  extraSlots: (v) => '+' + v + ' Slots',
  timeScale: (v) => 'Time ' + v + 'x',
  noCrash: () => 'No Crash',
  noLavaBurn: () => 'No Lava',
  speedScale: (v) => 'Speed ' + v + 'x',
  gravityScale: (v) => 'Grav ' + v + 'x',
  jumpPowerScale: (v) => 'Jump ' + v + 'x',
  wallRunDurationScale: (v) => 'WallRun ' + v + 'x',
  pickupRadiusScale: (v) => 'Magnet ' + v + 'x',
  anyAltitudeFlight: () => 'Any-Alt Flight',
  flightSpeedScale: (v) => 'FlySpd ' + v + 'x',
  flightSinkScale: (v) => 'FlySink ' + v + 'x',
  cameraFov: (v) => 'FOV ' + (v > 0 ? '+' : '') + v,
  cameraSpeedZoom: (v) => 'SpdZoom ' + v + 'x',
  cameraDistance: (v) => 'CamDist ' + v + 'x',
  cameraHeight: (v) => 'CamH ' + v + 'm',
  cameraSide: (v) => 'CamSide ' + v + 'm',
  cameraThroughWalls: () => 'Cam Walls Off',
  lookSpeed: (v) => 'Look ' + v + 'x',
  haze: (v) => 'Haze ' + v + 'x',
}

export function formatOverrideTag(key, val) {
  const fn = OVERRIDE_LABELS[key]
  return fn ? fn(val) : key + '=' + val
}

export function createDevHud(ctx) {
  const {
    pos,
    player,
    powerState,
    session,
    region,
    abilities,
    race,
    rings,
    closet,
    tide,
    collision,
  } = ctx

  let config = { ...DEFAULT_HUD_CONFIG }
  try {
    const saved = JSON.parse(localStorage.getItem(HUD_KEY))
    if (saved && typeof saved === 'object') config = { ...DEFAULT_HUD_CONFIG, ...saved }
  } catch {}

  const panel = document.createElement('aside')
  panel.id = 'devHud'
  panel.setAttribute('aria-label', 'Developer telemetry overlay')
  panel.hidden = true
  document.body.append(panel)

  let rafId = 0
  let lastFrame = 0
  let lastPaint = 0
  let emaMs = 16.67

  function save() {
    try {
      localStorage.setItem(HUD_KEY, JSON.stringify(config))
    } catch {}
  }

  function movementLabel() {
    if (player.crash) return player.crash.burning ? 'Lava Burn' : 'Crash'
    if (powerState.dash) return 'Super Dash'
    if (powerState.hover) return 'Charging'
    if (player.flight) {
      return (
        { opening: 'Suit Open', glide: 'Wingsuit', chute: 'Chute Open', land: 'Glider' }[
          player.flight
        ] || player.flight
      )
    }
    if (powerState.surfTime > 0) return 'Super Run'
    if (player.climb) return 'Vault'
    if (player.swimming) return 'Swim'
    if (player.runTime > 0 && !player.ground) return 'Wall Run'
    if (player.sliding) return 'Slide'
    if (player.ground) return 'Ground'
    return 'Air'
  }

  function paint(now) {
    const rows = []
    if (config.fps) {
      const fps = Math.round(1000 / Math.max(1, emaMs))
      const ts = mechanics.time.scale !== 1 ? ' · ' + mechanics.time.scale + 'x' : ''
      rows.push(['FPS', fps + ' (' + emaMs.toFixed(1) + 'ms)' + ts])
    }
    if (config.coords) {
      const yawDeg = Math.round(((player.yaw || 0) * 180) / Math.PI)
      const pitchDeg = Math.round(((player.pitch || 0) * 180) / Math.PI)
      rows.push([
        'POS',
        pos.x.toFixed(1) +
          ', ' +
          pos.y.toFixed(1) +
          ', ' +
          pos.z.toFixed(1) +
          '  (' +
          yawDeg +
          '°/' +
          pitchDeg +
          '°)',
      ])
    }
    if (config.velocity) {
      const horiz = Math.hypot(player.vx || 0, player.vz || 0)
      rows.push([
        'VEL',
        horiz.toFixed(1) +
          ' m/s  [' +
          (player.vx || 0).toFixed(1) +
          ', ' +
          (player.vy || 0).toFixed(1) +
          ', ' +
          (player.vz || 0).toFixed(1) +
          ']',
      ])
    }
    if (config.state) {
      const where = session.mode ? names[session.mode - 1] : worlds[region.worldIndex].name
      const clear = Math.max(0, pos.y - collision.below()).toFixed(1)
      const chain = player.chain ? ' · ×' + player.chain : ''
      rows.push(['STATE', movementLabel() + ' · ' + clear + 'm · ' + where + chain])
    }
    if (config.flow) {
      const pts = Math.round(abilities.points * 10) / 10
      const stack = abilities.stack.length ? abilities.stack.join(',') : '—'
      const surf = powerState.surfTime > 0 ? ' · Run ' + powerState.surfTime.toFixed(1) + 's' : ''
      rows.push([
        'FLOW',
        pts +
          '/' +
          mechanics.flow.gaugeSize +
          ' · Slots ' +
          abilities.capacity +
          ' · [' +
          stack +
          ']' +
          surf,
      ])
    }
    if (config.progress) {
      if (session.mode) {
        rows.push([
          'COURSE',
          race.elapsed.toFixed(2) +
            's · Rings ' +
            race.score +
            '/' +
            rings.length +
            ' · CP ' +
            race.passed,
        ])
      } else {
        const w = worlds[region.worldIndex]
        const p = tide.stats[region.worldIndex]
        rows.push([
          'WORLD',
          w.token +
            's ' +
            closet.counts[region.worldIndex] +
            '/' +
            w.total +
            ' · Jigsaw ' +
            p.count +
            '/' +
            p.total,
        ])
      }
    }

    if (config.camera) {
      const { x, y, z } = ctx.camera.position
      const away = Math.hypot(x - pos.x, y - pos.y, z - pos.z).toFixed(1)
      const at = [x, y, z].map((n) => n.toFixed(1)).join(', ')
      rows.push(['CAM', ctx.camera.fov.toFixed(0) + '° · ' + away + ' m away · ' + at])
    }

    let html = rows
      .map(([k, v]) => '<div class="dhRow"><b>' + k + '</b><span>' + v + '</span></div>')
      .join('')

    if (config.overrides) {
      const active = activeSwitches()
      if (active.length) {
        html +=
          '<div class="dhTags">' +
          (switches.comparing
            ? '<em>Normal game</em>'
            : active.map(([k, v]) => '<em>' + formatOverrideTag(k, v) + '</em>').join('')) +
          '</div>'
      }
    }

    if (!html) {
      html =
        '<div class="dhRow"><b>HUD</b><span>Enable metrics in Dev Tools → HUD & Shapes</span></div>'
    }
    panel.innerHTML = html
    lastPaint = now
  }

  function tick(now) {
    if (!config.enabled) {
      rafId = 0
      return
    }
    if (lastFrame) {
      const dt = Math.min(200, Math.max(0.5, now - lastFrame))
      emaMs = emaMs * 0.88 + dt * 0.12
    }
    lastFrame = now
    if (!lastPaint || now - lastPaint >= 66) paint(now)
    rafId = requestAnimationFrame(tick)
  }

  function sync() {
    panel.hidden = !config.enabled
    panel.dataset.pos = config.position
    panel.classList.toggle('compact', !!config.compact)
    if (config.enabled) {
      paint(performance.now())
      if (!rafId) {
        lastFrame = 0
        rafId = requestAnimationFrame(tick)
      }
    } else if (rafId) {
      cancelAnimationFrame(rafId)
      rafId = 0
    }
  }

  function updateConfig(patch) {
    config = { ...config, ...patch }
    save()
    sync()
  }

  function resetConfig() {
    config = { ...DEFAULT_HUD_CONFIG }
    save()
    sync()
  }

  sync()

  return {
    get config() {
      return { ...config }
    },
    updateConfig,
    resetConfig,
    refresh() {
      if (config.enabled) paint(performance.now())
    },
  }
}
