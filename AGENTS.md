# Working on Skybound

## Start here

- Work in the current Git checkout of `IlyasBaqqari/skybound-game`. Follow the [developer guide](documentation/DEVELOPMENT.md) for subsystem ownership, extension examples and verification.
- Check `git status -sb`, `git remote -v` and recent commits before editing. Fetch origin when available and check for upstream changes. Preserve other contributors’ work and any uncommitted edits.
- Read `README.md` for controls, progression and setup. Keep it current when player-facing behavior or setup changes.

## Plans

For multi-stage work or proposals that need ongoing review, follow the [plans guide](documentation/plans/README.md). Check for an existing plan first. Create new plans from the [template](documentation/plans/TEMPLATE.md) at `documentation/plans/<id>-<plan-name>/PLAN.md`. Start IDs at 1 and separate lowercase words with hyphens. Keep decisions and reviews in `PLAN.md`. Read the adjacent `PROGRESS.md` before resuming. Every agent must append one entry per turn for each plan worked on using the [progress template](documentation/plans/PROGRESS_TEMPLATE.md), including checks and handover.

## Where to make changes

- Use `src/main.js` for startup, wiring, resize and frame scheduling. Follow `src/core/input.js` for bindings, `src/core/simulation.js` for tick order, `src/player/` for movement and collision, `src/core/render.js` for rendering and `src/ui/instruments.js` for the HUD. Keep player state shared by reference and test access in `tests/helpers/`. Edit modules under `src/`, CSS under `styles/` and SVGs under `assets/icons/`. Vite generates the tracked `dist/index.html`.
- For world changes, check the corresponding directory under `src/worlds/` and `src/worlds/shared/build.js`. Check collision, traversal at speed, map markers and collectible totals together.
- For levels, check `layout.js`, `gates.js`, `campaign.js`, `trials.js` and `lessons.js` in `src/levels/`. Preserve saved level IDs when reordering courses. Test progression from a fresh profile as well as a returning one.
- For powers and unlocks, check `src/player/abilities.js`, `src/ui/wardrobe.js` and `src/progression/rewards.js`. Keep level inventory rules separate from Playground progression. Preserve existing save keys and collectible IDs or provide a migration. Use isolated test profiles for resets.

## Build and verify

Use Node.js 22.13+ on the 22.x line or Node.js 24+. Install dependencies with `npm ci` on a fresh checkout. For direct browser tests, run `npm run dev -- --port 3000 --strictPort` in a separate terminal. Set `SKYBOUND_PORT` for tests when using a different Vite port. Tests live under `tests/` by responsibility. The shared launcher in `tests/helpers/browser.mjs` uses `SKYBOUND_CHROMIUM`, system Chromium at `/usr/bin/chromium` or the project-local Playwright shell installed with `npm run test:install`, in that order. Use that installer to keep Chromium and FFmpeg under the ignored `.playwright/` directory. Run `npm run test:views` for the three fixed world views. Keep generated captures in the ignored `test-artifacts/` directory.

Before verification, run `npx eslint --fix` and then `npx prettier --write` with the paths of the game JavaScript and root JavaScript configs you edited. Review the result and run `npm run lint`. Reserve project-wide `npm run fix` for a formatting pass.

For routine work record the starting commit before editing and run `npm run verify -- --base START_COMMIT` at completion. Check the reported scope and omitted checks. Markdown-only work needs no installed dependencies or browser. Use the original hash even after committing.

For multi-batch work that should preserve behaviour, follow [local verification](README.md#local-verification). Read the relevant plan and handover once. Capture one `npm run baseline -- --phase PHASE_NAME` before editing. The runner manages Vite. Keep the same environment and leave other browser tests idle during performance measurements. Use `npm run verify:quick` between batches and keep verified rollback commits. Check `npm run verify:report` before opening individual logs. Prefer the existing tests to temporary scripts.

Use a named baseline for shared systems, substantial refactors, uncertain scope and releases. Run `npm run verify:full -- --fresh` on those integrated results. For isolated changes against a named baseline, finish with `npm run verify`. This covers the matrix and standalone checks below. Recheck affected cases after a fix and repeat full verification if the impact is uncertain. Preserve the frozen reference and investigate any unexpected difference. If direct and automated checks disagree, disable reuse and keep both reports. Quick, diagnostic, stale or inconclusive results cannot certify a release.

For targeted work or direct diagnosis, choose checks based on the change. Add a regression case for fixes where practical.

| Change | Checks |
| --- | --- |
| Movement, worlds or shared systems | `npm test` |
| Levels, onboarding or finishes | `npm run test:campaign` |
| Power chains and timing | `npm run test:chains` |
| Collectibles, puzzles or progression | `npm run test:isles` |
| HUD, controls or flight | `npm run test:refinements` |

For visual changes, inspect desktop and touch layouts in portrait and landscape. For gameplay changes, play the affected route and check respawns. For documentation-only edits, verify referenced paths and commands and run `git diff --cached --check` after staging.

## Ship changes

1. For game changes, run `npm run build` and then either full verification or `npm run test:bundle` with Vite running. Keep the standalone HTML playable offline. Commit the regenerated `dist/index.html` alongside its source changes. When delivering a playable file, use that exact build.
2. Stage intended files explicitly and review the staged diff. This repository is public. Keep credentials, local saves, test captures, dependencies and backup archives out of Git.
3. Make focused commits describing the change. For Codex-authored work, use `git -c user.name=Codex -c user.email=codex@openai.com commit` with a descriptive message. Preserve other authors’ credit and leave global Git settings alone.
4. When publishing, verify the target branch and remote. Use a normal push and verify the remote commit matches the local one. If histories diverge, inspect the changes before integrating them. Preserve published history and the 31 original `snapshot/*` tags documented in `documentation/SNAPSHOTS.md` unless the user explicitly requests a rewrite.
5. Report what changed, checks run, any remaining gaps and whether the commit reached GitHub.
