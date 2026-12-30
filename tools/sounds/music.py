"""Gets the music ready for the game: every track equally loud, and joined up where it loops.

    uv run --no-project --python 3.12 --with numpy python tools/sounds/music.py WORK track=file.wav ...

Each track is a name in `src/worlds/music.json`. Its file should be exactly one loop long. WORK is
where the masters go. Keep it, and the files, out of the repository."""
import re
import subprocess
import sys
from pathlib import Path

import numpy as np

from pack import RATE, pack, wrapped

# How loud every track is made, in LUFS. The game turns them all down together from here.
LOUDNESS = -22
# A loop whose ends are further apart than this would click, so its last moment fades out.
JUMP, FADE = 0.02, 0.006


def ffmpeg(*options, data=None):
    return subprocess.run(['ffmpeg', '-hide_banner', '-nostats', *options], input=data, capture_output=True, check=True)


def track(path):
    rate = int(re.search(r'(\d+) Hz', ffmpeg('-i', path, '-t', '0', '-f', 'null', '-').stderr.decode())[1])
    raw = ('-f', 'f32le', '-ac', '2')
    data = np.frombuffer(ffmpeg('-i', path, *raw, '-').stdout, np.float32).reshape(-1, 2).copy()
    seconds = len(data) / rate
    heard = ffmpeg('-i', path, '-af', 'ebur128', '-f', 'null', '-').stderr.decode()
    data *= 10 ** ((LOUDNESS - float(re.findall(r'I:\s+(-[\d.]+) LUFS', heard)[-1])) / 20)
    if np.abs(data[0] - data[-1]).max() > JUMP:
        size = int(FADE * rate)
        data[-size:] *= (0.5 + 0.5 * np.cos(np.linspace(0, np.pi, size)))[:, None]
    # Wrapped first, so changing the rate leaves no mark at the ends.
    data = wrapped(data, rate).astype(np.float32).tobytes()
    data = ffmpeg(*raw, '-ar', str(rate), '-i', '-', *raw, '-ar', str(RATE), '-', data=data).stdout
    return np.frombuffer(data, np.float32).reshape(-1, 2), round(seconds, 5)


work = Path(sys.argv[1])
work.mkdir(parents=True, exist_ok=True)
for name, path in (word.split('=', 1) for word in sys.argv[2:]):
    data, seconds = track(path)
    pack(name, 'music', work, {'track': ([data], seconds)}, 2, '192k')
