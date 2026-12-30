"""What each place sounds like while nothing is happening. The names are in `src/worlds/ambience.json`.

A place is a `bed` that loops and a few `call`s, which the game plays now and then from different
sides, so nobody hears it come round again. Water is a place of its own, heard near any water."""
from common import *
from common import bp, hp, lp, noise, takes, tone
from sfxkit import wind

# Seconds, for every loop.
LOOP = 20


def wide(text, gain=0.0, filt=None, cents=0, fade=1.0):
    """A stereo bed from one recording. `text` is four moments in it: two for each side."""
    moments = takes(text)
    return [layer for side, pair in ((-0.75, moments[:2]), (0.75, moments[2:]))
            for layer in looped(pair[0]['library'], pair[0]['file'], LOOP, fade, [pair[0]['offset'], pair[1]['offset']], cents=cents, gain=gain, filt=filt or hp(90), pan=side)]


def breeze(gain, band, gusts=0.12, rough=0.25, filt=None):
    """Steady moving air, never quite the same twice."""
    return [wind(0, LOOP, band, rough, gusts, gain=gain, filt=filt or lp(2600), spread=0.8)]


def far(text, length, gain=0.0, cents=0, filt=None, start=0.0):
    """Something heard from a way off: it has no edges, and its top is gone."""
    return cut(text, start, length, gain, cents, filt or bp(2600, 0.35), env=[[0, 0, 'cos'], [min(0.08, length * 0.2), 1], [length * 0.8, 1, 'cos'], [length, 0]])


def gust(length, low, high, gain=0.0, leaves=None):
    """A gust coming past, with whatever it shakes on the way."""
    shape = [[0, 0, 'cos'], [length * 0.45, 1, 'cos'], [length, 0]]
    out = [noise(0, length, 'pink', env=shape, filt={'type': 'bandpass', 'cutoff': [[0, low, 'exp'], [length * 0.45, high, 'exp'], [length, low]], 'q': 0.7}, gain=gain, spread=0.9)]
    return out + (cut(leaves, 0, length, gain - 1, filt=hp(500), env=shape) if leaves else [])


LEAVES = 'd368453@3.6'
SURF = 'd372020@0.8 d372020@13.5 d372020@15 d372020@4'

