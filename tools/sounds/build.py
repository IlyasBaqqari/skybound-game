"""Renders the sound effects and what each place sounds like, and packs each into one MP3 and a list
of where its sounds are.

    uv run --no-project --python 3.12 --with numpy python tools/sounds/build.py SKILL WORK [effects or place ...]

SKILL is the folder of the sound-effects skill, which does the synthesis. WORK is where the
masters and their audition pages go. Keep it out of the repository."""
import json
import shutil
import subprocess
import sys
import wave
from pathlib import Path

import numpy as np

here = Path(__file__).resolve().parent
skill, work, *chosen = sys.argv[1:]
skill, work = Path(skill), Path(work)
sys.path[:0] = [str(here), str(skill / 'scripts')]
import effects  # noqa: E402
from ambience import FILES  # noqa: E402
from balance import balance  # noqa: E402
from common import CHAINS, LOOPS, SOUNDS  # noqa: E402
from sfxkit import save, sound  # noqa: E402

EFFECTS = 'effects'
# What the small differences between takes of a sound are drawn from. A new number changes them all.
SEED = 1292191392
RATE = 48000
LEVEL = {'mode': 'match', 'ceiling_dbtp': -1, 'limit_db': 8, 'target_lufs': -12}
# Silence around each sound. An MP3 smears a little, and browsers trim its start differently.
GAP = int(0.05 * RATE)
# A loop carries on into its neighbours for this long, so its ends join up after encoding.
WRAP = int(0.1 * RATE)
# The game finds this click to see where the browser made the file start.
MARK = int(0.1 * RATE)


def project(name):
    made = effects.make()
    if set(made) != set(SOUNDS):
        sys.exit(f'{name}: missing {set(SOUNDS) - set(made)}, extra {set(made) - set(SOUNDS)}')
    sounds = []
    for key, (kind, level, variants, note) in SOUNDS.items():
        extra = {'trim_db': level, 'variants': variants}
        if kind == 'ui':
            # A click is over before the style could do anything but blunt it.
            extra['style'] = False
        if key in LOOPS:
            extra.update(use='loop', loop={'seconds': LOOPS[key]})
        elif variants > 1:
            extra['vary'] = {'pitch_cents': 45, 'time_pct': 5, 'cutoff_cents': 160, 'gain_db': 1.5}
        sounds.append(sound(key, kind, note, balance(made[key], LOOPS.get(key)), chain=CHAINS.get(key), **extra))
    path = work / f'{name}.json'
    save(path, name, sounds, seed=SEED, level=LEVEL)
    return path, {key: (row[2], LOOPS.get(key)) for key, row in SOUNDS.items()}


def place(name):
    # The kit turns nothing down past -24, so all of it starts this much quieter instead.
    quiet = 12
    sounds, rows = [], {}
    for key, (kind, level, seconds, layers) in FILES[name].items():
        extra = {'use': 'loop', 'loop': {'seconds': seconds}} if seconds else {}
        sounds.append(sound(key, kind, name, balance(layers, seconds), trim_db=level + quiet, channels=2, **extra))
        rows[key] = (1, seconds)
    path = work / f'{name}.json'
    save(path, name, sounds, level={**LEVEL, 'target_lufs': LEVEL['target_lufs'] - quiet})
    return path, rows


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


def pack(name, render, rows, folder, channels):
    click = np.zeros((MARK + GAP, channels))
    click[MARK:MARK + 24] = 0.7
    # The player looks for this click, to see how much silence a browser adds to the front.
    places = {'marker': [[round(MARK / RATE, 5), round(24 / RATE, 5)]]}
    parts, at = [click], len(click)
    for key, (variants, loop) in rows.items():
        places[key] = []
        for i in range(variants):
            data = read(next(render.rglob(f'{key}_{i + 1:02}.wav')))
            if loop:
                data = np.concatenate([data[-WRAP:], data, data[:WRAP]])
                places[key].append([round((at + WRAP) / RATE, 5), loop])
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
    out = here.parents[1] / 'assets' / folder
    out.mkdir(exist_ok=True)
    subprocess.run(['ffmpeg', '-y', '-v', 'error', '-i', master, '-c:a', 'libmp3lame', '-b:a', '96k',
                    '-map_metadata', '-1', out / f'{name}.mp3'], check=True)
    rows = ',\n'.join(f'  "{k}": {json.dumps(v)}' for k, v in places.items())
    (out / f'{name}.json').write_text('{\n' + rows + '\n}\n')
    print(f'{name}: {at / RATE:.1f} s, {(out / f"{name}.mp3").stat().st_size // 1024} KB')


for name in chosen or [EFFECTS, *FILES]:
    work.mkdir(parents=True, exist_ok=True)
    placed = name in FILES
    (path, rows), render = (place if placed else project)(name), work / f'{name}_render'
    if render.exists():
        shutil.rmtree(render)
    subprocess.run([sys.executable, skill / 'scripts' / 'sfx.py', 'render', path, '--output', render], check=True)
    pack(name, render, rows, 'ambience' if placed else 'sounds', 2 if placed else 1)
