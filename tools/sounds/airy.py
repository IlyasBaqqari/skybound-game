"""Airy: light on its feet, with cloth and wind everywhere. The few notes it has are a wine glass."""
from common import *
from common import bp, hp, lp, noise, thump
from foley import Bank, tread

TITLE = 'Airy'


class Airy(Bank):
    weight = -2
    root = 76
    steps = {
        'grass': [tread('o/rustles_dry_le_rustle02@0.18 o/rustles_dry_le_rustle05@0.255 o/rustles_dry_le_rustle06@0.145 o/rustles_dry_le_rustle17@0.185 o/rustles_dry_le_rustle18@0.215 o/rustles_dry_le_rustle20@0.145', 0.18, -4, 0, hp(300)),
                  tread('d319225@1.15 d319225@2.58 d319225@5.21 d319225@6.56 d319225@10.74 d319225@14.14', 0.18, 0, 150, lp(3800))],
        'sand': [tread('d429802@2.685 d429802@6.23 d429802@0.517 d429802@5.333 d429802@2.685 d429802@6.23', 0.18, 0, 200, hp(250)),
                 tread('k/footstep_carpet_000 k/footstep_carpet_001 k/footstep_carpet_003 k/footstep_carpet_003 k/footstep_carpet_000 k/footstep_carpet_001', 0.13, -4, 100)],
        'stone': [tread('e418545@1.122 e418545@1.97 e418545@2.222 e418545@3.337 e418545@3.864 e418545@4.976', 0.18, 0, 120, lp(3200))],
        'wood': [tread('d273402@6.276 d273402@9.34 d273402@11.752 d273402@3.972 d273402@15.74 d273402@12.948', 0.16, 0, 150),
                 tread('k/footstep_carpet_000 k/footstep_carpet_001 k/footstep_carpet_003 k/footstep_carpet_003 k/footstep_carpet_000 k/footstep_carpet_001', 0.1, -8)],
        'snow': [tread('o/dry_snow_steps_snow_step_dry_01 o/dry_snow_steps_snow_step_dry_02 o/dry_snow_steps_snow_step_dry_03 o/dry_snow_steps_snow_step_dry_04 o/dry_snow_steps_snow_step_dry_02 o/dry_snow_steps_snow_step_dry_01', 0.24, 0, 150),
                 tread('k/footstep_snow_000 k/footstep_snow_001 k/footstep_snow_002 k/footstep_snow_003 k/footstep_snow_004 k/footstep_snow_001', 0.16, -7, 200)],
    }
    cloth = 'k/rpg_cloth3@0.03 k/rpg_cloth4@0.03 k/rpg_cloth1@0.06 k/rpg_cloth2@0.07'
    push = 'd273110@18.176 d273110@18.72 d273110@8.116 d273110@8.924'
    current = 'e364694@8.9 e364694@11.2 e364694@13.6 e364694@16.1 e364694@18.4'
    rush = 'e135034 e135034@1.7'
    loft = 100
    aloft = (-3, 0, -6)
    canopy = 'o/large_wings_fl_wings_flap_large o/large_wings_fl_wings_flap_large@2.02'
    gust = 'd425704@0.08'
    snap = 'e389170@0.1'
    sail = 'd280205@5.2 d280205@0.1'
    bang = 'd253953@0.78'
    boom = 'd74892@1.43'
    tail = 'd264031'
    tick = 'k/ui_tick_001'
    tock = 'k/ui_tick_002'
    size = 120
    bulk = 100

    def wreck(self):
        """The wind knocked out of them, and dust."""
        return air(0.02, 0.7, [[0, 2600], [0.3, 1500], [1, 500]], 0.7, -4, attack=0.08) + cut(self.cloth, 0.05, 0.4, -9, -300)

    def chime(self, t, midi, gain=0, ring=1.2):
        return glass(t, midi, gain, ring, 0.03, lp(1900)) + pad(t, ring, [midi], gain - 9, 0.05, 'sine')

    def note(self, t, midi, gain=0, ring=0.8):
        """An old electric piano, soft and round, with a breath on the front of it."""
        return played(ELECTRIC_PIANO, t, midi, gain, ring * 1.2, lp(3800)) + air(t, 0.14, [[0, 1800], [1, 3600]], 1.2, gain - 17, attack=0.2)

    def stroke(self):
        """Floating more than swimming: no splash at all, just the lake sliding past."""
        return self.wash(0, 0.8, [[0, 800], [0.5, 2200], [1, 900]], 0, 0.48, 0.5) + self.wash(0.1, 0.65, [[0, 350], [0.5, 600], [1, 350]], -7, 0.45, turn=2)

    def chord(self, t, length, midis, gain=0, attack=0.15):
        return pad(t, length, midis, gain, max(attack, 0.09), 'sine')

    def energy(self, t, length, low, high, gain=0, top=0.8):
        """A gale through a gap: two bands of air that move together, over a low growl."""
        up = high >= low
        a, b = (450, 5200) if up else (5000, 350)
        shape = [[0, 0.06, 'db'], [round(top * length, 4), 1, 'cos'], [length, 0]] if up else [[0, 0], [0.015, 1, 'cos'], [length, 0]]
        return (air(t, length, [[0, a], [top, b], [1, b]], 3.5, gain, env=shape) + air(t, length, [[0, a * 0.5], [top, b * 0.45], [1, b * 0.45]], 1.5, gain - 1, env=shape)
                + surge(t, length, low, high, gain - 9, top, 16, 4))

    def charging(self):
        """A gale wound up tight. The two bands beat against each other."""
        bands = ((900, 2400, 4), (1500, 3800, 5), (420, 900, 2))
        return ([noise(0, 3, 'pink', filt={'type': 'bandpass', 'cutoff': [[0, a], [1.5, b], [3, a]], 'q': q}, gain=-1) for a, b, q in bands]
                + self.hum(3, 146.8, -6, 9) + bed(self.sail, 3, -4, 700, hp(600)) + self.crackle(-11))

    def running(self):
        return (bed(self.rush, 3, 0, 500, hp(400)) + bed(self.sail, 3, -3, 800, hp(700)) + [noise(0, 3, 'pink', filt=bp(2400, 0.7), gain=-1)] + self.hum(3, 110, -13, 9))

    def portal(self):
        return ([noise(0, 3, 'pink', filt={'type': 'bandpass', 'cutoff': [[0, a], [1.5, b], [3, a]], 'q': 5}, gain=-2) for a, b in ((700, 1300), (1900, 2900))]
                + self.hum(3, 98, -5, 12) + bed('d341612@0.1 d341612@1.75', 3, -10, 0, hp(1500)))

    def tune(self):
        """An electric piano, unhurried: two open chords rolled from the bottom, the second brighter."""
        r, out = self.root, []
        for t, notes, gap, ring in ((0.32, (-19, -12, -7, -3, 0, 4), 0.065, 1.3), (1.05, (-24, -12, -5, 2, 4, 7, 14), 0.06, 2.4)):
            for i, step in enumerate(notes):
                out += played(ELECTRIC_PIANO, t + gap * i, r + step, -4 + 0.6 * i, ring)
        return (out + self.chord(1.05, 2.3, [r - 12, r - 5, r + 2, r + 4], -9, 0.35) + self.chime(1.55, r + 12, -7, 1.6)
                + air(0.3, 1.6, [[0, 700], [0.45, 3600], [1, 1800]], 0.8, -13, attack=0.45) + [thump(1.05, 90, 42, 0.35, gain=-9 + self.weight)])

    def make(self):
        s = super().make()
        s['super_dash'] += cut(self.canopy, 0, 0.5, -4, 300)
        s['super_jump'] += cut(self.canopy, 0.02, 0.6, -3, 0)
        s['blast'] += [thump(0, 90, 24, 0.9, gain=1)] + cut('d251759@0.05', 0, 1.4, -1) + cut('d268554', 0, 2.4, -3, -200)
        return s


make = Airy().make
