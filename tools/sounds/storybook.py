"""Storybook: a music box, harp strings and glass chimes in a big soft room. E flat major."""
from common import *

TITLE = 'Storybook'
STYLE = {'space': {'size': 1.4, 'decay': 1.3, 'mix': 0.17}, 'tilt_db': -1}


def box(t, f, gain=0, ring=0.22):
    """A tooth of a music box comb, with the pin that plucks it."""
    return bar(t, f, ring, [1, 2.0, 5.9], 0.55, gain, 3) + [noise(t, 0.006, 'white', env=decay(0.006, 0.0008), filt=bp(4200, 2), gain=gain - 19)]


def harp(t, f, gain=0, length=0.9):
    """A soft plucked string. Its top goes first."""
    env = decay(length, 0.003)
    return [tone(t, length, f, 'saw', env=env, filt={'type': 'lowpass', 'cutoff': [[0, min(9000, f * 7), 'exp'], [length * 0.3, f * 1.8, 'exp'], [length, f * 1.1]], 'q': 0.7}, gain=gain - 3),
            tone(t, length, f * 1.001, 'sine', env=env, gain=gain - 5)]


def chime(t, f, gain=0, ring=0.6):
    """Thin glass, hanging."""
    return bar(t, f, ring, [1, 2.76, 5.4], 0.6, gain, 3) + bar(t, f * 1.004, ring * 0.7, [1], 0.5, gain - 8, 2)


def felt(t, gain=0, f=110, length=0.1):
    """A padded hammer."""
    return [thump(t, f * 1.35, f, length, gain, 0.04), noise(t, length * 0.6, 'brown', env=decay(length * 0.6, 0.004), filt=lp(700), gain=gain - 4)]


def breath(t, length, low, high, gain=0, attack=0.5, back=None):
    return air(t, length, [[0, low], [attack, high], [1, back or low * 1.4]], q=1.6, gain=gain, attack=attack)


def page(t, length=0.12, gain=0, cut=2600):
    """A page turning."""
    return [noise(t, length, 'pink', env=[[0, 0, 'cos'], [0.35 * length, 1, 'cos'], [length, 0]], filt={'type': 'bandpass', 'cutoff': [[0, cut * 0.6], [length * 0.5, cut], [length, cut * 1.5]], 'q': 0.9}, gain=gain)]


def choir(t, f, length, gain=0, attack=0.25):
    """A held, hollow voice under the bigger moments."""
    env = [[0, 0, 'cos'], [attack, 1, 'cos'], [length, 0]]
    return [tone(t, length, f * k, 'triangle', env=env, filt=lp(f * 4), gain=gain - 5, vibrato={'rate_hz': 4.6 + r, 'depth_cents': 9}) for k, r in ((1, 0), (1.003, 0.7))]


def dust(seed, t, length, count, gain=0, text='Bb6 C7 Eb7 F7 G7', ring=0.12):
    return sprinkle(box, seed, text, t, length, count, gain=gain, ring=ring)