# (bed, calls). The game plays calls at random, so they are all about equally worth hearing.
PLACES = {
    'highland': (breeze(0, 260, 0.1) + wide('e424740@0.6 e424740@6 e424740@6.2 e424740@1.8', -9, bp(900, 0.5)) + wide('d410959@1 d410959@13 d410959@14 d410959@3', -13, hp(2600)),
                 [far('e122618@0.42', 0.95), far('e122618@2.65', 1.0), far('d427040@0.62', 3.0, -2), far('d427040@11.5', 1.9, -2), far('d242092@7.0', 1.9, -2, 0, hp(2200)), gust(4.5, 350, 1500, 0, LEAVES)]),
    'canyon': (breeze(0, 170, 0.09, 0.35, lp(1700)) + wide('d268955@0.5 d268955@10.8 d268955@9 d268955@2', -17, hp(2500), -300),
               [far('e403294@2.4', 0.75, -5, -200, hp(1500)), far('e403294@4.52', 1.0, -5, -350, hp(1500)), far('d253645@3.45', 0.75, -3, 0, hp(1500)), gust(5, 220, 800), gust(3.5, 300, 1300, -2), far('d400992@1.2', 3.2, -6, -900, bp(1300, 0.6))]),
    'coast': (wide(SURF, 0, lp(2600)) + breeze(-6, 300) + wide('d431748@1 d431748@14 d431748@15 d431748@4', -19, hp(3000)),
              [far('d318092@8.55', 1.6, -1), far('d318092@11.05', 1.3, -2, -100), far('e207131@16.0', 3.0, -1, 0, hp(900)), far('e207131@18.6', 0.75, -1, 0, hp(900)), far('e207131@20.5', 0.9, -1, -150, hp(900)), gust(4.5, 500, 2200, -2, LEAVES)]),
    'forest': (breeze(-3, 230, 0.08) + wide('d392635@0.2 d392635@10.4 d392635@8 d392635@3', -6, hp(1500)) + wide('d431748@1 d431748@14 d431748@15 d431748@4', -13, hp(2500)),
               [far('d389304@0.85', 1.6, -1, -100, bp(1100, 0.4)), far('d389304@6.8', 1.5, -1, 0, bp(1100, 0.4)), far('d152327@3.7', 1.9, -3), far('d152327@11.5', 2.1, -3, -100), far('d427040@15.4', 2.6, -2), gust(4.5, 450, 1900, 0, LEAVES)]),
    'night': (breeze(-2, 190, 0.07) + wide('d220281@1 d220281@13 d220281@14.5 d220281@3', -8, hp(1200)) + wide('d222640@0.2 d222640@2.8 d222640@1.5 d222640@0.6', -17, hp(2000)),
              [far('d259659@3.2', 1.9, 0, -300), far('d259659@8.6', 1.9, 0, -400), far('d176965@3.0', 2.4, -3), far('d240131@5.0', 1.4, -4, -100), far('d253645@7.9', 0.75, -5, 0, hp(1500)), gust(4.5, 300, 1100, -1, LEAVES)]),
    'snow': (breeze(0, 210, 0.13, 0.4) + wide('d407010@0.2 d407010@2.4 d407010@2.2 d407010@0.6', -9, bp(700, 0.4)),
             [far('d400992@1.2', 3.4, -3, -500, bp(1700, 0.6)), far('d400992@4.2', 4.0, -4, -900, bp(1300, 0.6)), far('d237324@6.6', 5.0, -2, -400, bp(1300, 0.5)), gust(5, 260, 1100), gust(3.5, 400, 1900, -2)]),
    'cave': (breeze(-4, 95, 0.06, 0.2, lp(420)) + wide('d405137@1 d405137@14 d405137@15 d405137@4', -13, hp(500)) + [tone(0, LOOP, hz, gain=-14 - i, tremolo={'rate_hz': 0.1 + 0.05 * i, 'depth': 0.6}) for i, hz in enumerate((62, 93))],
             # Drops, each answered by the walls.
             [[layer for i, (wait, down) in enumerate(((0, 0), (0.11, -9), (0.27, -14), (0.52, -20))) for layer in far(f'e108456@{at}', 0.3, down, cents, hp(300), wait)] for at, cents in ((1.1, 0), (2.68, -200), (6.08, 150), (7.78, -350), (11.48, 0))]),
    'storm': (wide('d118514@0.6 d118514@1.9 d118514@1.7 d118514@0.9', 0, hp(150)) + breeze(-3, 240, 0.14, 0.4),
              [far('d187772@3.0', 7.0, 0, 0, lp(900)), far('d187772@9.8', 5.0, 0, -200, lp(700)), far('d253953@0.78', 4.0, -1, -600, lp(500)), gust(4.5, 300, 1300, -2, LEAVES)]),
}
WATER = {
    # A lake against its bank, the sea on its shore, and either from underneath.
    'lake': wide('e364694@0.5 e364694@9.5 e364694@10.4 e364694@3', 0, hp(200)) + wide('e350759@0.3 e350759@8.4 e350759@7 e350759@3', -4, hp(250)),
    'shore': wide('d425074@0.2 d425074@8.8 d425074@8 d425074@3', 0) + wide(SURF, -5) + wide('d392647@2 d392647@13 d392647@14.5 d392647@5', -6),
    'under': wide('e364694@0.5 e364694@9.5 e364694@10.4 e364694@3', 0, lp(420), -700, 0.8) + [noise(0, LOOP, 'brown', filt=lp(260), gain=-2, spread=0.7)] + wide('d411761@0.4 d411761@8.4 d411761@7.6 d411761@2', -13, lp(900), -900, 0.6),
}

# Lava, thick enough that each bubble takes its time, with something burning at the edges.
LAVA = (wide('d55246@1 d55246@12 d55246@15 d55246@4.5', 0, bp(480, 0.6), -900) + wide('d150359@5 d150359@14 d150359@13 d150359@4.5', -10, bp(1100, 0.4)) + [noise(0, LOOP, 'brown', filt=lp(170), gain=-8, spread=0.6)]
        + [{**glide(at, 0.2, low, low * 2.2, gain=down, attack=0.03)[0], 'pan': side} for at, low, down, side in ((1.9, 75, -9, -0.4), (4.6, 100, -12, 0.5), (5.0, 70, -10, 0.3), (8.8, 85, -11, -0.6), (12.1, 65, -9, 0.1), (15.3, 110, -13, 0.6), (17.4, 80, -10, -0.2))])

# Level in dB against the loudest sound in the game. Footsteps are at -21.
BED, CALL, NEAR = -27, -26, -23


def _place(bed, calls):
    return {'bed': ('ambience', BED, LOOP, bed), **{f'call_{i + 1}': ('ambience', CALL, None, layers) for i, layers in enumerate(calls)}}


FILES = {**{name: _place(*place) for name, place in PLACES.items()}, 'water': {k: ('ambience', NEAR, LOOP, v) for k, v in WATER.items()}, 'lava': {'lava': ('ambience', NEAR, LOOP, LAVA)}}
