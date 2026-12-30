"""Packs sounds into one MP3 and a list of where each one is, for `src/effects/sound.js` to play."""
import json
import subprocess
import wave
from pathlib import Path

import numpy as np

ASSETS = Path(__file__).resolve().parents[2] / 'assets'
RATE = 48000
# Silence around each sound. An MP3 smears a little, and browsers trim its start differently.
GAP = int(0.05 * RATE)
# A loop carries on into its neighbours for this long, so its ends join up after encoding.
WRAP = 0.1
# The game finds this click to see where the browser made the file start.
MARK = int(0.1 * RATE)


def read(path):
    with wave.open(str(path)) as f:
        width, raw = f.getsampwidth(), f.readframes(f.getnframes())
        channels = f.getnchannels()
    if width == 3:
        parts = np.frombuffer(raw, np.uint8).reshape(-1, 3).astype(np.int32)
        data = (((parts[:, 0] | parts[:, 1] << 8 | parts[:, 2] << 16) << 8) >> 8) / 2 ** 23
    else:
        data = np.frombuffer(raw, np.int16) / 2 ** 15
    return data.reshape(-1, channels)


def wrapped(data, rate=RATE):
    """A loop with its end before its start, and its start after its end."""
    size = int(WRAP * rate)
    return np.concatenate([data[-size:], data, data[:size]])


def pack(name, folder, work, sounds, channels, quality='96k'):
    """`sounds` has each one's takes, and how long it lasts if it's a loop. Loops come wrapped."""
    click = np.zeros((MARK + GAP, channels))
    click[MARK:MARK + 24] = 0.7
    # The player looks for this click, to see how much silence a browser adds to the front.
    places = {'marker': [[round(MARK / RATE, 5), round(24 / RATE, 5)]]}
    parts, at = [click], len(click)
    for key, (takes, loop) in sounds.items():
        places[key] = []
        for data in takes:
            if loop:
                places[key].append([round(at / RATE + WRAP, 5), loop])
            else:
                places[key].append([round(at / RATE, 5), round(len(data) / RATE, 5)])
            parts += [data, np.zeros((GAP, channels))]
            at += len(data) + GAP
    whole = np.concatenate(parts)
    master = work / f'{name}.wav'
    with wave.open(str(master), 'wb') as f:
        f.setnchannels(channels)
        f.setsampwidth(2)
        f.setframerate(RATE)
        f.writeframes((np.clip(whole, -1, 1) * 32767).round().astype(np.int16).tobytes())
    out = ASSETS / folder
    out.mkdir(exist_ok=True)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', master, '-c:a', 'libmp3lame', '-b:a', quality,
                    '-map_metadata', '-1', out / f'{name}.mp3'], check=True)
    rows = ',\n'.join(f'  "{k}": {json.dumps(v)}' for k, v in places.items())
    (out / f'{name}.json').write_text('{\n' + rows + '\n}\n')
    print(f'{name}: {at / RATE:.1f} s, {(out / f"{name}.mp3").stat().st_size // 1024} KB')
