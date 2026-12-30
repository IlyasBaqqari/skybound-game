"""What each thing in the game sounds like, whichever bank it's in.

A bank is a `Bank` with its own recordings and its own five voices for the sounds that can't be
recorded. Nothing physical has a note in it: only Flow chains, things that were found, finishes
and coming back from a fall do."""
from types import SimpleNamespace

from common import *
from common import SURFACES, bp, crack, hp, lp, rumble, thump, tone, wind


def tread(text, length=0.16, gain=0, cents=0, filt=None, **more):
    """One recording in a footstep."""
    return SimpleNamespace(text=text, length=length, gain=gain, cents=cents, filt=filt, more=more)


def swelling(length, top, floor=0.05):
    return [[0, floor, 'db'], [round(top * length, 4), 1, 'cos'], [length, 0]]


# do re mi fa so la ti, in semitones.
MAJOR = (0, 2, 4, 5, 7, 9, 11)

# How long the gust recordings are, in seconds.
GUST = 2.343


class Bank:
    # How much low end the big hits carry, in dB.
    weight = 0
    # Feet, by surface: the recordings that make up one step.
    steps = {}
    wade = 'd249911@5.272 d249911@6.592 d249911@3.12 d249911@4.604 d249911@5.928 d249911@3.916'
    wall = 'd273110@18.176 d273110@18.72 d273110@8.116 d273110@7.76 d273110@8.924 d273110@19.456'
    # The sole leaving the ground.
    push = 'd273116@9.393 d273116@11.021 d273116@21.745 d273116@13.753'
    scuff = 'e88470@0.62 e88470@1.05 e88470@1.5 e88470@2.68'
    # Clothes and kit.
    cloth = 'k/rpg_cloth1@0.06 k/rpg_cloth2@0.07 k/rpg_cloth3@0.03 k/rpg_cloth4@0.03'
    # Nothing here may have metal in it. It's heard on landing, where a buckle sounds like a bell.
    rustle = 'k/rpg_cloth1@0.05 k/rpg_cloth4@0.03'
    belt = 'k/rpg_clothBelt2@0.04 k/rpg_cloth1@0.05'
    buckle = 'k/rpg_beltHandle2@0.26 k/rpg_beltHandle1@0.1'
    clip = 'd379037@1.64'
    zip = 'd175960@0.03'
    unzip = 'e347152@0.22'
    # The gear menu, and the backpack's big zip closing over a canopy.
    bag_open = 'e403658@3.55'
    bag_close = 'e403658@6.55'
    zip_shut = 'd256404@2.85'
    crumple = 'd13842@1.09'
    snap = 'e389170@0.1'
    canopy = 'o/large_wings_fl_wings_flap_large@1.02 o/large_wings_fl_wings_flap_large@2.02'
    flutter = 'd280205@8.3'
    swish = 'd425704@0.08 e347546@0.02 e347550@0.02'
    gust = 'd425694@0.08'
    # Cents, for everything that catches the air. A bigger canopy is lower.
    loft = 0
    # In flight: how much of it is cloth, wind and hiss, in dB.
    aloft = (0, -3, -6)
    # Weight.
    thud = 'd332661 d345440 k/impactPunch_heavy_001'
    # A body, then the hard part of it, meeting the ground.
    fall = 'd187136@0.36 d346695@0.62'
    smash = 'd267921@2.13 d267921@4.4'
    grit = 'd401346@4.03 d401346@3.22 d401346@3.6'
    # Water.
    # People going into deep water. Anything smaller sounds like a sink, however it's treated.
    plunge = 'd320330@2.44 d243519@1.06 d212143 d320330@6.49'
    deep = 'd320330@2.44 d212143'
    under = 'o/ocean_splash_cannon_miss_0 d320330@2.44'
    # Cents. A lower splash is a bigger one.
    size = 0
    # Moving water. `wash` turns it into something passing through it.
    current = 'e364694@5.5 e364694@1.2 e364694@15.9 e364694@7.2 e364694@3.4'
    # Air.
    rush = 'e395684@0.2 e395684@5'
    sail = 'd280205@0.1 d280205@5.2'
    # Big things.
    bang = 'd251759@0.05'
    boom = 'd268554'
    tail = 'd264031'
    debris = 'e46654@0.1'
    # Menus.
    tick = 'k/ui_click_002'
    tock = 'k/ui_click_005'

    # -- The five voices ------------------------------------------------------------------------

    def chime(self, t, midi, gain=0, ring=1.2):
        return vibes(t, midi, gain, ring)

    # The instrument Flow is played on, and its home note. A chain starts an octave under it.
    first = 62
    # Where the endless part of a chain is loudest.
    middle = 61

    def note(self, t, midi, gain=0, ring=0.8):
        return played(NYLON, t, midi, gain, ring)

    def push_on(self, gain):
        """What makes a note feel like a move: air going past, and a little weight."""
        return cut('d425704@0.1', 0, 0.35, gain, 400, hp(900)) + [thump(0, 150, 72, 0.11, gain=gain - 1 + self.weight)]

    def link(self, i):
        """One of the first seven. Each has more behind it than the last."""
        midi = self.first - 12 + MAJOR[i]
        return self.note(0, midi, 0, 0.7) + self.note(0, midi + 12, -20 + 1.8 * i, 0.5) + self.push_on(-20 + 1.7 * i)

    def endless(self, i):
        """A note that always sounds higher than the one before, though the seven only go round. It's
        in every octave at once, loudest in the middle, so the top fades out as a new bottom fades in."""
        out = self.push_on(-9)
        rise = (MAJOR + (12,))[i + 1] - MAJOR[i]
        for octave in range(-2, 4):
            midi = self.first + 12 * (octave - 1) + MAJOR[i]
            quiet = -4.34 * ((midi - self.middle) / 12) ** 2
            if quiet < -20:
                continue
            out += self.note(0, midi, quiet, 0.75)
            # Under it, the same note already sliding up into the next one.
            out.append(tone(0, 0.7, [[0, pitch(midi), 'hold'], [0.08, pitch(midi), 'exp'], [0.7, pitch(midi + rise)]], 'triangle', env=[[0, 0, 'cos'], [0.2, 1, 'cos'], [0.7, 0]],
                            gain=quiet - 13, filt=lp(2600)))
        return out

    def core(self, t, length, gain=0, attack=0.012):
        """Power held in the hands: low, warm and beating."""
        shape = [[0, 0, 'cos'], [attack, 1], [length * 0.35, 0.75, 'cos'], [length, 0]]
        opens = [[0, 320, 'exp'], [length * 0.18, 1900, 'exp'], [length, 260]]
        return [tone(t, length, round(pitch(self.first + step) * bend, 2), 'saw', env=shape, gain=gain + g, filt={'type': 'lowpass', 'cutoff': opens, 'q': 0.9}, tremolo={'rate_hz': 9, 'depth': 0.3})
                for step, bend, g in ((-24, 1, 0), (-24, 1.006, -4), (-17, 1, -3), (-12, 1, -4), (-12, 1.005, -8))]

    def chord(self, t, length, midis, gain=0, attack=0.15):
        return pad(t, length, midis, gain, attack)

    def spark(self, t, gain=0, seed=1):
        """A crackle of electricity."""
        starts = ['6.87', '6.43', '5.8', '3.26', '4.74']
        return cut(f'd376837@{starts[seed % 5]}', t, 0.2, gain, filt=hp(500)) + grains(seed, t, 0.16, 9, 2200, 9000, 0.004, gain - 3, 10)

    def energy(self, t, length, low, high, gain=0, top=0.8):
        return surge(t, length, low, high, gain, top)

    def hum(self, seconds, root, gain=0, rate=14):
        """A steady bed of energy for a loop."""
        moving = [[0, root * 5, 'exp'], [round(seconds / 2, 3), root * 11, 'exp'], [seconds, root * 5]]
        return [tone(0, seconds, root * m, 'saw', gain=gain + g, filt={'type': 'lowpass', 'cutoff': moving, 'q': 1.3},
                     tremolo={'rate_hz': rate, 'depth': 0.45}) for m, g in ((1, 0), (1.007, -5), (1.5, -4), (0.5, -5))]

    def crackle(self, gain):
        """Sparks at uneven moments of a three second loop."""
        return [layer for i, at in enumerate((0.2, 0.74, 1.13, 1.75, 2.2, 2.62)) for layer in self.spark(at, gain + 3 - 3 * (i % 2), i)]

    def charging(self):
        """Air pulled in around them, and the power itself, rough and unsteady."""
        return (self.hum(3, 146.8, -3, 12) + [tone(0, 3, 73.4, gain=-8, tremolo={'rate_hz': 7, 'depth': 0.4})] + bed(self.rush, 3, -1, 500, bp(1300, 0.8))
                + [noise(0, 3, 'pink', filt={'type': 'bandpass', 'cutoff': [[0, 1100], [1.5, 2100], [3, 1100]], 'q': 2}, gain=-1)] + self.crackle(-7))

    def running(self):
        """Wind torn open by something burning."""
        return (bed(self.rush, 3, 0, 700, hp(500)) + bed('k/sci_thrusterFire_000@0.1 k/sci_thrusterFire_000@2.0', 3, -3, 300, hp(120)) + self.hum(3, 110, -10, 16)
                + [noise(0, 3, 'pink', filt=bp(2600, 0.7), gain=-5)] + self.crackle(-13))

    # The key everything that has notes is in: the MIDI note of its middle D, or whatever it is.
    root = 74

    def inrush(self, t, length, gain=0):
        """The gust backwards, so air rushes in and stops dead. `offset` counts from its end."""
        name = self.gust.partition('@')[0]
        return cut(f'{name}@{GUST - 0.08 - length:.3f}', t, length, gain, reverse=True, env=swelling(length, 0.93, 0.02))

    def away(self, t, length, gain=0, top=3200):
        """A big sound going off across open country. There are no walls to answer it, so it only
        gets duller and further away."""
        dies = [[0, 0, 'cos'], [0.1, 1, 'db'], [length, 0.004]]
        return ([noise(t, length, 'pink', env=dies, filt={'type': 'lowpass', 'cutoff': [[0, top, 'exp'], [length * 0.4, top * 0.3, 'exp'], [length, 220]], 'q': 0.6}, gain=gain)]
                + cut(self.tail, t, length, gain - 3, -200, lp(1500), env=dies))

    def signal(self, t, midi, gain=0, ring=0.8, harsh=-12):
        """The electronic voice of Flow Charge and the portals: glassy, breathy, and struck rather
        than swelled. `harsh` is how much of a rough edge it has, in dB."""
        hz = pitch(midi)
        dies = [[0, 0], [0.004, 1, 'db'], [ring, 0.003]]
        return [fm(t, ring, hz, 2, [[0, 2.2, 'exp'], [ring * 0.5, 0.4]], env=dies, gain=gain), tone(t, ring, hz * 1.004, 'triangle', env=dies, gain=gain - 7),
                noise(t, ring, 'white', env=dies, filt=bp(hz * 2, 14), gain=gain - 4),
                tone(t, ring * 0.7, hz, 'saw', env=[[0, 0], [0.004, 1, 'db'], [ring * 0.7, 0.003]], filt=bp(hz * 3, 0.8), gain=gain + harsh, drive=0.5, tremolo={'rate_hz': 31, 'depth': 0.6})]

    def distant(self, t, midi, gain=0, ring=1.0):
        """The same voice with no edge to it, heard twice more as it drifts away."""
        return [layer for wait, down in ((0, 0), (0.21, -9), (0.42, -16)) for layer in self.signal(t + wait, midi, gain + down, ring, -26)]

    # -- Feet -----------------------------------------------------------------------------------

    # How much heel is in a step on each surface, in dB, and how low it is.
    heels = {'grass': (-6, 125), 'sand': (-9, 115), 'stone': (-10, 140), 'wood': (-10, 170), 'snow': (-8, 120)}

    def step(self, surface):
        gain, high = self.heels[surface]
        return ([layer for p in self.steps[surface] for layer in cut(p.text, 0, p.length, p.gain, p.cents, p.filt, env=fall_off(p.length), **p.more)]
                + [thump(0, high, high * 0.55, 0.075, gain=gain + self.weight)])

    def land(self, surface):
        """Both feet, a moment apart, with the knees and clothes taking the weight."""
        out, (gain, high) = [], self.heels[surface]
        for p in self.steps[surface]:
            out += cut(p.text, 0, p.length * 1.4, p.gain, p.cents - 200, p.filt, env=fall_off(p.length * 1.4), **p.more)
            out += cut(p.text, 0.028, p.length * 1.3, p.gain - 3, p.cents - 90, p.filt, turn=2, env=fall_off(p.length * 1.3), **p.more)
        return out + [thump(0, high, high * 0.4, 0.17, gain=gain + 4 + self.weight)] + cut(self.cloth, 0.03, 0.26, -13)

    def feet(self):
        s = {f'step_{x}': self.step(x) for x in SURFACES}
        s.update({f'land_{x}': self.land(x) for x in SURFACES})
        s['step_water'] = cut(self.wade, 0, 0.32) + self.wash(0, 0.34, [[0, 700], [0.3, 1900], [1, 900]], -5, 0.25) + [thump(0, 115, 62, 0.08, gain=-10 + self.weight)]
        s['wall_step'] = cut(self.wall, 0, 0.11, filt=hp(320)) + cut(self.scuff, 0.005, 0.09, -7, 300, hp(1500))
        # Toes pushing off, and clothes moving with them. The jump itself makes no sound.
        s['jump'] = cut(self.push, 0, 0.1, 0, 0, hp(350)) + cut(self.scuff, 0, 0.08, -8, 200, hp(1500)) + cut(self.cloth, 0.015, 0.24, -5, 0, hp(400))
        s['edge_jump'] = (cut(self.push, 0, 0.16, 0, -150, hp(200)) + cut(self.scuff, 0, 0.13, -5, 200, hp(1200)) + cut(self.cloth, 0.02, 0.28, -5, 0, hp(400))
                          + cut(self.swish, 0.04, 0.24, -11))
        s['wall_kick'] = (cut(self.wall, 0, 0.18, 0, -260) + cut(self.wall, 0.012, 0.13, -5, 100, hp(400), turn=2) + [thump(0, 130, 64, 0.1, gain=-9 + self.weight)]
                          + cut(self.scuff, 0.005, 0.14, -4, 100, hp(1200)) + cut(self.cloth, 0.05, 0.28, -6, 0, hp(400)))
        # A hand down, the body over, a foot after.
        s['vault'] = (cut('k/rpg_handleSmallLeather@0.115 k/rpg_handleSmallLeather2@0.14', 0, 0.16, 0) + cut('k/impactSoft_medium_001 k/impactSoft_medium_003', 0, 0.14, -9)
                      + cut(self.rustle, 0.03, 0.34, -5) + cut(self.wall, 0.23, 0.12, -7, -100, hp(200)))
        s['skid'] = cut(self.scuff, 0, 0.3, 0, -200, hp(350), env=[[0, 0], [0.012, 1], [0.14, 0.7, 'cos'], [0.3, 0]]) + cut(self.wall, 0, 0.12, -4, -150) + grains(4, 0.02, 0.2, 12, 1500, 6000, 0.007, -13)
        return s

    # Cents. How big the thing hitting the ground is.
    bulk = 0

    def wreck(self):
        """What's left of a crash once the hit is over."""
        return cut(self.grit, 0.03, 0.6, -5, -500, turn=1, env=fading(0.6, 0.2)) + cut('e249576@0.4', 0.36, 0.5, -12, -200, hp(200), env=swelling(0.5, 0.2))

    def crash(self):
        """Dying: everything hits at once, then one loose bounce, well under it."""
        big = self.bulk
        return ([crack(0, gain=2, length=0.014), thump(0, 180, 38, 0.4, gain=0 + self.weight, drive=0.6), noise(0, 0.14, 'pink', env=decay(0.14, 0.0008), filt=bp(1500, 0.4), gain=3, drive=0.7)]
                + cut(self.smash, 0, 0.36, 3, big - 250, hp(140), hold=0.12, drive=0.5) + cut(self.fall, 0, 0.3, 3, big - 150, hp(120), hold=0.3, drive=0.5)
                + cut('k/impactMining_000 k/impactMining_002', 0, 0.3, -1, big - 200, hp(140), drive=0.4) + cut(self.grit, 0, 0.3, 1, big - 500, hp(300), env=fading(0.3, 0.15), drive=0.3)
                + cut(self.fall, 0.36, 0.24, -11, big, turn=1, env=fading(0.24)) + [thump(0.36, 130, 55, 0.15, gain=-10 + self.weight)] + cut(self.cloth, 0.38, 0.35, -17, -200) + self.wreck())

    def falls(self):
        s = {}
        # The ground hits back: a hard edge, then the weight, then what was knocked loose.
        s['land_heavy'] = (cut(self.smash, 0, 0.26, 2, self.bulk - 150, hp(140), env=fading(0.26, 0.15), drive=0.3) + [crack(0, gain=-1), noise(0, 0.09, 'pink', env=decay(0.09, 0.0008), filt=bp(1300, 0.4), gain=0, drive=0.5), thump(0, 150, 44, 0.3, gain=-2 + self.weight, drive=0.5)]
                           + cut('k/impactPunch_heavy_000 k/impactPunch_heavy_003 k/impactPunch_heavy_002', 0, 0.26, -3, self.bulk - 150, drive=0.3) + cut(self.grit, 0.004, 0.34, -2, self.bulk - 400, hp(250), env=fading(0.34)))
        s['crash'] = self.crash()
        # What a really long fall adds: more ground moving, and for longer.
        s['crash_deep'] = ([thump(0, 120, 32, 0.6, gain=2 + self.weight, drive=0.4), rumble(0, 160, 0.9, gain=-3)] + cut(self.boom, 0, 1.0, -4, -300, lp(900), env=fading(1.0, 0.1))
                           + cut(self.grit, 0.04, 0.8, -5, -700, hp(150), env=fading(0.8, 0.2)) + self.away(0.05, 1.3, -10, 1400))
        # Thick and slow going in, then it closes over them and boils. Next to nothing in it is high.
        s['lava'] = (cut('o/cc0_water_spla_splash_04@0.18', 0, 1.0, 2, -900, bp(700, 0.5)) + cut('d55246@4', 0.05, 1.9, 4, -700, bp(650, 0.5), env=[[0, 0, 'cos'], [0.25, 1], [0.9, 0.8, 'cos'], [1.9, 0]])
                     + cut('d244926@0.25', 0, 1.5, 0, -500, bp(900, 0.5)) + cut('d405754@0.86', 0.04, 1.6, -4, -600, bp(1900, 0.5), env=[[0, 0], [0.06, 1], [0.5, 0.5, 'cos'], [1.6, 0]])
                     + [thump(0, 95, 36, 0.55, gain=-3 + self.weight), rumble(0, 260, 1.3, gain=-6)]
                     + [layer for t, low, down in ((0.42, 80, -5), (0.74, 110, -8), (1.0, 70, -7), (1.34, 95, -11)) for layer in glide(t, 0.15, low, low * 2.4, gain=down, attack=0.02)])
        s['respawn'] = cut(self.wall, 0, 0.14, -4, -200, env=fading(0.14)) + cut(self.cloth, 0, 0.35, 0)
        # Up off the floor: so, do, mi.
        s['revive'] = self.chime(0, self.root - 5, -4, 0.4) + self.chime(0.1, self.root, -2, 0.4) + self.chime(0.2, self.root + 4, 0, 0.8)
        # Pressed down, then thrown: a valve lets go under them.
        s['pad'] = (cut('d386356@0.015', 0, 0.3, 0, -300) + cut('d386371@0.0', 0.02, 0.22, -7, 200) + [thump(0, 150, 42, 0.32, gain=-2 + self.weight)]
                    + cut('k/impactMetal_heavy_000 k/impactMetal_heavy_002', 0, 0.2, -13, -300, lp(1800)) + cut(self.gust, 0.02, 0.6, -3) + cut(self.cloth, 0.06, 0.3, -12))
        return s

    # -- Water ----------------------------------------------------------------------------------

    def wash(self, t, length, points, gain=0, top=0.35, q=0.7, turn=0, cents=0):
        """Water pushed aside by something moving through it. `points` are [share of the length, Hz]."""
        curve = [[round(p * length, 4), f, 'exp'] for p, f in points]
        return cut(self.current, t, length, gain, cents, {'type': 'bandpass', 'cutoff': curve, 'q': q}, env=swelling(length, top, 0.02), turn=turn)

    def falling(self, t, length, gain):
        """The water that went up, coming back down."""
        return self.wash(t, length, [[0, 2800], [1, 1300]], gain, 0.2, 0.4, 2, 200) + cut('d243519@1.95', t, length, gain - 3, 100, hp(900), env=swelling(length, 0.2, 0.1))

    def stroke(self):
        """An arm pulls the lake back past them."""
        return self.wash(0, 0.7, [[0, 550], [0.4, 1900], [1, 700]], 0, 0.36, 0.5) + self.wash(0.05, 0.55, [[0, 300], [0.45, 650], [1, 300]], -5, 0.4, 0.6, 2)

    def rising(self, t, length, gain=0):
        """Water lifted from underneath, up to the moment it breaks: a plunge played backwards."""
        return cut(f'd320330@{12.771 - 2.46 - length:.3f}', t, length, gain, self.size, hp(150), reverse=True, env=swelling(length, 0.95, 0.03))

    def water(self):
        s, big = {}, self.size
        # A whole body goes in every time, even off an ordinary jump. Height adds depth and length.
        s['splash_small'] = (cut(self.plunge, 0, 0.8, 0, big + 150, hp(130), env=[[0, 0], [0.002, 1], [0.16, 0.75, 'db'], [0.8, 0.01]]) + [thump(0, 120, 50, 0.18, gain=-5 + self.weight)]
                             + self.wash(0, 0.7, [[0, 800], [0.2, 2300], [1, 900]], -6, 0.14) + self.falling(0.18, 0.75, -9))
        s['splash_medium'] = (cut(self.plunge, 0, 1.3, 0, big - 150, hp(90), hold=0.22, turn=1) + [crack(0, gain=-9), thump(0, 105, 40, 0.3, gain=-2 + self.weight)]
                              + self.wash(0.02, 1.0, [[0, 600], [0.2, 2400], [1, 900]], -5, 0.15) + self.falling(0.35, 1.2, -6))
        # The slap of the surface, the hole closing over them, then the spray coming down.
        s['splash_deep'] = (cut(self.deep, 0, 2.0, 0, big - 100, hold=0.25) + cut(self.under, 0.03, 1.8, -2, big - 500, lp(2600), hold=0.2) + [crack(0, gain=-6)]
                            + [thump(0, 82, 27, 0.6, gain=-1 + self.weight), rumble(0, 210, 0.9, gain=-6)] + self.falling(0.6, 1.9, -5))
        # The surface bursts around them, then it all runs off.
        s['emerge'] = (self.rising(0, 0.26, -3) + cut(self.plunge, 0.24, 0.9, 0, big + 100, hp(260), turn=2, env=[[0, 0], [0.012, 1], [0.2, 0.6, 'db'], [0.9, 0.008]]) + [thump(0.24, 130, 70, 0.14, gain=-10 + self.weight)]
                       + self.wash(0.22, 1.3, [[0, 3000], [1, 1100]], -3, 0.1, 0.45) + self.falling(0.45, 1.1, -7))
        s['surface'] = (self.rising(0, 0.16, -3) + cut(self.plunge, 0.14, 0.7, 0, big + 300, hp(320), turn=3, env=[[0, 0], [0.01, 1], [0.15, 0.6, 'db'], [0.7, 0.008]])
                        + self.wash(0.12, 1.0, [[0, 3200], [1, 1300]], -2, 0.1, 0.45, 1) + self.falling(0.3, 0.9, -6) + cut(self.cloth, 0.15, 0.3, -14, -300))
        s['stroke'] = self.stroke()
        # A Super Run on water: each foot slaps the top and is gone, with spray thrown up behind.
        s['run_skim'] = cut(self.wade, 0, 0.14, 0, 450, hp(420), env=fading(0.14, 0.2)) + [noise(0, 0.05, 'pink', env=decay(0.05, 0.001), filt=bp(2400, 0.7), gain=-5)]
        s['run_splash'] = (cut(self.plunge, 0, 0.5, 0, big + 450, hp(260), env=fading(0.5, 0.2)) + [crack(0, gain=-6), thump(0, 150, 70, 0.12, gain=-6 + self.weight)]
                           + self.wash(0, 0.9, [[0, 1500], [0.2, 3800], [1, 1500]], -2, 0.12, 0.5) + self.falling(0.2, 0.7, -9))
        s['run_spray'] = bed('d153329@1 d153329@9', 3, 0, 250, hp(800)) + [noise(0, 3, 'pink', filt=bp(3000, 0.6), gain=-3, tremolo={'rate_hz': 5, 'depth': 0.25})]
        return s

    # -- Kit and cloth --------------------------------------------------------------------------

    def kit(self):
        s, up = {}, self.loft
        s['equip'] = cut(self.belt, 0, 0.38, -2) + cut(self.buckle, 0.27, 0.2, 0)
        s['outfit'] = cut(self.cloth, 0, 0.4, 0) + cut(self.cloth, 0.13, 0.35, -4, 150, turn=1)
        # Pack open, cloth out, the wing fills, and the lines take the weight.
        s['glider_open'] = (cut(self.buckle, 0, 0.12, -9) + cut(self.crumple, 0.03, 0.3, -7, up) + cut(self.gust, 0.08, 0.7, -4) + cut(self.snap, 0.24, 0.45, 0, up)
                            + cut(self.canopy, 0.22, 0.5, -4, up + 200) + [thump(0.25, 100, 50, 0.2, gain=-10 + self.weight)] + cut(self.flutter, 0.42, 0.9, -7, up) + cut('d127555@5.64', 0.5, 0.25, -13))
        # Zip, a streamer of cloth, then it bangs open above them and swings.
        s['chute_open'] = (cut(self.zip, 0, 0.3, -7) + cut(self.flutter, 0.16, 0.42, -5, up + 200, env=swelling(0.42, 0.9, 0.1)) + cut(self.canopy, 0.5, 0.65, 0, up - 200, hp(150))
                           + cut(self.snap, 0.52, 0.5, 2, up - 200, hp(200)) + [crack(0.52, gain=-6)] + [thump(0.52, 86, 34, 0.38, gain=-6 + self.weight)] + cut(self.gust, 0.4, 0.8, -5, -400)
                           + cut(self.sail, 0.75, 1.0, -5, up - 100, hp(300)) + cut('d127555@5.36 d127555@3.24', 0.72, 0.3, -11, -300))
        # Gathered in by the armful, folded over, pressed down until the air's out, and patted flat.
        s['gear_close'] = (cut(self.flutter, 0, 0.4, -9, up + 200, env=swelling(0.4, 0.15, 0.1)) + cut('d13847@0.42', 0.02, 0.4, 0, up + 150, hp(220), env=swelling(0.4, 0.55, 0.08))
                           + cut('d13847@1.25', 0.34, 0.36, -1, up, hp(200), env=swelling(0.36, 0.5, 0.08)) + cut(self.cloth, 0.3, 0.3, -5, -100)
                           + cut('d13843@0.25', 0.6, 0.4, -2, up - 150, hp(180), env=swelling(0.4, 0.4, 0.08)) + [noise(0.6, 0.34, 'pink', env=swelling(0.34, 0.35), filt=lp(700), gain=-11)]
                           + cut(self.cloth, 0.72, 0.25, -5, -250, turn=1) + [thump(0.95, 120, 70, 0.09, gain=-10)] + cut(self.rustle, 0.94, 0.2, -5, -350)
                           + cut(self.zip_shut, 1.02, 0.2, -19, hold=0.5))
        s['bag_open'], s['bag_close'] = cut(self.bag_open, 0, 0.34, 0, 150, hold=0.7), cut(self.bag_close, 0, 0.36, 0, -100, hold=0.75)
        s['suit_ready'] = cut(self.unzip, 0, 0.42, -3) + cut(self.clip, 0.43, 0.2, -3)
        s['suit_open'] = cut(self.snap, 0, 0.42, 0, up + 250) + cut(self.canopy, 0, 0.35, -5, up + 500) + cut(self.gust, 0.02, 0.7, -3, 200) + cut(self.flutter, 0.16, 0.7, -7, up + 350)
        return s

    def flying(self):
        s, up = {}, self.loft
        cloth, gale, hiss = self.aloft
        s['wind'] = bed(self.rush, 5, 0, up, hp(300)) + [noise(0, 5, 'pink', filt={'type': 'bandpass', 'cutoff': [[0, 900], [1.7, 1500], [3.4, 1000], [5, 900]], 'q': 0.8}, gain=-4)]
        # The wing breathes and its trailing edge flutters. The parachute is bigger, slower and lower.
        s['glider'] = (bed(self.sail, 6, cloth, up + 100, hp(420)) + bed(self.rush, 6, gale, up + 200, hp(300)) + [wind(0, 6, 480, 0.35, 0.5, gain=-9)]
                       + [noise(0, 6, 'pink', filt={'type': 'bandpass', 'cutoff': [[0, 1500], [2.2, 2400], [4.1, 1700], [6, 1500]], 'q': 0.8}, gain=hiss)]
                       + cut(self.canopy, 1.3, 0.5, -9, up + 200, hp(300)) + cut(self.canopy, 4.1, 0.5, -11, up + 350, hp(300)))
        s['parachute'] = (bed(self.sail, 6, cloth, up - 400, hp(220)) + bed(self.rush, 6, gale, up - 500, hp(180)) + [wind(0, 6, 260, 0.4, 0.35, gain=-6)]
                          + [noise(0, 6, 'pink', filt={'type': 'bandpass', 'cutoff': [[0, 900], [2.6, 1500], [6, 900]], 'q': 0.8}, gain=hiss - 1)]
                          + cut(self.canopy, 0.9, 0.6, -7, up - 300, hp(160)) + cut(self.canopy, 3.7, 0.6, -9, up - 150, hp(160)) + cut('d127555@5.36', 2.4, 0.3, -10, -300, hp(400)) + cut('d127555@3.24', 5.1, 0.3, -12, -200, hp(400)))
        s['wingsuit'] = bed(self.rush, 5, gale + 1, up + 500, hp(500)) + bed(self.sail, 5, cloth - 4, up + 600, hp(700)) + [noise(0, 5, 'white', filt={'type': 'bandpass', 'cutoff': [[0, 2400], [2, 3300], [5, 2400]], 'q': 0.7}, gain=hiss + 4)]
        s['slide'] = bed('e249576@0.2 e249576@2.6', 3, 0, -500, hp(150)) + [noise(0, 3, 'pink', filt=bp(700, 0.6), gain=-8)] + grains(7, 0, 2.9, 34, 900, 5000, 0.012, -1, 0)
        return s

    # -- Menus ----------------------------------------------------------------------------------

    def menus(self):
        return {
            'click': cut(self.tick, 0, 0.035, rise=0.0003),
            'back': cut(self.tock, 0, 0.035, rise=0.0003),
            'tab': cut(self.tick, 0, 0.03, 0, 250, rise=0.0003),
            'on': cut(self.tock, 0, 0.03, -4, rise=0.0003) + cut(self.tick, 0.045, 0.035, 0, 200),
            'off': cut(self.tick, 0, 0.03, -2, rise=0.0003) + cut(self.tock, 0.045, 0.035, 0, -200),
            'pause': cut(self.tock, 0, 0.05, 0, -500, rise=0.0003) + cut(self.cloth, 0.01, 0.16, -12),
            'resume': cut(self.tock, 0, 0.05, 0, -200, rise=0.0003) + cut(self.cloth, 0.01, 0.14, -12, 200),
            # Pressed and let go, so there's something to feel, but softer than a switch.
            'open': cut(self.tick, 0, 0.035, 0, -150, rise=0.0003) + cut(self.tock, 0.042, 0.035, -6, 100, rise=0.0003) + [thump(0, 210, 130, 0.03, gain=-9)],
            'denied': cut(self.tock, 0, 0.06, 0, -800, lp(900), rise=0.0003) + cut(self.tock, 0.09, 0.06, -1, -900, lp(900)),
        }

    # -- Powers ---------------------------------------------------------------------------------

    def powers(self):
        s, w = {}, self.weight
        # Drawn in from around them, then held.
        s['power_pickup'] = (self.inrush(0, 0.26, -3) + self.energy(0, 0.42, 90, 330, -6, 0.6) + self.spark(0.24, -3, 0)
                             + [thump(0.25, 120, 52, 0.26, gain=-4 + w)] + self.chord(0.24, 0.7, [self.root - 12, self.root - 5], -14, 0.05))
        s['power_lost'] = self.energy(0, 0.55, 260, 60, -4) + cut('o/steam_release__steam_hisses_Marker_2', 0, 0.5, -8)
        # One that's only on loan. It's caught lightly, and its note is already blinking.
        s['borrow_take'] = (self.inrush(0, 0.18, -5) + self.energy(0, 0.32, 140, 420, -7, 0.55) + [thump(0.17, 130, 65, 0.16, gain=-5 + w)]
                            + [layer for i in range(4) for layer in self.chime(0.17 + 0.15 * i, self.root - 5, -4 - 5 * i, 0.3)])
        s['borrow_beat'] = self.chime(0, self.root - 5, 0, 0.3) + [thump(0, 120, 72, 0.12, gain=-4 + w)] + air(0, 0.22, [[0, 700], [0.4, 1700], [1, 700]], 1, -9)
        # It lets go: the note drops, and the case zips shut on nothing.
        s['borrow_lost'] = (self.chime(0, self.root - 5, -2, 0.3) + self.chime(0.11, self.root - 12, 0, 0.7) + self.energy(0, 0.6, 300, 60, -7)
                            + air(0.05, 0.6, [[0, 2600], [1, 400]], 1, -5, attack=0.1) + cut(self.clip, 0.3, 0.12, -10, -200))
        s['cancel'] = self.energy(0, 0.24, 200, 80, -5) + cut('o/steam_release__steam_hisses_Marker_1', 0, 0.22, -6, 300)
        # The first stage grips. The second is so full it shakes.
        s['stage_one'] = ([crack(0, gain=-8), thump(0, 170, 62, 0.18, gain=0 + w, drive=0.4)] + cut('k/impactPunch_medium_000', 0, 0.16, -4) + zap(0, -4, 2600, 180, 0.07)
                          + self.spark(0.01, -3, 1) + self.energy(0, 0.3, 150, 260, -5, 0.2))
        s['stage_two'] = ([crack(0, gain=-4), thump(0, 160, 44, 0.42, gain=2 + w, drive=0.5)] + cut('k/impactPunch_heavy_001', 0, 0.3, -2, -100) + zap(0, 0) + zap(0.075, -4, 6500, 200)
                          + self.spark(0, -2, 2) + self.spark(0.16, -6, 4) + buzz(0.02, 0.5, -5) + self.energy(0, 0.6, 240, 380, -4, 0.12))
        # The ground is kicked away, and whatever threw them roars up after them.
        s['super_jump'] = ([crack(0, gain=0), thump(0, 210, 40, 0.42, gain=3 + w, drive=0.6), noise(0, 0.2, 'brown', env=decay(0.2), filt=lp(1800), gain=0, drive=0.7)]
                           + cut(self.bang, 0, 0.7, 0, 0, hold=0.2, drive=0.4) + cut('k/impactPunch_heavy_002', 0, 0.35, -1, -200, drive=0.5) + zap(0, -4)
                           + self.energy(0.02, 1.0, 110, 1000, -1, 0.35) + air(0.02, 1.0, [[0, 500], [0.35, 4800], [1, 1800]], 0.7, 0, 'white', attack=0.12)
                           + cut(self.gust, 0.03, 0.9, -5, 100) + cut(self.grit, 0.12, 0.5, -14, -400, lp(4000)) + self.spark(0.05, -7, 0) + self.away(0.15, 2.1, -4))
        # A whip crack as they leave, and the air torn open behind.
        s['super_dash'] = ([crack(0, gain=2, length=0.012), thump(0, 260, 52, 0.26, gain=2 + w, drive=0.6), noise(0, 0.1, 'white', env=decay(0.1), filt=bp(1600, 0.5), gain=0, drive=0.6)]
                           + cut(self.bang, 0, 0.4, -2, 400, hp(120), drive=0.4) + zap(0, 0, 7500, 160, 0.13) + self.spark(0.02, -5, 1)
                           + air(0, 0.7, [[0, 9000], [0.18, 3400], [1, 380]], 0.8, 1, 'white', attack=0.015) + self.energy(0, 0.65, 980, 120, -1)
                           + cut('e401255@1.62', 0.0, 0.7, -3, 700, env=[[0, 0], [0.01, 1], [0.15, 0.8, 'db'], [0.7, 0.003]]) + self.away(0.08, 1.7, -4, 4200))
        # Lit, caught, and gone. The end of it is the start of the loop that follows.
        s['run_start'] = ([crack(0, gain=0), thump(0, 190, 38, 0.5, gain=3 + w, drive=0.6), noise(0, 0.25, 'brown', env=decay(0.25), filt=lp(1600), gain=0, drive=0.7)]
                          + cut(self.bang, 0, 0.6, -1, -100, hold=0.2, drive=0.4) + cut(self.boom, 0.01, 1.0, -3, 200) + zap(0, -2) + zap(0.09, -6, 6500, 240) + self.spark(0.03, -4, 2)
                          + self.energy(0.03, 1.2, 80, 640, 0, 0.3) + cut('k/sci_thrusterFire_000@0.1', 0.02, 1.4, 0, 200, env=[[0, 0], [0.09, 1], [0.5, 0.8, 'db'], [1.4, 0.004]], drive=0.4)
                          + air(0.02, 1.2, [[0, 600], [0.25, 3800], [1, 1500]], 0.7, -2, 'white', attack=0.15) + self.away(0.2, 2.2, -4))
        # The biggest sound in the game: the crack, the fireball, the hills answering, then what it broke.
        s['blast'] = ([crack(0, gain=3, length=0.014), crack(0.022, gain=-2), crack(0.051, gain=-5)] + cut(self.bang, 0, 1.4, 1, -200, hold=0.25, drive=0.7) + cut(self.boom, 0.005, 2.6, 0, -250, hold=0.15, drive=0.5)
                      + [thump(0, 190, 30, 1.0, gain=4 + w, glide=0.16, drive=0.6), rumble(0, 170, 2.0, gain=-3)]
                      + [noise(0, 1.3, 'pink', env=[[0, 0], [0.004, 1], [0.12, 0.8, 'db'], [1.3, 0.002]], filt={'type': 'lowpass', 'cutoff': [[0, 9000, 'exp'], [0.25, 1800, 'exp'], [1.3, 220]], 'q': 0.7}, gain=1, drive=0.8)]
                      + cut('k/impactPlate_heavy_000', 0, 0.4, -10, -900, lp(2400)) + cut(self.tail, 0.05, 3.0, -4, -400, lp(1600), hold=0.15)
                      + cut(self.bang, 0.46, 1.0, -12, -400, lp(900)) + cut(self.bang, 1.02, 1.2, -17, -600, lp(600))
                      + zap(0.12, -9) + self.spark(0.2, -8, 1) + self.spark(0.42, -11, 3) + self.spark(0.8, -14, 2)
                      + cut(self.debris, 0.22, 2.2, -6, -200, env=swelling(2.2, 0.12)) + grains(11, 0.25, 1.9, 40, 400, 4000, 0.022, -10, 14))
        s['run_refill'] = self.energy(0, 0.45, 160, 480, -3, 0.7) + self.inrush(0.02, 0.3, -5) + self.spark(0.28, -3, 3) + [thump(0.29, 115, 50, 0.22, gain=-4 + w)]
        s['run_end'] = self.energy(0, 0.9, 380, 55, -3) + cut('o/steam_release__steam_hisses_Marker_3', 0.05, 0.8, -7, -300) + [thump(0, 90, 45, 0.2, gain=-10 + w)]
        # Squeezed down and locked in, still humming.
        s['jump_banked'] = self.energy(0, 0.22, 130, 420, -3, 0.9) + self.chord(0.2, 0.8, [self.root - 24, self.root - 12, self.root - 5], -5, 0.03) + cut('k/rpg_metalLatch@0.035', 0.2, 0.2, -3, -300) + [thump(0.2, 130, 60, 0.18, gain=-4 + w)] + self.spark(0.2, -10, 4)
        s['jump_held'] = [tone(0, 3, hz, 'saw', gain=g, filt=lp(620), tremolo={'rate_hz': 3, 'depth': 0.55}) for hz, g in ((73.333, 0), (110, -3), (146.667, -4), (147.333, -10))] + bed(self.rush, 3, -8, 0, bp(900, 0.8))
        s['jump_faded'] = self.energy(0, 1.0, 240, 45, -3) + air(0, 1.1, [[0, 1900], [1, 260]], 0.9, -3, attack=0.08) + self.chord(0, 0.9, [self.root - 24, self.root - 17], -8, 0.02)
        s['charge'], s['super_run'] = self.charging(), self.running()
        # A bank can wind up for a dash in its own way.
        s['charge_dash'], s['dash_one'], s['dash_two'] = s['charge'], s['stage_one'], s['stage_two']
        return s

    def flowing(self):
        s, r = {}, self.first
        for i in range(7):
            s[f'flow_{i + 1}'], s[f'flow_{i + 8}'] = self.link(i), self.endless(i)
        # The bar tops out: it fills, and lands on the top note.
        s['flow_full'] = (self.note(0, r + 7, -4, 0.4) + self.note(0.1, r + 12, 0, 0.9) + self.core(0.1, 0.8, -7) + air(0, 0.35, [[0, 600], [0.4, 3200], [1, 1400]], 0.9, -8)
                          + [thump(0.1, 150, 62, 0.16, gain=-4 + self.weight)])
        # A Flow bolt is a spark that drops. This one drops, springs back up twice as hard, and
        # rings out on D and A.
        dip = {'type': 'lowpass', 'cutoff': [[0, 2600, 'exp'], [0.1, 500, 'exp'], [0.27, 6500, 'exp'], [0.32, 2500]], 'q': 1.6}
        s['flow_charge'] = ([crack(0, gain=-5), thump(0, 165, 50, 0.2, gain=2 + self.weight, drive=0.5)] + self.spark(0, -2, 2) + self.spark(0.07, -5, 0) + self.energy(0, 0.3, 500, 140, -9)
                            + [tone(0, 0.32, [[0, 380 * m, 'exp'], [0.1, 88 * m, 'exp'], [0.27, 880 * m, 'exp'], [0.32, 940 * m]], wave, env=[[0, 0], [0.004, 1], [0.26, 0.9, 'cos'], [0.32, 0]], filt=dip, gain=g, drive=0.5)
                               for wave, m, g in (('saw', 1, -3), ('square', 0.5, -8), ('triangle', 1, 0))]
                            + [crack(0.27, gain=-10), thump(0.27, 190, 90, 0.1, gain=-5)] + self.spark(0.28, -9, 4) + self.signal(0.29, 74, 0, 0.35, -8) + self.signal(0.43, 81, 0, 0.9, -8)
                            + air(0.27, 1.0, [[0, 5200], [1, 1800]], 1, -13, 'white', attack=0.05))
        # Breath over a thin live current, at the same two notes. It's rough enough to say it won't last.
        live = {'type': 'bandpass', 'cutoff': [[0, 1100, 'exp'], [1.5, 2100, 'exp'], [3, 1100]], 'q': 1.1}
        s['flow_hum'] = ([noise(0, 3, 'pink', filt={'type': 'bandpass', 'cutoff': [[0, 1500, 'exp'], [1.5, 3000, 'exp'], [3, 1500]], 'q': 1.2}, gain=-4)]
                         + [noise(0, 3, 'white', filt=bp(hz, 22), gain=g) for hz, g in ((587.33, 0), (880, -1), (1760, -6))]
                         + [tone(0, 3, hz, 'saw', filt=live, gain=g, drive=0.6, tremolo={'rate_hz': v, 'depth': 0.55}) for hz, g, v in ((146.667, -7, 17), (220, -8, 23), (147.333, -12, 17))] + self.crackle(-19))
        # The current lets go and the breath goes out of it.
        s['flow_end'] = ([noise(0, 1.1, 'pink', env=[[0, 0, 'cos'], [0.03, 1, 'cos'], [1.1, 0]], filt={'type': 'bandpass', 'cutoff': [[0, 2600, 'exp'], [1.1, 420]], 'q': 1.1}, gain=0)]
                         + [tone(0, 0.9, [[0, hz, 'exp'], [0.9, hz * 0.5]], 'saw', env=[[0, 0], [0.01, 1, 'cos'], [0.9, 0]], filt={'type': 'bandpass', 'cutoff': [[0, 1900, 'exp'], [0.9, 300]], 'q': 1.1}, gain=g, drive=0.5, tremolo={'rate_hz': 17, 'depth': 0.6}) for hz, g in ((146.7, -4), (220, -6))]
                         + [noise(0, 0.9, 'white', env=decay(0.9, 0.02), filt=bp(hz, 22), gain=-2) for hz in (587.33, 880)])
        return s

    # -- Things to find, and courses ------------------------------------------------------------

    def fanfare(self, t, gain=0):
        """The chord a big moment ends on."""
        r = self.root
        return self.chord(t, 2.2, [r - 24, r - 12, r - 5, r, r + 4], gain - 3, 0.06) + self.chime(t + 0.02, r + 4, gain - 6, 1.8) + self.chime(t + 0.1, r + 7, gain - 7, 1.8) + self.chime(t + 0.18, r + 12, gain - 8, 2.0)

    def tune(self):
        """What the gear chest plays from when its lid opens at 0.3 s. Every bank has its own.

        Here, a guitar and vibraphone walk up to the fourth, and fall home."""
        r, out = self.root, []
        for t, bass, notes in ((0.32, -24, (0, 4, 7)), (0.68, -19, (5, 9, 12)), (1.04, -17, (7, 11, 14)), (1.4, -24, (7, 12, 16))):
            long = 2.0 if t > 1.3 else 0.5
            out += played(NYLON, t, r + bass, -3, long)
            for i, step in enumerate(notes):
                out += played(NYLON, t + 0.025 + 0.028 * i, r - 12 + step, -5, long) + vibes(t + 0.05 + 0.1 * i, r + step - (12 if step > 14 else 0), -4 + i, 0.6 if long < 1 else 1.8)
        return out + [thump(1.4, 105, 44, 0.35, gain=-5 + self.weight)]

    def ringing(self, t, midi, gain, ring):
        """Struck metal, small enough to hold."""
        return cut('d125145', t, ring, gain, round((midi - 109.43) * 100), hp(900), env=[[0, 0], [0.001, 1, 'db'], [ring, 0.003]])

    def bamboo(self, t, midi, gain, ring):
        """A bamboo marimba, with a soft tone in it to help the short bars last."""
        return played(BAMBOO, t, midi, gain, ring) + [tone(t, ring, pitch(midi), env=[[0, 0], [0.004, 1, 'db'], [ring, 0.003]], gain=gain - 8)]

    def finds(self):
        s, r, w = {}, self.root, self.weight
        s['ring'] = cut('d425704@0.1', 0, 0.3, -1, 500, hp(500)) + self.chime(0.03, r + 12, -7, 0.6)
        # Money, then the ring of it, low enough to have some weight.
        s['coin'] = cut('d349281@0.115', 0, 0.42, 0, -900, bp(3600, 0.5)) + cut('d349278@0.085', 0.05, 0.3, -5, -1100, bp(3200, 0.5)) + self.ringing(0.004, r + 10, -5, 0.22) + self.ringing(0.06, r + 15, -2, 0.5)
        # Picked off the branch: two notes on bamboo.
        s['slice'] = cut('d425704@0.1', 0, 0.25, -9, 500, hp(700)) + self.bamboo(0, r, -3, 0.25) + self.bamboo(0.06, r + 7, 0, 0.5)
        s['bolt'] = self.spark(0, 0, 2) + self.spark(0.06, -2, 0) + self.energy(0, 0.4, 500, 140, -7) + [thump(0, 130, 48, 0.25, gain=-3 + w)] + self.spark(0.2, -9, 1)
        s['piece'] = (cut('o/cc0_rpg_sfx_item_wood_01', 0, 0.25, -6) + self.chime(0.02, r, -3, 0.4) + self.chime(0.11, r + 4, -2, 0.4) + self.chime(0.2, r + 7, -1, 0.45)
                      + self.chime(0.34, r + 4, -3, 0.35) + self.chime(0.43, r + 12, 0, 1.3) + self.chord(0.43, 0.9, [r - 12, r - 5, r + 4], -10, 0.03) + self.bamboo(0.43, r, -9, 0.4))
        # It drops into the picture. The tune was all in finding it.
        s['piece_place'] = cut('k/rpg_bookPlace1', 0, 0.3, -5) + cut('k/impactWood_medium_000', 0, 0.16, -2) + cut('o/cc0_rpg_sfx_item_wood_01', 0, 0.3, 0)
        s['puzzle_done'] = (cut('k/impactWood_medium_001', 0, 0.2, -4) + cut('k/impactWood_medium_003', 0.09, 0.2, -5, 200) + cut('k/impactWood_medium_002', 0.18, 0.2, -4, 400)
                            + cut('d153401@0.55', 0.0, 2.6, -8, filt=hp(400)) + self.fanfare(0.42, 1) + [thump(0.42, 90, 38, 0.4, gain=-4 + w)])
        # The latch gives, and the lid swings up on the bank's own tune.
        s['gear_found'] = (cut('d335754@0.03', 0, 0.26, -8) + cut('k/rpg_metalLatch@0.035', 0.24, 0.22, -4) + cut('k/rpg_doorOpen_1@0.12', 0.3, 0.7, -8, -150)
                           + [thump(0.32, 110, 46, 0.26, gain=-5 + w)] + cut(self.gust, 0.32, 0.8, -12, -300) + self.tune())
        s['reward'] = cut('d153401@0.6', 0, 1.4, -10, filt=hp(1200)) + self.chord(0, 0.32, [r - 12, r - 5], -6, 0.04) + self.chord(0.26, 1.3, [r - 12, r - 5, r, r + 4], -3, 0.05) + self.chime(0.27, r + 7, -6, 1.3)
        # Something small slots home under their feet. A checkpoint is the same with its chord on top.
        slot = cut('k/impactWood_medium_001', 0, 0.07, -3, 200, lp(3200), rise=0.0005) + cut(self.tick, 0, 0.035, -9, -300, rise=0.0003) + cut(self.tock, 0.05, 0.035, -8, 100, rise=0.0003) + [thump(0, 230, 125, 0.06, gain=-4)]
        s['gate'] = slot
        s['checkpoint'] = slot + self.chord(0.03, 1.0, [r - 12, r - 5, r], -7, 0.05) + self.chime(0.05, r, -8, 1.0)
        s['go'] = cut('k/ui2_switch20@0.15', 0, 0.2, -3) + cut('d386356@0.015', 0, 0.35, -2, -100) + [thump(0, 130, 46, 0.32, gain=-2 + w)] + cut(self.gust, 0.02, 0.6, -5)
        s['finish'] = (cut(self.gust, 0, 0.8, -4) + cut('e317079', 0.02, 2.8, -7) + [thump(0, 100, 34, 0.55, gain=-2 + w)] + self.fanfare(0.03, 1) + cut(self.snap, 0.02, 0.4, -8))
        s['best'] = cut('d153401@0.45', 0, 2.2, -8, filt=hp(700)) + self.chord(0, 0.5, [r - 12, r - 5, r - 1], -6, 0.05) + self.fanfare(0.52, 0)
        return s

    # -- Portals --------------------------------------------------------------------------------

    def portals(self):
        s, w = {}, self.weight
        # A machine winds up and its ring slides shut, then the beam catches.
        ratchet = [layer for i in range(9) for layer in cut('o/clicks_and_swi_click_4@0.055 ', 0.1 + 1.05 * (i / 8) ** 0.75, 0.05, -9 + i * 0.6, -300 + 60 * i)]
        s['portal_open'] = (cut('k/sci_doorOpen_000', 0, 0.5, -7, -600) + self.energy(0, 1.27, 45, 420, 0, 0.97) + ratchet + buzz(0.3, 0.95, -6, 60, env=swelling(0.95, 0.95, 0.05))
                            + cut('d362818@2.28', 0.75, 0.42, -10, -400) + cut('k/impactMetal_heavy_001', 1.25, 0.3, -5, -900, lp(2200)) + [crack(1.25, gain=1), thump(1.25, 180, 34, 0.8, gain=4 + w, drive=0.6)]
                            + cut(self.bang, 1.25, 1.0, 0, -100, drive=0.5) + cut(self.boom, 1.25, 2.0, -1, 100, hold=0.15) + zap(1.25, 0, 8000, 100, 0.16) + self.spark(1.27, -3, 1) + self.spark(1.42, -7, 3) + self.spark(1.75, -11, 2)
                            + surge(1.25, 2.1, 110, 98, 0, 0.05, 30) + air(1.25, 1.8, [[0, 700], [0.15, 5500], [1, 1200]], 0.8, -4, 'white', attack=0.1) + cut('k/sci_forceField_001', 1.27, 0.9, -7, -300))
        s['portal_beat'] = [thump(0, 150, 70, 0.16, gain=-2 + w)] + cut('k/sci_doorClose_001', 0, 0.16, -7, 200) + self.spark(0, -11, 0)
        # Squeezed down as everything runs in, then the light bursts and they are pulled up out of it.
        s['portal_leave'] = (self.energy(0, 0.31, 90, 700, 0, 0.96) + self.inrush(0, 0.3, -2) + buzz(0, 0.3, -5, 60, env=swelling(0.3, 0.95, 0.05))
                             + [crack(0.3, gain=1), thump(0.3, 220, 42, 0.45, gain=3 + w, drive=0.6), noise(0.3, 0.16, 'brown', env=decay(0.16), filt=lp(1800), gain=-1, drive=0.7)]
                             + cut(self.bang, 0.3, 0.7, -2, 200, drive=0.4) + zap(0.3, 0, 400, 7000, 0.13) + self.spark(0.31, -3, 1) + glide(0.3, 0.3, 260, 4200, 'saw', -2, filt=lp(7000), drive=0.4, tremolo={'rate_hz': 45, 'depth': 0.6})
                             + air(0.3, 0.8, [[0, 900], [0.35, 8500], [1, 3000]], 0.9, 0, 'white', attack=0.2) + self.spark(0.5, -8, 3) + self.spark(0.7, -13, 0) + self.energy(0.4, 0.7, 300, 60, -10))
        # Dropped in: it screams down, they hit the ground, and what's left of it crackles away.
        s['portal_arrive'] = (air(0, 0.23, [[0, 9000], [1, 1100]], 1.4, 0, 'white', env=swelling(0.23, 0.95, 0.1)) + glide(0, 0.23, 3600, 200, 'saw', -3, filt=lp(6000), env=swelling(0.23, 0.95, 0.1), tremolo={'rate_hz': 45, 'depth': 0.6})
                              + [crack(0.22, gain=0), thump(0.22, 190, 40, 0.5, gain=3 + w, drive=0.6), noise(0.22, 0.18, 'brown', env=decay(0.18), filt=lp(1500), gain=-1, drive=0.7)]
                              + cut(self.bang, 0.22, 0.6, -2, -100, drive=0.4) + cut(self.thud, 0.22, 0.3, -2, -100) + zap(0.22, -2, 7000, 110, 0.14) + self.spark(0.24, -4, 1)
                              + buzz(0.24, 0.55, -4, 60) + self.spark(0.42, -9, 3) + self.spark(0.63, -13, 0) + cut('o/steam_release__steam_hisses_Marker_1', 0.28, 0.6, -10) + cut(self.cloth, 0.3, 0.35, -11) + cut(self.wall, 0.52, 0.12, -11, -100, env=fading(0.12)))
        s['portal_charge'] = self.portal()
        # Open, it sings to itself: five soft notes that drift in and out of each other.
        s['portal_idle'] = ([fm(0, 8, hz, 2, 0.5, env=[[0, 1], [8, 1]], gain=g, tremolo={'rate_hz': v, 'depth': 0.8}) for hz, g, v in ((293.625, -2, 0.25), (440, -3, 0.375), (659.25, -7, 0.5), (880, -10, 0.625), (1174.625, -14, 0.875))]
                            + [noise(0, 8, 'white', filt=bp(hz, 25), gain=g) for hz, g in ((880, -3), (1318.5, -6), (1760, -10))]
                            + [tone(0, 8, 146.75, 'saw', filt={'type': 'bandpass', 'cutoff': [[0, 500, 'exp'], [4, 1300, 'exp'], [8, 500]], 'q': 1.4}, gain=-9, tremolo={'rate_hz': 5, 'depth': 0.4})])
        # The scene opens on a question, and closes on its answer.
        s['portal_intro'] = [layer for t, midi, g in ((0, 74, -3), (0.13, 76, -3), (0.26, 81, -1), (0.46, 88, 0)) for layer in self.distant(t, midi, g, 0.5 if t < 0.4 else 1.5)] + air(0.1, 1.6, [[0, 900], [0.4, 3800], [1, 1600]], 1.2, -14)
        s['portal_outro'] = ([layer for t, midi, g in ((0, 88, -4), (0.13, 81, -3), (0.26, 78, -2), (0.42, 86, 0)) for layer in self.distant(t, midi, g, 0.5 if t < 0.4 else 1.9)]
                             + self.distant(0.42, 74, -4, 1.7) + self.distant(0.42, 62, -5, 1.5) + air(0.3, 1.8, [[0, 3600], [1, 900]], 1.2, -14, attack=0.1))
        return s

    def portal(self):
        """The machine under the ring, running up."""
        return (self.hum(3, 98, -2, 20) + [tone(0, 3, 49, 'saw', gain=-6, filt=lp(500), drive=0.5, tremolo={'rate_hz': 6, 'depth': 0.6})] + bed('k/sci_engineCircular_000@0.1 k/sci_engineCircular_000@2.2', 3, -5, 0, hp(200))
                + bed('d341612@0.1 d341612@1.75', 3, -7, 0, hp(900)) + self.crackle(-9))

    def make(self):
        """Every sound in the bank. A bank changes one by making its own after this."""
        return {**self.menus(), **self.feet(), **self.falls(), **self.water(), **self.kit(), **self.flying(), **self.powers(), **self.flowing(), **self.finds(), **self.portals()}
