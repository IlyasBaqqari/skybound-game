# Working on Skybound

## Start

1. Check `git status -sb` and `git log -5 --oneline`. Fetch origin when available. Preserve existing work.
2. Find the code with the [code map](documentation/DEVELOPMENT.md#code-map). Read only the sections and files the task needs.
3. Most tasks need no plan. For large, risky or multi-session work, follow the [plans guide](documentation/plans/README.md).

Finished plans are history. Don't use them for normal work. The [vision](documentation/brainstorming/VISION.md) holds ideas, not permission to build.

Edit `src/`, `styles/` and `assets/icons/`. `dist/` is a local build that Git ignores. Don't write save migrations. If a change makes older saves wrong, such as moving a Highland ring or reusing a level ID, raise `SAVE_VERSION` in `src/core/save.js` and the next load starts a new game. Keep test-only access in `tests/helpers/`. Update the README when setup or player-facing behaviour changes.

To see a change in the game, use `skyboundDev` under `npm run dev:tools`. It reaches any world, level or save [from the console](documentation/DEVELOPMENT.md#developer-tools).

## Check

See [running checks](documentation/DEVELOPMENT.md#running-checks) for setup and details.

| Change | What to run |
| --- | --- |
| Every game edit | `npm run check`, which covers lint, formatting, build and first run |
| HUD, controls or styles | `npm run test:refinements`, plus desktop and touch screenshots |
| Courses, lessons or finishes | `npm run test:campaign`, plus `npm run test:chains` for power timing |
| Collectibles, puzzles or progression | `npm run test:isles` |
| Worlds | `npm test` and `npm run test:views` |
| Movement or flight | `npm test` and `npm run verify:full -- --only replay`, then read the differences |
| Developer tools | `npm run test:dev-tools` |
| Shared, unclear or unlisted code | `npm test` |
| Markdown only | `npm run check:docs` |
| Before pushing game changes | `npm run verify:full`, once. See the [full check](documentation/DEVELOPMENT.md#full-check) |

Suites and the full check stop themselves after 30 minutes. That counts as a failure. Add a regression case for fixes where practical.

## Keep it simple

- **Code:** split by responsibility, not line count. Avoid splits that make one change harder to trace.
- **Process:** add tooling, rules or docs only to replace something or fix a problem that has actually happened.
- **Removals:** code marked `@deprecated` is on its way out. Follow the note above it, and don't build on it.

## Know when to stop

- After two failed attempts at the same problem, stop and report what you know.
- After a failure, rerun only that check until it passes.
- Run long checks in the background and wait for them. Don't poll. Read the summary, and open logs only for failures.
- Don't start extra agents unless the owner asks.
- At a milestone, commit locally and write down the next step.

## Ship

- Stage intended paths explicitly. Review the staged diff and run `git diff --cached --check`. Keep credentials, saves, captures and dependencies out. This repository is public.
- Make small, focused commits. Codex commits use `git -c user.name=Codex -c user.email=codex@openai.com commit`.
- Push only when asked, in small batches. Confirm the branch and remote, never rewrite published history without explicit approval, and check the remote hash afterwards. Preserve the 31 [snapshot tags](documentation/SNAPSHOTS.md).
- Report what changed, what was checked and any gaps. For pushed game changes include the full-check result and commit hash.
