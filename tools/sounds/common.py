"""The list of sounds every bank has to make, and the pieces the banks share.

Each bank is a set of layers for every sound below. How loud a sound is compared with the
others belongs here, so changing bank never changes the mix."""
import math
import random

from sfxkit import *  # noqa: F401,F403
from sfxkit import bp, decay, noise, tone

# id: (kind, level in dB against the loudest, variants, what it's for)
SOUNDS = {
    'hover': ('ui', -18, 1, 'Moving onto a button'),
    'click': ('ui', -10, 1, 'Pressing a button'),
    'back': ('ui', -10, 1, 'Closing a page'),
    'tab': ('ui', -11, 1, 'Changing page'),
    'on': ('ui', -9, 1, 'Turning a setting on'),
    'off': ('ui', -9, 1, 'Turning a setting off'),
    'pause': ('ui', -8, 1, 'Opening the pause menu'),
    'resume': ('ui', -8, 1, 'Going back to the game'),
    'equip': ('ui', -7, 1, 'Putting on gear, an outfit or a wrap'),
    'denied': ('ui', -10, 1, 'A button that can do nothing now'),
    'cancel': ('ui', -10, 1, 'Letting a charge go'),
    'step_grass': ('foley', -17, 5, 'A footstep on grass'),
    'step_sand': ('foley', -17, 5, 'A footstep on sand'),
    'step_stone': ('foley', -17, 5, 'A footstep on stone'),
    'step_wood': ('foley', -17, 5, 'A footstep on wood'),
    'jump': ('foley', -9, 3, 'A jump'),
    'edge_jump': ('foley', -7, 2, 'A jump timed at the edge'),
    'land_soft': ('foley', -12, 3, 'An ordinary landing'),
    'land_hard': ('impact', -6, 3, 'A landing from high up'),
    'wall_kick': ('foley', -8, 3, 'Jumping off a wall'),
    'vault': ('foley', -10, 3, 'Going over a ledge'),
    'crash': ('impact', -3, 2, 'A fall too far'),
    'lava': ('impact', -3, 1, 'Falling in lava'),
    'respawn': ('magic', -9, 1, 'Back at the last safe place'),
    'pad': ('impact', -5, 2, 'A launch pad'),
    'splash': ('foley', -6, 3, 'Falling in water'),
    'stroke': ('foley', -14, 4, 'A swimming stroke'),
    'surface': ('foley', -11, 2, 'Getting out of water'),
    'glider_open': ('foley', -5, 1, 'The paraglider opens'),
    'chute_open': ('foley', -4, 1, 'The parachute opens'),
    'gear_close': ('foley', -8, 1, 'A canopy packs away'),
    'suit_ready': ('foley', -8, 1, 'The wingsuit is made ready'),
    'suit_open': ('foley', -6, 1, 'The wingsuit spreads'),
    'power_pickup': ('magic', -5, 1, 'Taking a power'),
    'power_lost': ('magic', -8, 1, 'A power is gone without being used'),
    'stage_one': ('magic', -6, 1, 'First stage of a charge'),
    'stage_two': ('magic', -4, 1, 'Fully charged'),
    'super_jump': ('impact', -1, 1, 'Super Jump fires'),
    'super_dash': ('impact', -1, 1, 'Super Dash fires'),
    'run_start': ('impact', -3, 1, 'Super Run starts'),
    'run_refill': ('magic', -5, 1, 'Super Run is topped up'),
    'run_end': ('magic', -8, 1, 'Super Run is over'),
    'jump_banked': ('magic', -6, 1, 'A Super Jump is saved for later'),
    'flow': ('magic', -9, 1, 'A link in a Flow chain'),
    'flow_full': ('magic', -5, 1, 'The Flow bar is full'),
    'flow_charge': ('magic', -2, 1, 'Flow Charge starts'),
    'flow_end': ('magic', -8, 1, 'Flow Charge is over'),
    'ring': ('magic', -9, 1, 'A Highland ring'),
    'coin': ('magic', -9, 1, 'A Saffron coin'),
    'slice': ('magic', -9, 1, 'A Solara slice'),
    'bolt': ('magic', -5, 1, 'A bolt that shows the puzzle pieces'),
    'piece': ('magic', -4, 1, 'Finding a puzzle piece'),
    'piece_place': ('ui', -7, 1, 'The piece drops into the picture'),
    'puzzle_done': ('magic', -1, 1, 'A finished puzzle'),
    'gear_found': ('magic', -1, 1, 'A crate opens with new gear'),
    'reward': ('magic', -4, 1, 'Something unlocked'),
    'gate': ('magic', -6, 1, 'Passing a gate'),
    'checkpoint': ('magic', -5, 1, 'A checkpoint'),
    'go': ('magic', -5, 1, 'The clock starts'),
    'finish': ('magic', -1, 1, 'Crossing the finish'),
    'best': ('magic', -2, 1, 'A new best time'),
    'portal_open': ('magic', 0, 1, 'A new world: the ring closes for 1.25 s, then the beam lights'),
    'portal_beat': ('magic', -6, 1, 'Counting down on a portal'),
    'portal_leave': ('magic', -3, 1, 'Taken by a portal'),
    'portal_arrive': ('magic', -4, 1, 'Brought back by a portal'),
    # Loops. The game sets how loud and how fast each one plays.
    'wall_run': ('foley', -13, 1, 'Running along a wall'),
    'slide': ('foley', -12, 1, 'Sliding down a steep hill'),
    'wind': ('ambience', -13, 1, 'Air rushing past'),
    'charge': ('magic', -12, 1, 'A power charging'),
    'super_run': ('scifi', -13, 1, 'During a Super Run'),
    'flow_hum': ('magic', -16, 1, 'During Flow Charge'),
}
LOOPS = {'wall_run': 2, 'slide': 2, 'wind': 4, 'charge': 2, 'super_run': 2, 'flow_hum': 2}

