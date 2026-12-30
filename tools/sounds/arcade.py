"""Arcade: nothing but the voices of an old console, through its own output filter. E major."""
from common import *

TITLE = 'Arcade'
STYLE = {'tilt_db': 0}
CHAIN = {'console': {'model': 'famicom'}}
FRAME = 1 / 60


def fall(length, hold=0.0, to=0.0):
    return [[0, 1], [hold, 1], [length, to]] if hold else [[0, 1], [length, to]]


def sq(t, f, gain=0, length=0.12, duty=0.25, hold=0.0, to=0.0):
    return [chip(t, length, f, 'pulse', duty, env=fall(length, hold, to), gain=gain)]


def tri(t, f, gain=0, length=0.12):
    return [chip(t, length, f, 'triangle', env=[[0, 1], [length * 0.8, 1], [length, 0]], gain=gain)]


def hiss(t, length, rates, gain=0, env=None):
    """The noise voice. `rates` are [share of the length, clock rate]."""
    curve = rates if isinstance(rates, (int, float)) else [[round(p * length, 4), r, 'exp'] for p, r in rates]
    return [chip(t, length, curve, 'noise', env=env or fall(length), gain=gain)]


def arp(t, text, length, gain=0, duty=0.25, frames=2, hold=None):
    """One voice running round a chord so fast it sounds like all of it at once."""
    pool, curve, at, i = notes(text), [], 0.0, 0
    while at < length - 1e-6:
        curve.append([round(at, 4), pool[i % len(pool)], 'hold'])
        at += frames * FRAME
        i += 1
    curve.append([length, curve[-1][1]])
    return [chip(t, length, curve, 'pulse', duty, env=fall(length, hold if hold is not None else length * 0.3), gain=gain)]


def run(t, text, gap, gain=0, duty=0.25, tail=0.14, echo=-9):
    """A line of notes, each cutting off the last, with a quiet echo on a second voice."""
    out, names = [], text.split()
    for i, name in enumerate(names):
        end = i == len(names) - 1
        long = tail if end else gap
        out += sq(t + i * gap, hz(name), gain, long, duty, hold=0 if end else gap * 0.6, to=0 if end else 0.4)
        if echo is not None:
            out += sq(t + i * gap + 0.075, hz(name), gain + echo, long, 0.125)
    return out


def sweep(t, length, low, high, gain=0, duty=0.5, hold=0.4):
    return [chip(t, length, [[0, low, 'exp'], [length, high]], 'pulse', duty, env=fall(length, hold * length), gain=gain)]


def boom(t, length, gain=0, low=130, high=40):
    return [chip(t, length, [[0, low, 'exp'], [length * 0.7, high]], 'triangle', env=[[0, 1], [length * 0.8, 1], [length, 0]], gain=gain)]


