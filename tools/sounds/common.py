"""The list of sounds every bank has to make, and the pieces the banks share.

How loud a sound is compared with the others belongs here, so changing bank never changes the
mix."""
import random

import sfxkit
from sfxkit import *  # noqa: F401,F403
from sfxkit import bp, decay, hp, lp, take


def _rough(make):
    """Lets a layer be driven, which is what makes a hit feel hard, or chopped up by a tremolo."""
    def layer(*args, drive=None, tremolo=None, **more):
        made = make(*args, **more)
        made.update({k: v for k, v in (('drive', drive), ('tremolo', tremolo)) if v})
        return made
    return layer


crack, fm, noise, rec, thump, tone = (_rough(getattr(sfxkit, name)) for name in ('crack', 'fm', 'noise', 'rec', 'thump', 'tone'))

SURFACES = ['grass', 'sand', 'stone', 'wood', 'snow']

# id: (kind, level in dB against the loudest, variants, what it's for)
SOUNDS = {
    # Menus sit well under the game.
    'click': ('ui', -22, 1, 'Pressing a button'),
    'back': ('ui', -22, 1, 'Closing a page'),
    'tab': ('ui', -22, 1, 'Changing page'),
    'on': ('ui', -22, 1, 'Turning a setting on'),
    'off': ('ui', -22, 1, 'Turning a setting off'),
    'pause': ('ui', -21, 1, 'Opening the pause menu'),
    'resume': ('ui', -21, 1, 'Going back to the game'),
    'open': ('ui', -22, 1, 'Opening a page of the pause menu'),
    'denied': ('ui', -22, 1, 'A button that can do nothing now'),
    'equip': ('foley', -18, 2, 'Putting on gear'),
    'outfit': ('foley', -20, 2, 'Changing outfit or pattern'),
    'bag_open': ('foley', -24, 1, 'Unzipping the gear menu'),
    'bag_close': ('foley', -24, 1, 'Zipping it shut'),
    # Feet and hands.
    **{f'step_{s}': ('foley', -21, 6, f'A footstep on {s}') for s in SURFACES},
    'step_water': ('foley', -17, 6, 'A step in shallow water'),
    'wall_step': ('foley', -19, 6, 'A step along a wall'),
    'jump': ('foley', -18, 4, 'A jump'),
    'edge_jump': ('foley', -15, 2, 'A jump timed at the edge'),
    'wall_kick': ('foley', -16, 3, 'Jumping off a wall'),
    'vault': ('foley', -17, 3, 'Going over a ledge'),
    'skid': ('foley', -18, 3, 'Turning back on the spot'),
    **{f'land_{s}': ('foley', -16, 4, f'Landing on {s}') for s in SURFACES},
    'land_heavy': ('impact', -5, 3, 'The weight of a long fall, over the landing'),
    'crash_deep': ('impact', -3, 1, 'What a much longer fall adds to a crash'),
    'crash': ('impact', -1, 2, 'A fall too far'),
    'lava': ('impact', -6, 1, 'Falling in lava'),
    'respawn': ('foley', -19, 1, 'Back at the last safe place'),
    'revive': ('magic', -17, 1, 'Three quick notes, after a fall or a crash'),
    'pad': ('impact', -8, 2, 'A launch pad'),
    # Water.
    'splash_small': ('foley', -11, 4, 'Dropping in from an ordinary jump'),
    'splash_medium': ('foley', -8, 3, 'Jumping in from higher'),
    'splash_deep': ('foley', -4, 2, 'Plunging in from high up'),
    'emerge': ('foley', -11, 3, 'Coming up after going under'),
    'stroke': ('foley', -18, 5, 'A swimming stroke'),
    'surface': ('foley', -12, 3, 'Getting out of water'),
    'run_skim': ('foley', -21, 6, 'A step on water in a Super Run'),
    'run_splash': ('foley', -10, 2, 'Landing on water in a Super Run'),
    # Things that catch the air.
    'glider_open': ('foley', -9, 1, 'The paraglider opens'),
    'chute_open': ('foley', -7, 1, 'The parachute opens'),
    'gear_close': ('foley', -13, 1, 'A canopy is gathered up and folded into the backpack'),
    'suit_ready': ('foley', -16, 1, 'The wingsuit is made ready'),
    'suit_open': ('foley', -10, 1, 'The wingsuit spreads'),
    # Powers.
    'power_pickup': ('scifi', -9, 1, 'Taking a power'),
    'power_lost': ('scifi', -14, 1, 'A power is gone without being used'),
    'borrow_take': ('scifi', -10, 1, 'Taking a power with nowhere to keep it'),
    'borrow_beat': ('scifi', -21, 1, 'Each pulse while a borrowed power lasts'),
    'borrow_lost': ('scifi', -13, 1, 'A borrowed power runs out'),
    'cancel': ('scifi', -18, 1, 'Letting a charge go'),
    'stage_one': ('scifi', -10, 1, 'First stage of a charge'),
    'stage_two': ('scifi', -8, 1, 'Fully charged'),
    'dash_one': ('scifi', -10, 1, 'First stage of a dash'),
    'dash_two': ('scifi', -8, 1, 'A dash fully charged'),
    'super_jump': ('impact', -1, 1, 'Super Jump fires'),
    'super_dash': ('impact', -1, 1, 'Super Dash fires'),
    'blast': ('impact', 0, 1, 'A Super Run ends in a wall'),
    'run_start': ('impact', -1, 1, 'Super Run starts'),
    'run_refill': ('scifi', -9, 1, 'Super Run is topped up'),
    'run_end': ('scifi', -12, 1, 'Super Run is over'),
    'jump_banked': ('scifi', -8, 1, 'A Super Jump is saved for later'),
    'jump_faded': ('scifi', -11, 1, 'A saved Super Jump runs out'),
    # A major scale up to its top note, then seven that can go round for ever. See `endless`.
    **{f'flow_{n}': ('magic', -12, 1, f'Link {n} in a Flow chain') for n in range(1, 15)},
    'flow_full': ('magic', -11, 1, 'The Flow bar is full'),
    'flow_charge': ('magic', -6, 1, 'Flow Charge starts'),
    'flow_end': ('magic', -15, 1, 'Flow Charge is over'),
    # Things to find.
    'ring': ('magic', -15, 1, 'A Highland ring'),
    'coin': ('magic', -15, 1, 'A Saffron coin'),
    'slice': ('magic', -14, 1, 'A Solara slice'),
    'bolt': ('scifi', -11, 1, 'A bolt that shows the puzzle pieces'),
    'piece': ('magic', -9, 1, 'Finding a puzzle piece'),
    'piece_place': ('magic', -10, 1, 'The piece drops into the picture'),
    'puzzle_done': ('magic', -5, 1, 'A finished puzzle'),
    'gear_found': ('magic', -3, 1, 'A chest: the latch rattles, and the lid opens at 0.3 s'),
    'reward': ('magic', -8, 1, 'Something unlocked'),
    # Courses.
    'gate': ('foley', -17, 1, 'Passing a gate'),
    'checkpoint': ('magic', -11, 1, 'A checkpoint'),
    'go': ('impact', -9, 1, 'The clock starts'),
    'finish': ('magic', -4, 1, 'Crossing the finish'),
    'best': ('magic', -6, 1, 'A new best time'),
    # Portals.
    'portal_open': ('scifi', -3, 1, 'A new world: the ring closes for 1.25 s, then the beam lights'),
    'portal_intro': ('magic', -9, 1, 'The scene of a portal opening begins'),
    'portal_outro': ('magic', -8, 1, 'And ends'),
    'portal_beat': ('scifi', -13, 1, 'Counting down on a portal'),
    'portal_leave': ('impact', -2, 1, 'Taken by a portal: the light bursts at 0.3 s'),
    'portal_arrive': ('impact', -3, 1, 'Brought back by a portal: they land at 0.22 s'),
    # Loops. The game sets how loud and how fast each one plays.
    'slide': ('foley', -17, 1, 'Sliding down a steep hill'),
    'wind': ('ambience', -18, 1, 'Air rushing past'),
    'glider': ('ambience', -16, 1, 'Under the paraglider'),
    'parachute': ('ambience', -16, 1, 'Under the parachute'),
    'wingsuit': ('ambience', -14, 1, 'In the wingsuit'),
    'charge': ('scifi', -11, 1, 'A power charging'),
    'charge_dash': ('scifi', -11, 1, 'A dash charging'),
    'jump_held': ('scifi', -20, 1, 'While a Super Jump is saved'),
    'run_spray': ('foley', -17, 1, 'Water thrown up by a Super Run'),
    'super_run': ('scifi', -15, 1, 'During a Super Run'),
    'flow_hum': ('magic', -19, 1, 'During Flow Charge'),
    'portal_charge': ('scifi', -14, 1, 'Standing on a portal as it charges'),
    'portal_idle': ('magic', -19, 1, 'Near a portal that is open'),
}
LOOPS = {
    'slide': 3,
    'wind': 5,
    'glider': 6,
    'parachute': 6,
    'wingsuit': 5,
    'charge': 3,
    'charge_dash': 3,
    'jump_held': 3,
    'run_spray': 3,
    'super_run': 3,
    'flow_hum': 3,
    'portal_charge': 3,
    'portal_idle': 8,
}

