"""Crisp: short, tight and dry. Everything is mostly the moment of contact, then it's out of the way."""
from common import *
from common import crack, hp, noise, thump, tone
from foley import Bank, tread

TITLE = 'Crisp'
TILT = 1


class Crisp(Bank):
    steps = {
        'grass': [tread('k/footstep_grass_000 k/footstep_grass_001 k/footstep_grass_002 k/footstep_grass_003 k/footstep_grass_004 k/footstep_grass_002', 0.1),
                  tread('o/rustles_dry_le_rustle03@0.2 o/rustles_dry_le_rustle09@0.065 o/rustles_dry_le_rustle10@0.115 o/rustles_dry_le_rustle13@0.3 o/rustles_dry_le_rustle15@0.235 o/rustles_dry_le_rustle16@0.26', 0.1, -7, 200, hp(1200))],
        'sand': [tread('d401346@1.187 d401346@8.467 d401346@7.643 d401346@9.287 d401346@5.607 d401346@8.467', 0.11, 0, 200, hp(300)),
                 tread('d429802@2.688 d429802@6.232 d429802@0.52 d429802@5.336 d429802@6.232 d429802@0.52', 0.1, -4, 200)],
        'stone': [tread('k/footstep_concrete_000 k/footstep_concrete_001 k/footstep_concrete_002 k/footstep_concrete_003 k/footstep_concrete_004 k/footstep_concrete_002', 0.08),
                  tread('d273110@18.18 d273110@18.724 d273110@8.12 d273110@7.764 d273110@8.928 d273110@19.46', 0.08, 0, 300, hp(700)),
                  tread('e88470@0.62 e88470@1.05 e88470@1.5 e88470@2.68 e88470@1.05 e88470@0.62', 0.05, -6, 300, hp(2000))],
        'wood': [tread('k/footstep_wood_000 k/footstep_wood_001 k/footstep_wood_002 k/footstep_wood_003 k/footstep_wood_004 k/footstep_wood_002', 0.09, -3, 150, hp(300)),
                 tread('d389658@2.584 d389658@2.176 d389658@2.852 d389658@3.704 d389658@3.272 d389658@4.188', 0.08, 0, 200, hp(250))],
        'snow': [tread('d405633@0.012 d405633@0.608 d405633@0.748 d405632@1.044 d405632@0.092 d405633@0.608', 0.13),
                 tread('k/footstep_snow_000 k/footstep_snow_001 k/footstep_snow_002 k/footstep_snow_003 k/footstep_snow_004 k/footstep_snow_002', 0.12, -3, 200)],
    }
    wall = 'k/footstep_concrete_000 k/footstep_concrete_001 k/footstep_concrete_002 k/footstep_concrete_003 k/footstep_concrete_004'
    push = 'k/footstep_concrete_001 k/footstep_concrete_003 k/footstep_concrete_000 k/footstep_concrete_004'
    small = 'd166981@0.15 d166968@0.27 d166963@0.07 d166961@0.18'
    medium = 'd166966@0.07 d166980@0.15 d166969@0.02'
    wave = 'sine'
    bag_open = 'd392062@1.39'
    bag_close = 'd392062@0.54'
    zip_shut = 'e403658@6.55'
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

    def chime(self, t, midi, gain=0, ring=1.2):
        """A soft, short note with no metal in it."""
        ring = ring * 0.55
        shape = [[0, 0, 'cos'], [0.018, 1, 'db'], [ring, 0.001]]
        return [tone(t, ring, pitch(midi) * m, env=shape, gain=gain + g) for m, g in ((1, 0), (2.0, -15), (0.5, -5))]

    def stroke(self):
        """Only the hand: a neat dip, a flick of water, done."""
        return (cut('d166952@0.16 d166968@0.27 d166981@0.15 d166951@0.1 d166961@0.18', 0, 0.14, 0, 0, hp(300), env=fading(0.14)) + self.wash(0.015, 0.2, [[0, 900], [0.3, 2400], [1, 1100]], -5, 0.25))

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

    def make(self):
        s = super().make()
        # One hard flap each, with no trail.
        s['glider_open'] = (cut(self.buckle, 0, 0.12, -7) + cut(self.zip, 0.05, 0.16, -9) + cut(self.snap, 0.18, 0.4, 0, 100) + cut(self.canopy, 0.18, 0.4, -4, 300)
                            + [crack(0.18, gain=-9), thump(0.18, 120, 55, 0.16, gain=-8)] + cut(self.gust, 0.16, 0.5, -6, 200) + cut(self.flutter, 0.34, 0.5, -8, 200))
        s['suit_open'] = [crack(0, gain=-9)] + cut(self.snap, 0, 0.35, 0, 350) + cut(self.canopy, 0, 0.3, -4, 700) + cut(self.gust, 0.02, 0.45, -5, 400)
        return s


make = Crisp().make
