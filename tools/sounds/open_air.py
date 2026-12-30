"""Open Air: cloth, leather, grass, gravel, water and wood, with glass and bells for rewards. G major."""
from common import *

TITLE = 'Open Air'
STYLE = {'space': {'size': 1.6, 'decay': 0.6, 'mix': 0.07}, 'tilt_db': -1}


def knock(t, f, gain=0, ring=0.02):
    """A knuckle on a plank."""
    return bar(t, f, ring, [1, 1.47, 2.09, 2.56, 3.9], 0.35, gain, detune=25) + [noise(t, 0.01, 'pink', env=decay(0.01, 0.001), filt=bp(1300, 0.8), gain=gain - 9)]


def pebble(t, f, gain=0, ring=0.007):
    return bar(t, f, ring, [1, 1.8, 2.63, 3.71], 0.85, gain, detune=30)


def bamboo(t, f, gain=0, ring=0.05):
    """A hanging tube of bamboo."""
    return bar(t, f, ring, [1, 2.71, 5.1], 0.4, gain) + [noise(t, 0.03, 'pink', env=decay(0.03, 0.002), filt=bp(f * 1.02, 6), gain=gain - 8)]


def glass(t, f, gain=0, ring=0.4):
    """The rim of a wine glass, tapped."""
    return bar(t, f, ring, [1, 2.32, 4.25, 6.63], 0.6, gain, detune=3)


def bell(t, f, gain=0, ring=0.9):
    """A small brass hand bell. Two strikes a hair apart make it shimmer."""
    return bar(t, f, ring, [1, 2.0, 3.01, 4.17, 5.43], 0.5, gain, 2) + bar(t, f * 1.003, ring * 0.8, [1, 2.0, 3.0], 0.5, gain - 7, 2)


def cloth(t, length, gain=0, rate=16, cut=900, bright=2600):
    """A sheet snapping in the wind."""
    return ([noise(t, length, 'pink', env=tremble(length, rate), filt=bp(cut, 0.7), gain=gain)]
            + [noise(t, length, 'white', env=tremble(length, rate * 1.3), filt=bp(bright, 0.8), gain=gain - 11)])


def rustle(seed, t, length, gain=0, count=10, low=1600, high=6000):
    return grains(seed, t, length, count, low, high, 0.014, gain, 5)


def scuff(t, length, cut, gain=0, color='pink', q=0.7, attack=0.25):
    return [noise(t, length, color, env=[[0, 0, 'cos'], [attack * length, 1, 'cos'], [length, 0]], filt=bp(cut, q), gain=gain)]


def body(t, gain=0, high=140, low=62, length=0.11):
    """The weight of the runner."""
    return [thump(t, high, low, length, gain, 0.05)] + [noise(t, length * 0.8, 'brown', env=decay(length * 0.8, 0.003), filt=lp(420), gain=gain - 3)]


def water(t, length, rate, low, high, gain=0, attack=0.02, slope=2.0, depth=5, env=None):
    return [layer_drops(t, length, rate, low, high, gain, slope, attack, depth, env)]


def buckle(t, gain=0):
    """A metal clip closing on a strap."""
    return bar(t, 2350, 0.014, [1, 1.53, 2.36, 3.1], 0.9, gain, 20) + bar(t + 0.018, 1720, 0.018, [1, 1.61, 2.5], 0.8, gain - 3, 20) + scuff(t, 0.04, 2800, gain - 11)


def chirp(t, low, high, gain=0, length=0.07):
    return glide(t, length, low, high, gain=gain, at=0.7, attack=0.012)


def zip_(t, length, low, high, gain=0):
    steps = int(length / 0.008)
    return [noise(t + i * 0.008, 0.007, 'white', env=decay(0.007, 0.001), filt=bp(round(low * (high / low) ** (i / steps)), 2.5), gain=gain) for i in range(steps)]