# Everything here happens outdoors, so no sound has a room around it. This takes a little of the
# box out of a recording of feet. Any more takes the foot out too.
OPEN = {'eq': {'low_cut_hz': 60, 'high_cut_hz': 9000, 'peak': {'hz': 420, 'gain_db': -2.5, 'q': 0.9}}}
# Hits keep their first few milliseconds, and everything after is pushed up against them.
HARD = {'compressor': {'threshold_db': -20, 'ratio': 4, 'attack_ms': 10, 'release_ms': 90, 'mix': 0.7}, 'saturation': {'drive': 0.5, 'mix': 0.5}}
CHAINS = {
    **{f'{kind}_{s}': OPEN for kind in ('step', 'land') for s in SURFACES},
    **dict.fromkeys(['wall_step', 'jump', 'edge_jump', 'wall_kick', 'vault', 'skid'], OPEN),
    **dict.fromkeys(['land_heavy', 'crash', 'crash_deep', 'pad', 'stage_one', 'stage_two', 'dash_one', 'dash_two', 'super_jump', 'super_dash', 'run_start', 'blast', 'flow_charge', 'portal_open', 'portal_leave', 'portal_arrive'], HARD),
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


# Instruments that were really played, by MIDI note, each starting on its pluck or hammer.
NYLON = {45: 'd361576', 48: 'd361573', 51: 'd361580', 54: 'd361579', 69: 'd361578', 72: 'd361584', 81: 'd361585'}
PIANO = {60: 'd334538@0.064', 65: 'd334541@0.128', 67: 'd334540@0.163', 71: 'd334539@0.145', 77: 'd351324'}
ELECTRIC_PIANO = {50: 'd371492@0.043', 57: 'd371489@0.05', 74: 'd371496@0.053', 81: 'd371487@0.046', 86: 'd371495@0.052', 93: 'd371494@0.03'}
BAMBOO = {67.22: 'd130533', 73.09: 'd130527', 74.49: 'd130531', 77.28: 'd130525'}
# A clean electric guitar, stopped short with the palm.
MUTED = {58.72: 'd56109@0.023', 61.9: 'd56115@0.039', 62.71: 'd56117@0.033', 65.01: 'd56121@0.042', 65.99: 'd56123@0.038'}


def played(notes, start, midi, gain=0.0, ring=0.8, filt=None, **more):
    """A note on one of those, from the recording nearest to it."""
    near = min(notes, key=lambda n: abs(n - midi))
    return cut(notes[near], start, ring, gain, round((midi - near) * 100), filt, env=[[0, 0], [0.0015, 1, 'db'], [ring, 0.004]], **more)


def fall_off(length):
    """How a footstep dies away outdoors: full while the weight's on it, then gone."""
    return [[0, 0], [0.003, 1], [round(0.35 * length, 4), 0.85, 'cos'], [length, 0]]


def fading(length, hold=0.25):
    """An envelope that falls evenly to nothing, so the room a recording was made in isn't heard."""
    return [[0, 0], [0.002, 1], [round(hold * length, 4), 1, 'db'], [length, 0.003]]


def buzz(start, length, gain=0.0, mains=100, env=None, seed=1):
    """Live current: noise and a bare saw, both chopped at the same speed."""
    env = env or [[0, 0], [0.004, 1, 'db'], [length, 0.003]]
    chop = {'rate_hz': mains, 'depth': 0.95}
    return [noise(start, length, 'white', env=env, filt=bp(5200, 0.8), gain=gain, tremolo=chop),
            tone(start, length, mains, 'saw', env=env, filt=bp(1700, 0.6), gain=gain - 2, drive=0.7, tremolo={'rate_hz': 13 + 4 * seed, 'depth': 0.6})]


def zap(start, gain=0.0, high=5200, low=130, length=0.09):
    """A spark jumping a gap: a rough tone that falls from top to bottom at once."""
    return [fm(start, length, [[0, high, 'exp'], [length, low]], 1.41, 5, env=decay(length, 0.0005), gain=gain, drive=0.5),
            noise(start, 0.012, 'white', env=decay(0.012, 0.0003), filt=hp(2500), gain=gain - 2)]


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


# A distorted guitar holding a high E, and a low A picked clean.
GUITAR = {76: 'd12030', 45: 'e338386@0.017'}


def guitar(start, midi, gain=0.0, ring=0.6, filt=None):
    near = min(GUITAR, key=lambda n: abs(n - midi))
    shape = [[0, 0], [0.004, 1], [round(ring * 0.6, 4), 0.7, 'cos'], [ring, 0]]
    return cut(GUITAR[near], start, ring, gain, round((midi - near) * 100), filt or lp(4500), env=shape, drive=0.75 if near == 45 else 0.2)
