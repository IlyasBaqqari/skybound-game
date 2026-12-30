"""The list of sounds every bank has to make, and the pieces the banks share.

How loud a sound is compared with the others belongs here, so changing bank never changes the
mix."""
import random

from sfxkit import *  # noqa: F401,F403
from sfxkit import bp, decay, hp, lp, noise, rec, take, tone

SURFACES = ['grass', 'sand', 'stone', 'wood', 'snow']

# id: (kind, level in dB against the loudest, variants, what it's for)
SOUNDS = {
    # Menus sit well under the game.
    'click': ('ui', -24, 1, 'Pressing a button'),
    'back': ('ui', -24, 1, 'Closing a page'),
    'tab': ('ui', -24, 1, 'Changing page'),
    'on': ('ui', -24, 1, 'Turning a setting on'),
    'off': ('ui', -24, 1, 'Turning a setting off'),
    'pause': ('ui', -23, 1, 'Opening the pause menu'),
    'resume': ('ui', -23, 1, 'Going back to the game'),
    'denied': ('ui', -22, 1, 'A button that can do nothing now'),
    'equip': ('foley', -18, 2, 'Putting on gear'),
    'outfit': ('foley', -20, 2, 'Changing outfit or pattern'),
    # Feet and hands.
    **{f'step_{s}': ('foley', -19, 6, f'A footstep on {s}') for s in SURFACES},
    'step_water': ('foley', -17, 6, 'A step in shallow water'),
    'wall_step': ('foley', -19, 6, 'A step along a wall'),
    'jump': ('foley', -18, 4, 'A jump'),
    'edge_jump': ('foley', -15, 2, 'A jump timed at the edge'),
    'wall_kick': ('foley', -16, 3, 'Jumping off a wall'),
    'vault': ('foley', -17, 3, 'Going over a ledge'),
    'skid': ('foley', -18, 3, 'Turning back on the spot'),
    **{f'land_{s}': ('foley', -15, 4, f'Landing on {s}') for s in SURFACES},
    'land_heavy': ('impact', -9, 3, 'The weight of a long fall, over the landing'),
    'crash': ('impact', -6, 2, 'A fall too far'),
    'lava': ('impact', -6, 1, 'Falling in lava'),
    'respawn': ('foley', -17, 1, 'Back at the last safe place'),
    'pad': ('impact', -8, 2, 'A launch pad'),
    # Water.
    'splash_small': ('foley', -14, 4, 'Hopping in water'),
    'splash_medium': ('foley', -9, 3, 'Jumping in water'),
    'splash_deep': ('foley', -4, 2, 'Plunging in from high up'),
    'emerge': ('foley', -11, 2, 'Coming up after a plunge'),
    'stroke': ('foley', -18, 5, 'A swimming stroke'),
    'surface': ('foley', -13, 2, 'Getting out of water'),
    # Things that catch the air.
    'glider_open': ('foley', -9, 1, 'The paraglider opens'),
    'chute_open': ('foley', -7, 1, 'The parachute opens'),
    'gear_close': ('foley', -15, 1, 'A canopy packs away'),
    'suit_ready': ('foley', -16, 1, 'The wingsuit is made ready'),
    'suit_open': ('foley', -10, 1, 'The wingsuit spreads'),
    # Powers.
    'power_pickup': ('scifi', -9, 1, 'Taking a power'),
    'power_lost': ('scifi', -14, 1, 'A power is gone without being used'),
    'cancel': ('scifi', -18, 1, 'Letting a charge go'),
    'stage_one': ('scifi', -10, 1, 'First stage of a charge'),
    'stage_two': ('scifi', -8, 1, 'Fully charged'),
    'super_jump': ('impact', -2, 1, 'Super Jump fires'),
    'super_dash': ('impact', -2, 1, 'Super Dash fires'),
    'blast': ('impact', 0, 1, 'A Super Run ends in a wall'),
    'run_start': ('impact', -2, 1, 'Super Run starts'),
    'run_refill': ('scifi', -9, 1, 'Super Run is topped up'),
    'run_end': ('scifi', -12, 1, 'Super Run is over'),
    'jump_banked': ('scifi', -11, 1, 'A Super Jump is saved for later'),
    'flow': ('magic', -16, 1, 'A link in a Flow chain'),
    'flow_full': ('magic', -11, 1, 'The Flow bar is full'),
    'flow_charge': ('magic', -6, 1, 'Flow Charge starts'),
    'flow_end': ('magic', -15, 1, 'Flow Charge is over'),
    # Things to find.
    'ring': ('magic', -15, 1, 'A Highland ring'),
    'coin': ('foley', -16, 3, 'A Saffron coin'),
    'slice': ('foley', -15, 3, 'A Solara slice'),
    'bolt': ('scifi', -11, 1, 'A bolt that shows the puzzle pieces'),
    'piece': ('magic', -9, 1, 'Finding a puzzle piece'),
    'piece_place': ('foley', -12, 1, 'The piece drops into the picture'),
    'puzzle_done': ('magic', -5, 1, 'A finished puzzle'),
    'gear_found': ('magic', -3, 1, 'A chest: the latch rattles, and the lid opens at 0.3 s'),
    'reward': ('magic', -8, 1, 'Something unlocked'),
    # Courses.
    'gate': ('foley', -13, 1, 'Passing a gate'),
    'checkpoint': ('magic', -11, 1, 'A checkpoint'),
    'go': ('impact', -9, 1, 'The clock starts'),
    'finish': ('magic', -4, 1, 'Crossing the finish'),
    'best': ('magic', -6, 1, 'A new best time'),
    # Portals.
    'portal_open': ('scifi', -3, 1, 'A new world: the ring closes for 1.25 s, then the beam lights'),
    'portal_beat': ('scifi', -13, 1, 'Counting down on a portal'),
    'portal_leave': ('scifi', -5, 1, 'Taken by a portal, over 0.6 s'),
    'portal_arrive': ('scifi', -7, 1, 'Brought back by a portal, over 0.9 s'),
    # Loops. The game sets how loud and how fast each one plays.
    'slide': ('foley', -17, 1, 'Sliding down a steep hill'),
    'wind': ('ambience', -18, 1, 'Air rushing past'),
    'glider': ('ambience', -16, 1, 'Under the paraglider'),
    'parachute': ('ambience', -16, 1, 'Under the parachute'),
    'wingsuit': ('ambience', -14, 1, 'In the wingsuit'),
    'charge': ('scifi', -11, 1, 'A power charging'),
    'super_run': ('scifi', -15, 1, 'During a Super Run'),
    'flow_hum': ('magic', -23, 1, 'During Flow Charge'),
    'portal_charge': ('scifi', -14, 1, 'Standing on a portal as it charges'),
}
LOOPS = {
    'slide': 3,
    'wind': 5,
    'glider': 6,
    'parachute': 6,
    'wingsuit': 5,
    'charge': 3,
    'super_run': 3,
    'flow_hum': 3,
    'portal_charge': 3,
}

