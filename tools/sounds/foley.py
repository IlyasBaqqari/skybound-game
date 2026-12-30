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
    fall = 'd187136@0.33 d346692@0.43'
    grit = 'o/cc0_rpg_sfx_stones_01 o/cc0_rpg_sfx_stones_02'
    # Water.
    # Splashes and slaps at the edge of a lake, in the open.
    small = 'd166968@0.27 d166961@0.18 d166981@0.15 d166976@0.135'
    medium = 'd166966@0.07 d166969@0.02 d166980@0.15'
    slap = 'd166973@0.055 d166971@0.1'
    pour = 'd166964@0.12'
    deep = 'd320330@2.44 d212143'
    under = 'o/ocean_splash_cannon_miss_0 d320330@2.44'
    # Moving water. `wash` turns it into something passing through it.
    current = 'd403047@1.1 d403049@2.3 d403047@4.4 d403049@6.2 d403047@6.1'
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

    # The wave the endless part of a Flow chain is made of.
    wave = 'triangle'

    def endless(self, step):
        """A note that always sounds higher than the one before, though the seven only go round. It's
        in every octave at once, loudest in the middle, so the top fades out as a new bottom fades in."""
        out, middle = [], self.root + 7
        for octave in range(-3, 4):
            midi = self.root + 12 * octave + MAJOR[step]
            quiet = -4.34 * ((midi - middle) / 12) ** 2
            if quiet < -26 or pitch(midi) > 6000:
                continue
            rise = MAJOR[step + 1] if step < 6 else 12
            above = midi + rise - MAJOR[step]
            out.append(tone(0, 0.75, pitch(midi), self.wave, env=[[0, 0, 'cos'], [0.012, 1, 'db'], [0.75, 0.002]], gain=quiet, filt=lp(5200)))
            # Under it, the same note already sliding up into the next one.
            out.append(tone(0, 0.7, [[0, pitch(midi), 'hold'], [0.08, pitch(midi), 'exp'], [0.7, pitch(above)]], 'saw', env=[[0, 0, 'cos'], [0.2, 1, 'cos'], [0.7, 0]],
                            gain=quiet - 9, filt=lp(3600), tremolo={'rate_hz': 30, 'depth': 0.4}))
        return out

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
        return [layer for i, at in enumerate((0.2, 0.74, 1.13, 1.75, 2.2, 2.62)) for layer in self.spark(at, gain + 8 - 3 * (i % 2), i)]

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

    # -- Feet -----------------------------------------------------------------------------------

    def step(self, surface):
        return [layer for p in self.steps[surface] for layer in cut(p.text, 0, p.length, p.gain, p.cents, p.filt, env=fading(p.length), **p.more)]

    def land(self, surface):
        """Both feet, a moment apart, with the knees and clothes taking the weight."""
        out = []
        for p in self.steps[surface]:
            out += cut(p.text, 0, p.length * 1.4, p.gain, p.cents - 180, p.filt, env=fading(p.length * 1.4), **p.more)
            out += cut(p.text, 0.026, p.length * 1.3, p.gain - 3, p.cents - 90, p.filt, turn=2, env=fading(p.length * 1.3), **p.more)
        return out + [thump(0, 105, 52, 0.13, gain=-9 + self.weight)] + cut(self.cloth, 0.02, 0.26, -13)

    def feet(self):
        s = {f'step_{x}': self.step(x) for x in SURFACES}
        s.update({f'land_{x}': self.land(x) for x in SURFACES})
        s['step_water'] = cut(self.wade, 0, 0.3) + cut('k/footstep_carpet_000 k/footstep_carpet_003', 0, 0.12, -12, filt=lp(900))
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

    def falls(self):
        s = {}
        s['land_heavy'] = ([crack(0, gain=-8), thump(0, 150, 48, 0.26, gain=1 + self.weight, drive=0.5)] + cut(self.thud, 0, 0.32, 0, -150, env=fading(0.32, 0.3), drive=0.4)
                           + cut('k/impactPunch_heavy_000 k/impactPunch_heavy_003 k/impactPunch_heavy_002', 0, 0.3, -3, -200) + cut(self.cloth, 0.02, 0.35, -12, -300)
                           + cut(self.grit, 0.04, 0.3, -15, -500, lp(3500)))
        # The whole body hits at once, the wind goes out of it, then it bounces and slides.
        s['crash'] = ([crack(0, gain=-3), thump(0, 170, 42, 0.4, gain=2 + self.weight, drive=0.6)] + cut(self.fall, 0, 0.6, 0, -250, drive=0.5)
                      + cut('k/impactPunch_heavy_000 k/impactPunch_heavy_003', 0, 0.4, 0, -300, drive=0.6) + cut('k/impactWood_heavy_000 k/impactWood_heavy_002', 0, 0.22, -8, -500, lp(2500))
                      + [noise(0, 0.16, 'brown', env=decay(0.16), filt=lp(1400), gain=-3, drive=0.6)]
                      + cut(self.thud, 0.24, 0.3, -5, -100, env=fading(0.3)) + [thump(0.24, 125, 50, 0.18, gain=-6 + self.weight)] + cut(self.thud, 0.45, 0.24, -10, 100, turn=1, env=fading(0.24))
                      + cut('e249576@0.4', 0.26, 0.6, -10, -200, hp(200), env=swelling(0.6, 0.2)) + cut(self.grit, 0.08, 0.5, -13, -500, lp(4000)))
        # Thick and slow going in, then everything wet on them boils off.
        s['lava'] = (cut('o/cc0_water_spla_splash_04@0.18', 0, 0.9, 0, -900) + cut('d405754@0.86', 0.02, 1.9, 4, env=[[0, 0], [0.03, 1], [0.6, 0.6, 'cos'], [1.9, 0]])
                     + cut('d244926@0.25', 0, 1.5, 0, -300, hp(150)) + [thump(0, 80, 30, 0.5, gain=-6 + self.weight), rumble(0, 240, 0.9, gain=-9)])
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
        return self.wash(t, length, [[0, 2600], [1, 1500]], gain, 0.25, 0.5, 2, 200) + cut(self.pour, t, min(length, 1.1), gain - 4, env=swelling(min(length, 1.1), 0.3, 0.1))

    def stroke(self):
        """An arm goes in, pulls the water back past them, and lifts out dripping."""
        return (cut(self.small, 0, 0.2, -6, 0, hp(200), env=fading(0.2)) + self.wash(0.02, 0.6, [[0, 450], [0.4, 1500], [1, 600]], 0, 0.35)
                + cut(self.pour, 0.34, 0.3, -13, 200, hp(1500), env=swelling(0.3, 0.3)))

    def water(self):
        s = {}
        s['splash_small'] = cut(self.small, 0, 0.55) + self.wash(0, 0.5, [[0, 900], [0.3, 2000], [1, 900]], -7, 0.15)
        s['splash_medium'] = (cut(self.medium, 0, 0.9, 0, -300) + cut(self.slap, 0, 0.35, -2, -200) + [thump(0, 105, 48, 0.2, gain=-7 + self.weight)]
                              + self.wash(0.02, 0.9, [[0, 700], [0.2, 2400], [1, 1100]], -3, 0.15) + self.falling(0.3, 1.0, -8))
        # The slap of the surface, the hole closing over them, bubbles, then the spray coming down.
        s['splash_deep'] = (cut(self.deep, 0, 2.0, 0, -100, hold=0.25) + cut(self.under, 0.03, 1.8, -2, -500, lp(2600), hold=0.2) + [crack(0, gain=-6)] + cut(self.slap, 0, 0.4, -3, -500)
                            + [thump(0, 82, 27, 0.6, gain=-1 + self.weight), rumble(0, 210, 0.9, gain=-6)]
                            + cut('d411761@0.6 d411761@2.4', 0.45, 1.7, -13, -500, lp(900), env=swelling(1.7, 0.25)) + self.falling(0.6, 1.9, -5))
        # The surface breaks around their head, and it runs off them.
        s['emerge'] = self.wash(0, 0.5, [[0, 350], [0.5, 2200], [1, 1600]], 0, 0.5) + cut(self.medium, 0.12, 0.45, -5, 100) + self.falling(0.22, 1.0, -4)
        s['surface'] = self.wash(0, 0.4, [[0, 500], [0.6, 2400], [1, 1800]], 0, 0.5, turn=1) + cut(self.small, 0.1, 0.35, -5) + self.falling(0.18, 0.8, -4) + cut(self.cloth, 0.1, 0.3, -11, -300)
        s['stroke'] = self.stroke()
        return s

    # -- Kit and cloth --------------------------------------------------------------------------

    def kit(self):
        s, up = {}, self.loft
        s['equip'] = cut(self.rustle, 0, 0.38, -2) + cut(self.buckle, 0.27, 0.2, 0)
        s['outfit'] = cut(self.cloth, 0, 0.4, 0) + cut(self.cloth, 0.13, 0.35, -4, 150, turn=1)
        # Pack open, cloth out, the wing fills, and the lines take the weight.
        s['glider_open'] = (cut(self.buckle, 0, 0.12, -9) + cut(self.crumple, 0.03, 0.3, -7, up) + cut(self.gust, 0.08, 0.7, -4) + cut(self.snap, 0.24, 0.45, 0, up)
                            + cut(self.canopy, 0.22, 0.5, -4, up + 200) + [thump(0.25, 100, 50, 0.2, gain=-10 + self.weight)] + cut(self.flutter, 0.42, 0.9, -7, up) + cut('d127555@5.64', 0.5, 0.25, -13))
        # Zip, a streamer of cloth, then it bangs open above them and swings.
        s['chute_open'] = (cut(self.zip, 0, 0.3, -7) + cut(self.flutter, 0.16, 0.42, -5, up + 200, env=swelling(0.42, 0.9, 0.1)) + cut(self.canopy, 0.5, 0.65, 0, up - 200, hp(150))
                           + cut(self.snap, 0.52, 0.5, 2, up - 200, hp(200)) + [crack(0.52, gain=-6)] + [thump(0.52, 86, 34, 0.38, gain=-6 + self.weight)] + cut(self.gust, 0.4, 0.8, -5, -400)
                           + cut(self.sail, 0.75, 1.0, -5, up - 100, hp(300)) + cut('d127555@5.36 d127555@3.24', 0.72, 0.3, -11, -300))
        # Stuffed in by the armful, zipped up in one pull, and patted down.
        s['gear_close'] = (cut(self.crumple, 0, 0.42, -4, up) + cut(self.cloth, 0.06, 0.3, -5) + cut(self.zip_shut, 0.26, 0.62, 0, hold=0.75)
                           + cut(self.cloth, 0.84, 0.2, -7, -200, turn=1))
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
            'denied': cut(self.tock, 0, 0.06, 0, -800, lp(900), rise=0.0003) + cut(self.tock, 0.09, 0.06, -1, -900, lp(900)),
        }

    # -- Powers ---------------------------------------------------------------------------------

    def powers(self):
        s, w = {}, self.weight
        # Drawn in from around them, then held.
        s['power_pickup'] = (self.inrush(0, 0.26, -3) + self.energy(0, 0.42, 90, 330, -6, 0.6) + self.spark(0.24, -3, 0)
                             + [thump(0.25, 120, 52, 0.26, gain=-4 + w)] + self.chord(0.24, 0.7, [self.root - 12, self.root - 5], -14, 0.05))
        s['power_lost'] = self.energy(0, 0.55, 260, 60, -4) + cut('o/steam_release__steam_hisses_Marker_2', 0, 0.5, -8)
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
                           + cut(self.gust, 0.03, 0.9, -5, 100) + cut(self.grit, 0.12, 0.5, -14, -400, lp(4000)) + self.spark(0.05, -7, 0))
        # A whip crack as they leave, and the air torn open behind.
        s['super_dash'] = ([crack(0, gain=2, length=0.012), thump(0, 260, 52, 0.26, gain=2 + w, drive=0.6), noise(0, 0.1, 'white', env=decay(0.1), filt=bp(1600, 0.5), gain=0, drive=0.6)]
                           + cut(self.bang, 0, 0.4, -2, 400, hp(120), drive=0.4) + zap(0, 0, 7500, 160, 0.13) + self.spark(0.02, -5, 1)
                           + air(0, 0.7, [[0, 9000], [0.18, 3400], [1, 380]], 0.8, 1, 'white', attack=0.015) + self.energy(0, 0.65, 980, 120, -1)
                           + cut('e401255@1.62', 0.0, 0.7, -3, 700, env=[[0, 0], [0.01, 1], [0.15, 0.8, 'db'], [0.7, 0.003]]))
        # Lit, caught, and gone. The end of it is the start of the loop that follows.
        s['run_start'] = ([crack(0, gain=0), thump(0, 190, 38, 0.5, gain=3 + w, drive=0.6), noise(0, 0.25, 'brown', env=decay(0.25), filt=lp(1600), gain=0, drive=0.7)]
                          + cut(self.bang, 0, 0.6, -1, -100, hold=0.2, drive=0.4) + cut(self.boom, 0.01, 1.0, -3, 200) + zap(0, -2) + zap(0.09, -6, 6500, 240) + self.spark(0.03, -4, 2)
                          + self.energy(0.03, 1.2, 80, 640, 0, 0.3) + cut('k/sci_thrusterFire_000@0.1', 0.02, 1.4, 0, 200, env=[[0, 0], [0.09, 1], [0.5, 0.8, 'db'], [1.4, 0.004]], drive=0.4)
                          + air(0.02, 1.2, [[0, 600], [0.25, 3800], [1, 1500]], 0.7, -2, 'white', attack=0.15))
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
        s['jump_banked'] = self.energy(0, 0.22, 130, 420, -5, 0.9) + cut('k/rpg_metalLatch@0.035', 0.2, 0.2, -3, -300) + [thump(0.2, 130, 60, 0.18, gain=-4 + w)] + self.spark(0.2, -10, 4)
        s['charge'], s['super_run'] = self.charging(), self.running()
        return s

    def flowing(self):
        s, r = {}, self.root
        # Up a major scale. It starts as one soft note, and current gets into it as it climbs.
        for i, step in enumerate(MAJOR):
            s[f'flow_{i + 1}'] = (self.chime(0, r + step, 0, 0.7) + self.chime(0, r + step + 12, -16 + 1.4 * i, 0.5)
                                  + [tone(0, 0.45, pitch(r + step), 'saw', env=decay(0.45, 0.01), filt=lp(900 + 420 * i), gain=-20 + 1.8 * i)] + (self.spark(0, -24 + 1.6 * i, i) if i > 1 else []))
            s[f'flow_{i + 8}'] = self.endless(i) + self.chime(0, r + 12 + step, -6, 0.6) + self.spark(0, -13, i)
        # The bar tops out: a spark jumps, and it's live.
        s['flow_full'] = (zap(0, -2, 3800, 220) + buzz(0.02, 0.45, 0, 120) + glide(0.02, 0.16, 180, 1500, 'saw', -4, filt=lp(5000), drive=0.5) + zap(0.17, 0, 7000, 300, 0.07)
                          + self.spark(0.17, 0, 2) + self.spark(0.29, -7, 0) + [thump(0.17, 150, 62, 0.16, gain=-3 + self.weight)])
        # Thrown like a breaker, and it all goes through them at once.
        s['flow_charge'] = ([crack(0, gain=-1), thump(0, 180, 46, 0.36, gain=2 + self.weight, drive=0.5)] + cut('k/impactPunch_heavy_001', 0, 0.3, -5) + zap(0, 1, 7000, 110, 0.14) + self.spark(0, 0, 1)
                            + buzz(0.01, 1.1, 1, 100) + glide(0.03, 0.42, 110, 1300, 'saw', -4, at=0.85, filt=lp(4500), drive=0.6, tremolo={'rate_hz': 50, 'depth': 0.6})
                            + zap(0.2, -3, 6000, 240) + zap(0.37, -1, 8000, 200, 0.1) + self.spark(0.37, -2, 3) + self.spark(0.55, -6, 0) + self.spark(0.78, -10, 4) + cut(self.gust, 0, 0.7, -8, 200))
        s['flow_end'] = (glide(0, 0.42, 900, 60, 'saw', 0, filt=lp(2600), drive=0.5, tremolo={'rate_hz': 38, 'depth': 0.6}) + buzz(0, 0.35, -4, 80) + self.spark(0.16, -6, 0) + self.spark(0.33, -10, 3)
                         + [thump(0.02, 110, 50, 0.16, gain=-8 + self.weight)])
        live = [[0, 1100, 'exp'], [1.5, 2300, 'exp'], [3, 1100]]
        s['flow_hum'] = ([tone(0, 3, 100, 'saw', gain=-2, filt={'type': 'bandpass', 'cutoff': live, 'q': 1.2}, drive=0.6, tremolo={'rate_hz': 17, 'depth': 0.5}), tone(0, 3, 50, 'saw', gain=-8, filt=lp(400))]
                         + [noise(0, 3, 'white', filt=bp(5200, 1), gain=-3, tremolo={'rate_hz': 100, 'depth': 0.9})] + bed('d341612@0.1 d341612@1.75', 3, -2, 200, hp(1200)) + self.crackle(-3))
        return s

    # -- Things to find, and courses ------------------------------------------------------------

    def fanfare(self, t, gain=0):
        """The chord a big moment ends on."""
        r = self.root
        return self.chord(t, 2.2, [r - 24, r - 12, r - 5, r, r + 4], gain - 3, 0.06) + self.chime(t + 0.02, r + 4, gain - 6, 1.8) + self.chime(t + 0.1, r + 7, gain - 7, 1.8) + self.chime(t + 0.18, r + 12, gain - 8, 2.0)

    def tune(self):
        """so do mi so, then la do: a small tune that comes home, picked by a guitar."""
        r, w, out = self.root, self.weight, []
        for t, step, ring in ((0.34, -5, 0.35), (0.46, 0, 0.35), (0.58, 4, 0.35), (0.7, 7, 0.45), (0.94, 9, 0.35), (1.1, 12, 1.9)):
            out += self.chime(t, r + step, 0, ring + 0.3) + guitar(t, r + step - 12, -7, ring) + self.chime(t, r + step - 12, -9, ring)
        for t, low, ring in ((0.34, -24, 0.3), (0.7, -24, 0.22), (0.94, -19, 0.17), (1.1, -24, 1.7)):
            # The same shape a guitarist's hand makes: the note, its fifth and its octave.
            for up, quiet in ((0, 0), (7, -3), (12, -6)):
                out += guitar(t, r + low + up, -8 + quiet, ring, lp(2600))
        return (out + self.chord(1.1, 1.9, [r - 12, r - 5, r, r + 4], -9, 0.05) + guitar(1.24, r + 4, -12, 1.5) + [thump(1.1, 110, 42, 0.4, gain=-3 + w), thump(0.7, 120, 55, 0.16, gain=-8 + w)]
                + cut('e317078', 1.1, 1.8, -14, filt=hp(2000)))

    def finds(self):
        s, r, w = {}, self.root, self.weight
        s['ring'] = cut('d425704@0.1', 0, 0.3, -1, 500, hp(500)) + self.chime(0.03, r + 12, -7, 0.6)
        s['coin'] = cut('d349281@0.115 d349279@0.09 d349278@0.085', 0, 0.45, 0, 100)
        s['slice'] = cut('d382660@0.28 e144166@0.65 d336619@0.244', 0, 0.22, 0) + cut('o/cc0_water_spla_splash_14@0.02', 0.015, 0.2, -11, 200)
        s['bolt'] = self.spark(0, 0, 2) + self.spark(0.06, -2, 0) + self.energy(0, 0.4, 500, 140, -7) + [thump(0, 130, 48, 0.25, gain=-3 + w)] + self.spark(0.2, -9, 1)
        s['piece'] = cut('o/cc0_rpg_sfx_item_wood_01', 0, 0.3, 0) + cut('d425704@0.1', 0, 0.35, -8, 200) + self.chord(0.03, 1.1, [r - 12, r - 5, r], -7, 0.06) + self.chime(0.05, r + 7, -8, 1.1)
        s['piece_place'] = cut('k/rpg_bookPlace1', 0, 0.3, -3) + cut('k/impactWood_medium_000', 0, 0.16, 0) + cut('o/clicks_and_swi_click_1@0.015', 0.03, 0.08, -6)
        s['puzzle_done'] = (cut('k/impactWood_medium_001', 0, 0.2, -4) + cut('k/impactWood_medium_003', 0.09, 0.2, -5, 200) + cut('k/impactWood_medium_002', 0.18, 0.2, -4, 400)
                            + cut('d153401@0.55', 0.0, 2.6, -8, filt=hp(400)) + self.fanfare(0.42, 1) + [thump(0.42, 90, 38, 0.4, gain=-4 + w)])
        # The latch gives, the lid swings up, and light pours out.
        # The latch gives and the lid swings up on a run of notes, with a guitar under the last of it.
        s['gear_found'] = (cut('d335754@0.03', 0, 0.26, -8) + cut('k/rpg_metalLatch@0.035', 0.24, 0.22, -4) + cut('k/rpg_doorOpen_1@0.12', 0.3, 0.7, -8, -150)
                           + [thump(0.32, 110, 46, 0.26, gain=-5 + w)] + cut(self.gust, 0.32, 0.8, -12, -300) + self.tune())
        s['reward'] = cut('d153401@0.6', 0, 1.4, -10, filt=hp(1200)) + self.chord(0, 0.32, [r - 12, r - 5], -6, 0.04) + self.chord(0.26, 1.3, [r - 12, r - 5, r, r + 4], -3, 0.05) + self.chime(0.27, r + 7, -6, 1.3)
        s['gate'] = cut(self.gust, 0, 0.65, 0, 250) + cut(self.snap, 0.1, 0.3, -10, 200)
        s['checkpoint'] = cut(self.snap, 0, 0.35, -2, 100) + cut(self.gust, 0, 0.5, -7, 200) + self.chord(0.03, 1.0, [r - 12, r - 5, r], -7, 0.05) + self.chime(0.05, r, -8, 1.0)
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
        return s

    def portal(self):
        """The machine under the ring, running up."""
        return (self.hum(3, 98, -2, 20) + [tone(0, 3, 49, 'saw', gain=-6, filt=lp(500), drive=0.5, tremolo={'rate_hz': 6, 'depth': 0.6})] + bed('k/sci_engineCircular_000@0.1 k/sci_engineCircular_000@2.2', 3, -5, 0, hp(200))
                + bed('d341612@0.1 d341612@1.75', 3, -7, 0, hp(900)) + self.crackle(-9))

    def make(self):
        """Every sound in the bank. A bank changes one by making its own after this."""
        return {**self.menus(), **self.feet(), **self.falls(), **self.water(), **self.kit(), **self.flying(), **self.powers(), **self.flowing(), **self.finds(), **self.portals()}
