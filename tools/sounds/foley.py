"""What the sound recipes share: recordings, and voices for whatever can't be recorded."""
from common import BAMBOO, buzz, crack, cut, grains, hp, lp, noise, pitch, played, thump, tone, zap


class Foley:
    # Clothes and kit.
    cloth = 'k/rpg_cloth1@0.06 k/rpg_cloth2@0.07 k/rpg_cloth3@0.03 k/rpg_cloth4@0.03'
    # Nothing here may have metal in it. It's heard on landing, where a buckle sounds like a bell.
    rustle = 'k/rpg_cloth1@0.05 k/rpg_cloth4@0.03'
    snap = 'e389170@0.1'
    canopy = 'o/large_wings_fl_wings_flap_large@1.02 o/large_wings_fl_wings_flap_large@2.02'
    flutter = 'd280205@8.3'
    gust = 'd425694@0.08'
    grit = 'd401346@4.03 d401346@3.22 d401346@3.6'
    # Air.
    rush = 'e395684@0.2 e395684@5'
    sail = 'd280205@0.1 d280205@5.2'
    tail = 'd264031'
    # The MIDI note everything with a tune is built on, a D.
    root = 74

    def spark(self, t, gain=0, seed=1):
        """A crackle of electricity."""
        starts = ['6.87', '6.43', '5.8', '3.26', '4.74']
        return cut(f'd376837@{starts[seed % 5]}', t, 0.2, gain, filt=hp(500)) + grains(seed, t, 0.16, 9, 2200, 9000, 0.004, gain - 3, 10)

    def hum(self, seconds, root, gain=0, rate=14):
        """A steady bed of energy for a loop."""
        moving = [[0, root * 5, 'exp'], [round(seconds / 2, 3), root * 11, 'exp'], [seconds, root * 5]]
        return [tone(0, seconds, root * m, 'saw', gain=gain + g, filt={'type': 'lowpass', 'cutoff': moving, 'q': 1.3},
                     tremolo={'rate_hz': rate, 'depth': 0.45}) for m, g in ((1, 0), (1.007, -5), (1.5, -4), (0.5, -5))]

    def crackle(self, gain):
        """Sparks at uneven moments of a three second loop."""
        return [layer for i, at in enumerate((0.2, 0.74, 1.13, 1.75, 2.2, 2.62)) for layer in self.spark(at, gain + 3 - 3 * (i % 2), i)]

    def away(self, t, length, gain=0, top=3200):
        """A big sound going off across open country. There are no walls to answer it, so it only
        gets duller and further away."""
        dies = [[0, 0, 'cos'], [0.1, 1, 'db'], [length, 0.004]]
        return ([noise(t, length, 'pink', env=dies, filt={'type': 'lowpass', 'cutoff': [[0, top, 'exp'], [length * 0.4, top * 0.3, 'exp'], [length, 220]], 'q': 0.6}, gain=gain)]
                + cut(self.tail, t, length, gain - 3, -200, lp(1500), env=dies))

    def winding(self):
        """Charging up: the loop while it's held, and its two stages. A dash and a jump each have
        their own voices for it, so they can be told apart with your eyes shut."""
        w = self.weight
        # The first stage grips. The second is so full it shakes.
        one = ([crack(0, gain=-8), thump(0, 170, 62, 0.18, gain=0 + w, drive=0.4)] + cut('k/impactPunch_medium_000', 0, 0.16, -4) + zap(0, -4, 2600, 180, 0.07)
               + self.spark(0.01, -3, 1) + self.energy(0, 0.3, 150, 260, -5, 0.2))
        two = ([crack(0, gain=-4), thump(0, 160, 44, 0.42, gain=2 + w, drive=0.5)] + cut('k/impactPunch_heavy_001', 0, 0.3, -2, -100) + zap(0, 0) + zap(0.075, -4, 6500, 200)
               + self.spark(0, -2, 2) + self.spark(0.16, -6, 4) + buzz(0.02, 0.5, -5) + self.energy(0, 0.6, 240, 380, -4, 0.12))
        return self.charging(), one, two

    def bamboo(self, t, midi, gain, ring):
        """A bamboo marimba, with a soft tone in it to help the short bars last."""
        return played(BAMBOO, t, midi, gain, ring) + [tone(t, ring, pitch(midi), env=[[0, 0], [0.004, 1, 'db'], [ring, 0.003]], gain=gain - 8)]