SCALE = {'C': 0, 'D': 2, 'E': 4, 'F': 5, 'G': 7, 'A': 9, 'B': 11}


def hz(name):
    """'C#5' in Hz."""
    step = SCALE[name[0]] + name.count('#') - name[1:].count('b')
    return round(440 * 2 ** ((step + 12 * (int(name[-1]) - 4) - 9) / 12), 2)


def notes(text):
    return [hz(name) for name in text.split()]


def seq(voice, text, gap, start=0.0, fade=0.0, **options):
    """Notes one after another, each `fade` dB louder or softer than the last."""
    gain = options.pop('gain', 0)
    out = []
    for i, pitch in enumerate(notes(text)):
        out += voice(start + i * gap, pitch, gain=gain + i * fade, **options)
    return out


def chord(voice, text, start=0.0, strum=0.0, gain=0.0, **options):
    return seq(voice, text, strum, start, gain=gain - 1.5, **options)


def bar(start, pitch, ring, ratios, hardness=0.5, gain=0.0, detune=4):
    """A struck object that takes `ring` seconds to fall to a third of its level."""
    from sfxkit import modal
    ratios = [r for r in ratios if r * pitch < 18000]
    # A mode dies away in t_d / f, so the length is about seven of those.
    return [modal(start, min(6, max(0.03, ring * 5.5)), pitch, max(1, min(3000, ring * pitch)),
                  hardness=hardness, gain=gain, detune=detune, ratios=ratios)]


def grains(seed, start, length, count, low, high, size=0.012, gain=0.0, fall=6, color='white', q=1.2):
    """Bits of noise scattered over a stretch, each at its own pitch: leaves, grit, sparks."""
    pick = random.Random(seed)
    out = []
    for i in range(count):
        at = start + length * (i + pick.random() * 0.8) / count
        cut = low * (high / low) ** pick.random()
        long = size * (0.6 + 0.9 * pick.random())
        out.append(noise(at, long, color, env=decay(long, 0.0015), filt=bp(round(cut), q),
                         gain=round(gain - fall * i / count - 5 * pick.random(), 1)))
    return out


def sprinkle(voice, seed, text, start, span, count, gain=0.0, fall=8, **options):
    """Notes from a chord scattered over a stretch, dying away."""
    pick = random.Random(seed)
    pool = notes(text)
    out = []
    last = None
    for i in range(count):
        pitch = pick.choice([p for p in pool if p != last])
        last = pitch
        at = start + span * (i + 0.6 * pick.random()) / count
        # Two strikes at exactly one pitch can cancel out.
        out += voice(at, pitch * (1 + 0.002 * (pick.random() - 0.5)),
                     gain=round(gain - fall * i / count - 3 * pick.random(), 1), **options)
    return out


def air(start, length, points, q=1.2, gain=0.0, color='pink', env=None, attack=0.35):
    """Noise through a moving band. `points` are [share of the length, Hz]."""
    curve = [[round(p * length, 4), f, 'exp'] for p, f in points]
    curve[-1] = curve[-1][:2]
    shape = env or [[0, 0, 'cos'], [round(attack * length, 4), 1, 'cos'], [length, 0]]
    return [noise(start, length, color, env=shape, filt={'type': 'bandpass', 'cutoff': curve, 'q': q}, gain=gain)]


def glide(start, length, low, high, wave='sine', gain=0.0, attack=0.004, at=1.0, filt=None, env=None, **more):
    """A tone sliding from one pitch to another, arriving at `at` of its length."""
    return [tone(start, length, [[0, low, 'exp'], [round(at * length, 4), high]], wave,
                 env=env or [[0, 0], [attack, 1, 'cos'], [length, 0]], gain=gain, filt=filt, **more)]


def wobble(start, length, pitch, rate, depth, die=4.0, wave='triangle', gain=0.0, rise=0.0, filt=None):
    """A sprung tone: its pitch swings about while it dies away. `rise` moves it, in octaves."""
    count = max(8, int(length * rate * 8))
    curve = []
    for i in range(count + 1):
        t = length * i / count
        swing = depth * math.exp(-die * t / length) * math.sin(2 * math.pi * rate * t)
        curve.append([round(t, 4), round(pitch * 2 ** (rise * t / length + swing), 2)])
    return [tone(start, length, curve, wave, env=[[0, 0], [0.003, 1, 'cos'], [length, 0]], gain=gain, filt=filt)]


def tremble(length, rate, depth=0.8, attack=0.02):
    """An envelope that beats like cloth in the wind while it dies away."""
    count = max(2, round(length * rate))
    out = [[0, 0, 'cos']]
    for i in range(count):
        level = (1 - i / count) ** 1.6
        at = attack + (length - attack) * i / count
        out.append([round(at, 4), round(level, 3), 'cos'])
        out.append([round(at + 0.55 * (length - attack) / count, 4), round(level * (1 - depth), 3), 'cos'])
    return out + [[length, 0]]


def layer_drops(start, length, rate, low, high, gain=0.0, slope=2.5, attack=0.02, depth=6, env=None):
    """Bubbles and drips. The radii are in millimetres, and bigger ones sound lower."""
    return {'source': {'type': 'drops', 'rate': rate, 'r_min_mm': low, 'r_max_mm': high, 'size_slope': slope, 'depth': depth},
            'start': start, 'length': length, 'gain_db': gain,
            'env': env or [[0, 0], [attack, 1, 'db'], [length, 0.001]]}
