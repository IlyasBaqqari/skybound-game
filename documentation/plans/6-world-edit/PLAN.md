---
id: 6
status: completed
updated: 2026-12-25
---

# Skybound Studio prototype

## Resume here

- **State:** Local proof of concept complete. See the README for controls and limits.
- **Next:** Playtest a custom route and decide which original landmarks should become editable.
- **Blockers:** None.
- **Unverified:** Manual usability outside Chromium, large drafts and arbitrary audio codecs.
- **Last checked commit:** 65b05aa plus the Studio change set.

## Goal and limits

Build local authoring tools on top of existing worlds. Keep runtime saves, campaign IDs and shipped assets intact. No publishing or per-object sound system.

## Steps

- [x] Create reusable objects, editing tools and per-level storage. Studio browser check covered 27 palette entries, edits, undo/redo and JSON round-trip.
- [x] Exercise a terrain stamp, raised deck spawn, route measurement, token and WAV playback in Chromium. Verified a different level had no assigned track.
- [x] Passed check, game, views and refinements suites. Checked production HTML for Studio markers and inspected desktop and touch captures.

## Decisions

| Date | Decision and reason |
| --- | --- |
| 2026-12-25 | Keep generated scenery read-only. Its mesh batching discards object boundaries. |
