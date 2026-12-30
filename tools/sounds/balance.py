"""Makes a layer's gain mean how loud it is heard. A recording, a tone and filtered noise at the
same setting are nowhere near as loud as each other, so each is measured and evened out first.
0 is the main part of a sound, and -10 is well behind it."""
import copy
import json

import numpy as np
from sfxlib import loudness, synth
from sfxlib.samples import Library, default_library

RATE = 48000
# How loud a layer at 0 is, in dB below full. The build sets the finished sound's level.
LEVEL = -22
library = Library([default_library()], 'ffmpeg')
measured = {}


def heard(layer, loop):
    """The loudness of a layer's loudest tenth of a second, or all of it if it's shorter."""
    key = json.dumps([layer, loop], sort_keys=True)
    if key not in measured:
        signal = synth.layer_signal(layer, 1, 0, loop=loop, samples=library).reshape(-1)
        pad = np.zeros(RATE // 5)
        power = loudness.k_filter(np.concatenate([pad, signal, pad])[:, None]).reshape(-1) ** 2
        size = min(RATE // 10, max(48, len(signal)))
        total = np.concatenate([[0], np.cumsum(power)])
        measured[key] = 10 * np.log10(max((total[size:] - total[:-size]).max() / size, 1e-12))
    return measured[key]


def balance(layers, seconds=None):
    out = []
    for layer in layers:
        layer = copy.deepcopy(layer)
        gain, source = layer.pop('gain_db', 0), layer['source']
        loop = seconds is not None and layer.get('start', 0) == 0 and layer['length'] == seconds
        if source['type'] == 'sample' and isinstance(source['file'], list):
            for one in source['file']:
                alone = {**layer, 'source': {**source, **{k: v for k, v in one.items() if k != 'gain_db'}}}
                one['gain_db'] = round(one.get('gain_db', 0) + LEVEL - heard(alone, loop), 1)
        else:
            gain += LEVEL - heard(layer, loop)
        layer['gain_db'] = round(gain, 1)
        out.append(layer)
    return out
