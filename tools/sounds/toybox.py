"""Toybox: wooden blocks, marimba, corks, springs and a slide whistle. C major."""
from common import *

TITLE = 'Toybox'
STYLE = {'space': {'size': 0.5, 'decay': 0.3, 'mix': 0.08}, 'tilt_db': 0}


def mar(t, f, gain=0, ring=0.13):
    """A marimba bar, tuned the way real ones are, with the knock of the mallet."""
    return bar(t, f, ring, [1, 3.98, 9.4], 0.45, gain) + [
        noise(t, 0.012, 'pink', env=decay(0.012, 0.001), filt=bp(1500, 1), gain=gain - 13)]


def toy(t, f, gain=0, ring=0.3):
    """A little metal xylophone."""
    return bar(t, f, ring, [1, 2.76, 5.4], 0.75, gain)


def block(t, f, gain=0, ring=0.02):
    return bar(t, f, ring, [1, 2.42, 4.3, 6.1], 0.7, gain, detune=20)


def pop(t, f, gain=0, up=2.1, length=0.09):
    """A cork, or a finger out of a cheek. Below 1, `up` makes it a gulp."""
    return glide(t, length, f, f * up, gain=gain, attack=0.002, at=0.55)


def felt(t, gain=0, cut=700, length=0.09):
    return [noise(t, length, 'brown', env=decay(length, 0.003), filt=lp(cut), gain=gain)]


def drum(t, f, gain=0, ring=0.09):
    return bar(t, f, ring, [1, 1.59, 2.14, 2.3], 0.35, gain) + [thump(t, f * 1.6, f * 0.8, ring * 3, gain=gain - 4)]


def whistle(t, length, low, high, gain=0, at=0.8):
    """A slide whistle, with its breath."""
    env = [[0, 0, 'cos'], [0.02, 1], [length - 0.05, 0.8, 'cos'], [length, 0]]
    wave = {'vibrato': {'rate_hz': 7, 'depth_cents': 30}}
    return (glide(t, length, low, high, gain=gain, at=at, env=env, **wave)
            + glide(t, length, low * 2, high * 2, gain=gain - 17, at=at, env=env, **wave)
            + air(t, length, [[0, low * 2], [at, high * 2], [1, high * 2]], q=3, gain=gain - 21))


def shaker(t, gain=0, length=0.06, cut=5200):
    return [noise(t, length, 'white', env=[[0, 0, 'cos'], [0.3 * length, 1, 'cos'], [length, 0]], filt=bp(cut, 1), gain=gain)]


def ratchet(t, count, gap, low, high, gain=0):
    out = []
    for i in range(count):
        out += block(t + i * gap, low * (high / low) ** (i / max(1, count - 1)), gain=gain, ring=0.009)
    return out