def make():
    s = {}
    s['hover'] = box(0, hz('Bb6'), ring=0.03)
    s['click'] = felt(0, -4, 190, 0.05) + box(0, hz('Eb6'), 0, 0.07)
    s['back'] = felt(0, -4, 160, 0.05) + box(0, hz('Bb5'), 0, 0.07)
    s['tab'] = page(0, 0.13, 0) + box(0.04, hz('F6'), -4, 0.06)
    s['on'] = box(0, hz('Bb5'), -1, 0.1) + box(0.07, hz('Eb6'), 0, 0.16)
    s['off'] = box(0, hz('Eb6'), -1, 0.1) + box(0.07, hz('Bb5'), 0, 0.16)
    s['pause'] = page(0, 0.14, -4) + seq(harp, 'Bb5 G5 Eb5', 0.055, length=0.6)
    s['resume'] = page(0, 0.12, -5) + seq(harp, 'Eb5 G5 Bb5', 0.05, length=0.6)
    s['equip'] = page(0, 0.14, -2, 1900) + felt(0.1, -4, 170, 0.06) + seq(box, 'Bb5 Eb6 G6', 0.045, 0.1, ring=0.16)
    s['denied'] = harp(0, hz('Eb4'), 0, 0.22) + harp(0.09, hz('D4'), 0, 0.3) + felt(0, -5, 150, 0.06)
    s['cancel'] = harp(0, hz('G5'), -1, 0.2) + harp(0.06, hz('C5'), 0, 0.32) + breath(0, 0.2, 1600, 900, -8, 0.2)

    s['step_grass'] = felt(0, 0, 105, 0.07) + page(0, 0.07, -5, 3000)
    s['step_sand'] = page(0, 0.1, 0, 3600) + felt(0.008, -5, 95, 0.06)
    s['step_stone'] = felt(0, -1, 170, 0.05) + box(0, 1244, -13, 0.02) + page(0, 0.03, -8, 3200)
    s['step_wood'] = felt(0, 0, 140, 0.06) + bar(0, 370, 0.02, [1, 2.7], 0.3, -6)
    s['jump'] = felt(0, -7, 150, 0.05) + breath(0, 0.26, 700, 2100, -1, 0.4) + harp(0.004, hz('Bb4'), -4, 0.3) + harp(0.045, hz('Eb5'), -3, 0.4)
    s['edge_jump'] = breath(0, 0.34, 800, 2900, -2, 0.4) + seq(harp, 'Bb4 Eb5 Bb5', 0.04, gain=-3, length=0.45) + box(0.12, hz('Eb7'), -6, 0.12)
    s['land_soft'] = felt(0, 0, 92, 0.12) + page(0.005, 0.09, -7, 1700)
    s['land_hard'] = felt(0, 3, 62, 0.3) + harp(0, hz('Eb3'), -2, 0.6) + page(0.01, 0.22, -4, 1300) + dust(51, 0.05, 0.3, 5, -14)
    s['wall_kick'] = felt(0, -1, 180, 0.06) + breath(0.01, 0.24, 900, 2600, -2, 0.35) + harp(0.01, hz('F5'), -4, 0.35) + harp(0.05, hz('C6'), -4, 0.4)
    s['vault'] = page(0, 0.2, 0, 2100) + felt(0, -5, 150, 0.05) + harp(0.03, hz('Eb5'), -5, 0.3) + harp(0.09, hz('F5'), -5, 0.35)
    s['crash'] = (felt(0, 3, 58, 0.36) + seq(harp, 'Bb4 G4 E4 C4 A3 F3', 0.065, 0.03, length=0.5, gain=-3) + chord(box, 'E6 F6 B5', 0.02, 0.03, -7) + page(0.02, 0.4, -2, 1300)
                  + felt(0.4, -3, 70, 0.2) + dust(52, 0.2, 0.6, 9, -10))
    s['lava'] = breath(0, 1.0, 5200, 3000, 0, 0.08, 900) + seq(harp, 'Eb5 A5 Eb6', 0.05, gain=-3, length=0.3) + seq(harp, 'D6 G#5 D5 G#4 D4', 0.07, 0.2, gain=-3, length=0.6) + felt(0.05, 0, 60, 0.4) + dust(53, 0.1, 0.8, 14, -9)
    s['respawn'] = breath(0, 0.8, 500, 1900, -5, 0.6) + seq(harp, 'Eb4 Bb4 Eb5 F5 Bb5', 0.07, 0.05, length=0.9, gain=-1) + chime(0.4, hz('Eb6'), -8)
    s['pad'] = felt(0, 1, 78, 0.2) + seq(harp, 'Eb4 Bb4 Eb5 G5 Bb5 Eb6 G6', 0.035, length=0.6, gain=-2) + breath(0.01, 0.6, 500, 3200, -2, 0.4) + chime(0.25, hz('Bb6'), -10)

    s['splash'] = [layer_drops(0, 0.7, 700, 1, 7, 1), noise(0, 0.45, 'pink', env=[[0, 0], [0.014, 1, 'db'], [0.45, 0.002]], filt={'type': 'lowpass', 'cutoff': [[0, 4600], [0.45, 800]], 'q': 0.7}, gain=0)] + felt(0, -1, 72, 0.2) + sprinkle(harp, 54, 'Eb5 G5 Bb5 C6 Eb6', 0.05, 0.35, 6, gain=-6, length=0.4)
    s['stroke'] = [layer_drops(0.02, 0.35, 350, 1.2, 6, -1)] + breath(0, 0.34, 500, 1200, -3, 0.45) + harp(0.08, hz('Eb5'), -12, 0.3)
    s['surface'] = [layer_drops(0, 0.5, 600, 0.9, 5, 0)] + breath(0, 0.32, 700, 2700, -5, 0.4) + seq(harp, 'Bb4 Eb5 G5', 0.05, 0.02, gain=-5, length=0.45)

    s['glider_open'] = (page(0, 0.24, 0, 1500) + felt(0.15, 1, 80, 0.2) + breath(0.12, 0.9, 500, 1700, -2, 0.3) + seq(harp, 'Eb4 Bb4 Eb5 G5 Bb5', 0.05, 0.16, length=1.1, gain=-2) + choir(0.18, hz('Eb4'), 1.2, -5))
    s['chute_open'] = page(0, 0.24, 0, 1200) + felt(0.18, 3, 62, 0.34) + breath(0.16, 0.9, 400, 1400, 0, 0.12) + chord(harp, 'Eb4 Bb4 G5 Eb5', 0.19, 0.018, 0, length=1.2) + choir(0.2, hz('Bb3'), 1.1, -4)
    s['gear_close'] = page(0, 0.2, 0, 1700) + breath(0, 0.36, 1700, 1100, -4, 0.15, 400) + seq(harp, 'Bb5 G5 Eb5', 0.06, 0.05, gain=-5, length=0.4) + felt(0.27, -2, 120, 0.09)
    s['suit_ready'] = page(0, 0.13, -1, 2300) + felt(0.1, -3, 170, 0.06) + seq(box, 'F6 Bb6', 0.08, 0.11, gain=-1, ring=0.16)
    s['suit_open'] = page(0, 0.2, 1, 2400) + breath(0.02, 0.7, 700, 3000, 0, 0.25) + seq(harp, 'F5 Bb5 F6', 0.05, 0.06, gain=-3, length=0.7) + chime(0.2, hz('Bb6'), -11, 0.4)

    s['power_pickup'] = breath(0, 0.5, 900, 3400, -7, 0.5) + seq(harp, 'Eb5 G5 Bb5 D6 Eb6', 0.045, length=0.7, gain=-1) + chime(0.2, hz('G6'), -5) + dust(55, 0.2, 0.4, 6, -12)
    s['power_lost'] = seq(harp, 'C6 Ab5 F5 D5', 0.085, length=0.55) + breath(0, 0.6, 2200, 1500, -7, 0.2, 400)
    s['stage_one'] = chime(0, hz('Eb6'), 0, 0.3) + harp(0, hz('Eb5'), -2, 0.6)
    s['stage_two'] = chime(0, hz('Bb6'), -3, 0.3) + chime(0.065, hz('Eb7'), -2, 0.45) + harp(0, hz('Bb5'), -1, 0.5) + harp(0.065, hz('Eb6'), 0, 0.8) + dust(56, 0.1, 0.4, 6, -11)
    s['super_jump'] = (felt(0, 4, 52, 0.45) + breath(0, 1.1, 350, 3600, 2, 0.3, 700) + seq(harp, 'Eb4 G4 Bb4 D5 Eb5 G5 Bb5 D6 Eb6 G6 Bb6', 0.034, 0.01, length=0.8, gain=-1) + choir(0, hz('Eb4'), 1.0, -4, 0.1)
                       + dust(57, 0.35, 0.8, 12, -8))
    s['super_dash'] = felt(0, 2, 84, 0.2) + breath(0, 0.6, 5200, 3400, 3, 0.06, 500) + seq(harp, 'Bb6 F6 D6 Bb5 F5 D5', 0.022, length=0.5, gain=-1) + chime(0, hz('Bb6'), -7, 0.4) + dust(58, 0.05, 0.5, 10, -9)
    s['run_start'] = seq(harp, 'Eb4 F4 G4 Bb4 C5 Eb5 F5 G5', 0.032, length=0.5, gain=-2) + felt(0.25, 2, 74, 0.25) + chord(harp, 'Eb5 Bb5 G5', 0.26, 0.012, 0, length=0.9) + breath(0.15, 0.9, 600, 3200, 0, 0.25) + dust(59, 0.28, 0.6, 9, -9)
    s['run_refill'] = seq(harp, 'Bb5 Eb6 G6', 0.045, length=0.6) + chime(0.09, hz('Bb6'), -5, 0.35) + breath(0, 0.4, 900, 2900, -7, 0.4)
    s['run_end'] = seq(harp, 'G5 F5 Eb5 C5 Bb4', 0.075, length=0.5, fade=-0.8) + breath(0, 0.6, 2300, 1500, -3, 0.12, 400) + felt(0.38, -4, 90, 0.12)
    s['jump_banked'] = breath(0, 0.22, 2600, 1300, -4, 0.3, 700) + felt(0.14, -5, 150, 0.07) + seq(box, 'Bb5 F6 Bb6', 0.07, 0.14, ring=0.25)
    s['flow'] = harp(0, hz('Eb5'), 0, 0.5) + box(0.004, hz('Eb6'), -7, 0.16)
    s['flow_full'] = seq(harp, 'Bb5 C6 Eb6 G6', 0.055, length=0.7) + chime(0.165, hz('Bb6'), -3, 0.6) + dust(60, 0.2, 0.5, 8, -10)
    s['flow_charge'] = (felt(0, 1, 66, 0.3) + seq(harp, 'Eb4 Bb4 Eb5 F5 G5 Bb5 D6 Eb6', 0.036, length=1.1, gain=-1) + choir(0.05, hz('Eb4'), 1.6, -2) + choir(0.05, hz('G4'), 1.6, -5) + choir(0.05, hz('Bb4'), 1.6, -4)
                        + chime(0.28, hz('G6'), -4, 0.8) + breath(0, 0.9, 600, 3200, -6, 0.4) + dust(61, 0.3, 0.9, 14, -9))
    s['flow_end'] = seq(harp, 'Eb6 Bb5 G5 Eb5', 0.095, length=0.7, fade=-0.8) + breath(0, 0.8, 2000, 1400, -5, 0.15, 350)

    s['ring'] = box(0, hz('Bb5'), -2, 0.1) + box(0.05, hz('Eb6'), 0, 0.26) + chime(0.05, hz('Bb6'), -14, 0.3)
    s['coin'] = chime(0, hz('G6'), -2, 0.12) + chime(0.05, hz('C7'), 0, 0.3)
    s['slice'] = harp(0, hz('C6'), 0, 0.3) + harp(0.04, hz('G6'), -1, 0.4) + page(0, 0.05, -7, 3400)
    s['bolt'] = dust(62, 0, 0.25, 9, -4) + seq(chime, 'Eb6 Bb6 F7', 0.075, 0.1, gain=-1) + breath(0, 0.7, 1200, 4600, -5, 0.4) + felt(0, -4, 110, 0.12)
    s['piece'] = seq(box, 'G5 Bb5 Eb6 F6 Bb6', 0.09, ring=0.35) + harp(0, hz('Eb4'), -3, 1.2) + harp(0.18, hz('Bb4'), -3, 1.1) + chord(chime, 'Eb6 G6', 0.45, 0.03, -3, ring=0.8) + dust(63, 0.45, 0.6, 8, -11)
    s['piece_place'] = felt(0, 0, 150, 0.07) + page(0, 0.05, -7, 2300) + box(0.012, hz('Eb6'), -2, 0.2) + box(0.06, hz('Bb6'), -5, 0.2)
    s['puzzle_done'] = (seq(box, 'Eb5 G5 Bb5 Eb6 D6 Bb5 F6 G6', 0.12, ring=0.35) + harp(0, hz('Eb4'), 0, 1.3) + harp(0.48, hz('G4'), 0, 1.2) + harp(0.72, hz('Bb3'), 0, 1.2)
                        + chord(harp, 'Eb4 Bb4 Eb5 G5 Bb5 Eb6', 0.98, 0.028, 1, length=2.0) + chord(chime, 'Eb6 G6 Bb6 Eb7', 1.0, 0.05, -2, ring=1.1) + choir(0.9, hz('Eb4'), 1.9, -4) + choir(0.9, hz('Bb4'), 1.9, -6) + dust(64, 1.2, 1.1, 14, -9))
    s['gear_found'] = (felt(0, 0, 120, 0.12) + page(0.03, 0.3, -3, 1300) + felt(0.27, 1, 70, 0.25) + breath(0.25, 1.0, 600, 3200, -4, 0.3) + seq(harp, 'Eb5 F5 G5 Bb5 C6 D6 Eb6', 0.05, 0.35, length=0.8)
                       + chord(chime, 'Bb5 Eb6 G6 Bb6', 0.72, 0.05, 0, ring=1.1) + chord(harp, 'Eb4 Bb4 G5 Eb5', 0.72, 0.02, 0, length=1.8) + choir(0.7, hz('Eb4'), 1.7, -4) + dust(65, 0.9, 0.9, 12, -9))
    s['reward'] = seq(box, 'Bb5 Eb6 G6', 0.08, ring=0.3) + chord(chime, 'Bb6 Eb7', 0.24, 0.04, -3, ring=0.8) + chord(harp, 'Eb5 Bb5', 0.24, 0.02, -1, length=1.2) + dust(66, 0.3, 0.6, 7, -11)
    s['gate'] = breath(0, 0.4, 800, 2800, -5, 0.35) + chime(0.01, hz('Eb6'), 0, 0.35) + harp(0.01, hz('Bb5'), -3, 0.6)
    s['checkpoint'] = harp(0, hz('Eb5'), -1, 0.7) + harp(0.09, hz('Bb5'), 0, 0.9) + chime(0.18, hz('Eb6'), -1, 0.7) + dust(67, 0.2, 0.4, 5, -13)
    s['go'] = harp(0, hz('Bb4'), 0, 0.3) + harp(0.11, hz('Bb4'), 0, 0.3) + chord(harp, 'Eb5 Bb5', 0.22, 0.01, 1, length=0.9) + chime(0.22, hz('Eb6'), -2, 0.5)
    s['finish'] = (seq(harp, 'Bb5 Bb5 Eb6 G6', 0.1, length=0.6) + felt(0.4, 1, 64, 0.3) + chord(harp, 'Eb4 Bb4 Eb5 G5 Bb5', 0.4, 0.015, 1, length=1.7) + chord(chime, 'Eb6 G6 Bb6 Eb7', 0.42, 0.04, -1, ring=1.0)
                   + choir(0.35, hz('Eb4'), 1.6, -5) + dust(68, 0.6, 1.0, 16, -7))
    s['best'] = seq(chime, 'G6 Bb6 Eb7', 0.075, ring=0.4) + chord(harp, 'Eb5 G5 Bb5 Eb6', 0.24, 0.02, 0, length=1.3) + dust(69, 0.3, 0.7, 12, -7)
    s['portal_open'] = (breath(0, 1.3, 260, 3000, -1, 0.92) + [e for i, p in enumerate(notes('Eb4 F4 G4 Bb4 C5 Eb5 F5 G5 Bb5 C6 Eb6 F6 G6 Bb6 C7 Eb7')) for e in harp(0.02 + 1.2 * (i / 16) ** 0.8, p, -9 + i * 0.45, 0.6)]
                        + choir(0, hz('Bb3'), 1.4, -7, 1.1) + felt(1.25, 5, 48, 0.7) + breath(1.25, 1.8, 3600, 2600, -2, 0.05, 500) + chord(harp, 'Eb3 Bb3 Eb4 G4 Bb4 Eb5', 1.27, 0.03, 2, length=2.4)
                        + chord(chime, 'Bb5 Eb6 G6 Bb6 Eb7', 1.36, 0.11, 0, ring=1.4) + choir(1.25, hz('Eb4'), 2.3, -2, 0.15) + choir(1.25, hz('G4'), 2.3, -5, 0.15) + choir(1.25, hz('Bb4'), 2.3, -4, 0.15) + dust(70, 1.7, 1.5, 22, -7))
    s['portal_beat'] = felt(0, 1, 86, 0.18) + harp(0, hz('Eb5'), 0, 0.5) + chime(0, hz('Bb6'), -10, 0.25)
    s['portal_leave'] = seq(harp, 'Eb4 G4 Bb4 C5 Eb5 G5 Bb5 C6 Eb6 G6 Bb6 C7 Eb7', 0.046, length=0.55, gain=-3, fade=0.2) + breath(0, 0.8, 400, 4600, 0, 0.78, 3000) + chime(0.6, hz('Eb7'), -4, 0.5)
    s['portal_arrive'] = seq(harp, 'Eb7 Bb6 G6 Eb6 Bb5 G5 Eb5', 0.045, length=0.5, gain=-3) + breath(0, 0.5, 4200, 2600, -2, 0.3, 500) + felt(0.32, 2, 66, 0.28) + chord(harp, 'Eb4 Bb4 Eb5', 0.33, 0.015, 0, length=1.0) + chime(0.38, hz('Bb6'), -8, 0.5)

    s['wall_run'] = [noise(0, 2, 'pink', filt=bp(1900, 0.8), gain=-9)] + [e for i in range(16) for e in harp(i * 0.125, notes('Eb5 Bb4 F5 Bb4')[i % 4], 0, 0.2)]
    s['slide'] = [noise(0, 2, 'pink', filt=bp(1500, 0.8), gain=-2)] + [noise(0, 2, 'brown', filt=lp(300), gain=-8)] + [e for i in range(12) for e in box(i / 6 + 0.02 * (i % 3), notes('Eb6 C6 Bb5 G5')[i % 4], -5, 0.04)]
    s['wind'] = [noise(0, 4, 'pink', filt={'type': 'bandpass', 'cutoff': [[0, 600], [1.4, 1250], [2.7, 760], [4, 600]], 'q': 1.3}, gain=0), wind(0, 4, 240, 0.25, 0.5, gain=-3)]
    s['charge'] = [e for i in range(32) for e in harp(i / 16, notes('Eb4 Bb4 Eb5 G5 F5 Bb4 Eb5 Bb4')[i % 8], 0, 0.22)] + [noise(0, 2, 'pink', filt=bp(1500, 1.6), gain=-13)]
    s['super_run'] = [e for i in range(16) for e in harp(i / 8, notes('Eb4 Bb4 Eb5 Bb4 C4 G4 Eb5 G4')[i % 8], 0, 0.28)] + [noise(0, 2, 'pink', filt=bp(1500, 0.8), gain=-8)]
    s['flow_hum'] = [tone(0, 2, f, 'triangle', filt=lp(1800), gain=g, tremolo={'rate_hz': r, 'depth': 0.4}) for f, g, r in ((311, -2, 2), (466, -4, 3), (622, -8, 2.5))] + [e for i in range(8) for e in box(i / 4, notes('Eb6 Bb6 G6 Bb6')[i % 4], -8, 0.1)]
    return s
