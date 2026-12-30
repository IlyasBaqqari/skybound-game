"""The machine and the magic of it: powers, kit, crashes, things to find and portals. It's jets and
electricity, and the kit is clipped and motorised."""
from common import (
    MUTED, NYLON, air, bed, bp, buzz, crack, cut, decay, fading, fm, glide, grains, hp, lp, noise,
    pitch, played, rumble, surge, swelling, thump, tone, zap,
)
from foley import Foley


# How long the gust recordings are, in seconds.
GUST = 2.343


class Machine(Foley):
    # How much low end the big hits carry, in dB.
    weight = 1
    wall = 'd272547@14.72 d272547@5.788 d272547@12.74 d272547@9.632'
    belt = 'k/rpg_clothBelt2@0.04 k/rpg_cloth1@0.05'
    buckle = 'd379037@1.65 d379037@1.33'
    clip = 'd379037@1.33'
    zip = 'd51174'
    # The gear menu, and the backpack's big zip closing over a canopy.
    bag_open = 'e403658@3.55'
    bag_close = 'e403658@6.55'
    zip_shut = 'd256404@2.85'
    crumple = 'd13842@1.09'
    # Cents, for everything that catches the air. A bigger canopy is lower.
    loft = 250
    # Weight.
    thud = 'd332661 d345440 k/impactPunch_heavy_001'
    # A body, then the hard part of it, meeting the ground.
    fall = 'd187136@0.36 d346695@0.62'
    smash = 'd149899@0.37 d267921@4.4'
    # Big things.
    bang = 'k/sci_explosionCrunch_000'
    boom = 'd268556'
    debris = 'e46654@0.1'
    # Menus.
    tick = 'k/ui2_mouseclick1'
    tock = 'k/ui2_click3@0.01'
    # Cents. How big the thing hitting the ground is.
    bulk = 50
    # The kit has a motor in it.
    servo = 'd362818@0.33 d362818@1.385'

    def chime(self, t, midi, gain=0, ring=1.2):
        """Clean and electric, swelling in quickly so it never strikes."""
        shape = [[0, 0, 'cos'], [0.035, 1, 'db'], [ring, 0.001]]
        return [tone(t, ring, pitch(midi) * m, 'triangle', env=shape, gain=gain + g, filt=lp(3200)) for m, g in ((1, 0), (1.004, -8), (0.5, -9))]

    def chord(self, t, length, midis, gain=0, attack=0.15):
        attack = min(attack, length * 0.3)
        shape = [[0, 0, 'cos'], [attack, 1], [length * 0.4, 0.7, 'cos'], [length, 0]]
        curve = [[0, 500, 'exp'], [max(attack * 1.5, 0.05), 3000, 'exp'], [length, 500]]
        return [tone(t, length, round(pitch(m) * bend, 2), 'saw', env=shape, gain=gain - 4 - 1.5 * i - down, filt={'type': 'lowpass', 'cutoff': curve, 'q': 0.9})
                for i, m in enumerate(midis) for bend, down in ((1, 0), (1.006, 7))]

    def spark(self, t, gain=0, seed=1):
        return Foley.spark(self, t, gain + 2, seed) + cut('d341612@0.6 ', t, 0.12, gain - 4, 0, hp(900))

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

    def inrush(self, t, length, gain=0):
        """The gust backwards, so air rushes in and stops dead. `offset` counts from its end."""
        name = self.gust.partition('@')[0]
        return cut(f'{name}@{GUST - 0.08 - length:.3f}', t, length, gain, reverse=True, env=swelling(length, 0.93, 0.02))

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

    def wreck(self):
        """A robot comes apart a little: casing, not bells."""
        return cut('k/impactPlate_heavy_000 k/impactPlate_heavy_002', 0, 0.22, -4, -700, lp(2600)) + cut('d149899@0.69', 0.35, 0.33, -19, 100) + cut('d149899@1.38 d149899@1.57', 0.62, 0.15, -22, 200)

    def crash(self):
        """Dying: everything hits at once, then one loose bounce, well under it."""
        big = self.bulk
        return ([crack(0, gain=2, length=0.014), thump(0, 180, 38, 0.4, gain=0 + self.weight, drive=0.6), noise(0, 0.14, 'pink', env=decay(0.14, 0.0008), filt=bp(1500, 0.4), gain=3, drive=0.7)]
                + cut(self.smash, 0, 0.36, 3, big - 250, hp(140), hold=0.12, drive=0.5) + cut(self.fall, 0, 0.3, 3, big - 150, hp(120), hold=0.3, drive=0.5)
                + cut('k/impactMining_000 k/impactMining_002', 0, 0.3, -1, big - 200, hp(140), drive=0.4) + cut(self.grit, 0, 0.3, 1, big - 500, hp(300), env=fading(0.3, 0.15), drive=0.3)
                + cut(self.fall, 0.36, 0.24, -11, big, turn=1, env=fading(0.24)) + [thump(0.36, 130, 55, 0.15, gain=-10 + self.weight)] + cut(self.cloth, 0.38, 0.35, -17, -200) + self.wreck())

    def falls(self):
        s = {}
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

    def kit(self):
        s, up = {}, self.loft
        s['equip'] = cut(self.belt, 0, 0.38, -2) + cut(self.buckle, 0.27, 0.2, 0) + cut(self.servo, 0.12, 0.2, -11, 200)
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
        # Zipped, then its motor pulls it tight.
        s['suit_ready'] = cut(self.zip, 0, 0.35, -3) + cut(self.servo, 0.2, 0.2, -10) + cut(self.clip, 0.38, 0.2, -2)
        return s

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
                      + cut(self.debris, 0.22, 2.2, -6, -200, env=swelling(2.2, 0.12)) + grains(11, 0.25, 1.9, 40, 400, 4000, 0.022, -10, 14)
                      + cut('k/sci_lowFrequency_explosion_001', 0.0, 2.4, 0, drive=0.4) + cut('d251759@0.05', 0, 1.3, 0, drive=0.6))
        s['run_refill'] = self.energy(0, 0.45, 160, 480, -3, 0.7) + self.inrush(0.02, 0.3, -5) + self.spark(0.28, -3, 3) + [thump(0.29, 115, 50, 0.22, gain=-4 + w)]
        s['run_end'] = self.energy(0, 0.9, 380, 55, -3) + cut('o/steam_release__steam_hisses_Marker_3', 0.05, 0.8, -7, -300) + [thump(0, 90, 45, 0.2, gain=-10 + w)]
        s['super_run'] = self.running()
        s['charge_dash'], s['dash_one'], s['dash_two'] = self.winding()
        return s

    def flow_charge(self):
        s = {}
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

    def fanfare(self, t, gain=0):
        """The chord a big moment ends on."""
        r = self.root
        return self.chord(t, 2.2, [r - 24, r - 12, r - 5, r, r + 4], gain - 3, 0.06) + self.chime(t + 0.02, r + 4, gain - 6, 1.8) + self.chime(t + 0.1, r + 7, gain - 7, 1.8) + self.chime(t + 0.18, r + 12, gain - 8, 2.0)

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

    def ringing(self, t, midi, gain, ring):
        """Struck metal, small enough to hold."""
        return cut('d125145', t, ring, gain, round((midi - 109.43) * 100), hp(900), env=[[0, 0], [0.001, 1, 'db'], [ring, 0.003]])

    def finds(self):
        s, r, w = {}, self.root, self.weight
        s['ring'] = cut('d425704@0.1', 0, 0.3, -1, 500, hp(500)) + self.chime(0.03, r + 12, -7, 0.6)
        # Money, then the ring of it, low enough to have some weight.
        s['coin'] = cut('d349281@0.115', 0, 0.42, 0, -900, bp(3600, 0.5)) + cut('d349278@0.085', 0.05, 0.3, -5, -1100, bp(3200, 0.5)) + self.ringing(0.004, r + 10, -5, 0.22) + self.ringing(0.06, r + 15, -2, 0.5)
        # Picked off the branch: two notes on bamboo.
        s['slice'] = cut('d425704@0.1', 0, 0.25, -9, 500, hp(700)) + self.bamboo(0, r, -3, 0.25) + self.bamboo(0.06, r + 7, 0, 0.5)
        s['bolt'] = self.spark(0, 0, 2) + self.spark(0.06, -2, 0) + self.energy(0, 0.4, 500, 140, -7) + [thump(0, 130, 48, 0.25, gain=-3 + w)] + self.spark(0.2, -9, 1)
        # It drops into the picture. The tune was all in finding it.
        s['piece_place'] = cut('k/rpg_bookPlace1', 0, 0.3, -5) + cut('k/impactWood_medium_000', 0, 0.16, -2) + cut('o/cc0_rpg_sfx_item_wood_01', 0, 0.3, 0)
        s['puzzle_done'] = (cut('k/impactWood_medium_001', 0, 0.2, -4) + cut('k/impactWood_medium_003', 0.09, 0.2, -5, 200) + cut('k/impactWood_medium_002', 0.18, 0.2, -4, 400)
                            + cut('d153401@0.55', 0.0, 2.6, -8, filt=hp(400)) + self.fanfare(0.42, 1) + [thump(0.42, 90, 38, 0.4, gain=-4 + w)])
        # The latch gives, and the lid swings up on a tune.
        s['gear_found'] = (cut('d335754@0.03', 0, 0.26, -8) + cut('k/rpg_metalLatch@0.035', 0.24, 0.22, -4) + cut('k/rpg_doorOpen_1@0.12', 0.3, 0.7, -8, -150)
                           + [thump(0.32, 110, 46, 0.26, gain=-5)] + cut(self.gust, 0.32, 0.8, -12, -300) + self.tune())
        s['reward'] = cut('d153401@0.6', 0, 1.4, -10, filt=hp(1200)) + self.chord(0, 0.32, [r - 12, r - 5], -6, 0.04) + self.chord(0.26, 1.3, [r - 12, r - 5, r, r + 4], -3, 0.05) + self.chime(0.27, r + 7, -6, 1.3)
        # Something small slots home under their feet. A checkpoint is the same with its chord on top.
        slot = cut('k/impactWood_medium_001', 0, 0.07, -3, 200, lp(3200), rise=0.0005) + cut(self.tick, 0, 0.035, -9, -300, rise=0.0003) + cut(self.tock, 0.05, 0.035, -8, 100, rise=0.0003) + [thump(0, 230, 125, 0.06, gain=-4)]
        s['gate'] = slot
        s['checkpoint'] = slot + self.chord(0.03, 1.0, [r - 12, r - 5, r], -7, 0.05) + self.chime(0.05, r, -8, 1.0)
        s['go'] = cut('k/ui2_switch20@0.15', 0, 0.2, -3) + cut('d386356@0.015', 0, 0.35, -2, -100) + [thump(0, 130, 46, 0.32, gain=-2 + w)] + cut(self.gust, 0.02, 0.6, -5)
        s['finish'] = (cut(self.gust, 0, 0.8, -4) + cut('e317079', 0.02, 2.8, -7) + [thump(0, 100, 34, 0.55, gain=-2 + w)] + self.fanfare(0.03, 1) + cut(self.snap, 0.02, 0.4, -8))
        s['best'] = cut('d153401@0.45', 0, 2.2, -8, filt=hp(700)) + self.chord(0, 0.5, [r - 12, r - 5, r - 1], -6, 0.05) + self.fanfare(0.52, 0)
        return s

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
        return (self.hum(3, 110, -3, 24) + bed('k/sci_engineCircular_000@0.1 k/sci_engineCircular_000@2.2', 3, 0, 500, hp(300))
                + bed('d341612@0.1 d341612@1.75', 3, 1, 0, hp(900)) + self.crackle(-6))

    def make(self):
        return {**self.falls(), **self.kit(), **self.powers(), **self.flow_charge(), **self.finds(), **self.portals()}
