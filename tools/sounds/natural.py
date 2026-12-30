"""Natural: close, dry recordings of the real thing. Powers are made of wind and thunder."""
from common import *
from common import hp
from foley import Bank, tread

TITLE = 'Natural'


class Natural(Bank):
    steps = {
        'grass': [tread('d319225@1.15 d319225@2.58 d319225@5.21 d319225@6.56 d319225@10.74 d319225@14.14', 0.2),
                  tread('e264470@6.39 e264470@19.755 e264470@23.342 e264470@10.738 e264470@14.706 e264470@11.826', 0.18, -6, 0, hp(500))],
        'sand': [tread('d429802@2.685 d429802@6.23 d429802@0.517 d429802@5.333 d429802@2.685 d429802@6.23', 0.18),
                 tread('o/water_splash_a_sand_footsteps_0@6.83 o/water_splash_a_sand_footsteps_0@7.4 o/water_splash_a_sand_footsteps_0@5.073 o/water_splash_a_sand_footsteps_0@2.017 o/water_splash_a_sand_footsteps_0@3.237 o/water_splash_a_sand_footsteps_0@4.741', 0.2, -5)],
        'stone': [tread('e418545@1.122 e418545@1.97 e418545@2.222 e418545@3.337 e418545@3.864 e418545@4.976', 0.18),
                  tread('d401346@1.183 d401346@3.22 d401346@3.6 d401346@4.03 d401346@0.441 d401346@2.39', 0.14, -11, 0, hp(900))],
        'wood': [tread('d389658@2.58 d389658@2.172 d389658@2.848 d389658@3.7 d389658@3.268 d389658@4.184', 0.16),
                 tread('d273402@6.276 d273402@9.34 d273402@11.752 d273402@3.972 d273402@15.74 d273402@12.948', 0.14, -5)],
        'snow': [tread('d187381@0.956 d187381@1.228 d187381@4.424 d187381@3.92 d187381@0.748 d187381@5.424', 0.22),
                 tread('o/dry_snow_steps_snow_step_dry_01 o/dry_snow_steps_snow_step_dry_02 o/dry_snow_steps_snow_step_dry_03 o/dry_snow_steps_snow_step_dry_04 o/dry_snow_steps_snow_step_dry_01 o/dry_snow_steps_snow_step_dry_02', 0.22, -6)],
    }

    def energy(self, t, length, low, high, gain=0, top=0.8):
        """Wind being pulled in, with a low growl in it."""
        up = high >= low
        a, b = (500, 4200) if up else (3600, 380)
        shape = [[0, 0.06, 'db'], [round(top * length, 4), 1, 'cos'], [length, 0]] if up else [[0, 0], [0.015, 1, 'cos'], [length, 0]]
        return air(t, length, [[0, a], [top, b], [1, b]], 1.3, gain, env=shape) + surge(t, length, low, high, gain - 5, top, 18, 4)

    def make(self):
        s = super().make()
        # Thunder, close by.
        s['blast'] += cut('d74892@1.43', 0.02, 3.4, -5, -200, hold=0.2)
        s['super_jump'] += cut('d253953@0.78', 0, 1.3, -7, 200)
        return s


make = Natural().make
