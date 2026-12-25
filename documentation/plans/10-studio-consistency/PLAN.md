---
id: 10
status: completed
updated: 2026-12-25
---

# Studio consistency

## Resume here

- **State:** Liquids, areas, maps, platforms, asset grouping and layout rebuilt. Results are in the commit message.
- **Next:** Owner to try a long editing session on a real GPU.
- **Blockers:** None.
- **Unverified:** Frame rate on the owner's GPU. Browser checks used software rendering.
- **Last checked commit:** the commit that added this plan.

## Goal and limits

Make the Studio follow the game's own rules for water, places, platforms and maps. Shipped geometry, save keys and collectible IDs must not change.

## Steps

- [x] Allow one liquid per point and make every visible surface swimmable.
- [x] Give original and new areas 3D zones that drive collectible colours and the map.
- [x] Build platforms and props with the game's own builders, with separate arrows.
- [x] Group assets by category, type and variant, and give each tool one place.
- [x] Upgrade drafts from the earlier editors and add regression cases.

## Decisions

| Date | Decision and reason |
| --- | --- |
| 2026-12-25 | Original areas keep their assigned collectibles until moved or resized, because rewards depend on that assignment. |
| 2026-12-25 | Rebuild a platform at its real size instead of stretching it, so boards and arrows keep their shape. |