def make():
    s = {}
    s['hover'] = pebble(0, 1500, ring=0.005)
    s['click'] = knock(0, 520, 0, 0.012) + pebble(0, 1700, -9)
    s['back'] = knock(0, 390, 0, 0.014) + pebble(0, 1200, -11)
    s['tab'] = scuff(0, 0.09, 3200, -3, 'white', attack=0.1) + knock(0.05, 610, -3, 0.01)
    s['on'] = bamboo(0, hz('D5'), -2) + bamboo(0.075, hz('G5'))
    s['off'] = bamboo(0, hz('G5'), -2) + bamboo(0.075, hz('D5'))
    s['pause'] = knock(0, 300, 0, 0.02) + bamboo(0.05, hz('D5'), -3) + bamboo(0.12, hz('B4'), -4)
    s['resume'] = knock(0, 380, -2, 0.015) + bamboo(0.045, hz('B4'), -3) + bamboo(0.105, hz('D5'), -2) + rustle(1, 0.02, 0.15, -10, 6)
    s['equip'] = buckle(0, -3) + zip_(0.05, 0.16, 1500, 4200, -5) + buckle(0.22, 0) + knock(0.225, 260, -5)
    s['denied'] = knock(0, 230, 0, 0.022) + knock(0.1, 205, -1, 0.022)
    s['cancel'] = scuff(0, 0.14, 1500, -1, attack=0.08) + knock(0.08, 300, -5)

    s['step_grass'] = rustle(11, 0, 0.09, 1, 9, 1500, 5200) + scuff(0, 0.08, 1700, -4) + body(0.006, -6, 120, 70, 0.06)
    s['step_sand'] = scuff(0, 0.13, 2400, 0, 'white', 0.6, 0.3) + rustle(12, 0.02, 0.1, -6, 8, 2600, 7000) + body(0.01, -9, 110, 70, 0.07)
    s['step_stone'] = pebble(0, 900, -4) + scuff(0, 0.04, 2300, -3, 'white', attack=0.05) + rustle(13, 0.02, 0.05, -9, 5, 2600, 6500) + body(0, -5, 160, 90, 0.05)
    s['step_wood'] = knock(0, 185, 0, 0.026) + scuff(0, 0.03, 1700, -8, attack=0.05) + knock(0.024, 260, -10)
    s['jump'] = body(0, -4, 150, 85, 0.07) + scuff(0, 0.07, 1500, -4, attack=0.1) + air(0.015, 0.24, [[0, 500], [0.45, 1900], [1, 800]], gain=0) + cloth(0.03, 0.16, -8, 22)
    s['edge_jump'] = knock(0, 330, -3) + air(0, 0.32, [[0, 600], [0.5, 2900], [1, 1100]], gain=0) + cloth(0.03, 0.2, -7, 24) + bamboo(0.05, hz('G5'), -6)
    s['land_soft'] = body(0, 0, 130, 60, 0.12) + scuff(0.004, 0.1, 1300, -6, attack=0.1) + rustle(14, 0.02, 0.09, -9, 6)
    s['land_hard'] = body(0, 2, 150, 42, 0.24) + scuff(0, 0.22, 900, -3, attack=0.05) + rustle(15, 0.03, 0.34, -5, 18, 900, 5000) + buckle(0.05, -15) + cloth(0.02, 0.2, -10)
    s['wall_kick'] = body(0, -1, 190, 95, 0.07) + scuff(0, 0.06, 2000, -2, 'white', attack=0.05) + rustle(16, 0.03, 0.18, -8, 9, 1800, 6000) + air(0.03, 0.24, [[0, 700], [0.4, 2300], [1, 900]], gain=-2)
    s['vault'] = body(0, -4, 170, 90, 0.06) + scuff(0, 0.12, 1700, -4) + cloth(0.03, 0.22, -4, 20) + body(0.13, -7, 140, 80, 0.06)
    s['crash'] = (body(0, 2, 165, 38, 0.3) + scuff(0, 0.3, 800, -2, attack=0.04) + rustle(17, 0.02, 0.8, -3, 34, 700, 5200) + body(0.22, -4, 140, 50, 0.16)
                  + cloth(0.1, 0.5, -7, 12) + body(0.41, -8, 130, 55, 0.12) + buckle(0.3, -12) + pebble(0.55, 1300, -12) + pebble(0.63, 1050, -14) + pebble(0.74, 1450, -17))
    s['lava'] = (air(0, 1.1, [[0, 6200], [0.2, 4200], [1, 1600]], q=0.6, gain=0, color='white', attack=0.04) + body(0, -2, 130, 45, 0.3)
                 + water(0.02, 0.8, 260, 4, 14, -1, slope=1) + rustle(18, 0.05, 0.9, -4, 40, 1200, 7000))
    s['respawn'] = air(0, 0.5, [[0, 500], [0.6, 1700], [1, 900]], gain=-4) + bamboo(0.12, hz('D5'), -3) + bamboo(0.22, hz('G5'), -2) + glass(0.32, hz('D6'), -8, 0.3)
    s['pad'] = body(0, 1, 210, 60, 0.16) + knock(0, 150, -3, 0.05) + wobble(0, 0.5, 95, 21, 0.18, 3, 'triangle', -7, 0.6) + air(0.02, 0.5, [[0, 400], [0.4, 2600], [1, 900]], gain=-1, attack=0.2) + cloth(0.05, 0.3, -9, 20)

    s['splash'] = (body(0, 0, 120, 48, 0.2) + [noise(0, 0.5, 'white', env=[[0, 0], [0.012, 1, 'db'], [0.5, 0.001]], filt={'type': 'lowpass', 'cutoff': [[0, 6500], [0.5, 900]], 'q': 0.7}, gain=0)]
                   + water(0.01, 0.7, 900, 1.5, 9, 2) + water(0.12, 0.8, 160, 1, 4, -2, 0.1))
    s['stroke'] = scuff(0, 0.34, 900, -4, attack=0.4) + water(0.03, 0.4, 420, 1.5, 8, 0, 0.1) + water(0.12, 0.3, 120, 0.8, 2.5, -7)
    s['surface'] = water(0, 0.45, 900, 1, 6, 0) + air(0, 0.35, [[0, 700], [0.4, 2800], [1, 1400]], gain=-3, attack=0.3) + water(0.2, 0.6, 60, 0.8, 2.4, -4, 0.05, 3)

    s['glider_open'] = cloth(0, 0.6, 0, 15, 750) + body(0.17, 1, 135, 55, 0.2) + scuff(0.165, 0.12, 1500, 0, attack=0.06) + buckle(0.0, -11) + air(0.2, 0.7, [[0, 700], [0.3, 1300], [1, 600]], gain=-7)
    s['chute_open'] = zip_(0, 0.12, 900, 2600, -8) + cloth(0.03, 0.75, 0, 12, 620) + body(0.2, 3, 150, 45, 0.28) + scuff(0.195, 0.16, 1100, 2, attack=0.04) + air(0.25, 0.8, [[0, 600], [0.3, 1100], [1, 500]], gain=-6)
    s['gear_close'] = cloth(0, 0.36, -1, 18, 800) + air(0, 0.3, [[0, 1500], [1, 400]], gain=-5, attack=0.15) + zip_(0.26, 0.12, 3400, 1400, -8) + buckle(0.38, -3)
    s['suit_ready'] = zip_(0, 0.24, 1100, 4600, -2) + buckle(0.25, -1) + cloth(0.05, 0.2, -9, 20)
    s['suit_open'] = cloth(0, 0.5, 0, 24, 1100, 3400) + scuff(0.02, 0.08, 1700, 1, attack=0.08) + body(0.02, -4, 150, 75, 0.1) + air(0.05, 0.75, [[0, 800], [0.35, 2600], [1, 1300]], gain=-2)

    s['power_pickup'] = air(0, 0.32, [[0, 900], [0.5, 3600], [1, 1800]], gain=-7) + seq(glass, 'G5 B5 D6 G6', 0.06, ring=0.28) + bamboo(0, hz('G4'), -3)
    s['power_lost'] = seq(bamboo, 'D5 B4 G4', 0.1) + air(0, 0.4, [[0, 1500], [1, 400]], gain=-6, attack=0.1)
    s['stage_one'] = bamboo(0, hz('G5'), -1) + glass(0.004, hz('G5'), -2, 0.28)
    s['stage_two'] = bamboo(0, hz('D6'), -4) + glass(0.004, hz('D6'), -1, 0.3) + bell(0.07, hz('G6'), -2, 0.45)
    s['super_jump'] = (body(0, 3, 190, 36, 0.4) + scuff(0, 0.3, 700, 0, attack=0.03) + air(0.02, 1.0, [[0, 350], [0.35, 2700], [1, 700]], q=0.8, gain=2, attack=0.18)
                       + cloth(0.05, 0.6, -4, 19) + rustle(19, 0.03, 0.5, -4, 24, 900, 5000))
    s['super_dash'] = (body(0, 1, 210, 60, 0.18) + [noise(0, 0.5, 'white', env=[[0, 0], [0.01, 1, 'db'], [0.5, 0.003]], filt={'type': 'bandpass', 'cutoff': [[0, 5200], [0.15, 2400], [0.5, 500]], 'q': 0.7}, gain=2)]
                       + cloth(0.02, 0.4, -2, 30, 1000) + rustle(20, 0.02, 0.35, -6, 14))
    s['run_start'] = body(0, -2) + body(0.09, -1) + body(0.17, 0) + scuff(0, 0.05, 1500, -5) + scuff(0.09, 0.05, 1600, -4) + body(0.24, 2, 170, 45, 0.25) + air(0.2, 0.8, [[0, 500], [0.3, 3000], [1, 1100]], q=0.8, gain=1, attack=0.2) + rustle(21, 0.24, 0.4, -5, 20)
    s['run_refill'] = air(0, 0.5, [[0, 700], [0.4, 3000], [1, 1400]], gain=-3) + seq(glass, 'D6 G6', 0.07, 0.04, ring=0.25) + bamboo(0.04, hz('D5'), -3)
    s['run_end'] = scuff(0, 0.42, 1300, 0, 'white', 0.6, 0.12) + rustle(22, 0.02, 0.45, -3, 24, 1100, 5000) + body(0.02, -4) + body(0.24, -7) + air(0, 0.5, [[0, 1700], [1, 380]], gain=-3, attack=0.08)
    s['jump_banked'] = air(0, 0.22, [[0, 2600], [1, 500]], gain=-2, attack=0.5) + buckle(0.18, -3) + glass(0.2, hz('D6'), -3, 0.35)
    s['flow'] = bamboo(0, hz('G4'), 0, 0.05) + glass(0.004, hz('G5'), -7, 0.2)
    s['flow_full'] = seq(bamboo, 'G4 B4 D5 G5', 0.055, gain=-2) + bell(0.2, hz('G6'), -2, 0.5) + air(0, 0.4, [[0, 800], [0.6, 3000], [1, 2000]], gain=-10)
    s['flow_charge'] = (body(0, 0, 160, 50, 0.24) + air(0, 1.0, [[0, 500], [0.35, 3400], [1, 1200]], q=0.8, gain=-1, attack=0.25) + chord(glass, 'G5 D6 B6', 0.05, 0.05, 0, ring=0.6)
                        + bell(0.2, hz('G6'), -3) + cloth(0.05, 0.5, -9, 17))
    s['flow_end'] = air(0, 0.7, [[0, 2400], [1, 380]], gain=0, attack=0.12) + seq(bamboo, 'D5 B4 G4', 0.12, 0.08, gain=-4)

    s['ring'] = bell(0, hz('D6'), 0, 0.3)
    s['coin'] = bar(0, 2093, 0.05, [1, 1.52, 2.44, 3.31], 0.9, -2, 12) + bar(0.055, 2637, 0.16, [1, 1.52, 2.44, 3.31], 0.9, 0, 12)
    s['slice'] = scuff(0, 0.05, 3400, -2, 'white', attack=0.1) + rustle(23, 0.005, 0.07, -3, 7, 1800, 5200) + water(0.02, 0.18, 500, 1.4, 4, -2) + bamboo(0.05, hz('G5'), -3)
    s['bolt'] = rustle(24, 0, 0.16, 0, 16, 3000, 9000) + body(0, -3, 200, 80, 0.12) + seq(bell, 'G6 D7', 0.09, 0.12, gain=-1, ring=0.5) + air(0.05, 0.6, [[0, 1200], [0.4, 4200], [1, 2400]], gain=-8)
    s['piece'] = knock(0, 420, -3) + rustle(25, 0, 0.1, -7) + seq(glass, 'B5 D6 G6', 0.095, 0.05, ring=0.4) + bell(0.33, hz('D6'), -3, 0.6) + bell(0.345, hz('G6'), -5, 0.6)
    s['piece_place'] = scuff(0, 0.05, 2600, -7, 'white') + knock(0.02, 340, 0, 0.022) + knock(0.05, 480, -8) + glass(0.06, hz('G5'), -9, 0.25)
    s['puzzle_done'] = (seq(bamboo, 'G4 B4 D5 G5 B4 D5 G5 B5', 0.105, gain=-1) + chord(bell, 'G5 D6 G6 B6', 0.88, 0.035, 0, ring=1.1) + chord(glass, 'G5 B5 D6', 0.88, 0.02, -2, ring=0.7)
                        + body(0.88, 0, 130, 50, 0.25) + chirp(1.25, 2700, 3700, -13) + chirp(1.36, 3100, 4100, -14) + chirp(1.46, 2800, 3900, -15))
    s['gear_found'] = (knock(0, 150, 0, 0.05) + glide(0.03, 0.22, 210, 330, 'saw', -15, 0.04, filt=bp(900, 2)) + buckle(0.2, -3) + knock(0.29, 118, 1, 0.07) + body(0.29, 1, 130, 50, 0.2)
                       + rustle(26, 0.3, 0.3, -7, 14) + seq(glass, 'D6 G6 B6', 0.09, 0.45, ring=0.4) + chord(bell, 'G5 D6 G6 B6', 0.76, 0.03, 0, ring=1.2) + cloth(0.32, 0.3, -11, 14))
    s['reward'] = seq(bell, 'D6 G6', 0.13, ring=0.45, gain=-1) + chord(bell, 'B6 D7', 0.27, 0.03, -4, ring=0.6) + bamboo(0, hz('G4'), -4)
    s['gate'] = air(0, 0.32, [[0, 700], [0.35, 2900], [1, 1100]], gain=-2) + bell(0.02, hz('G5'), -1, 0.35)
    s['checkpoint'] = seq(bell, 'G5 D6', 0.12, ring=0.6) + bamboo(0, hz('G4'), -3) + bamboo(0.12, hz('D5'), -3) + cloth(0.04, 0.3, -11, 14)
    s['go'] = knock(0, 700, -1, 0.03) + knock(0.1, 700, -1, 0.03) + bell(0.2, hz('D6'), 0, 0.5) + air(0.18, 0.3, [[0, 800], [0.4, 2600], [1, 1200]], gain=-6)
    s['finish'] = (seq(bell, 'D6 D6 G6', 0.12, ring=0.4) + chord(bell, 'G5 B5 D6 G6', 0.42, 0.02, 1, ring=1.1) + body(0.42, 1, 140, 48, 0.25) + cloth(0.4, 0.7, -6, 13)
                   + sprinkle(bell, 6, 'G6 B6 D7', 0.6, 0.7, 7, gain=-9, ring=0.3) + air(0.35, 0.9, [[0, 700], [0.3, 2600], [1, 1200]], gain=-7))
    s['best'] = seq(glass, 'G6 B6 D7', 0.08, ring=0.3) + chord(bell, 'D6 G6 B6', 0.26, 0.03, 1, ring=0.9) + chirp(0.5, 2900, 4100, -12) + chirp(0.6, 3200, 4300, -13)
    s['portal_open'] = (air(0, 1.27, [[0, 220], [0.95, 3200], [1, 1600]], q=0.7, gain=0, attack=0.96) + [rumble(0.2, 160, 1.05, -2, 1.0)] + rustle(27, 0.2, 1.05, -8, 32, 900, 5200)[::-1]
                        + body(1.25, 4, 150, 34, 0.7) + scuff(1.25, 0.5, 600, 2, attack=0.02) + air(1.27, 2.0, [[0, 2800], [0.15, 1900], [1, 500]], q=0.6, gain=-1, attack=0.04)
                        + chord(bell, 'G5 D6 G6 B6', 1.34, 0.09, 2, ring=1.5) + sprinkle(glass, 9, 'G6 A6 B6 D7', 1.7, 1.2, 10, gain=-7, ring=0.4)
                        + chirp(2.2, 2700, 3800, -14) + chirp(2.31, 3000, 4100, -15) + chirp(2.42, 2700, 3700, -16))
    s['portal_beat'] = body(0, 1, 135, 62, 0.18) + bamboo(0.004, hz('G4'), -2, 0.06) + bell(0.006, hz('G5'), -8, 0.3)
    s['portal_leave'] = air(0, 0.75, [[0, 380], [0.8, 4600], [1, 3000]], q=0.7, gain=1, attack=0.78) + cloth(0.05, 0.5, -7, 22) + seq(glass, 'G5 B5 D6 G6 B6', 0.09, 0.15, gain=-6, ring=0.25) + body(0.6, -3, 210, 80, 0.12)
    s['portal_arrive'] = air(0, 0.45, [[0, 4200], [1, 420]], q=0.7, gain=0, attack=0.5) + body(0.33, 1, 150, 46, 0.25) + scuff(0.33, 0.16, 1000, -2, attack=0.05) + bell(0.36, hz('D6'), -5, 0.6) + rustle(28, 0.36, 0.25, -7, 12)

    s['wall_run'] = [noise(0, 2, 'pink', filt=bp(1900, 0.7), gain=-9)] + [e for i in range(20) for e in body(i * 0.1, -3 - i % 2, 170 + 15 * (i % 2), 90, 0.05) + scuff(i * 0.1, 0.05, 1900 + 350 * (i % 3), -2, 'white', attack=0.08)]
    s['slide'] = [noise(0, 2, 'pink', filt=bp(1000, 0.5), gain=-1)] + [noise(0, 2, 'brown', filt=lp(260), gain=-4)] + [e for i in range(30) for e in pebble(i / 15 + 0.011 * (i * 7 % 4), 700 + 130 * (i * 5 % 7), -2 - 2 * (i % 3), 0.006)]
    s['wind'] = [wind(0, 4, 260, 0.3, 0.7, gain=0)] + [noise(0, 4, 'pink', filt={'type': 'bandpass', 'cutoff': [[0, 700], [1.3, 1350], [2.6, 820], [4, 700]], 'q': 0.9}, gain=-4)] + [noise(0, 4, 'white', filt=bp(3600, 0.7), gain=-19)]
    s['charge'] = [noise(0, 2, 'pink', filt={'type': 'bandpass', 'cutoff': [[0, 700], [1, 1100], [2, 700]], 'q': 1.6}, gain=0)] + [tone(0, 2, 196, gain=-8, tremolo={'rate_hz': 7, 'depth': 0.5}), tone(0, 2, 588, gain=-15, tremolo={'rate_hz': 5, 'depth': 0.6})]
    s['super_run'] = [noise(0, 2, 'pink', filt=bp(1200, 0.6), gain=-2)] + [e for i in range(16) for e in body(i * 0.125, 0, 150 + 14 * (i % 2), 70, 0.07) + scuff(i * 0.125, 0.06, 2200, -4, 'white')]
    s['flow_hum'] = [tone(0, 2, 392, gain=-3, tremolo={'rate_hz': 3, 'depth': 0.4}), tone(0, 2, 588, gain=-7, tremolo={'rate_hz': 4, 'depth': 0.5}), tone(0, 2, 1176, gain=-17, tremolo={'rate_hz': 5, 'depth': 0.7}), noise(0, 2, 'pink', filt=bp(1600, 1), gain=-9)]
    return s
