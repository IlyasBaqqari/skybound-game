---
id: 5
title: Opus 5.6 saves the world from Astra 6.3
status: in-progress
branch: opus/lighter-agent-workflow
base: fdac40f
updated: 2026-12-22
---

# Opus 5.6 saves the world from Astra 6.3

## Resume here

Read this section first after any context loss. Keep it current. Everything below it is the agreed plan.

- **State:** Part 3 has run. Everything passed except one item: the slowdown regression is detected, but by the wrong measurement. Part 4 is blocked on it.
- **Next:** with the owner's go-ahead, one more attempt at the scene measurement (see Step 5 results). Then a new baseline, the full check and `node tests/verify/controls.mjs`.
- **Working tree:** clean. Nothing is pushed.
- **Blockers:** the owner's go-ahead for that attempt, because two fixes have already failed. They also need to decide whether to raise the 20-minute limit.
- **For Step 6:** follow the `@deprecated` notes. Keep `--only` in the full check, since its rerun hints use it.
- **Always:** set `SKYBOUND_IN_PROCESS_GPU=1`. Until this branch is pushed, the full check needs `--phase`, because `tests/parity/scenes.mjs` differs from the pushed version.

| Part | Steps | Status | Commits |
| --- | --- | --- | --- |
| 1. Instructions and plans | 0, 1 | done | `f587d0b`, `8dfd8d3`, `333a30f` |
| 2. Checks and clutter | 2, 3, 4 | done | `2ba0dce`, `6669d99`, `d31216f` and a small follow-up fix |
| 3. Proof | 5 | one item open | `6cb76af`, `146c071` and the results commit |
| 4. Remove old runner code | 6 | not started | |

## Goal and limits

Agents spend their effort on the game, not on process, and never run away with the owner's time or usage. A full check before pushing game changes protects quality.

**What the owner cares about most.** Duration alone is fine (9 minutes is reasonable). The failures to prevent are returning to a fully used usage limit, or to tests still running after an hour. Cognitive complexity matters for the owner and for models.

**Do not touch:** Plan 1's files, game code in `src/`, gameplay test assertions, saves, the 31 snapshot tags.

**Permissions**

- Local commits on this branch only. No push, merge or pull request until the owner says so.
- Ask before deleting any of the ten unlisted test scripts.
- Ask about any Plan 4 contradiction that is not clear-cut.
- No subagents unless the owner asks.
- These working rules apply to this work too: two failed fixes then stop and report, rerun only the failed check, no polling, tests in the background when long.

## Part 1: Instructions and plans

### Step 0. Save current work

- [x] Commit the six edited files on their own, including the `.idea/` ignore. Review the diff first.

### Step 1. Simplify what agents read

Instructions:

- [x] AGENTS.md holds the essential rules and the only check table (see Step 2).
- [x] DEVELOPMENT.md holds how systems work, plus the few verification rules being kept.
- [x] README.md holds the game, setup and build instructions.
- [x] Remove duplicated guidance, effort levels, the handover shell script and links into Plan 1. Known links: README "Local verification" (VERIFICATION.md) and "Browser tests" (BASELINE.md), DEVELOPMENT "Verify a change" (VERIFICATION.md).
- [x] Rewrite any rule still needed from Plan 1 in the live docs. Do not edit Plan 1.

Plan system (guide and templates in `documentation/plans/`):

- [x] One file per plan. Status, next step, blockers, last checked commit and anything unverified go at the top.
- [x] Replace outdated text. Git keeps the history. Record why in one line.
- [x] Small tasks need no plan. A draft is not permission to build.
- [x] Finished plans are frozen. Move anything still needed into live docs before closing one. Read them only to investigate a past decision or problem.
- [x] Convert Plan 2 to this format without changing its decisions.

Plan 4 is the owner's vision and brain dump, not a normal plan:

- [x] Move it to documentation/brainstorming/VISION.md and update live links. Its progress log stays in Git history.
- [x] Fix a contradiction only when it is genuine and something later in the document corrects it. The later decision wins. Leave all other wording alone, including rough ideas, open questions and repetition.
- [x] If it is unclear, leave both versions and ask.
- [x] Show the owner every wording change, before and after.
- [x] State that each piece gets its own small plan when the owner chooses to build it.

Known contradiction: the 2026-12-22 save reset decision (old saves reset once) overrides "Keep existing saves usable", the migration tests and "Avoid automatic resets".

Working rules for AGENTS.md:

- [x] Stop and report after two failed fixes. Rerun only the failed check until it is fixed.
- [x] No repeated progress checks. Read the summary only, unless something fails.
- [x] No extra agents unless the owner asks.
- [x] Stop at milestones with work committed and the next step written down.
- [x] Push small batches with focused commits. Reports for game changes include the full-check result and commit hash.