# Every recording is CC0. FSD50K names are Freesound numbers: freesound.org/s/NUMBER.
PACKS = {'d': 'fsd50k-dev', 'e': 'fsd50k-eval', 'k': 'kenney', 'o': 'oga'}


# Field recordings rumble. `thump` and `rumble` make the low end instead.
CLEAN = hp(80)


def takes(text):
    """'d273110@18.72 k/rpg_cloth1@0.06:-3' is two takes: where each starts, and its level."""
    out = []
    for word in text.split():
        name, _, level = word.partition(':')
        name, _, at = name.partition('@')
        out.append(take(name[2:] if name[1] == '/' else name[1:], float(at or 0), float(level or 0), library=PACKS[name[0]]))
    return out


def cut(text, start, length, gain=0.0, cents=0, filt=None, env=None, rise=0.002, hold=0.4, turn=0, **more):
    """A piece of a recording. It's at full level for `hold` of its length, then dies away. Each
    variant plays the next take, and `turn` starts further down the list."""
    files = takes(text)
    turn %= len(files)
    files = files[turn:] + files[:turn]
    shape = env or [[0, 0], [rise, 1], [max(rise, hold * length), 1, 'cos'], [length, 0]]
    return [rec(files[0]['library'], files, start, length, cents=cents, gain=gain, env=shape, filt=filt or CLEAN, **more)]


def bed(text, seconds, gain=0.0, cents=0, filt=None, fade=0.5):
    """A loop from a recording. The two takes are two moments in it that don't match."""
    first, second = takes(text)
    return looped(first['library'], first['file'], seconds, fade, [first['offset'], second['offset']], cents=cents, gain=gain, filt=filt or CLEAN)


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


