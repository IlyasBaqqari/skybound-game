"""Cinematic: the same world on a big screen. Heavier hits, a longer room, horns for the big moments."""
from common import *
from common import bp, hp, lp, noise
from foley import Bank, swelling, tread

TITLE = 'Cinematic'
TILT = -0.5


class Cinematic(Bank):
    weight = 2
    root = 77  # F, to agree with the recorded horns.
    steps = {
        'grass': [tread('d319225@7.66 d319225@17.725 d319225@1.5 d319225@14.476 d319225@6.225 d319225@3.85', 0.22, 0, -250),
                  tread('d278929@19.045 d278929@23.17 d278929@18.633 d278929@22.705 d278929@10.08 d278929@18.24', 0.16, -5, -100, lp(1200))],
        'sand': [tread('d401346@1.185 d401346@8.465 d401346@7.64 d401346@9.285 d401346@5.605 d401346@8.465', 0.2, 0, -200),
                 tread('d429802@2.685 d429802@6.23 d429802@0.517 d429802@5.333 d429802@6.23 d429802@2.685', 0.2, -3, -200)],
        'stone': [tread('e418545@1.409 e418545@5.525 e418545@2.488 e418545@3.062 e418545@5.802 e418545@1.97', 0.2, 0, -250),
                  tread('d401346@4.03 d401346@3.22 d401346@3.6 d401346@1.183 d401346@2.39 d401346@0.441', 0.18, -7, -200)],
        'wood': [tread('d273406@20.328 d273406@6.776 d273406@2.288 d273406@5.304 d273406@8.652 d273406@10.172', 0.2, 0, -150),
                 tread('d389658@2.58 d389658@2.172 d389658@2.848 d389658@3.7 d389658@3.268 d389658@4.184', 0.15, -6, -300)],
        'snow': [tread('o/wet_snow_steps_snow_step_wet_01 o/wet_snow_steps_snow_step_wet_02 o/wet_snow_steps_snow_step_wet_03 o/wet_snow_steps_snow_step_wet_04 o/wet_snow_steps_snow_step_wet_05 o/wet_snow_steps_snow_step_wet_06', 0.26, 0, -100),
                 tread('d187381@0.956 d187381@1.228 d187381@4.424 d187381@3.92 d187381@0.748 d187381@5.424', 0.22, -3, -200)],
    }
    push = wall = 'd273109@16.668 d273109@7.332 d273109@7.72 d273109@17.928'
    deep = 'o/ocean_splash_cannon_miss_0 d212143'
    under = 'd320330@2.44 d320330@2.9'
    loft = -300
    aloft = (-5, 1, -9)
    bang = 'd251759@0.05'
    boom = 'd268555'
    tail = 'e337298'
    buckle = 'k/rpg_beltHandle1@0.1 k/rpg_beltHandle2@0.26'
    tick = 'k/ui_click_003'
    tock = 'k/ui_click_004'
    size = -300
    current = 'd425073@12.7 d425073@6.3 d425073@9.5 d425073@13.6 d425073@7.4'
    bulk = -350

    def wreck(self):
        """The hills hear it."""
        return cut(self.boom, 0.01, 1.5, -5, -100, lp(1400), hold=0.15) + cut(self.debris, 0.12, 1.3, -10, -300, env=swelling(1.3, 0.1)) + Bank.wreck(self)

    def chime(self, t, midi, gain=0, ring=1.2):
        return vibes(t, midi - 12, gain - 1, ring * 1.3, 0.03) + pad(t, ring, [midi], gain - 5, 0.06)

    def note(self, t, midi, gain=0, ring=0.8):
        """A piano hit hard, with a driven guitar an octave under it."""
        return played(PIANO, t, midi, gain, ring * 1.3) + guitar(t, midi - 12, gain - 7, ring * 0.8, lp(2800))

    def chord(self, t, length, midis, gain=0, attack=0.15):
        return brass(t, length, midis, gain - 3, max(attack, 0.05)) + pad(t, length, midis, gain - 4, attack)

    def stroke(self):
        """Long and heavy, with the whole lake behind it."""
        return self.wash(0, 0.9, [[0, 380], [0.45, 1400], [1, 420]], 0, 0.42, 0.5) + self.wash(0.05, 0.8, [[0, 200], [0.5, 450], [1, 200]], -3, 0.45, 0.6, 2)

    def energy(self, t, length, low, high, gain=0, top=0.8):
        """Something huge winding up: the sweep an octave down, with its own weight."""
        return surge(t, length, low * 0.6, high * 0.6, gain, top, 15, 7) + surge(t, length, low * 1.2, high * 1.2, gain - 8, top, 31, 5)

    def hum(self, seconds, root, gain=0, rate=14):
        return Bank.hum(self, seconds, root * 0.75, gain, rate * 0.7) + [tone(0, seconds, root * 0.75, gain=gain - 1, tremolo={'rate_hz': 5, 'depth': 0.3})]

    def charging(self):
        """An engine under load, throbbing."""
        return (self.hum(3, 98, -2, 9) + bed('k/sci_spaceEngineLarge_000@0.2 k/sci_spaceEngineLarge_000@1.9', 3, -4, 500) + bed(self.rush, 3, -2, 300, bp(900, 0.7))
                + [noise(0, 3, 'pink', filt={'type': 'bandpass', 'cutoff': [[0, 700], [1.5, 1700], [3, 700]], 'q': 1.5}, gain=-2)] + self.crackle(-11))

    def running(self):
        return (bed('k/sci_spaceEngineLarge_000@0.2 k/sci_spaceEngineLarge_000@1.9', 3, -2, 700) + bed(self.rush, 3, 0, 300, hp(350))
                + self.hum(3, 98, -7, 8) + [noise(0, 3, 'pink', filt=bp(1500, 0.6), gain=-4)])

    def portal(self):
        return (self.hum(3, 73.4, -2, 7) + bed('k/sci_spaceEngineLarge_000@0.2 k/sci_spaceEngineLarge_000@1.9', 3, -4, 300)
                + bed('k/sci_engineCircular_000@0.1 k/sci_engineCircular_000@2.2', 3, -3, -500, hp(200)) + [noise(0, 3, 'pink', filt=bp(1200, 1), gain=-7)] + self.crackle(-13))

    def tune(self):
        """Horns climb two steps below home and arrive on it, with bells over the top."""
        r, out = self.root, []
        for t, low, long in ((0.32, -16, 0.42), (0.7, -14, 0.42), (1.08, -12, 2.3)):
            chord = [r + low - 12, r + low, r + low + 4, r + low + 7]
            out += brass(t, long, chord, 0, 0.03) + [thump(t, 95, 40, 0.4 if long > 1 else 0.2, gain=(0 if long > 1 else -6) + self.weight)]
            out += self.chime(t, r + low + 12, -7, 0.6 if long < 1 else 1.8)
        # Two pickups into each chord keep it moving.
        for t, step in ((0.57, -9), (0.635, -7), (0.95, -2), (1.015, 2)):
            out += brass(t, 0.09, [r + step], -5, 0.015)
        return out + self.chord(1.08, 2.4, [r - 12, r - 5, r, r + 4, r + 7], -5, 0.1) + self.chime(1.2, r + 4, -8, 1.8) + self.chime(1.32, r + 7, -8, 2.0)

    def make(self):
        s = super().make()
        s['blast'] += cut('d253953@0.78', 0.04, 3.6, -4, -300, hold=0.2) + cut('d394127', 0, 2.4, -5, -300)
        return s


make = Cinematic().make
