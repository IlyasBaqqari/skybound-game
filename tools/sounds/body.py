"""Everything the runner does with their body: running, jumping, swimming and flying. The menus are
here too, as they're made of the same small, dry recordings."""
from types import SimpleNamespace

from common import (
    SURFACES, bed, bp, crack, cut, decay, fading, fall_off, grains, hp, lp, noise, rumble, swelling,
    thump, wind,
)
from foley import Foley


def tread(text, length=0.16, gain=0, cents=0, filt=None, **more):
    """One recording in a footstep."""
    return SimpleNamespace(text=text, length=length, gain=gain, cents=cents, filt=filt, more=more)


class Body(Foley):
    # How much low end the big hits carry, in dB.
    weight = 2
    # Feet, by surface: the recordings that make up one step.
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
    wade = 'd249911@5.272 d249911@6.592 d249911@3.12 d249911@4.604 d249911@5.928 d249911@3.916'
    wall = 'd273109@16.668 d273109@7.332 d273109@7.72 d273109@17.928'
    # The sole leaving the ground.
    push = 'd273109@16.668 d273109@7.332 d273109@7.72 d273109@17.928'
    scuff = 'e88470@0.62 e88470@1.05 e88470@1.5 e88470@2.68'
    swish = 'd425704@0.08 e347546@0.02 e347550@0.02'
    # Cents, for everything that catches the air. A bigger canopy is lower.
    loft = -300
    # In flight: how much of it is cloth, wind and hiss, in dB.
    aloft = (-5, 1, -9)
    smash = 'd267921@2.13 d267921@4.4'
    # Water.
    # People going into deep water. Anything smaller sounds like a sink, however it's treated.
    plunge = 'd320330@2.44 d243519@1.06 d212143 d320330@6.49'
    deep = 'o/ocean_splash_cannon_miss_0 d212143'
    under = 'd320330@2.44 d320330@2.9'
    # Cents. A lower splash is a bigger one.
    size = -300
    # Moving water. `wash` turns it into something passing through it.
    current = 'd425073@12.7 d425073@6.3 d425073@9.5 d425073@13.6 d425073@7.4'
    # Menus.
    tick = 'k/ui_click_003'
    tock = 'k/ui_click_004'
    # How much heel is in a step on each surface, in dB, and how low it is.
    heels = {'grass': (-6, 125), 'sand': (-9, 115), 'stone': (-10, 140), 'wood': (-10, 170), 'snow': (-8, 120)}
    # Cents. How big the thing hitting the ground is.
    bulk = -350

    def step(self, surface):
        gain, high = self.heels[surface]
        return ([layer for p in self.steps[surface] for layer in cut(p.text, 0, p.length, p.gain, p.cents, p.filt, env=fall_off(p.length), **p.more)]
                + [thump(0, high, high * 0.55, 0.075, gain=gain + self.weight)])

    def land(self, surface):
        """Both feet, a moment apart, with the knees and clothes taking the weight."""
        out, (gain, high) = [], self.heels[surface]
        for p in self.steps[surface]:
            out += cut(p.text, 0, p.length * 1.4, p.gain, p.cents - 200, p.filt, env=fall_off(p.length * 1.4), **p.more)
            out += cut(p.text, 0.028, p.length * 1.3, p.gain - 3, p.cents - 90, p.filt, turn=2, env=fall_off(p.length * 1.3), **p.more)
        return out + [thump(0, high, high * 0.4, 0.17, gain=gain + 4 + self.weight)] + cut(self.cloth, 0.03, 0.26, -13)

    def feet(self):
        s = {f'step_{x}': self.step(x) for x in SURFACES}
        s.update({f'land_{x}': self.land(x) for x in SURFACES})
        s['step_water'] = cut(self.wade, 0, 0.32) + self.wash(0, 0.34, [[0, 700], [0.3, 1900], [1, 900]], -5, 0.25) + [thump(0, 115, 62, 0.08, gain=-10 + self.weight)]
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
        # The ground hits back: a hard edge, then the weight, then what was knocked loose. On top of a landing.
        s['land_heavy'] = (cut(self.smash, 0, 0.26, 2, self.bulk - 150, hp(140), env=fading(0.26, 0.15), drive=0.3) + [crack(0, gain=-1), noise(0, 0.09, 'pink', env=decay(0.09, 0.0008), filt=bp(1300, 0.4), gain=0, drive=0.5), thump(0, 150, 44, 0.3, gain=-2 + self.weight, drive=0.5)]
                           + cut('k/impactPunch_heavy_000 k/impactPunch_heavy_003 k/impactPunch_heavy_002', 0, 0.26, -3, self.bulk - 150, drive=0.3) + cut(self.grit, 0.004, 0.34, -2, self.bulk - 400, hp(250), env=fading(0.34)))
        s['skid'] = cut(self.scuff, 0, 0.3, 0, -200, hp(350), env=[[0, 0], [0.012, 1], [0.14, 0.7, 'cos'], [0.3, 0]]) + cut(self.wall, 0, 0.12, -4, -150) + grains(4, 0.02, 0.2, 12, 1500, 6000, 0.007, -13)
        return s

    def wash(self, t, length, points, gain=0, top=0.35, q=0.7, turn=0, cents=0):
        """Water pushed aside by something moving through it. `points` are [share of the length, Hz]."""
        curve = [[round(p * length, 4), f, 'exp'] for p, f in points]
        return cut(self.current, t, length, gain, cents, {'type': 'bandpass', 'cutoff': curve, 'q': q}, env=swelling(length, top, 0.02), turn=turn)

    def falling(self, t, length, gain):
        """The water that went up, coming back down."""
        return self.wash(t, length, [[0, 2800], [1, 1300]], gain, 0.2, 0.4, 2, 200) + cut('d243519@1.95', t, length, gain - 3, 100, hp(900), env=swelling(length, 0.2, 0.1))

    def stroke(self):
        """Long and heavy, with the whole lake behind it."""
        return self.wash(0, 0.9, [[0, 380], [0.45, 1400], [1, 420]], 0, 0.42, 0.5) + self.wash(0.05, 0.8, [[0, 200], [0.5, 450], [1, 200]], -3, 0.45, 0.6, 2)

    def rising(self, t, length, gain=0):
        """Water lifted from underneath, up to the moment it breaks: a plunge played backwards."""
        return cut(f'd320330@{12.771 - 2.46 - length:.3f}', t, length, gain, self.size, hp(150), reverse=True, env=swelling(length, 0.95, 0.03))

    def water(self):
        s, big = {}, self.size
        # A whole body goes in every time, even off an ordinary jump. Height adds depth and length.
        s['splash_small'] = (cut(self.plunge, 0, 0.8, 0, big + 150, hp(130), env=[[0, 0], [0.002, 1], [0.16, 0.75, 'db'], [0.8, 0.01]]) + [thump(0, 120, 50, 0.18, gain=-5 + self.weight)]
                             + self.wash(0, 0.7, [[0, 800], [0.2, 2300], [1, 900]], -6, 0.14) + self.falling(0.18, 0.75, -9))
        s['splash_medium'] = (cut(self.plunge, 0, 1.3, 0, big - 150, hp(90), hold=0.22, turn=1) + [crack(0, gain=-9), thump(0, 105, 40, 0.3, gain=-2 + self.weight)]
                              + self.wash(0.02, 1.0, [[0, 600], [0.2, 2400], [1, 900]], -5, 0.15) + self.falling(0.35, 1.2, -6))
        # The slap of the surface, the hole closing over them, then the spray coming down.
        s['splash_deep'] = (cut(self.deep, 0, 2.0, 0, big - 100, hold=0.25) + cut(self.under, 0.03, 1.8, -2, big - 500, lp(2600), hold=0.2) + [crack(0, gain=-6)]
                            + [thump(0, 82, 27, 0.6, gain=-1 + self.weight), rumble(0, 210, 0.9, gain=-6)] + self.falling(0.6, 1.9, -5))
        # The surface bursts around them, then it all runs off.
        s['emerge'] = (self.rising(0, 0.26, -3) + cut(self.plunge, 0.24, 0.9, 0, big + 100, hp(260), turn=2, env=[[0, 0], [0.012, 1], [0.2, 0.6, 'db'], [0.9, 0.008]]) + [thump(0.24, 130, 70, 0.14, gain=-10 + self.weight)]
                       + self.wash(0.22, 1.3, [[0, 3000], [1, 1100]], -3, 0.1, 0.45) + self.falling(0.45, 1.1, -7))
        s['surface'] = (self.rising(0, 0.16, -3) + cut(self.plunge, 0.14, 0.7, 0, big + 300, hp(320), turn=3, env=[[0, 0], [0.01, 1], [0.15, 0.6, 'db'], [0.7, 0.008]])
                        + self.wash(0.12, 1.0, [[0, 3200], [1, 1300]], -2, 0.1, 0.45, 1) + self.falling(0.3, 0.9, -6) + cut(self.cloth, 0.15, 0.3, -14, -300))
        s['stroke'] = self.stroke()
        # A Super Run on water: each foot slaps the top and is gone, with spray thrown up behind.
        s['run_skim'] = cut(self.wade, 0, 0.14, 0, 450, hp(420), env=fading(0.14, 0.2)) + [noise(0, 0.05, 'pink', env=decay(0.05, 0.001), filt=bp(2400, 0.7), gain=-5)]
        s['run_splash'] = (cut(self.plunge, 0, 0.5, 0, big + 450, hp(260), env=fading(0.5, 0.2)) + [crack(0, gain=-6), thump(0, 150, 70, 0.12, gain=-6 + self.weight)]
                           + self.wash(0, 0.9, [[0, 1500], [0.2, 3800], [1, 1500]], -2, 0.12, 0.5) + self.falling(0.2, 0.7, -9))
        s['run_spray'] = bed('d153329@1 d153329@9', 3, 0, 250, hp(800)) + [noise(0, 3, 'pink', filt=bp(3000, 0.6), gain=-3, tremolo={'rate_hz': 5, 'depth': 0.25})]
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
        s['suit_open'] = cut(self.snap, 0, 0.42, 0, up + 250) + cut(self.canopy, 0, 0.35, -5, up + 500) + cut(self.gust, 0.02, 0.7, -3, 200) + cut(self.flutter, 0.16, 0.7, -7, up + 350)
        s['slide'] = bed('e249576@0.2 e249576@2.6', 3, 0, -500, hp(150)) + [noise(0, 3, 'pink', filt=bp(700, 0.6), gain=-8)] + grains(7, 0, 2.9, 34, 900, 5000, 0.012, -1, 0)
        return s

    def menus(self):
        return {
            'click': cut(self.tick, 0, 0.035, rise=0.0003),
            'back': cut(self.tock, 0, 0.035, rise=0.0003),
            'tab': cut(self.tick, 0, 0.03, 0, 250, rise=0.0003),
            'on': cut(self.tock, 0, 0.03, -4, rise=0.0003) + cut(self.tick, 0.045, 0.035, 0, 200),
            'off': cut(self.tick, 0, 0.03, -2, rise=0.0003) + cut(self.tock, 0.045, 0.035, 0, -200),
            'pause': cut(self.tock, 0, 0.05, 0, -500, rise=0.0003) + cut(self.cloth, 0.01, 0.16, -12),
            'resume': cut(self.tock, 0, 0.05, 0, -200, rise=0.0003) + cut(self.cloth, 0.01, 0.14, -12, 200),
            # Pressed and let go, so there's something to feel, but softer than a switch.
            'open': cut(self.tick, 0, 0.035, 0, -150, rise=0.0003) + cut(self.tock, 0.042, 0.035, -6, 100, rise=0.0003) + [thump(0, 210, 130, 0.03, gain=-9)],
            'denied': cut(self.tock, 0, 0.06, 0, -800, lp(900), rise=0.0003) + cut(self.tock, 0.09, 0.06, -1, -900, lp(900)),
        }

    def make(self):
        return {**self.feet(), **self.water(), **self.flying(), **self.menus()}