def make():
    s = {}
    s['hover'] = sq(0, hz('B5'), length=0.035)
    s['click'] = sq(0, hz('E5'), length=0.035, hold=0.02, to=0.5) + sq(0.033, hz('B5'), length=0.06)
    s['back'] = sq(0, hz('B5'), length=0.035, hold=0.02, to=0.5) + sq(0.033, hz('E5'), length=0.07)
    s['tab'] = sq(0, hz('F#5'), length=0.03, duty=0.125) + sq(0.033, hz('C#6'), length=0.05, duty=0.125)
    s['on'] = run(0, 'E5 G#5 B5', 0.035, tail=0.09, echo=None)
    s['off'] = run(0, 'B5 G#5 E5', 0.035, tail=0.09, echo=None)
    s['pause'] = run(0, 'E6 B5 E6 B5', 0.055, duty=0.5, tail=0.12, echo=None)
    s['resume'] = run(0, 'B5 E6', 0.055, duty=0.5, tail=0.14, echo=None)
    s['equip'] = hiss(0, 0.04, 60000, -6) + run(0.03, 'E5 B5 E6 G#6', 0.035, tail=0.13)
    s['denied'] = sq(0, hz('E3'), 0, 0.07, 0.5, 0.05, 0.5) + sq(0.09, hz('D#3'), 0, 0.12, 0.5, 0.06)
    s['cancel'] = sweep(0, 0.12, hz('B4'), hz('E4'), 0, 0.25)

    s['step_grass'] = hiss(0, 0.045, 70000) + boom(0, 0.03, -9, 160, 90)
    s['step_sand'] = hiss(0, 0.065, [[0, 250000], [1, 110000]], 0, [[0, 0.5], [0.02, 1], [0.065, 0]])
    s['step_stone'] = hiss(0, 0.022, 200000, -2) + sq(0, 620, -6, 0.022, 0.5)
    s['step_wood'] = tri(0, 230, 0, 0.035) + hiss(0, 0.025, 33000, -4)
    s['jump'] = sweep(0, 0.19, 290, 830, 0, 0.5, 0.5)
    s['edge_jump'] = sweep(0, 0.12, 330, 990, 0, 0.5, 0.8) + run(0.11, 'E6 B6', 0.035, -3, tail=0.1, echo=None)
    s['land_soft'] = hiss(0, 0.05, 45000, -2) + boom(0, 0.06, 0, 190, 90)
    s['land_hard'] = hiss(0, 0.2, [[0, 60000], [1, 9000]], 0) + boom(0, 0.17, 0, 210, 45)
    s['wall_kick'] = hiss(0, 0.035, 80000, -1) + sweep(0.017, 0.16, 440, 1180, 0, 0.25, 0.4)
    s['vault'] = hiss(0, 0.03, 50000, -4) + sweep(0, 0.07, 392, 587, -2, 0.25, 0.8) + sweep(0.075, 0.1, 523, 784, 0, 0.25, 0.3)
    s['crash'] = (hiss(0, 0.6, [[0, 90000], [0.3, 25000], [1, 4500]], 0) + boom(0, 0.3, 0, 240, 40)
                  + [e for i in range(6) for e in sweep(0.08 + i * 0.09, 0.08, 520 * 0.82 ** i, 260 * 0.82 ** i, -4 - i * 0.7, 0.5)])
    s['lava'] = (sweep(0, 0.16, 440, 1500, -1, 0.25, 0.8) + sweep(0.16, 0.5, 1500, 130, -2, 0.25, 0.6)
                 + hiss(0.1, 0.7, [[0, 300000], [1, 40000]], -4))
    s['respawn'] = arp(0, 'E5 G#5 B5', 0.12, -3) + arp(0.12, 'A5 C#6 E6', 0.12, -2) + arp(0.24, 'B5 E6 G#6', 0.26)
    s['pad'] = boom(0, 0.09, 0, 300, 90) + sweep(0.02, 0.42, 180, 1500, 0, 0.5, 0.5) + sweep(0.05, 0.42, 182, 1515, -8, 0.125, 0.5)

    s['splash'] = hiss(0, 0.4, [[0, 440000], [0.25, 120000], [1, 35000]], 0) + [e for i in range(4) for e in sweep(0.06 + i * 0.07, 0.05, 300 + 90 * i, 640 + 160 * i, -5 - i * 2, 0.5)]
    s['stroke'] = hiss(0, 0.17, [[0, 45000], [0.4, 140000], [1, 60000]], -1, [[0, 0], [0.05, 1], [0.17, 0]]) + sweep(0.05, 0.05, 340, 560, -5, 0.5)
    s['surface'] = sweep(0, 0.05, 260, 520, 0, 0.5) + sweep(0.06, 0.05, 390, 780, -1, 0.5) + sweep(0.12, 0.06, 520, 1040, -3, 0.5) + hiss(0, 0.2, 200000, -7)

    s['glider_open'] = hiss(0, 0.2, [[0, 25000], [0.6, 120000], [1, 60000]], -1, [[0, 0.3], [0.1, 1], [0.2, 0]]) + boom(0.1, 0.1, 0, 200, 80) + run(0.13, 'E5 B5 C#6 E6', 0.05, -1, tail=0.24)
    s['chute_open'] = hiss(0, 0.32, [[0, 20000], [0.5, 200000], [1, 25000]], 0, [[0, 0.2], [0.16, 1], [0.32, 0]]) + boom(0.16, 0.2, 0, 260, 50) + arp(0.18, 'E5 B5 E6', 0.3, -2)
    s['gear_close'] = hiss(0, 0.2, [[0, 150000], [1, 16000]], -2) + run(0.04, 'E6 B5 G#5 E5', 0.035, -2, tail=0.08, echo=None)
    s['suit_ready'] = run(0, 'E5 E5 B5', 0.05, 0, 0.125, 0.13) + hiss(0, 0.03, 200000, -5)
    s['suit_open'] = hiss(0, 0.3, [[0, 40000], [0.4, 440000], [1, 110000]], -2, [[0, 0.4], [0.08, 1], [0.3, 0]]) + sweep(0, 0.18, 330, 1320, 0, 0.125, 0.8) + arp(0.18, 'B5 F#6', 0.2, -2)

    s['power_pickup'] = run(0, 'E5 G#5 B5 E6 G#6 B6', 0.034, tail=0.2) + tri(0, hz('E4'), 0, 0.2)
    s['power_lost'] = run(0, 'B5 G5 E5 C5', 0.06, 0, 0.5, 0.16)
    s['stage_one'] = arp(0, 'E5 B5', 0.16) + tri(0, hz('E4'), -2, 0.08)
    s['stage_two'] = arp(0, 'B5 E6', 0.06) + arp(0.06, 'E6 B6', 0.26) + tri(0.06, hz('B4'), -2, 0.12)
    s['super_jump'] = hiss(0, 0.45, [[0, 110000], [0.2, 33000], [1, 220000]], -1) + boom(0, 0.2, 0, 280, 45) + sweep(0.03, 0.6, 160, 2300, 0, 0.5, 0.5) + sweep(0.045, 0.6, 162, 2320, -7, 0.25, 0.5)
    s['super_dash'] = hiss(0, 0.32, [[0, 440000], [0.3, 170000], [1, 22000]], 0) + sweep(0, 0.26, 2400, 220, 0, 0.25, 0.5) + boom(0, 0.16, 0, 320, 60)
    s['run_start'] = [e for i in range(5) for e in sweep(i * 0.05, 0.045, 260 * 1.25 ** i, 420 * 1.25 ** i, -2, 0.25, 0.8)] + arp(0.25, 'E5 B5 E6 G#6', 0.36, 0) + hiss(0.25, 0.3, 160000, -5) + boom(0.25, 0.14, 0)
    s['run_refill'] = sweep(0, 0.05, 420, 660, -1, 0.25) + sweep(0.05, 0.05, 560, 880, -1, 0.25) + arp(0.1, 'B5 E6 G#6', 0.24)
    s['run_end'] = [e for i in range(6) for e in sweep(i * 0.055, 0.05, 620 * 0.8 ** i, 420 * 0.8 ** i, -1 - i, 0.25, 0.8)] + boom(0.33, 0.09, -2)
    s['jump_banked'] = sweep(0, 0.1, 990, 330, -1, 0.25, 0.8) + sq(0.1, hz('E6'), 0, 0.05, 0.125, 0.03) + sq(0.15, hz('B6'), 0, 0.2, 0.125)
    s['flow'] = sq(0, hz('E5'), -1, 0.035, 0.5, 0.03, 0.8) + sq(0.033, hz('B5'), 0, 0.13, 0.25)
    s['flow_full'] = run(0, 'B5 C#6 E6 G#6 B6', 0.045, tail=0.3) + tri(0, hz('E4'), 0, 0.09) + tri(0.18, hz('B4'), 0, 0.16)
    s['flow_charge'] = (arp(0, 'E5 G#5 B5', 0.1) + arp(0.1, 'A5 C#6 E6', 0.1) + arp(0.2, 'B5 E6 G#6 B6', 0.55) + boom(0, 0.14, 0)
                        + tri(0.2, hz('E4'), 0, 0.4) + hiss(0.2, 0.35, [[0, 440000], [1, 110000]], -7))
    s['flow_end'] = arp(0, 'B5 G#5 E5', 0.12) + arp(0.12, 'A5 E5 C#5', 0.12, -1) + arp(0.24, 'E5 B4', 0.22, -2)

    s['ring'] = sq(0, hz('B5'), 0, 0.05, 0.5, 0.04, 0.8) + sq(0.05, hz('G#6'), 0, 0.26, 0.5)
    s['coin'] = sq(0, hz('C#6'), 0, 0.066, 0.25, 0.05, 0.8) + sq(0.066, hz('F#6'), 0, 0.36, 0.25)
    s['slice'] = sweep(0, 0.05, 420, 840, -1, 0.5) + sq(0.05, hz('A5'), 0, 0.04, 0.125, 0.03) + sq(0.09, hz('E6'), 0, 0.2, 0.125)
    s['bolt'] = [e for i in range(4) for e in sweep(i * 0.04, 0.038, 1900 - 220 * i, 900 - 120 * i, -2, 0.125, 0.8)] + arp(0.17, 'E6 B6 G#6', 0.42) + hiss(0, 0.16, 300000, -5)
    s['piece'] = run(0, 'G#5 B5 E6 G#5 B5 E6 A5 C#6 F#6', 0.05, tail=0.12) + run(0.45, 'B5 E6 B6', 0.05, tail=0.4) + tri(0, hz('E4'), 0, 0.14) + tri(0.3, hz('A4'), 0, 0.14) + tri(0.45, hz('B4'), 0, 0.3)
    s['piece_place'] = hiss(0, 0.03, 50000, -2) + tri(0, 180, 0, 0.05) + sq(0.033, hz('E5'), 0, 0.05, 0.25, 0.03) + sq(0.08, hz('E6'), -1, 0.16, 0.25)
    s['puzzle_done'] = (run(0, 'E5 E5 E5 E5', 0.1, tail=0.1, echo=None) + run(0, 'B4 B4 B4 B4', 0.1, -4, 0.5, 0.1, None)
                        + run(0.4, 'G#5 A5 B5 C#6 B5', 0.1, tail=0.1) + arp(0.9, 'E5 G#5 B5 E6', 0.95, 0, 0.25, 2, 0.5) + sq(0.9, hz('B6'), -3, 0.95, 0.5, 0.4)
                        + tri(0, hz('E4'), 0, 0.09) + tri(0.2, hz('E4'), 0, 0.09) + tri(0.4, hz('A3'), 0, 0.28) + tri(0.7, hz('B3'), 0, 0.18) + tri(0.9, hz('E3'), 1, 0.8)
                        + hiss(0.9, 0.3, 300000, -6))
    s['gear_found'] = (sweep(0, 0.1, 160, 210, -2, 0.5) + sweep(0.11, 0.1, 180, 260, -2, 0.5) + hiss(0.23, 0.12, 60000, -1) + boom(0.23, 0.1)
                       + run(0.36, 'E5 F#5 G#5 B5', 0.08, tail=0.08) + arp(0.68, 'A5 C#6 E6', 0.16) + arp(0.84, 'B5 E6 G#6 B6', 0.85, 0, 0.25, 2, 0.45)
                       + tri(0.36, hz('E4'), 0, 0.3) + tri(0.68, hz('A3'), 0, 0.15) + tri(0.84, hz('E4'), 0, 0.7))
    s['reward'] = run(0, 'B5 E6 G#6', 0.07, tail=0.07) + arp(0.21, 'C#6 E6 A6', 0.14) + arp(0.35, 'B5 E6 G#6 B6', 0.5)
    s['gate'] = sq(0, hz('E6'), 0, 0.05, 0.5, 0.04, 0.7) + sq(0.05, hz('B6'), 0, 0.18, 0.5) + hiss(0, 0.1, 440000, -9)
    s['checkpoint'] = run(0, 'E5 B5 E6 B6', 0.066, tail=0.32) + tri(0, hz('E4'), 0, 0.12)
    s['go'] = sq(0, hz('E5'), 0, 0.08, 0.5, 0.06, 0.6) + sq(0.11, hz('E5'), 0, 0.08, 0.5, 0.06, 0.6) + sq(0.22, hz('E6'), 0, 0.34, 0.5, 0.12) + tri(0.22, hz('E4'), 0, 0.2)
    s['finish'] = (run(0, 'B5 B5 B5 E6', 0.085, tail=0.2) + run(0.48, 'C#6 E6', 0.1, tail=0.1) + arp(0.68, 'B5 E6 G#6 B6', 0.85, 0, 0.25, 2, 0.4)
                   + tri(0, hz('E4'), 0, 0.2) + tri(0.255, hz('G#4'), 0, 0.2) + tri(0.48, hz('A4'), 0, 0.18) + tri(0.68, hz('E4'), 0, 0.6) + hiss(0.68, 0.4, [[0, 440000], [1, 90000]], -6))
    s['best'] = arp(0, 'E6 G#6 B6', 0.1) + arp(0.1, 'F#6 A6 C#7', 0.1) + arp(0.2, 'G#6 B6 E7', 0.6, 0, 0.125, 2, 0.3) + tri(0.2, hz('E5'), 0, 0.3)
    s['portal_open'] = ([e for i in range(25) for e in sweep(i * 0.05, 0.045, 150 * 1.085 ** i, 230 * 1.085 ** i, -9 + i * 0.32, 0.25, 0.8)]
                        + hiss(0.6, 0.65, [[0, 9000], [1, 300000]], -5, [[0, 0], [0.62, 1], [0.65, 0]])
                        + hiss(1.25, 0.8, [[0, 110000], [1, 9000]], 0) + boom(1.25, 0.35, 0, 300, 40)
                        + arp(1.3, 'E5 G#5 B5 E6', 0.45, 0, 0.25, 2, 0.4) + arp(1.75, 'A5 C#6 E6 A6', 0.3, 0, 0.25, 2, 0.25) + arp(2.05, 'B5 E6 G#6 B6', 1.2, 0, 0.25, 2, 0.6)
                        + tri(1.62, hz('E4'), 0, 0.12) + tri(1.75, hz('A4'), 0, 0.28) + tri(2.05, hz('E4'), 0, 1.0))
    s['portal_beat'] = sq(0, hz('E5'), 0, 0.14, 0.5, 0.06) + tri(0, hz('E4'), 0, 0.09) + sq(0.075, hz('E5'), -9, 0.12, 0.125)
    s['portal_leave'] = [e for i in range(12) for e in sweep(i * 0.045, 0.04, 260 * 1.17 ** i, 520 * 1.17 ** i, -1, 0.25, 0.8)] + sweep(0.54, 0.16, 1700, 3600, -2, 0.125) + hiss(0.1, 0.55, [[0, 25000], [1, 440000]], -6, [[0, 0], [0.45, 1], [0.55, 0]])
    s['portal_arrive'] = [e for i in range(6) for e in sweep(i * 0.04, 0.036, 1900 * 0.78 ** i, 1000 * 0.78 ** i, -1, 0.25, 0.8)] + hiss(0.24, 0.16, [[0, 90000], [1, 14000]], 0) + boom(0.24, 0.14) + arp(0.3, 'E5 B5 E6', 0.26, -1)

    # A bed can't be one of the console's voices, so these are made of short notes instead.
    s['wall_run'] = [e for i in range(20) for e in hiss(i * 0.1, 0.05, 90000 if i % 2 else 50000, -2) + sq(i * 0.1, 330 if i % 2 else 392, -6, 0.04, 0.25)]
    s['slide'] = [e for i in range(40) for e in hiss(i * 0.05, 0.05, [70000, 45000, 90000, 56000][i % 4], -1, [[0, 1], [0.05, 0.55]])]
    s['wind'] = [noise(0, 4, 'white', filt={'type': 'bandpass', 'cutoff': [[0, 1400], [1.5, 2600], [2.8, 1700], [4, 1400]], 'q': 1.1}, gain=0, )]
    s['charge'] = [e for i in range(40) for e in sq(i * 0.05, notes('E4 B4 E5 B4')[i % 4], 0, 0.045, 0.25, 0.03, 0.5)]
    s['super_run'] = [e for i in range(32) for e in sq(i * 0.0625, notes('E3 E4 B3 E4 G#3 E4 B3 E4')[i % 8], 0, 0.055, 0.25, 0.03, 0.2)] + [e for i in range(16) for e in hiss(i * 0.125, 0.03, 300000, -8)]
    s['flow_hum'] = [e for i in range(32) for e in sq(i * 0.0625, notes('E5 B5 G#5 B5 E6 B5 G#5 B5')[i % 8], 0, 0.06, 0.125, 0.0, 0.3)]
    return s