def make():
    s = {}
    s['hover'] = block(0, hz('G5'), ring=0.012)
    s['click'] = pop(0, 480) + block(0, 960, -9)
    s['back'] = pop(0, 760, up=0.5) + block(0, 640, -9)
    s['tab'] = block(0, hz('C6')) + block(0.045, hz('G6'), -2)
    s['on'] = mar(0, hz('C5'), -2) + mar(0.07, hz('G5'))
    s['off'] = mar(0, hz('G5'), -2) + mar(0.07, hz('C5'))
    s['pause'] = seq(mar, 'G5 E5 C5', 0.065) + felt(0.13, -8)
    s['resume'] = seq(mar, 'C5 E5 G5', 0.055) + pop(0.12, 520, -8)
    s['equip'] = ratchet(0, 5, 0.022, 700, 1500, -5) + pop(0.13, 420, 0) + mar(0.14, hz('C6'), -4)
    s['denied'] = block(0, 300, 0, 0.035) + block(0.095, 252, 0, 0.04) + felt(0.095, -8)
    s['cancel'] = block(0, 640, -8) + whistle(0, 0.17, 760, 380, -2) + block(0.16, 420, -6)

    s['step_grass'] = felt(0, 0, 620, 0.08) + shaker(0.004, -5, 0.05, 3000) + block(0, 270, -15)
    s['step_sand'] = shaker(0, 0, 0.09, 4300) + felt(0.01, -5, 500)
    s['step_stone'] = block(0, 880, 0, 0.011) + felt(0, -7, 900, 0.05)
    s['step_wood'] = block(0, 330, 0, 0.028) + felt(0, -8, 700, 0.05)
    s['jump'] = glide(0, 0.2, 260, 640, 'triangle', at=0.6) + pop(0, 300, -7) + felt(0, -10)
    s['edge_jump'] = block(0, hz('C6'), -4) + glide(0.01, 0.24, 330, 990, 'triangle', at=0.6) + toy(0.06, hz('G6'), -11, 0.12)
    s['land_soft'] = felt(0, 0, 600, 0.11) + block(0.004, 240, -5, 0.03)
    s['land_hard'] = drum(0, 105, 0, 0.1) + block(0.005, 300, -6, 0.04) + block(0.07, 520, -13) + block(0.115, 640, -17)
    s['wall_kick'] = block(0, 420, -3, 0.02) + felt(0, -5, 1200) + glide(0.015, 0.2, 340, 860, 'triangle', at=0.5, gain=-2)
    s['vault'] = block(0, 460, -4) + air(0, 0.2, [[0, 700], [0.6, 2100], [1, 900]], gain=-9) + mar(0.085, hz('E5'), -5, 0.07)
    s['crash'] = (drum(0, 92, 0, 0.13) + ratchet(0.07, 9, 0.052, 980, 260, -7)
                  + wobble(0.16, 0.75, 150, 13, 0.32, 3, gain=-5) + drum(0.42, 130, -9) + block(0.6, 420, -12) + block(0.7, 360, -15))
    s['lava'] = (whistle(0, 0.34, 430, 1350, -2) + air(0.02, 0.9, [[0, 5200], [0.4, 3400], [1, 1200]], q=0.8, gain=-9, attack=0.1)
                 + grains(3, 0.05, 0.7, 18, 900, 4200, gain=-9) + wobble(0.32, 0.55, 210, 15, 0.4, 3, gain=-6))
    s['respawn'] = pop(0, 300, -3) + pop(0.075, 400, -3) + pop(0.15, 540, -2) + seq(toy, 'C6 G6', 0.07, 0.2, gain=-5, ring=0.2)
    s['pad'] = wobble(0, 0.75, 130, 17, 0.45, 3.5, gain=0, rise=1.3) + drum(0, 150, -5) + whistle(0.04, 0.42, 320, 1250, -8)

    s['splash'] = (felt(0, -3, 900, 0.12) + [layer_drops(0, 0.6, 1400, 1.2, 7, 0)] + pop(0.02, 170, -3, 0.5, 0.16)
                   + pop(0.17, 330, -9) + pop(0.25, 450, -12) + air(0, 0.4, [[0, 900], [0.2, 3400], [1, 900]], gain=-7, attack=0.08))
    s['stroke'] = [layer_drops(0.02, 0.3, 500, 1, 6, -2)] + air(0, 0.3, [[0, 500], [0.5, 1300], [1, 500]], gain=-4) + pop(0.12, 340, -9)
    s['surface'] = pop(0, 260, -2) + pop(0.06, 380, -5) + [layer_drops(0.03, 0.4, 700, 0.8, 4, -3)] + air(0, 0.25, [[0, 800], [1, 2600]], gain=-9)

    s['glider_open'] = (felt(0, -2, 500, 0.16) + air(0, 0.42, [[0, 350], [0.4, 1700], [1, 700]], gain=-1, attack=0.25)
                        + pop(0.16, 240, 0, 1.8, 0.12) + seq(mar, 'C5 G5 C6', 0.075, 0.17, gain=-5))
    s['chute_open'] = (air(0, 0.3, [[0, 400], [0.7, 2600], [1, 900]], gain=-3, attack=0.7) + drum(0.2, 118, 0, 0.12)
                       + pop(0.2, 200, -2, 1.7, 0.14) + wobble(0.23, 0.5, 260, 11, 0.16, 3, gain=-10) + mar(0.24, hz('C5'), -7) + mar(0.24, hz('G5'), -8))
    s['gear_close'] = air(0, 0.3, [[0, 1700], [1, 350]], gain=-2, attack=0.12) + ratchet(0.1, 7, 0.024, 1300, 620, -8) + pop(0.29, 520, -3, 0.5)
    s['suit_ready'] = ratchet(0, 8, 0.021, 620, 1500, -3) + pop(0.18, 420, -2) + block(0.19, 1200, -6)
    s['suit_open'] = (air(0, 0.45, [[0, 500], [0.35, 2600], [1, 1000]], gain=0, attack=0.2) + felt(0.05, -3, 600, 0.14)
                      + whistle(0.05, 0.3, 420, 980, -7) + seq(mar, 'E5 B5', 0.07, 0.22, gain=-6))

    s['power_pickup'] = pop(0, 340, -4) + seq(mar, 'C5 E5 G5 C6', 0.055, 0.03) + toy(0.2, hz('E6'), -7)
    s['power_lost'] = seq(mar, 'A4 F4 D4', 0.095, ring=0.1) + whistle(0.05, 0.34, 640, 260, -11)
    s['stage_one'] = mar(0, hz('E5'), 0, 0.18) + toy(0, hz('E6'), -8, 0.18) + pop(0, 380, -9)
    s['stage_two'] = seq(mar, 'B5 E6', 0.07, ring=0.17) + toy(0.07, hz('B6'), -7) + block(0.07, 1300, -9)
    s['super_jump'] = (drum(0, 84, 0, 0.16) + wobble(0, 0.85, 140, 19, 0.5, 3.5, gain=-2, rise=2)
                       + whistle(0.03, 0.7, 300, 1900, -7) + air(0, 0.7, [[0, 400], [0.4, 2800], [1, 1200]], gain=-6, attack=0.12))
    s['super_dash'] = (drum(0, 120, -1, 0.1) + air(0, 0.45, [[0, 3800], [0.25, 2200], [1, 500]], gain=-1, attack=0.06)
                       + whistle(0, 0.3, 1500, 420, -7, 0.7) + ratchet(0.03, 8, 0.02, 1500, 520, -9))
    s['run_start'] = (ratchet(0, 9, 0.032, 420, 1250, -4) + drum(0.29, 125, 0) + air(0.2, 0.45, [[0, 500], [0.3, 2600], [1, 900]], gain=-4, attack=0.25)
                      + seq(mar, 'G5 C6', 0.06, 0.29, gain=-4))
    s['run_refill'] = ratchet(0, 5, 0.026, 620, 1250, -7) + seq(mar, 'G5 C6 E6', 0.05, 0.08, gain=-1)
    s['run_end'] = ratchet(0, 8, 0.05, 900, 300, -3) + whistle(0, 0.42, 620, 210, -9) + felt(0.4, -5)
    s['jump_banked'] = pop(0, 620, -3, 0.45, 0.12) + block(0.09, 700, -4) + seq(toy, 'E6 B6', 0.08, 0.1, gain=-4, ring=0.2)
    s['flow'] = mar(0, hz('C5'), 0, 0.12) + toy(0.004, hz('C6'), -10, 0.12)
    s['flow_full'] = seq(mar, 'G5 C6 E6 G6', 0.06, fade=0.5) + toy(0.18, hz('C7'), -8, 0.25)
    s['flow_charge'] = (drum(0, 110, -1) + seq(mar, 'C5 E5 G5 C6 E6', 0.05, gain=-1) + chord(toy, 'C6 E6 G6', 0.26, 0.012, -3)
                        + air(0, 0.7, [[0, 500], [0.5, 3400], [1, 1500]], gain=-9))
    s['flow_end'] = seq(mar, 'E5 C5 G4', 0.1, fade=-1) + air(0, 0.4, [[0, 2200], [1, 500]], gain=-12, attack=0.1)

    s['ring'] = mar(0, hz('G5'), -3, 0.1) + toy(0.035, hz('C6'), 0, 0.2)
    s['coin'] = toy(0, hz('B5'), -2, 0.1) + toy(0.06, hz('E6'), 0, 0.24)
    s['slice'] = pop(0, 420, -1, 1.9) + mar(0.03, hz('A5'), -2, 0.1) + mar(0.075, hz('E6'), -4, 0.09)
    s['bolt'] = ratchet(0, 6, 0.025, 800, 2100, -7) + seq(toy, 'C6 G6 C7', 0.06, 0.1, ring=0.25) + drum(0, 160, -7)
    s['piece'] = pop(0, 300, -2) + seq(mar, 'E5 G5 C6', 0.075, 0.05) + seq(toy, 'E6 G6 C7', 0.075, 0.3, gain=-3)
    s['piece_place'] = block(0, 520, 0, 0.03) + felt(0, -4, 900) + mar(0.02, hz('C5'), -4) + toy(0.05, hz('C6'), -9)
    s['puzzle_done'] = (seq(mar, 'C5 E5 G5 C6 G5 C6 E6 G6', 0.1) + chord(mar, 'C5 G5 E6 C6', 0.86, 0.012, 0) + chord(toy, 'C6 E6 G6 C7', 0.86, 0.025, -3)
                        + drum(0, 120, -5) + drum(0.4, 120, -5) + drum(0.86, 100, -1, 0.14) + ratchet(0.62, 6, 0.035, 900, 1700, -11))
    s['gear_found'] = (block(0, 240, -1, 0.05) + ratchet(0.05, 5, 0.05, 340, 520, -5) + drum(0.32, 110, -1) + pop(0.32, 240, -1, 2.6, 0.13)
                       + seq(mar, 'G5 C6 E6 G6', 0.085, 0.42) + chord(toy, 'C6 E6 G6 C7', 0.8, 0.02, -2) + chord(mar, 'C5 G5 C6', 0.8, 0.01, 0))
    s['reward'] = seq(mar, 'C6 G5 C6 E6', 0.085) + chord(toy, 'G6 C7', 0.34, 0.03, -5) + pop(0.26, 420, -8)
    s['gate'] = mar(0, hz('E5'), -1) + mar(0.055, hz('B5')) + air(0, 0.25, [[0, 900], [0.4, 2600], [1, 1200]], gain=-12)
    s['checkpoint'] = seq(mar, 'G5 C6 G6', 0.085) + toy(0.17, hz('C7'), -8) + block(0, 700, -10)
    s['go'] = drum(0, 150, -3) + seq(mar, 'C5 C5 G5', 0.09, fade=1) + toy(0.18, hz('G6'), -7)
    s['finish'] = (drum(0, 120, -2) + seq(mar, 'G5 G5 C6 E6', 0.1) + chord(mar, 'C5 G5 C6 E6', 0.46, 0.01, 1) + drum(0.46, 98, 0, 0.14)
                   + sprinkle(toy, 5, 'C6 E6 G6 C7', 0.5, 0.75, 11, gain=-6, ring=0.2) + whistle(0.1, 0.34, 520, 1560, -11))
    s['best'] = seq(toy, 'E6 G6 C7 G6 C7', 0.075, ring=0.22) + chord(mar, 'C6 E6 G6', 0.38, 0.012, 0) + drum(0.38, 125, -4)
    s['portal_open'] = (ratchet(0, 26, 0.047, 300, 1750, -8) + whistle(0.1, 1.15, 240, 1320, -10, 0.95) + drum(1.25, 76, 1, 0.22)
                        + wobble(1.25, 0.9, 170, 15, 0.4, 3, gain=-6, rise=1) + chord(mar, 'C5 G5 C6 E6', 1.27, 0.03, 0)
                        + chord(toy, 'C6 G6 C7', 1.33, 0.05, -2) + sprinkle(toy, 8, 'C6 D6 E6 G6 C7', 1.6, 1.5, 15, gain=-6, ring=0.25))
    s['portal_beat'] = drum(0, 135, -2) + mar(0, hz('C5'), 0, 0.15) + block(0.005, 900, -10)
    s['portal_leave'] = (pop(0, 260, -3) + whistle(0.02, 0.62, 330, 2300, -3, 0.9) + ratchet(0.05, 16, 0.033, 420, 2200, -10)
                         + air(0, 0.7, [[0, 500], [0.8, 4200], [1, 3000]], gain=-7, attack=0.7) + pop(0.63, 900, -4))
    s['portal_arrive'] = whistle(0, 0.36, 1700, 420, -5) + pop(0.33, 300, -2) + drum(0.36, 120, -1) + seq(mar, 'G5 C6', 0.075, 0.38, gain=-3)

    s['wall_run'] = [e for i in range(16) for e in block(i * 0.125, 430 if i % 2 else 540, -3 - 3 * (i % 2), 0.014)] + [noise(0, 2, 'pink', filt=bp(1500, 1), gain=-17)]
    s['slide'] = [noise(0, 2, 'pink', filt=bp(1100, 0.8), gain=-6)] + [e for i in range(16) for e in block(i / 8, 330 + 45 * (i * 7 % 5), -1, 0.014)]
    s['wind'] = [wind(0, 4, 320, 0.22, 0.6)] + [noise(0, 4, 'pink', filt={'type': 'bandpass', 'cutoff': [[0, 900], [1.6, 1500], [2.9, 1050], [4, 900]], 'q': 2}, gain=-7)]
    s['charge'] = [e for i in range(32) for e in block(i / 16, 620 if i % 2 else 780, -5, 0.012)] + [tone(0, 2, 220, 'triangle', gain=-9, vibrato={'rate_hz': 8, 'depth_cents': 60})]
    s['super_run'] = [e for i in range(32) for e in block(i / 16, [520, 390, 650, 390][i % 4], -3 - 4 * (i % 2), 0.012)] + [
        noise(0, 2, 'pink', filt=bp(1300, 0.9), gain=-9)]
    s['flow_hum'] = [e for i, p in enumerate(notes('C5 G5 C6 G5 E5 G5 C6 G5')) for e in mar(i * 0.25, p, -2, 0.12)] + [tone(0, 2, 262, 'sine', gain=-12)]
    return s
