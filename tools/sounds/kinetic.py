"""Kinetic: a robot in running shoes. Powers are jets and electricity, kit is clipped and motorised."""
from common import *
from common import bp, hp, lp, noise, tone
from foley import Bank, tread

TITLE = 'Kinetic'
TILT = 0.5


class Kinetic(Bank):
    weight = 1
    # Rubber soles: tight, with some grip in them.
    steps = {
        'grass': [tread('d319225@1.15 d319225@2.58 d319225@5.21 d319225@6.56 d319225@10.74 d319225@14.14', 0.16, 0, 80),
                  tread('k/footstep_grass_000 k/footstep_grass_001 k/footstep_grass_002 k/footstep_grass_003 k/footstep_grass_004 k/footstep_grass_001', 0.12, -7)],
        'sand': [tread('o/water_splash_a_sand_footsteps_0@6.83 o/water_splash_a_sand_footsteps_0@7.4 o/water_splash_a_sand_footsteps_0@5.073 o/water_splash_a_sand_footsteps_0@2.017 o/water_splash_a_sand_footsteps_0@3.237 o/water_splash_a_sand_footsteps_0@4.741', 0.16, 0, 0, hp(200)),
                 tread('k/footstep_carpet_000 k/footstep_carpet_001 k/footstep_carpet_003 k/footstep_carpet_003 k/footstep_carpet_000 k/footstep_carpet_001', 0.12, -6)],
        'stone': [tread('e418545@1.122 e418545@1.97 e418545@2.222 e418545@3.337 e418545@3.864 e418545@4.976', 0.14, 0, 80),
                  tread('d272547@14.72 d272547@5.788 d272547@12.74 d272547@9.632 d272547@13.512 d272547@5.788', 0.09, -8, 0, hp(500))],
        'wood': [tread('k/footstep_wood_000 k/footstep_wood_001 k/footstep_wood_002 k/footstep_wood_003 k/footstep_wood_004 k/footstep_wood_001', 0.13, -2, 0, hp(260)),
                 tread('d273402@6.276 d273402@9.34 d273402@11.752 d273402@3.972 d273402@15.74 d273402@12.948', 0.12)],
        'snow': [tread('k/footstep_snow_000 k/footstep_snow_001 k/footstep_snow_002 k/footstep_snow_003 k/footstep_snow_004 k/footstep_snow_001', 0.18),
                 tread('d187381@0.956 d187381@1.228 d187381@4.424 d187381@3.92 d187381@0.748 d187381@5.424', 0.18, -2)],
    }
    push = wall = 'd272547@14.72 d272547@5.788 d272547@12.74 d272547@9.632'
    deep = 'd320330@2.44 o/ocean_splash_cannon_miss_0'
    under = 'd212143 d320330@2.9'
    loft = 250
    aloft = (3, -7, -5)
    zip = 'd51174'
    buckle = 'd379037@1.65 d379037@1.33'
    clip = 'd379037@1.33'
    bang = 'k/sci_explosionCrunch_000'
    boom = 'd268556'
    tick = 'k/ui2_mouseclick1'
    tock = 'k/ui2_click3@0.01'
    size = 80
    first = 74
    middle = 69
    current = 'e154881@0.7 e154881@6.3 e154881@1.7 e154881@7.4 e154881@3.2'
    smash = 'd149899@0.37 d267921@4.4'
    bulk = 50

    def wreck(self):
        """A robot comes apart a little: casing, not bells."""
        return cut('k/impactPlate_heavy_000 k/impactPlate_heavy_002', 0, 0.22, -4, -700, lp(2600)) + cut('d149899@0.69', 0.35, 0.33, -19, 100) + cut('d149899@1.38 d149899@1.57', 0.62, 0.15, -22, 200)

    def chime(self, t, midi, gain=0, ring=1.2):
        """Clean and electric, swelling in quickly so it never strikes."""
        shape = [[0, 0, 'cos'], [0.035, 1, 'db'], [ring, 0.001]]
        return [tone(t, ring, pitch(midi) * m, 'triangle', env=shape, gain=gain + g, filt=lp(3200)) for m, g in ((1, 0), (1.004, -8), (0.5, -9))]

    def stroke(self):
        """A racing crawl: one hard, fast pull that throws the water back."""
        return self.wash(0, 0.5, [[0, 700], [0.3, 2700], [1, 800]], 0, 0.26, 0.5) + self.wash(0.03, 0.42, [[0, 320], [0.35, 800], [1, 320]], -4, 0.3, 0.6, 2)

    def note(self, t, midi, gain=0, ring=0.8):
        """The same voice, quicker to speak and brighter at the front."""
        shape = [[0, 0, 'cos'], [0.012, 1, 'db'], [ring, 0.001]]
        shut = {'type': 'lowpass', 'cutoff': [[0, 4200, 'exp'], [0.12, 1700, 'exp'], [ring, 700]], 'q': 1}
        return ([tone(t, ring, pitch(midi) * m, 'triangle', env=shape, gain=gain + g, filt=lp(3200)) for m, g in ((1, 0), (1.004, -8), (0.5, -8))]
                + [tone(t, ring * 0.5, pitch(midi), 'saw', env=decay(ring * 0.5, 0.004), gain=gain - 9, filt=shut)])

    def chord(self, t, length, midis, gain=0, attack=0.15):
        attack = min(attack, length * 0.3)
        shape = [[0, 0, 'cos'], [attack, 1], [length * 0.4, 0.7, 'cos'], [length, 0]]
        curve = [[0, 500, 'exp'], [max(attack * 1.5, 0.05), 3000, 'exp'], [length, 500]]
        return [tone(t, length, round(pitch(m) * bend, 2), 'saw', env=shape, gain=gain - 4 - 1.5 * i - down, filt={'type': 'lowpass', 'cutoff': curve, 'q': 0.9})
                for i, m in enumerate(midis) for bend, down in ((1, 0), (1.006, 7))]

    def spark(self, t, gain=0, seed=1):
        return Bank.spark(self, t, gain + 2, seed) + cut('d341612@0.6 ', t, 0.12, gain - 4, 0, hp(900))

    def energy(self, t, length, low, high, gain=0, top=0.8):
        """A jet spooling, with current running through it."""
        up = high >= low
        jet = cut('e401255@0.9' if up else 'e401255@1.8', t, length, gain - 2, 200, hp(200),
                  env=[[0, 0.05, 'db'], [round(top * length, 4), 1, 'cos'], [length, 0]] if up else [[0, 0], [0.015, 1, 'cos'], [length, 0]])
        return surge(t, length, low, high, gain, top, 34, 8) + jet

    def charging(self):
        """A turbine and a live wire, fighting each other."""
        return (self.hum(3, 146.8, 0, 14) + [tone(0, 3, 73.4, gain=-9)] + bed('d341612@0.1 d341612@1.75', 3, 0, 300, hp(1200)) + bed('k/sci_engineCircular_000@0.1 k/sci_engineCircular_000@2.2', 3, -5, 300, hp(250))
                + [noise(0, 3, 'pink', filt={'type': 'bandpass', 'cutoff': [[0, 1500], [1.5, 3000], [3, 1500]], 'q': 2.5}, gain=-1)] + self.crackle(-4))

    def running(self):
        return (bed('k/sci_thrusterFire_000@0.1 k/sci_thrusterFire_000@2.0', 3, -2, 600, hp(200)) + bed('d341612@0.1 d341612@1.75', 3, -9, 0, hp(1500)) + self.hum(3, 146.8, -8, 18)
                + [noise(0, 3, 'white', filt=bp(2200, 0.6), gain=-1)] + self.crackle(-10))

    def portal(self):
        return (self.hum(3, 110, -3, 24) + bed('k/sci_engineCircular_000@0.1 k/sci_engineCircular_000@2.2', 3, 0, 500, hp(300))
                + bed('d341612@0.1 d341612@1.75', 3, 1, 0, hp(900)) + self.crackle(-6))

    def tune(self):
        """A fast run on a synth over a pulsing bass: up, up again, then everything on one chord."""
        r, out = self.root, []
        steps = (0, 4, 7, 12, 2, 5, 9, 14, 4, 7, 11, 16)
        for i, step in enumerate(steps):
            out += self.note(0.32 + 0.072 * i, r - 12 + step, -7 + 0.4 * i, 0.22)
        for i, step in enumerate((0, 0, 5, 5, 7, 7)):
            t = 0.32 + 0.144 * i
            out += [tone(t, 0.13, pitch(r - 36 + step), 'saw', env=decay(0.13, 0.004), filt=lp(900), gain=-3, drive=0.3), thump(t, 120, 55, 0.1, gain=-8 + self.weight)]
        t = 1.184
        return (out + self.chord(t, 1.9, [r - 24, r - 12, r - 5, r, r + 4], 0, 0.02) + self.note(t, r + 12, 0, 0.5) + self.note(t + 0.144, r + 7, -4, 0.4) + self.note(t + 0.216, r + 12, -3, 1.4)
                + [thump(t, 130, 40, 0.4, gain=0 + self.weight, drive=0.3)] + air(t, 0.9, [[0, 5200], [1, 900]], 0.7, -10, 'white', attack=0.02))

    def make(self):
        s = super().make()
        # The kit's motor pulls it tight.
        servo = 'd362818@0.33 d362818@1.385'
        s['equip'] += cut(servo, 0.12, 0.2, -11, 200)
        s['suit_ready'] = cut(self.zip, 0, 0.35, -3) + cut(servo, 0.2, 0.2, -10) + cut(self.clip, 0.38, 0.2, -2)
        s['blast'] += cut('k/sci_lowFrequency_explosion_001', 0.0, 2.4, 0, drive=0.4) + cut('d251759@0.05', 0, 1.3, 0, drive=0.6)
        return s


make = Kinetic().make
