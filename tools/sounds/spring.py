"""Charging a jump and letting it go, and the scale a Flow chain climbs. It's wind and struck strings,
which is what sets it apart from the machine."""
from common import (
    NYLON, air, bed, bp, crack, cut, decay, hp, lp, noise, pad, pitch, played, surge, thump, tone, vibes,
    zap,
)
from foley import Foley


# do re mi fa so la ti, in semitones.
MAJOR = (0, 2, 4, 5, 7, 9, 11)


class Spring(Foley):
    # How much low end the big hits carry, in dB.
    weight = 0
    # Big things.
    bang = 'd251759@0.05'
    # The home note of Flow. A chain starts an octave under it.
    first = 62
    # Where the endless part of a chain is loudest.
    middle = 61

    def note(self, t, midi, gain=0, ring=0.8):
        return played(NYLON, t, midi, gain, ring)

    def push_on(self, gain):
        """What makes a note feel like a move: air going past, and a little weight."""
        return cut('d425704@0.1', 0, 0.35, gain, 400, hp(900)) + [thump(0, 150, 72, 0.11, gain=gain - 1 + self.weight)]

    def link(self, i):
        """One of the first seven. Each has more behind it than the last."""
        midi = self.first - 12 + MAJOR[i]
        return self.note(0, midi, 0, 0.7) + self.note(0, midi + 12, -20 + 1.8 * i, 0.5) + self.push_on(-20 + 1.7 * i)

    def endless(self, i):
        """A note that always sounds higher than the one before, though the seven only go round. It's
        in every octave at once, loudest in the middle, so the top fades out as a new bottom fades in."""
        out = self.push_on(-9)
        rise = (MAJOR + (12,))[i + 1] - MAJOR[i]
        for octave in range(-2, 4):
            midi = self.first + 12 * (octave - 1) + MAJOR[i]
            quiet = -4.34 * ((midi - self.middle) / 12) ** 2
            if quiet < -20:
                continue
            out += self.note(0, midi, quiet, 0.75)
            # Under it, the same note already sliding up into the next one.
            out.append(tone(0, 0.7, [[0, pitch(midi), 'hold'], [0.08, pitch(midi), 'exp'], [0.7, pitch(midi + rise)]], 'triangle', env=[[0, 0, 'cos'], [0.2, 1, 'cos'], [0.7, 0]],
                            gain=quiet - 13, filt=lp(2600)))
        return out

    def core(self, t, length, gain=0, attack=0.012):
        """Power held in the hands: low, warm and beating."""
        shape = [[0, 0, 'cos'], [attack, 1], [length * 0.35, 0.75, 'cos'], [length, 0]]
        opens = [[0, 320, 'exp'], [length * 0.18, 1900, 'exp'], [length, 260]]
        return [tone(t, length, round(pitch(self.first + step) * bend, 2), 'saw', env=shape, gain=gain + g, filt={'type': 'lowpass', 'cutoff': opens, 'q': 0.9}, tremolo={'rate_hz': 9, 'depth': 0.3})
                for step, bend, g in ((-24, 1, 0), (-24, 1.006, -4), (-17, 1, -3), (-12, 1, -4), (-12, 1.005, -8))]

    def energy(self, t, length, low, high, gain=0, top=0.8):
        """Wind being pulled in, with a low growl in it."""
        up = high >= low
        a, b = (500, 4200) if up else (3600, 380)
        shape = [[0, 0.06, 'db'], [round(top * length, 4), 1, 'cos'], [length, 0]] if up else [[0, 0], [0.015, 1, 'cos'], [length, 0]]
        return air(t, length, [[0, a], [top, b], [1, b]], 1.3, gain, env=shape) + surge(t, length, low, high, gain - 5, top, 18, 4)

    def charging(self):
        """Air pulled in around them, and the power itself, rough and unsteady."""
        return (self.hum(3, 146.8, -3, 12) + [tone(0, 3, 73.4, gain=-8, tremolo={'rate_hz': 7, 'depth': 0.4})] + bed(self.rush, 3, -1, 500, bp(1300, 0.8))
                + [noise(0, 3, 'pink', filt={'type': 'bandpass', 'cutoff': [[0, 1100], [1.5, 2100], [3, 1100]], 'q': 2}, gain=-1)] + self.crackle(-7))

    def jumping(self):
        s, w = {}, self.weight
        s['charge'], s['stage_one'], s['stage_two'] = self.winding()
        # The ground is kicked away, and whatever threw them roars up after them.
        s['super_jump'] = ([crack(0, gain=0), thump(0, 210, 40, 0.42, gain=3 + w, drive=0.6), noise(0, 0.2, 'brown', env=decay(0.2), filt=lp(1800), gain=0, drive=0.7)]
                           + cut(self.bang, 0, 0.7, 0, 0, hold=0.2, drive=0.4) + cut('k/impactPunch_heavy_002', 0, 0.35, -1, -200, drive=0.5) + zap(0, -4)
                           + self.energy(0.02, 1.0, 110, 1000, -1, 0.35) + air(0.02, 1.0, [[0, 500], [0.35, 4800], [1, 1800]], 0.7, 0, 'white', attack=0.12)
                           + cut(self.gust, 0.03, 0.9, -5, 100) + cut(self.grit, 0.12, 0.5, -14, -400, lp(4000)) + self.spark(0.05, -7, 0) + self.away(0.15, 2.1, -4)
                           + cut('d253953@0.78', 0, 1.3, -7, 200))
        # Squeezed down and locked in, still humming.
        s['jump_banked'] = self.energy(0, 0.22, 130, 420, -3, 0.9) + pad(0.2, 0.8, [self.root - 24, self.root - 12, self.root - 5], -5, 0.03) + cut('k/rpg_metalLatch@0.035', 0.2, 0.2, -3, -300) + [thump(0.2, 130, 60, 0.18, gain=-4 + w)] + self.spark(0.2, -10, 4)
        s['jump_held'] = [tone(0, 3, hz, 'saw', gain=g, filt=lp(620), tremolo={'rate_hz': 3, 'depth': 0.55}) for hz, g in ((73.333, 0), (110, -3), (146.667, -4), (147.333, -10))] + bed(self.rush, 3, -8, 0, bp(900, 0.8))
        s['jump_faded'] = self.energy(0, 1.0, 240, 45, -3) + air(0, 1.1, [[0, 1900], [1, 260]], 0.9, -3, attack=0.08) + pad(0, 0.9, [self.root - 24, self.root - 17], -8, 0.02)
        return s

    def chain(self):
        s, r = {}, self.first
        for i in range(7):
            s[f'flow_{i + 1}'], s[f'flow_{i + 8}'] = self.link(i), self.endless(i)
        # The bar tops out: it fills, and lands on the top note.
        s['flow_full'] = (self.note(0, r + 7, -4, 0.4) + self.note(0.1, r + 12, 0, 0.9) + self.core(0.1, 0.8, -7) + air(0, 0.35, [[0, 600], [0.4, 3200], [1, 1400]], 0.9, -8)
                          + [thump(0.1, 150, 62, 0.16, gain=-4 + self.weight)])
        return s

    def piece(self):
        """A puzzle piece, found. Notes that are really struck make a better jingle than a synth."""
        r = self.root
        return (cut('o/cc0_rpg_sfx_item_wood_01', 0, 0.25, -6) + vibes(0.02, r, -3, 0.4) + vibes(0.11, r + 4, -2, 0.4) + vibes(0.2, r + 7, -1, 0.45)
                + vibes(0.34, r + 4, -3, 0.35) + vibes(0.43, r + 12, 0, 1.3) + pad(0.43, 0.9, [r - 12, r - 5, r + 4], -10, 0.03) + self.bamboo(0.43, r, -9, 0.4))

    def make(self):
        return {**self.jumping(), **self.chain(), 'piece': self.piece()}
