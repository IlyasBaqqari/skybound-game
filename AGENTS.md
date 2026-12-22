# Working on Skybound

## Start here

Work in the current IlyasBaqqari/skybound-game checkout. Before editing, check `git status -sb`, `git remote -v` and `git log -5 --oneline`. Fetch origin when available, check upstream and record START_COMMIT with `git rev-parse HEAD`. Preserve existing work.

Choose effort by complexity. Escalate on uncertainty, failed assumptions or unexpected results. Verification depends independently on risk.

- **Light** for routine fixes or documentation. Skip formal planning for self-contained work.
- **Medium** for contained features or debugging. Plan when coordination, review or handover warrants it.
- **High** for architecture, physics or difficult regressions. Use a [plan](documentation/plans/README.md) for substantial or multi-session work.

Search existing plans before planning. On resume, [check handover freshness](documentation/plans/README.md#resume) and read applicable constraints and the active phase. Respect approval boundaries. Record milestones and blockers per the plans guide.

Read relevant sections once. Group independent inspections, target searches and revisit changed or uncertain information. Keep verbose logs in ignored `test-artifacts/`. Surface failures and evidence, avoid repeated polling and stop when acceptance checks pass.

## Where to make changes

- [Frame and state](documentation/DEVELOPMENT.md#trace-a-frame) covers startup, input, simulation, movement and rendering. Keep player state shared by reference and test access in `tests/helpers/`.
- [Subsystem checks](documentation/DEVELOPMENT.md#subsystem-checks) cover worlds, levels, powers and HUD. Preserve save keys and IDs or migrate them.
- Edit `src/`, `styles/` and `assets/icons/`. Update relevant [README](README.md) sections for setup or player-facing changes.

## Build and verify

Follow [local verification](README.md#local-verification). Markdown needs no dependencies or browser. For runtime work follow README setup and [focused formatting](README.md#code-style), then review and lint.

- Changes touching only Markdown need a diff review, `git diff --check` and a check that any links or paths they add or edit resolve. They don't need `npm run verify`.
- Routine non-Markdown changes finish with `npm run verify -- --base START_COMMIT` using the original hash even after commits. Check scope, reasons and omissions.
- Before behaviour-preserving batches, shared changes, substantial refactors, uncertain work or releases, freeze a named baseline. Keep verified rollback commits. Use `npm run verify:quick` between batches and `npm run verify` for isolated changes against that baseline. Shared, substantial refactor, uncertain and release results require `npm run verify:full -- --fresh`.
- Apply [targeted checks](documentation/DEVELOPMENT.md#verify-a-change). For game changes run `npm run build` before full verification or `npm run test:bundle` with Vite running. Commit the generated offline `dist/index.html` with its sources and deliver that exact build.

## Ship changes

Stage intended paths explicitly, review the staged diff and run `git diff --cached --check`. Exclude credentials, saves, captures, dependencies and backups. Make focused commits with `git -c user.name=Codex -c user.email=codex@openai.com commit`.

When publishing, confirm branch and remote, inspect divergence before integrating, push normally and verify the remote hash. Preserve published history and all 31 [snapshot tags](documentation/SNAPSHOTS.md) unless explicitly authorised to rewrite them. Report changes, checks, gaps and GitHub status.
