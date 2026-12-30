"""Crisp: short, tight and dry. Everything is mostly the moment of contact, then it's out of the way."""
from common import *
from common import crack, hp, noise, thump, tone
from foley import Bank, tread

TITLE = 'Crisp'
TILT = 1


class Crisp(Bank):
    steps = {
        'grass': [tread('d319225@7.66 d319225@17.725 d319225@1.5 d319225@14.476 d319225@6.225 d319225@3.85', 0.12, 0, 200, hp(120)),
                  tread('k/footstep_grass_000 k/footstep_grass_001 k/footstep_grass_002 k/footstep_grass_003 k/footstep_grass_004 k/footstep_grass_002', 0.09, -5)],
        'sand': [tread('d401346@1.187 d401346@8.467 d401346@7.643 d401346@9.287 d401346@5.607 d401346@8.467', 0.11, 0, 200, hp(300)),
                 tread('d429802@2.688 d429802@6.232 d429802@0.52 d429802@5.336 d429802@6.232 d429802@0.52', 0.1, -4, 200)],
        'stone': [tread('e418545@1.409 e418545@5.525 e418545@2.488 e418545@3.062 e418545@5.802 e418545@1.97', 0.11, 0, 200, hp(120))],
        'wood': [tread('k/footstep_wood_000 k/footstep_wood_001 k/footstep_wood_002 k/footstep_wood_003 k/footstep_wood_004 k/footstep_wood_002', 0.09, -3, 150, hp(300)),
                 tread('d389658@2.584 d389658@2.176 d389658@2.852 d389658@3.704 d389658@3.272 d389658@4.188', 0.08, 0, 200, hp(250))],
        'snow': [tread('d405633@0.012 d405633@0.608 d405633@0.748 d405632@1.044 d405632@0.092 d405633@0.608', 0.13),
                 tread('k/footstep_snow_000 k/footstep_snow_001 k/footstep_snow_002 k/footstep_snow_003 k/footstep_snow_004 k/footstep_snow_002', 0.12, -3, 200)],
    }
    wall = 'k/footstep_concrete_000 k/footstep_concrete_001 k/footstep_concrete_002 k/footstep_concrete_003 k/footstep_concrete_004'
    push = 'k/footstep_concrete_001 k/footstep_concrete_003 k/footstep_concrete_000 k/footstep_concrete_004'
    deep = 'd212143 d320330@2.44'
    under = 'd320330@2.9 o/ocean_splash_cannon_miss_0'
    loft = 350
    aloft = (2, -9, -10)
    zip = 'd361382@0.075'
    unzip = 'd51174'
    crumple = 'd59878@0.12'
    bang = 'd268557'
    boom = 'k/sci_explosionCrunch_002'
    tick = 'o/clicks_and_swi_click_1@0.0145'
    tock = 'o/clicks_and_swi_click_4@0.0585'
    size = 220
    current = 'd164911@9.5 d164911@10.4 d164911@4.2 d164911@13.1 d164911@6.3'
    smash = 'k/impactMining_000 k/impactMining_001'
    bulk = 250

    def wreck(self):
        """Barely anything. The hit is the whole of it."""
        return cut(self.grit, 0.02, 0.22, -7, 0, hp(600), turn=1, env=fading(0.22))

    def chime(self, t, midi, gain=0, ring=1.2):
        """A soft, short note with no metal in it."""
        ring = ring * 0.55
        shape = [[0, 0, 'cos'], [0.018, 1, 'db'], [ring, 0.001]]
        return [tone(t, ring, pitch(midi) * m, env=shape, gain=gain + g) for m, g in ((1, 0), (2.0, -15), (0.5, -5))]

    def note(self, t, midi, gain=0, ring=0.8):
        """A clean electric guitar, muted: all pick, and gone."""
        return played(MUTED, t, midi, gain, min(ring, 0.42), drive=0.15)

    def stroke(self):
        """Short and neat, but still the lake moving and not a splash in it."""
        return self.wash(0, 0.4, [[0, 900], [0.3, 2600], [1, 1000]], 0, 0.28, 0.5) + self.wash(0.02, 0.34, [[0, 400], [0.4, 900], [1, 400]], -6, 0.35, 0.6, 2)

    def chord(self, t, length, midis, gain=0, attack=0.15):
        return pad(t, length * 0.7, midis, gain + 1, min(attack, 0.2), cutoff=4000)

    def spark(self, t, gain=0, seed=1):
        return [crack(t, gain=gain - 4)] + Bank.spark(self, t, gain, seed)[:1]

    def energy(self, t, length, low, high, gain=0, top=0.8):
        return surge(t, length, low * 1.3, high * 1.3, gain, top, 45, 7)

    def charging(self):
        """Current: fast, thin and close."""
        return (self.hum(3, 220, -2, 24) + [tone(0, 3, 110, gain=-8, tremolo={'rate_hz': 12, 'depth': 0.5})] + bed('d341612@0.1 d341612@1.75', 3, -4, 700, hp(1800))
                + [noise(0, 3, 'white', filt={'type': 'bandpass', 'cutoff': [[0, 1800], [1.5, 3600], [3, 1800]], 'q': 3}, gain=-2)] + self.crackle(-2))

    def running(self):
        return (bed(self.rush, 3, -2, 900, hp(700)) + self.hum(3, 165, -9, 24) + self.crackle(-9)
                + [noise(0, 3, 'white', filt={'type': 'bandpass', 'cutoff': [[0, 1800], [1.5, 2600], [3, 1800]], 'q': 0.8}, gain=0)])

    def portal(self):
        return (self.hum(3, 196, -4, 32) + [tone(0, 3, 98, gain=-8)] + bed('d341612@0.1 d341612@1.75', 3, 0, 500, hp(1500)) + self.crackle(-3))

    def tune(self):
        """Bamboo and a guitar played with the palm on the strings: short, and pushed off the beat."""
        r, out = self.root, []
        beat = 0.115
        for at, step in ((0, 0), (1, 4), (2, 7), (3.5, 9), (5, 7), (6, 9), (7, 12)):
            out += self.bamboo(0.32 + beat * at, r + step, -1, 0.35 if at < 7 else 0.6) + self.bamboo(0.32 + beat * at, r + step - 5, -8, 0.3)
        for at, step in ((0, 0), (1.5, 0), (3, 5), (4.5, 5), (5.5, 7), (7, 0)):
            out += played(MUTED, 0.32 + beat * at, r - 24 + step, -4, 0.2) + [thump(0.32 + beat * at, 130, 65, 0.08, gain=-9)]
        # One last tap, as if to say that's it.
        return out + self.bamboo(0.32 + beat * 8.5, r + 7, -5, 0.4) + self.bamboo(0.32 + beat * 9.5, r + 12, 0, 0.8) + played(NYLON, 0.32 + beat * 9.5, r - 12, -4, 1.0) + [thump(0.32 + beat * 9.5, 120, 55, 0.14, gain=-6)]

    def make(self):
        s = super().make()
        # One hard flap each, with no trail.
        s['glider_open'] = (cut(self.buckle, 0, 0.12, -7) + cut(self.zip, 0.05, 0.16, -9) + cut(self.snap, 0.18, 0.4, 0, 100) + cut(self.canopy, 0.18, 0.4, -4, 300)
                            + [crack(0.18, gain=-9), thump(0.18, 120, 55, 0.16, gain=-8)] + cut(self.gust, 0.16, 0.5, -6, 200) + cut(self.flutter, 0.34, 0.5, -8, 200))
        s['suit_open'] = [crack(0, gain=-9)] + cut(self.snap, 0, 0.35, 0, 350) + cut(self.canopy, 0, 0.3, -4, 700) + cut(self.gust, 0.02, 0.45, -5, 400)
        return s


make = Crisp().make
