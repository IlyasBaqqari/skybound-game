---
model: "GPT-6.3 Astra"
effort: "Light"
metadata_source: "User-supplied model and effort labels"
created_at: "2026-12-16T23:24:54Z"
updated_at: "2026-12-16T23:26:44Z"
id: 2
status: draft
---

# Reduce Skybound’s battery use while preserving its atmosphere

## Summary

Start with the work the game does while nobody is playing. The frame loop currently draws the scene behind a paused menu. Then measure active play and offer optional graphics controls. Keep the same fog, horizon and parkour timing across every preset.

## Scope and constraints

At `412e74f`, the renderer caps pixel ratio at 1.6, shadow maps are 2048² with automatic updates disabled, and physics advances in 1/120-second steps. Preserve these as the reference configuration. Keep fog density and altitude curves, water mist, lighting colours, cloud cover, draw distance, landmark visibility and puzzle cues independent of quality settings.

## Proposed work

- [ ] **Measure first.** Use the same build as [the cleanup baseline](../1-repository-cleanup/PLAN.md). Record frame intervals, CPU time, rendered frames, draw calls and pixel dimensions for a paused menu, a town sprint, a flight over Solara and a volcano climb. Include a 60 Hz device and a high-refresh phone where available.
- [ ] **Stop idle work.** Draw once when a static menu opens. Redraw on resize, orientation change, settings changes and resume. Keep animated previews, wipes, celebrations and tours running when visible. Suspend the game loop when hidden, clear held input and reset the frame clock on return. Preserve an existing pause and prevent duplicate animation loops.
- [ ] **Reduce active work.** Reuse camera collision vectors while keeping the same 22 samples. Skip rotation for collected items and write HUD text only when displayed values change. Profile each change separately. Consider a spatial index only if pickup checks materially affect frame time.
- [ ] **Separate drawing from simulation.** Keep fixed physics steps and input processing independent of render caps. Audit camera smoothing, charge effects and cutscene timers for elapsed-time handling. Test uneven refresh rates and long frames before enabling frame limiting.
- [ ] **Offer presets in Pause.** Save the choice separately from progression. Apply it without rebuilding the world. Keep menus and touch hitboxes at full CSS resolution. Retain the existing configuration as a fallback.

### Proposed settings for testing

| Preset | Render target | Pixel ratio | Shadow map |
| --- | --- | --- | --- |
| Battery Saver | 30 fps | 75% of current capped ratio | 1024² |
| Balanced | 60 fps | Current capped ratio | 2048² |
| High | Display refresh | Current capped ratio | 2048² |

Trial Balanced on mobile and High on desktop. Keep current defaults until the measurements support a change. A 75% linear scale draws about 44% fewer scene pixels. Battery savings require separate measurement. Leave particles unchanged initially, especially movement feedback and hazard warnings.

## Risks and open questions

A lower render rate can make aiming feel sluggish even with identical physics. Compare precision jumps, dash previews and glider deployment at each cap. If a lower shadow resolution causes distracting shimmer, restore the original shadow map and retest resolution scaling alone. Avoid changing terrain or fog to hide rendering costs.

## Acceptance checks

- [ ] Count scene draws after menus settle. Static pause and hidden tabs should produce zero ongoing game draws. Check repeated backgrounding, rotation, returning from a call and resuming mid-charge for stuck controls or time jumps.
- [ ] Replay identical timestamped inputs at 30, 60 and native refresh. Compare trajectories, gates, charge timings, fall damage and recorded level times within one physics step. Check the campaign, chains and refinements suites.
- [ ] Compare identical camera views at sea level, near the cloud line and at the summit. Verify matching fog and water shader values, distant silhouettes and beacon visibility. Confirm the standalone build restores saved settings.
- [ ] Compare three paired 15-minute runs per setting on the same phone at fixed brightness, starting temperature and route. Alternate test order. Record median energy use, frame-time spikes and thermal throttling. Report inconclusive results if differences fall within run-to-run variation.

## Decisions

| UTC | Decided by | Decision | Reason and trade-offs |
| --- | --- | --- | --- |
| 2026-12-16T23:24:54Z | Project owner | Preserve fog across graphics settings | Atmosphere and exploration depend on consistent visibility. |

## Reviews

| UTC | Reviewer | Finding | Response or follow-up |
| --- | --- | --- | --- |

## Progress and handoff

Static inspection only. No battery measurements or gameplay changes yet. Start with paused draw counts and a repeatable route. If physical devices are unavailable, report browser measurements separately and leave energy savings unverified.
