# Skybound snapshot history

This repository was rebuilt from the 31 source archives in `../Original Archive/`. Each archive became one commit, authored by GPT-6.3 Astra, the model that wrote the game. Each commit's author and commit dates are the archive's own modification time, which matches the newest file inside it. Each commit is tagged `snapshot/NN-Name` after its archive, and its message describes the features that snapshot added or changed.

- **Oldest:** `Skybound-source.zip`, 15 Dec 2026 00:35 UTC. Its earliest file, `vite.config.js`, dates from 14 Dec 2026 23:45 UTC.
- **Newest:** `Skybound-Rewards-source.zip`, 16 Dec 2026 21:29 UTC. It is identical to `Original Archive/parkour/` and `Skybound-local/draft/`, and its `dist/index.html` is the same file as `Original Archive/Skybound.html`.

| # | Summary | Archive | Date | Files | Change from previous |
| --- | --- | --- | --- | --- | --- |
| 1 | Initial game: open-world parkour playground and three timed routes | `Skybound-source.zip` | 2026-12-15 00:35:33 UTC | 12 | 12 files changed, 6812 insertions(+) |
| 2 | Add High Peak trail, minimap and multi-flight courses | `Skybound-Trails-source.zip` | 2026-12-15 01:08:20 UTC | 13 | 9 files changed, 586 insertions(+), 200 deletions(-) |
| 3 | Add the valley, roads and location ring collections | `Skybound-Valley-source.zip` | 2026-12-15 01:39:00 UTC | 18 | 11 files changed, 891 insertions(+), 155 deletions(-) |
| 4 | Add rivers, sprint speedways and the world boundary | `Skybound-Rivers-source.zip` | 2026-12-15 02:03:34 UTC | 21 | 10 files changed, 558 insertions(+), 131 deletions(-) |
| 5 | Rework movement flow with auto-acceleration and jump chains | `Skybound-Flow-source.zip` | 2026-12-15 02:17:20 UTC | 21 | 9 files changed, 206 insertions(+), 126 deletions(-) |
| 6 | Add the Flow meter with Super Jump and Super Dash | `Skybound-Super-source.zip` | 2026-12-15 02:44:11 UTC | 26 | 13 files changed, 559 insertions(+), 82 deletions(-) |
| 7 | Restore Shift sprint and strengthen the super powers | `Skybound-Momentum-source.zip` | 2026-12-15 09:49:28 UTC | 27 | 10 files changed, 287 insertions(+), 129 deletions(-) |
| 8 | Add air trials and midair power release | `Skybound-Air-Trials-source.zip` | 2026-12-15 10:32:37 UTC | 29 | 11 files changed, 473 insertions(+), 102 deletions(-) |
| 9 | Improve Super Dash hover and add reversible playground runs | `Skybound-Hover-source.zip` | 2026-12-15 11:00:18 UTC | 31 | 9 files changed, 344 insertions(+), 115 deletions(-) |
| 10 | Rework gate detection | `Skybound-Gates-source.zip` | 2026-12-15 11:09:51 UTC | 32 | 11 files changed, 170 insertions(+), 104 deletions(-) |
| 11 | Add the Super Dash ghost and chain progress bars | `Skybound-Ghost-source.zip` | 2026-12-15 11:30:43 UTC | 32 | 7 files changed, 199 insertions(+), 95 deletions(-) |
| 12 | Add a dotted Super Dash trail | `Skybound-Dotted-Guide-source.zip` | 2026-12-15 11:33:57 UTC | 32 | 3 files changed, 25 insertions(+), 7 deletions(-) |
| 13 | Add the wardrobe and outfit unlocks | `Skybound-Outfits-source.zip` | 2026-12-15 11:49:20 UTC | 36 | 11 files changed, 554 insertions(+), 74 deletions(-) |
| 14 | Add collectible wingsuit and glider designs | `Skybound-Flight-Gear-source.zip` | 2026-12-15 13:22:54 UTC | 38 | 9 files changed, 520 insertions(+), 77 deletions(-) |
| 15 | Add Reset progress | `Skybound-Reset-source.zip` | 2026-12-15 13:38:27 UTC | 39 | 8 files changed, 202 insertions(+), 31 deletions(-) |
| 16 | Add Saffron Rift and the world portal | `Skybound-Saffron-Rift-source.zip` | 2026-12-15 14:16:13 UTC | 45 | 17 files changed, 1830 insertions(+), 147 deletions(-) |
| 17 | Add a three-power stack and separate wingsuit and glider keys | `Skybound-Air-Stack-source.zip` | 2026-12-15 17:50:39 UTC | 46 | 19 files changed, 806 insertions(+), 345 deletions(-) |
| 18 | Separate jump taps from power holds | `Skybound-Hold-source.zip` | 2026-12-15 18:01:16 UTC | 46 | 10 files changed, 205 insertions(+), 134 deletions(-) |
| 19 | Add Solara Isles | `Skybound-Solara-Isles-source.zip` | 2026-12-15 18:55:06 UTC | 50 | 23 files changed, 1646 insertions(+), 256 deletions(-) |
| 20 | Add the tide puzzle and Wave Run | `Skybound-Wave-Run-source.zip` | 2026-12-15 21:36:39 UTC | 53 | 23 files changed, 1047 insertions(+), 295 deletions(-) |
| 21 | Add per-world puzzles, power unlocks and the level campaign | `Skybound-Progression-source.zip` | 2026-12-16 01:36:30 UTC | 58 | 26 files changed, 1484 insertions(+), 316 deletions(-) |
| 22 | Add power pickups inside timed courses | `Skybound-Course-Pickups-source.zip` | 2026-12-16 01:57:07 UTC | 59 | 11 files changed, 168 insertions(+), 37 deletions(-) |
| 23 | Add puzzle clues, landmark beacons and reward reveals | `Skybound-Discovery-source.zip` | 2026-12-16 02:36:04 UTC | 62 | 22 files changed, 720 insertions(+), 197 deletions(-) |
| 24 | Expand Super Run with slopes, ramps and wall kicks | `Skybound-Super-Run-source.zip` | 2026-12-16 13:20:15 UTC | 63 | 9 files changed, 472 insertions(+), 115 deletions(-) |
| 25 | Rebuild the campaign around technique sets and Master Trials | `Skybound-Mastery-source.zip` | 2026-12-16 15:17:44 UTC | 73 | 33 files changed, 1521 insertions(+), 439 deletions(-) |
| 26 | Add Breeze Basin and Blue Plunge, a mobile HUD layout and Auto-run | `Skybound-Flight-School-source.zip` | 2026-12-16 16:31:16 UTC | 76 | 26 files changed, 908 insertions(+), 303 deletions(-) |
| 27 | Add chequered finish decks and the Cloudfall Canyon descent | `Skybound-Cloudfall-source.zip` | 2026-12-16 16:49:00 UTC | 78 | 10 files changed, 372 insertions(+), 93 deletions(-) |
| 28 | Add first-run onboarding and world tours | `Skybound-Onboarding-source.zip` | 2026-12-16 17:19:29 UTC | 82 | 57 files changed, 669 insertions(+), 86 deletions(-) |
| 29 | Turn green lightning into Flow Charges that hint at puzzle pieces | `Skybound-Puzzle-Hints-source.zip` | 2026-12-16 17:30:07 UTC | 82 | 8 files changed, 52 insertions(+), 41 deletions(-) |
| 30 | Let W toggle sprint while Auto-run is on | `Skybound-Auto-Run-source.zip` | 2026-12-16 17:35:33 UTC | 82 | 6 files changed, 75 insertions(+), 32 deletions(-) |
| 31 | Add the collectible rewards dialog and rebalance power slots | `Skybound-Rewards-source.zip` | 2026-12-16 21:29:31 UTC | 87 | 25 files changed, 554 insertions(+), 127 deletions(-) |

## Not in the history

- `parkour/audit.mjs` (15 Dec 00:07 UTC) is a small debug script that never went into any archive.
- `scratch/`, `Skybound-mobile-checks/` and `parkour/node_modules/` are test logs, screenshots and installed packages, not source.
- `Skybound-source/` and `Skybound-local/` (outside `draft/`) are identical to the first snapshot.

All of these remain in `Original Archive/`.