**Stop. Give the owner the before and after wording for the vision document.**

## Part 2: Checks and clutter

### Step 2. Lighten the checks

| Change | What runs |
| --- | --- |
| Every game edit | Lint, format, build, first-run test |
| HUD | `npm run test:refinements` and desktop and touch screenshots |
| Courses | `npm run test:campaign`, plus `npm run test:chains` for power timing |
| Collectibles and progression | `npm run test:isles` |
| Worlds | `npm test` and `npm run test:views` |
| Movement | `npm test` and replay |
| Shared, unclear or unlisted code | `npm test` |
| Markdown | New `check:docs` script, skipping finished plans |
| Before pushing game changes | Full check against the last pushed version |

- [x] Put this table in AGENTS.md and make it the default. Update it as the items below land.
- [x] Add the `check:docs` npm script around `tests/verify/docs.mjs`.
- [x] Let the full check compare with the last pushed version.
- [x] Enforce a 20-minute limit on any test run, including `npm test`. On expiry stop every child process and report progress.
- [x] Make replay usable as a direct check: `npm run verify:full -- --only replay`.
- [x] Delete the unused workflow validator, workflow.mjs in tests/verify, and its references.
- [x] Add deprecation comments to code awaiting removal, in the format below.

Deprecation comment rules: state the scope explicitly. Name functions and modes, never line numbers. Confirm scope and removal steps against the code when writing each one. In partly deprecated files, also mark each affected block.

```js
/**
 * @deprecated Parts of this file are slated for removal.
 * Scope: ONLY <named parts>.   (or: THE WHOLE FILE.)
 * Keep: <what stays>.          (omit for whole files)
 * Why: <reason>.
 * When: after the full check catches all five deliberate regressions.
 * How: <exact removal steps>, then rerun the full check and the regressions.
 * Until then: don't extend these parts or use them for new work.
 */

// @deprecated part: <name>. See the note at the top of this file.
```

Do not mark `wardrobe.js`, `tide.js` or `outfits.js`. They are due to be split, not deleted.

### Step 3. Clear the clutter

- [x] Ignore `dist/` and stop tracking it with `git rm --cached`, keeping the local copy.
- [x] Remove "commit dist/index.html" from AGENTS.md and DEVELOPMENT.md. Tell README readers to build first.
- [x] Have the full and bundle checks build first and test that build.
- [x] Hide finished plans from default searches.
- [x] Review the ten unlisted scripts in `tests/worlds/`: air-scenes, dash-scenes, movement-scenes, overlaps, rings, rivers-scenes, roads, scan, valley-scenes, watercheck. Move useful ones to tests/tools/. List proposed deletions for the owner. Moved: movement-scenes, valley-scenes, rivers-scenes. Deleted with the owner's approval: air-scenes and scan (both broken), dash-scenes, overlaps, rings, roads, watercheck (they check little or nothing).

### Step 4. Prevent new bloat

- [x] Add to AGENTS.md: split code by responsibility, not line count, and avoid splits that make a change harder to trace.
- [x] Add to AGENTS.md: add process, tooling or docs only to replace something or fix a real problem.

**Stop for review.**

## Part 3: Proof

### Step 5. Prove it works

- [x] Run the full check.
- [ ] Run the five deliberate regressions in `tests/verify/controls.mjs`: delayed jump, changed image, lost reward, extra listener, slowdown. Record which ones the fast checks miss.
- [x] Confirm a deliberately stuck test is stopped, with no processes left behind.
- [x] Trace a HUD, a course and a jump edit from AGENTS.md. Each should reach the right code and check without Plan 1. Restore any missing guidance.
- [x] Compare reading size and check times with the figures below.
- [x] See whether the offline test can be faster without weakening it.

**Results, 2026-12-23**

- Full check at `146c071`: 45 of 45 passed and certified, in 738s plus 212s for the baseline. That is about 16 minutes, not 9. Run `1797985481339-2302e882`.
- The first attempt stopped because two measurements of the same old code drew 318 and 319 objects. `146c071` counts draws on a fixed clock instead of the real one. Six normal samples and the full check then agreed exactly.
- Regressions in the full check: jump, image, lost reward and listener are caught as intended. The slowdown fails on the Rift draw count (266 against 426) instead of on timing. Something still carries over from the slowed scene. Redrawing shadows on the counted frame did not fix it and was dropped.
- Untested idea: the follow camera starts from the previous scene's position and has not settled. The original warm-up covered 1s of game time and the fixed one covers 0.17s. Use ten 100ms steps, then relaunch and count.
- Fast checks: `npm test` catches the jump and `npm run test:isles` catches the lost reward. The red border passes `test:refinements`, so it relies on the screenshot step. The extra listener and the slowdown pass `npm test`, so only the full check catches them.
- Time limit: stopped a frozen page and a frozen test, with no browsers left.
- Tracing: HUD, course and jump edits all reach the right code and check without Plan 1.
- Measured: HUD 19s (was 166s), course about 1.5 min (was 247s), movement about 5.5 min (was 563s). Instructions for a jump fix are about 9 KB (was 12 KB).
- Offline test: half resolution saved 4s of 171s, so it was left alone.