def surge(start, length, low, high, gain=0.0, top=0.8, rough=24, bright=6):
    """Energy gathering or draining: a rough, detuned sweep with its filter opening as it goes."""
    curve = [[0, round(low * bright), 'exp'], [round(top * length, 4), round(min(9000, high * bright))], [length, round(high * 2)]]
    shape = [[0, 0.05, 'db'], [round(top * length, 4), 1, 'cos'], [length, 0]]
    if high < low:
        curve = [[0, round(min(9000, low * bright)), 'exp'], [length, round(high * 2)]]
        shape = [[0, 0], [0.01, 1, 'cos'], [length, 0]]
    return [layer for ratio, down in ((1, 0), (1.007, -5), (1.5, -7))
            for layer in glide(start, length, low * ratio, high * ratio, 'saw', gain + down, at=top, env=shape,
                               filt={'type': 'lowpass', 'cutoff': curve, 'q': 1.1}, tremolo={'rate_hz': rough, 'depth': 0.45})]


def grains(seed, start, length, count, low, high, size=0.012, gain=0.0, fall=6, color='white', q=1.2):
    """Bits of noise scattered over a stretch, each at its own pitch: grit, sparks, fizz."""
    pick = random.Random(seed)
    out = []
    for i in range(count):
        at = start + length * (i + pick.random() * 0.8) / count
        long = size * (0.6 + 0.9 * pick.random())
        out.append(noise(at, long, color, env=decay(long, 0.0008), filt=bp(round(low * (high / low) ** pick.random()), q),
                         gain=round(gain - fall * i / count - 5 * pick.random(), 1)))
    return out


def pitch(midi):
    return 440 * 2 ** ((midi - 69) / 12)


def pad(start, length, midis, gain=0.0, attack=0.15, wave='triangle', cutoff=2400):
    """A held chord that swells in, so it has no strike."""
    shape = [[0, 0, 'cos'], [attack, 1, 'cos'], [length, 0]]
    # The second voice of each note is quieter, or the two would cancel out as they drift.
    return [tone(start, length, round(pitch(m) * bend, 2), wave, env=shape, gain=gain - 1.5 * i - down, filt=lp(cutoff))
            for i, m in enumerate(midis) for bend, down in ((1, 0), (1.0035, 8))]


def brass(start, length, midis, gain=0.0, attack=0.05):
    """A section of horns: saws whose tone opens with the breath."""
    attack = min(attack, length * 0.3)
    shape = [[0, 0, 'cos'], [attack, 1], [length * 0.45, 0.8, 'cos'], [length, 0]]
    curve = [[0, 350, 'exp'], [attack * 1.6, 2600, 'exp'], [length * 0.5, 1500, 'exp'], [length, 500]]
    return [tone(start, length, round(pitch(m) * bend, 2), 'saw', env=shape, gain=gain - 1.5 * i - down,
                 filt={'type': 'lowpass', 'cutoff': curve, 'q': 0.8}, vibrato={'rate_hz': 5.2, 'depth_cents': 9})
            for i, m in enumerate(midis) for bend, down in ((1, 0), (1.005, 7))]


# A real vibraphone, by MIDI note. Its bars are 12 cents sharp.
VIBES = {64: 'd116359', 68: 'd116363', 72: 'd116367', 74: 'd116369', 76: 'd116371', 79: 'd116374', 81: 'd116376', 84: 'd116379', 88: 'd116383'}
# Wine glasses, tapped.
GLASS = {80: 'd255650', 81: 'd255651'}


def struck(notes, start, midi, gain, ring, soft, filt=None):
    near = min(notes, key=lambda n: abs(n - midi))
    shape = [[0, 0, 'cos'], [soft, 1, 'db'], [ring, 0.001]]
    return cut(notes[near], start, ring, gain, round((midi - near) * 100 - 12), filt, env=shape)


def vibes(start, midi, gain=0.0, ring=1.4, soft=0.012):
    """`soft` is how long it takes to speak. A little hides the mallet."""
    return struck(VIBES, start, midi, gain, ring, soft)


def glass(start, midi, gain=0.0, ring=1.2, soft=0.006, filt=None):
    return struck(GLASS, start, midi, gain, ring, soft, filt)
