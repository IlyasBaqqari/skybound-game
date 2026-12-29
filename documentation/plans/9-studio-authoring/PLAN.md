---
id: 9
status: completed
updated: 2026-12-25
---

# Studio authoring

## Resume here

- **State:** Local authoring prototype implemented. Chromium authoring, Studio, geometry, game, campaign, chains, views and refinement checks passed.
- **Next:** Try a long editing session on the target GPU before increasing stamp or scene limits.
- **Blockers:** None.
- **Unverified:** Physical speaker output, sustained GPU costs and exact collision in complex caves. Replay passed against d2530cd; the published branch has different Vite and test fixtures.
- **Last checked commit:** 95e3321

## Goal and limits

Support local scene authoring and reuse without rewriting the campaign or loading every world into GPU memory.

## Steps

- [x] Implement terrain, liquid and route tools.
- [x] Add scene templates, POIs, grouped platforms and native kit.
- [x] Test music preview, saves, performance and normal game behaviour.

## Decisions

| Date | Decision and reason |
| --- | --- |
| 2026-12-25 | Keep the fast height field and only mesh the local areas touched by volumetric brushes. |
