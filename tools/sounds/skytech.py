"""Skytech: servos, filtered saws and clean FM tones, as if the runner's own systems made them. D major."""
from common import *

TITLE = 'Skytech'
STYLE = {'space': {'size': 0.9, 'decay': 0.5, 'mix': 0.09}, 'tilt_db': 0}


def ping(t, f, gain=0, length=0.4, ratio=2.0, index=1.6):
    """A clean tone whose edge softens as it dies."""
    return [fm(t, length, f, ratio, [[0, index, 'db'], [length * 0.35, 0.08], [length, 0.02]], env=decay(length, 0.002), gain=gain)]


def tick(t, gain=0, cut=3200, length=0.012):
    return [noise(t, length, 'white', env=decay(length, 0.0008), filt=bp(cut, 2), gain=gain)]


def pad(t, f, length, gain=0, attack=0.05, open_=2600, close=500):
    """Two saws a hair apart, behind a filter that closes."""
    env = [[0, 0, 'cos'], [attack, 1, 'cos'], [length, 0]]
    filt = {'type': 'lowpass', 'cutoff': [[0, close], [attack, open_], [length, close]], 'q': 1.1}
    return [tone(t, length, f * k, 'saw', env=env, filt=filt, gain=gain - 6) for k in (0.997, 1.004)]


def servo(t, length, low, high, gain=0, buzz=70):
    """A small motor turning."""
    env = [[0, 0, 'cos'], [0.012, 1], [max(0.02, length - 0.03), 0.9, 'cos'], [length, 0]]
    return [tone(t, length, [[0, low, 'exp'], [length * 0.75, high, 'exp'], [length, high * 0.94]], 'pulse', env=env, filt=bp(high * 1.8, 0.9), gain=gain,
                 tremolo={'rate_hz': buzz, 'depth': 0.45}),
            tone(t, length, [[0, low * 3.01, 'exp'], [length * 0.75, high * 3.01, 'exp'], [length, high * 2.8]], 'triangle', env=env, gain=gain - 13)]


def zap(t, length, high, low, gain=0, index=3.0):
    """An FM tone falling, or rising if `low` is above `high`."""
    return [fm(t, length, [[0, high, 'exp'], [length * 0.8, low]], 1.41, [[0, index], [length, 0.3]], env=[[0, 0], [0.003, 1, 'cos'], [length, 0]], gain=gain)]


def gas(t, length, gain=0, cut=4200, attack=0.05):
    return [noise(t, length, 'white', env=[[0, 0], [attack * length, 1, 'db'], [length, 0.003]], filt=bp(cut, 0.7), gain=gain)]


def sub(t, length, high, low, gain=0):
    return [thump(t, high, low, length, gain, length * 0.5), tone(t, length * 0.7, [[0, high * 2, 'exp'], [length * 0.4, low * 2]], 'triangle', gain=gain - 7)]


def step(t, f, gain=0, cut=2600):
    """A rubber sole on a sprung metal foot."""
    return [thump(t, f * 1.5, f, 0.06, gain, 0.03)] + tick(t, gain - 5, cut, 0.014) + [fm(t, 0.05, f * 5.1, 1.41, 0.9, env=decay(0.05, 0.001), gain=gain - 13)]


