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
        'grass': [tread('d278929@19.045 d278929@23.17 d278929@18.633 d278929@22.705 d278929@10.08 d278929@18.24', 0.22),
                  tread('e264470@6.39 e264470@19.755 e264470@23.342 e264470@10.738 e264470@14.706 e264470@11.826', 0.16, -7, 200, hp(900)),
                  tread('k/impactSoft_medium_000 k/impactSoft_medium_001 k/impactSoft_medium_002', 0.1, -14, -300, lp(500))],
        'sand': [tread('d401346@1.185 d401346@8.465 d401346@7.64 d401346@9.285 d401346@5.605 d401346@8.465', 0.2, 0, -200),
                 tread('d429802@2.685 d429802@6.23 d429802@0.517 d429802@5.333 d429802@6.23 d429802@2.685', 0.2, -3, -200)],
        'stone': [tread('d273109@16.668 d273109@7.332 d273109@7.72 d273109@1.536 d273109@17.928 d273109@7.332', 0.16, 0, -150),
                  tread('k/impactSoft_medium_000 k/impactSoft_medium_001 k/impactSoft_medium_002', 0.1, -12, -200, lp(600))],
        'wood': [tread('d273406@20.328 d273406@6.776 d273406@2.288 d273406@5.304 d273406@8.652 d273406@10.172', 0.2, 0, -150),
                 tread('d389658@2.58 d389658@2.172 d389658@2.848 d389658@3.7 d389658@3.268 d389658@4.184', 0.15, -6, -300)],
        'snow': [tread('o/wet_snow_steps_snow_step_wet_01 o/wet_snow_steps_snow_step_wet_02 o/wet_snow_steps_snow_step_wet_03 o/wet_snow_steps_snow_step_wet_04 o/wet_snow_steps_snow_step_wet_05 o/wet_snow_steps_snow_step_wet_06', 0.26, 0, -100),
                 tread('d187381@0.956 d187381@1.228 d187381@4.424 d187381@3.92 d187381@0.748 d187381@5.424', 0.22, -3, -200)],
    }
    push = wall = 'd273109@16.668 d273109@7.332 d273109@7.72 d273109@17.928'
    small = 'd166976@0.135 d166966@0.07 d166971@0.1 d166967@0.165'
    medium = 'd166980@0.15 d166966@0.07 d166969@0.02'
    current = 'd392647@3.1 d392647@8.4 d392647@12.2 d392647@17.5 d392647@22.3'
    bag_open = 'd332008@4.62'
    bag_close = 'd332008@4.95'
    zip_shut = 'd332008@4.62'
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

    def chime(self, t, midi, gain=0, ring=1.2):
        return vibes(t, midi - 12, gain - 1, ring * 1.3, 0.03) + pad(t, ring, [midi], gain - 5, 0.06)

    def chord(self, t, length, midis, gain=0, attack=0.15):
        return brass(t, length, midis, gain - 3, max(attack, 0.05)) + pad(t, length, midis, gain - 4, attack)

    def stroke(self):
        """Heard from under the surface: a slow, heavy pull, and the bubbles it leaves."""
        return (self.wash(0, 0.8, [[0, 220], [0.45, 620], [1, 240]], 0, 0.42, 0.6) + cut('d411761@0.6 d411761@2.4 d411761@1.35 d411761@7.3', 0.12, 0.6, -5, -300, lp(1100), env=swelling(0.6, 0.35))
                + cut(self.small, 0, 0.24, -10, -500, lp(1300), env=fading(0.24)))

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

    def make(self):
        s = super().make()
        s['blast'] += cut('d253953@0.78', 0.04, 3.6, -4, -300, hold=0.2) + cut('d394127', 0, 2.4, -5, -300)
        # Recorded horns answer the lid.
        s['gear_found'] += cut('d256128@0.4', 0.9, 2.3, 0, hold=0.7)
        return s


make = Cinematic().make
