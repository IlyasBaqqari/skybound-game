"""Renders the sound effects and what each place sounds like, and packs each into one MP3 and a list
of where its sounds are.

    uv run --no-project --python 3.12 --with numpy python tools/sounds/build.py SKILL WORK [effects or place ...]

SKILL is the folder of the sound-effects skill, which does the synthesis. WORK is where the
masters and their audition pages go. Keep it out of the repository."""
import shutil
import subprocess
import sys
from pathlib import Path

here = Path(__file__).resolve().parent
skill, work, *chosen = sys.argv[1:]
skill, work = Path(skill), Path(work)
sys.path[:0] = [str(here), str(skill / 'scripts')]
import effects  # noqa: E402
from ambience import FILES  # noqa: E402
from balance import balance  # noqa: E402
from common import CHAINS, LOOPS, SOUNDS  # noqa: E402
from pack import pack, read, wrapped  # noqa: E402
from sfxkit import save, sound  # noqa: E402

EFFECTS = 'effects'
# What the small differences between takes of a sound are drawn from. A new number changes them all.
SEED = 1292191392
LEVEL = {'mode': 'match', 'ceiling_dbtp': -1, 'limit_db': 8, 'target_lufs': -12}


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


def takes(render, rows):
    for key, (variants, loop) in rows.items():
        found = [read(next(render.rglob(f'{key}_{i + 1:02}.wav'))) for i in range(variants)]
        yield key, ([wrapped(data) for data in found] if loop else found, loop)


for name in chosen or [EFFECTS, *FILES]:
    work.mkdir(parents=True, exist_ok=True)
    placed = name in FILES
    (path, rows), render = (place if placed else project)(name), work / f'{name}_render'
    if render.exists():
        shutil.rmtree(render)
    subprocess.run([sys.executable, skill / 'scripts' / 'sfx.py', 'render', path, '--output', render], check=True)
    pack(name, 'ambience' if placed else 'sounds', work, dict(takes(render, rows)), 2 if placed else 1)