**Stop for review. Continue only if all of this passes.**

## Part 4: Remove the old runner code

### Step 6. Delete what has been replaced

- [ ] In their own commit, delete the tiers, caching, and `quick` and `development` modes.
- [ ] Keep the baseline, full check, report, comparisons and regressions.
- [ ] Run the full check and regressions again.
- [ ] Search for `@deprecated` and list anything left.
- [ ] Mark this plan completed and freeze it.

## Done when

- The full check passes and catches all five regressions before and after Step 6.
- The three traced edits need less reading and checking time.
- Normal work never requires Plan 1.
- Only code the owner agreed to keep for now is still marked `@deprecated`.

## Accepted leftovers

- Some bugs may appear only in the full check. It still runs before game changes are pushed.
- Agents can miss written rules. A pre-push hook was considered and left out. Add one only if an agent actually skips the check.
- GitHub will have no playable file. Anyone can build one, or the owner can attach one to a release.

## Later, with related game work

- Move saving out of `src/ui/wardrobe.js` before equipment or save changes. It owns the `skybound-highland-outfits-v1` save.
- Split `src/progression/tide.js` (puzzle rules, artwork, 3D effects) and `src/cosmetics/outfits.js` (one file per outfit family) when work reaches them.
- Leave `src/main.js` as plain wiring.

## Findings to build on

Measured 2026-12-22 at `fdac40f`. Do not re-derive these.

**Why this is needed.** The code split helped. The process around it did not. 73 of 123 source and style files select all 45 checks. Untracked `.idea/` files turned a docs edit into a 45-check run. Plan 1's savings compared against its own run-everything workflow.

**Times.** "Before" is my single run of the suites the old AGENTS.md required, plus build and bundle tests. "Now" comes from Plan 1's own measurements, so ratios are approximate.

| Change | Before Plan 1 | Now | Target |
| --- | ---: | ---: | ---: |
| HUD | 57s | 166s | about 20s |
| Course | 131s | 247s | about 1.5 min |
| Physics | 315s | 563s | about 4.5 min |

Suites: `npm test` 271s, campaign 87s, isles 110s, refinements 13s, chains 13s, views 10s, lint, format, build and first-run together about 6s, offline 174s. The docs checker takes 0.1s.

**Reading.** Plan 1's own example of a jump fix needs 12,028 bytes of instructions before any code.

**Runner details that affect the work**

- `verify:full` rejects `--base` and needs a named baseline captured before editing. Only `quick` and `development` accept `--base`, through `tests/verify/reference.mjs`. Move that ability to the full check before deleting those modes.
- `selection.mjs` is not a clean whole-file deletion. `run.mjs` uses `planChecks` in full mode, and `controls.mjs` imports it and asserts on its result. It also exports the `extra` check list.
- `controls.mjs` needs an active named baseline in `test-artifacts/verify/active.json`.
- `execute.mjs` fails the build check unless a fresh build matches `dist/index.html`. The bundle tests also read that file.
- `execute.mjs` limits each check to 5 minutes and sends SIGTERM only. There is no total limit. The runner stops at the first failure.
- Replay and fabrics need a saved reference and fail with ENOENT without one.
- `docs.mjs` checks every Markdown file, so it must skip completed plans before runner files are deleted. Otherwise Plan 1's links break. It also flags backticked paths with file extensions, and npm scripts written as commands, that do not exist yet.
- Set `SKYBOUND_IN_PROCESS_GPU=1` for browser tests on this Mac, and keep it the same for baseline and comparison.
- Editing files during a run invalidates it.
- An `.ignore` file hides paths from ripgrep only. Plain grep still searches them.
- Plan ID 3 is taken by `documentation/plans/3-developer-tools` on the `antigravity/developer-tools` branch.

## Decisions

| Date | Decision |
| --- | --- |
| 2026-12-22 | Leave Plan 1 exactly as written. Cut live dependencies on it instead of condensing it. |
| 2026-12-22 | Stop tracking `dist/`. Builds are quick to generate locally. |
| 2026-12-22 | Plan 4 becomes a vision document in documentation/brainstorming. |
| 2026-12-22 | Delete the old runner code in this work, after proof, instead of leaving it for later. |
| 2026-12-22 | Deprecation comments must say whether they cover the whole file or named parts. |
| 2026-12-22 | This plan may ignore the existing plan guidelines. It uses the new one-file format. |