def make():
    s = {}
    s['hover'] = ping(0, hz('A6'), length=0.05, index=0.5)
    s['click'] = tick(0, -3) + ping(0, hz('D6'), 0, 0.09, 1, 0.8)
    s['back'] = tick(0, -4, 2200) + ping(0, hz('A5'), 0, 0.1, 1, 0.8)
    s['tab'] = ping(0, hz('E6'), -2, 0.06, 1, 0.6) + ping(0.04, hz('A6'), 0, 0.08, 1, 0.6)
    s['on'] = ping(0, hz('D6'), -1, 0.1) + ping(0.06, hz('A6'), 0, 0.2)
    s['off'] = ping(0, hz('A6'), -1, 0.1) + ping(0.06, hz('D6'), 0, 0.2)
    s['pause'] = ping(0, hz('A5'), 0, 0.25) + ping(0.06, hz('D5'), 0, 0.35) + glide(0, 0.22, 520, 190, 'saw', -9, filt=lp(900))
    s['resume'] = ping(0, hz('D5'), 0, 0.2) + ping(0.06, hz('A5'), 0, 0.32) + glide(0, 0.2, 190, 620, 'saw', -10, filt=lp(1100))
    s['equip'] = tick(0, -3, 2400) + servo(0.01, 0.13, 260, 520, -3) + tick(0.15, 0, 1900, 0.018) + ping(0.15, hz('D6'), -3, 0.3)
    s['denied'] = [fm(0, 0.09, 185, 1, 2.2, gain=0, env=clip(0.09, 0.002, 0.03)), fm(0.11, 0.13, 156, 1, 2.2, gain=0, env=clip(0.13, 0.002, 0.06))]
    s['cancel'] = tick(0, -7) + zap(0, 0.15, 760, 230, 0, 1.2)

    s['step_grass'] = step(0, 82, 0, 1700) + gas(0.004, 0.06, -7, 2500)
    s['step_sand'] = step(0, 74, -4, 1500) + gas(0, 0.09, -2, 3400, 0.3)
    s['step_stone'] = step(0, 118, 0, 3600) + ping(0, 1180, -12, 0.05, 1.41, 1)
    s['step_wood'] = step(0, 98, 0, 1500) + ping(0, 392, -8, 0.06, 1.41, 0.7)
    s['jump'] = servo(0, 0.09, 180, 430, -4) + glide(0.01, 0.2, 230, 620, 'saw', -2, at=0.7, filt=lp(1700)) + gas(0.01, 0.16, -7)
    s['edge_jump'] = tick(0, -2) + glide(0, 0.24, 260, 880, 'saw', -2, at=0.7, filt=lp(2300)) + gas(0.01, 0.2, -6) + ping(0.05, hz('A6'), -7, 0.22)
    s['land_soft'] = step(0, 84, 0, 1500) + servo(0.01, 0.1, 330, 170, -8)
    s['land_hard'] = sub(0, 0.28, 150, 44, 1) + tick(0, -3, 1500, 0.025) + servo(0.015, 0.2, 420, 130, -5, 45) + gas(0.05, 0.3, -7, 3000)
    s['wall_kick'] = step(0, 130, 0, 2600) + zap(0.005, 0.19, 380, 1050, -1, 1.4) + gas(0.01, 0.14, -8)
    s['vault'] = servo(0, 0.12, 240, 400, -2) + servo(0.12, 0.1, 400, 620, -4) + tick(0, -4, 1900) + tick(0.12, -6, 2500)
    s['crash'] = (sub(0, 0.4, 170, 38, 2) + tick(0, 0, 1400, 0.03) + zap(0.02, 0.55, 900, 90, -3, 5) + [fm(0.08 + i * 0.075, 0.06, 420 * 0.86 ** i, 1.73, 3, gain=-6 - i) for i in range(8)]
                  + servo(0.35, 0.45, 340, 70, -6, 26) + grains(31, 0.05, 0.6, 16, 2200, 7000, 0.01, -8))
    s['lava'] = zap(0, 0.3, 420, 1900, -2, 4) + zap(0.28, 0.6, 1600, 70, -2, 5) + gas(0, 1.0, -2, 3800, 0.03) + grains(32, 0.02, 0.8, 26, 1500, 8000, 0.01, -5)
    s['respawn'] = [e for i, p in enumerate(notes('D6 A5 D6 E6 A6')) for e in ping(i * 0.05, p, -3, 0.2)] + pad(0, hz('D4'), 0.6, -2, 0.3) + gas(0, 0.4, -14, 6000, 0.6)
    s['pad'] = sub(0, 0.3, 190, 50, 0) + glide(0.01, 0.5, 140, 1150, 'saw', -1, at=0.8, filt=lp(2600)) + zap(0.02, 0.35, 300, 1500, -7, 2) + gas(0.01, 0.4, -6)

    s['splash'] = sub(0, 0.25, 130, 50, -2) + [noise(0, 0.5, 'white', env=[[0, 0], [0.01, 1, 'db'], [0.5, 0.002]], filt={'type': 'lowpass', 'cutoff': [[0, 6800], [0.5, 700]], 'q': 1.6}, gain=0), layer_drops(0.02, 0.6, 700, 1.2, 6, 0)] + zap(0.02, 0.3, 700, 160, -10, 1)
    s['stroke'] = [layer_drops(0.02, 0.32, 420, 1.2, 6, -1), noise(0, 0.3, 'pink', env=[[0, 0, 'cos'], [0.12, 1, 'cos'], [0.3, 0]], filt=bp(900, 0.9), gain=-3)] + servo(0, 0.2, 150, 230, -12)
    s['surface'] = [layer_drops(0, 0.45, 800, 1, 5, -1)] + glide(0, 0.24, 220, 720, 'saw', -7, filt=lp(1500)) + gas(0.02, 0.25, -7, 3200)

    s['glider_open'] = (tick(0, -4, 2100) + servo(0.01, 0.15, 210, 560, -5) + sub(0.16, 0.2, 140, 60, -1) + [noise(0.12, 0.3, 'pink', env=[[0, 0, 'cos'], [0.05, 1, 'cos'], [0.3, 0]], filt=bp(1300, 0.7), gain=0)]
                        + pad(0.16, hz('D4'), 0.8, -3, 0.06) + pad(0.16, hz('A4'), 0.8, -5, 0.08) + ping(0.2, hz('D6'), -8, 0.4))
    s['chute_open'] = (gas(0, 0.18, -3, 3000, 0.7) + sub(0.18, 0.32, 160, 46, 1) + [noise(0.16, 0.4, 'pink', env=[[0, 0, 'cos'], [0.03, 1, 'cos'], [0.4, 0]], filt=bp(1000, 0.6), gain=2)]
                       + glide(0.18, 0.4, 620, 300, 'saw', -8, filt=lp(1300)) + pad(0.22, hz('D4'), 0.7, -4, 0.08) + tick(0.18, -3, 1800, 0.02))
    s['gear_close'] = servo(0, 0.24, 560, 200, -2) + gas(0, 0.2, -7, 2600, 0.2) + tick(0.24, 0, 1700, 0.02) + ping(0.24, hz('D5'), -7, 0.15)
    s['suit_ready'] = servo(0, 0.12, 300, 520, -3) + tick(0.12, 0, 2400, 0.016) + ping(0.13, hz('A5'), -3, 0.14) + ping(0.19, hz('D6'), -2, 0.28)
    s['suit_open'] = tick(0, -2, 1900) + [noise(0, 0.4, 'white', env=[[0, 0, 'cos'], [0.06, 1, 'cos'], [0.4, 0]], filt={'type': 'bandpass', 'cutoff': [[0, 900], [0.12, 3600], [0.4, 1500]], 'q': 0.9}, gain=0)] + glide(0, 0.35, 170, 680, 'saw', -4, filt=lp(1900)) + ping(0.16, hz('E6'), -7, 0.35)

    s['power_pickup'] = zap(0, 0.16, 260, 900, -5, 2) + [e for i, p in enumerate(notes('D5 A5 D6 F#6')) for e in ping(0.05 + i * 0.05, p, -1, 0.3)] + pad(0.05, hz('D4'), 0.5, -4, 0.04)
    s['power_lost'] = zap(0, 0.42, 720, 150, -1, 2) + [e for i, p in enumerate(notes('A5 F5 D5')) for e in ping(i * 0.08, p, -4, 0.2)]
    s['stage_one'] = ping(0, hz('D5'), 0, 0.3) + ping(0, hz('A5'), -3, 0.35) + tick(0, -8)
    s['stage_two'] = ping(0, hz('A5'), -1, 0.2) + ping(0.055, hz('D6'), 0, 0.5) + ping(0.055, hz('A6'), -4, 0.5) + pad(0.05, hz('D4'), 0.5, -5, 0.02)
    s['super_jump'] = (sub(0, 0.55, 180, 32, 2) + glide(0, 0.8, 110, 1900, 'saw', -1, at=0.85, filt={'type': 'lowpass', 'cutoff': [[0, 700], [0.3, 4200], [0.8, 1200]], 'q': 1.4})
                       + glide(0.004, 0.8, 111.2, 1915, 'saw', -5, at=0.85, filt=lp(2400)) + gas(0, 0.8, -3, 3200, 0.04) + zap(0, 0.25, 1500, 200, -5, 4))
    s['super_dash'] = (sub(0, 0.25, 220, 48, 0) + zap(0, 0.4, 2600, 170, 0, 4) + [noise(0, 0.45, 'white', env=[[0, 0], [0.008, 1, 'db'], [0.45, 0.002]], filt={'type': 'bandpass', 'cutoff': [[0, 6500], [0.45, 500]], 'q': 0.8}, gain=1)]
                       + ping(0.03, hz('A6'), -10, 0.4))
    s['run_start'] = servo(0, 0.24, 90, 520, -2, 40) + sub(0.22, 0.35, 170, 46, 1) + glide(0.22, 0.6, 220, 880, 'saw', -2, at=0.5, filt=lp(2800)) + gas(0.22, 0.6, -4, 3600, 0.05) + ping(0.24, hz('D6'), -5, 0.45)
    s['run_refill'] = zap(0, 0.14, 330, 1050, -2, 2) + ping(0.09, hz('A5'), -1, 0.2) + ping(0.14, hz('D6'), 0, 0.35) + gas(0, 0.2, -11)
    s['run_end'] = servo(0, 0.55, 480, 75, -1, 36) + gas(0.05, 0.5, -5, 2600, 0.1) + tick(0.5, -7, 1500, 0.02)
    s['jump_banked'] = zap(0, 0.16, 1100, 330, -2, 2) + tick(0.16, 0, 2000, 0.018) + ping(0.17, hz('D6'), -1, 0.25) + ping(0.24, hz('A6'), -3, 0.35)
    s['flow'] = ping(0, hz('D5'), 0, 0.22, 2, 2) + ping(0.002, hz('D6'), -9, 0.18, 1, 0.5)
    s['flow_full'] = [e for i, p in enumerate(notes('A5 D6 E6 A6')) for e in ping(i * 0.05, p, -1, 0.35)] + pad(0, hz('D4'), 0.7, -4, 0.15, 3400)
    s['flow_charge'] = (sub(0, 0.4, 170, 46, 0) + glide(0, 0.4, 220, 1760, 'saw', -5, at=0.9, filt=lp(3200)) + [e for p in notes('D4 A4 D5 F#5') for e in pad(0.05, p, 1.2, -6, 0.12, 4200)]
                        + [e for i, p in enumerate(notes('D6 F#6 A6 D7')) for e in ping(0.12 + i * 0.045, p, -4, 0.45)])
    s['flow_end'] = glide(0, 0.6, 880, 165, 'saw', -3, filt={'type': 'lowpass', 'cutoff': [[0, 3200], [0.6, 300]], 'q': 1.2}) + [e for i, p in enumerate(notes('A5 F#5 D5')) for e in ping(i * 0.09, p, -4, 0.28)]

    s['ring'] = ping(0, hz('A5'), -1, 0.16, 2, 1.2) + ping(0.045, hz('E6'), 0, 0.4, 2, 1.2)
    s['coin'] = ping(0, hz('E6'), -1, 0.12, 3.5, 1) + ping(0.05, hz('B6'), 0, 0.42, 3.5, 0.8)
    s['slice'] = zap(0, 0.07, 420, 980, -3, 1) + ping(0.03, hz('F#6'), 0, 0.26, 1, 1.4)
    s['bolt'] = grains(33, 0, 0.18, 12, 2500, 8000, 0.01, -3) + zap(0, 0.2, 2200, 420, -2, 5) + [e for i, p in enumerate(notes('D6 A6 D7')) for e in ping(0.12 + i * 0.06, p, -2, 0.5)] + pad(0.1, hz('D5'), 0.7, -7, 0.1, 4500)
    s['piece'] = [e for i, p in enumerate(notes('F#5 A5 D6 E6')) for e in ping(i * 0.08, p, -1, 0.32)] + ping(0.32, hz('A6'), 0, 0.8, 2, 1.4) + pad(0, hz('D4'), 1.0, -3, 0.3, 3400) + tick(0, -5, 1800)
    s['piece_place'] = tick(0, 0, 1700, 0.02) + sub(0, 0.1, 180, 90, -4) + ping(0.015, hz('D5'), -2, 0.16) + ping(0.05, hz('D6'), -5, 0.3)
    s['puzzle_done'] = ([e for i, p in enumerate(notes('D5 A5 D6 A5 E6 A5 F#6 A6')) for e in ping(i * 0.095, p, -2, 0.3)] + [e for p in notes('D4 A4 D5 F#5') for e in pad(0, p, 0.85, -10, 0.7, 2600)]
                        + sub(0.8, 0.5, 150, 40, 1) + [e for p in notes('D4 A4 D5 E5 F#5') for e in pad(0.8, p, 1.6, -6, 0.02, 4600)] + [e for p in notes('D6 F#6 A6 D7') for e in ping(0.8, p, -4, 1.2)])
    s['gear_found'] = (servo(0, 0.2, 110, 240, -2, 30) + tick(0.2, -1, 1500, 0.02) + gas(0.22, 0.35, -2, 3400, 0.04) + sub(0.24, 0.25, 130, 50, 0) + [e for i, p in enumerate(notes('D5 E5 A5 D6')) for e in ping(0.4 + i * 0.075, p, -2, 0.3)]
                       + [e for p in notes('D4 A4 D5 F#5') for e in pad(0.7, p, 1.4, -6, 0.03, 4400)] + [e for p in notes('A5 D6 F#6 A6') for e in ping(0.7, p, -4, 1.1)])
    s['reward'] = [e for i, p in enumerate(notes('A5 D6 F#6 A6')) for e in ping(i * 0.07, p, -1, 0.35)] + [e for p in notes('D5 A5') for e in pad(0.2, p, 0.7, -6, 0.03, 3800)]
    s['gate'] = zap(0, 0.14, 520, 1300, -6, 1) + ping(0.02, hz('D6'), 0, 0.3) + ping(0.03, hz('A6'), -4, 0.3)
    s['checkpoint'] = ping(0, hz('D6'), 0, 0.22) + ping(0.09, hz('A6'), 0, 0.5) + pad(0, hz('D5'), 0.55, -5, 0.09, 3200)
    s['go'] = ping(0, hz('D5'), 0, 0.12) + ping(0.11, hz('D5'), 0, 0.12) + ping(0.22, hz('D6'), 0, 0.5) + pad(0.22, hz('D5'), 0.5, -4, 0.01, 4200)
    s['finish'] = ([e for i, p in enumerate(notes('A5 A5 D6 F#6')) for e in ping(i * 0.095, p, -1, 0.26)] + sub(0.38, 0.45, 150, 42, 1) + [e for p in notes('D4 A4 D5 F#5 A5') for e in pad(0.38, p, 1.3, -6, 0.015, 5200)]
                   + ping(0.38, hz('A6'), -2, 1.0) + sprinkle(ping, 41, 'D6 F#6 A6 D7', 0.5, 0.7, 9, gain=-8, length=0.3) + gas(0.38, 0.6, -10, 5000, 0.04))
    s['best'] = [e for i, p in enumerate(notes('F#6 A6 D7 A6 D7')) for e in ping(i * 0.06, p, -1, 0.3, 3.5, 0.7)] + [e for p in notes('D5 A5 E6') for e in pad(0.24, p, 0.9, -6, 0.03, 4800)]
    s['portal_open'] = (servo(0, 1.24, 60, 640, -5, 28) + glide(0, 1.26, 55, 880, 'saw', -5, 1.0, filt={'type': 'lowpass', 'cutoff': [[0, 260], [1.26, 4800]], 'q': 1.5}, env=[[0, 0, 'cos'], [1.2, 1, 'cos'], [1.26, 0]])
                        + sub(1.25, 0.9, 170, 30, 3) + zap(1.25, 0.6, 2400, 140, -1, 5) + gas(1.25, 1.2, -4, 3200, 0.02) + [e for p in notes('D4 A4 D5 E5 F#5 A5') for e in pad(1.3, p, 2.4, -5, 0.12, 5200)]
                        + [e for i, p in enumerate(notes('D6 A6 E6 A6 F#6 D7')) for e in ping(1.4 + i * 0.12, p, -3, 0.8)])
    s['portal_beat'] = sub(0, 0.22, 150, 58, 0) + ping(0, hz('D5'), -1, 0.3) + ping(0, hz('D6'), -8, 0.25)
    s['portal_leave'] = glide(0, 0.72, 130, 2600, 'saw', -3, at=0.95, filt={'type': 'lowpass', 'cutoff': [[0, 500], [0.65, 6000], [0.72, 2000]], 'q': 1.4}, env=[[0, 0.3], [0.62, 1, 'cos'], [0.72, 0]]) + zap(0, 0.65, 240, 3000, -7, 3) + gas(0.1, 0.6, -6, 5200, 0.9) + sub(0.64, 0.2, 210, 60, -2)
    s['portal_arrive'] = zap(0, 0.34, 2600, 200, -3, 4) + gas(0, 0.35, -6, 4600, 0.3) + sub(0.32, 0.35, 160, 44, 1) + servo(0.36, 0.2, 360, 170, -8) + ping(0.36, hz('A5'), -4, 0.4) + ping(0.42, hz('D6'), -4, 0.45)

    s['wall_run'] = [tone(0, 2, 196, 'saw', filt=bp(700, 1.2), gain=-7, tremolo={'rate_hz': 20, 'depth': 0.6}), noise(0, 2, 'pink', filt=bp(2200, 0.9), gain=-10)] + [e for i in range(20) for e in tick(i * 0.1, 3 - 2 * (i % 2), 1700, 0.02)]
    s['slide'] = [noise(0, 2, 'pink', filt=bp(1200, 0.6), gain=-2), tone(0, 2, 147, 'saw', filt=bp(500, 1), gain=-9, tremolo={'rate_hz': 31, 'depth': 0.6})]
    s['wind'] = [wind(0, 4, 300, 0.2, 0.6), noise(0, 4, 'white', filt={'type': 'bandpass', 'cutoff': [[0, 1100], [1.4, 2100], [2.7, 1300], [4, 1100]], 'q': 1.6}, gain=-6)]
    s['charge'] = [tone(0, 2, f, 'saw', filt={'type': 'lowpass', 'cutoff': [[0, 700], [1, 1500], [2, 700]], 'q': 1.6}, gain=-6, tremolo={'rate_hz': 12, 'depth': 0.35}) for f in (146.8, 147.8, 220.3)] + [noise(0, 2, 'white', filt=bp(3000, 1.4), gain=-20)]
    s['super_run'] = [tone(0, 2, f, 'saw', filt=lp(1250, 1.3), gain=-6, tremolo={'rate_hz': 16, 'depth': 0.4}) for f in (110, 110.9, 165)] + [noise(0, 2, 'pink', filt=bp(2000, 0.7), gain=-8)]
    s['flow_hum'] = [tone(0, 2, f, 'triangle', gain=g, tremolo={'rate_hz': r, 'depth': 0.45}) for f, g, r in ((293.7, -2, 2), (440, -5, 3), (587.3, -8, 4), (740, -12, 5))]
    return s
