---
model: "GPT-6.3 Astra"
effort: "High"
metadata_source: "User-supplied model and effort labels"
created_at: "2026-12-20T02:05:04Z"
updated_at: "2026-12-20T02:05:04Z"
id: 5
status: in-review
---

# Phase 3D — Automated verification and agent efficiency

## Summary

Let one local command run the appropriate checks and explain any failure. Keep the agent focused on code and review. Measure savings against [Phase 3C](../1-repository-cleanup/PROGRESS.md#turn-14--simplify-wiring-and-construction), which required repeated server, capture, comparison and log handling.

## Scope and constraints

Use Node.js and the existing [npm scripts](../../../package.json), Playwright helpers and isolated profiles. Retain individual test commands and assertions. Preserve the [seven safeguards](../1-repository-cleanup/PLAN.md#mandatory-safeguards) and [release checks](../1-repository-cleanup/PLAN.md#phase-3b-release-decision). Keep logs, captures and caches under ignored `test-artifacts/`. No gameplay or visual changes, shipped test hooks, framework migration, paid services or new dependencies required.

This is a separate proposal following Phase 3C. It does not authorise implementation, change Plan 1’s phase boundaries or require the developer tools proposed on another branch.

## Proposed work

### 1. Inventory checks and establish the comparison

- [ ] Map every existing release check to its command, inputs, scenarios, assertions and evidence. Include environment variants such as early and late timing. Deduplicate identical invocations only when their setup and coverage match.
- [ ] Record a representative Phase 3C workflow before replacing it. Count verification-related agent tool calls and bytes of output returned to the model separately from local subprocesses, log size and elapsed time. Include setup, one focused batch, a failure investigation and final verification. Use a matched replay of the old workflow if the original transcript metrics are unavailable. Label estimates and report the comparison method.

### 2. Provide four commands

| Proposed command | Behaviour |
| --- | --- |
| `npm run baseline` | Freeze one reference per phase before changes. Record revision, actual input hashes, build hash, runtime, browser, machine and settings. Verify repeatability and capture two rendered samples. |
| `npm run verify:quick` | Select checks for all changes since the baseline. Show the affected systems, why checks ran and what remains unchecked. |
| `npm run verify:full` | Cover the complete release inventory on the integrated candidate, including build, bundle, offline and rendered comparisons. |
| `npm run verify:report` | Read the last or a specified run without launching tests. Identify its revision, baseline, scope and freshness. Support JSON output. |

- [ ] Reuse the [browser launcher](../../../tests/helpers/browser.mjs). Start Vite when needed, wait for readiness, propagate `SKYBOUND_PORT` and release owned processes on success, error or interruption. Reuse a server only after verifying the checkout. Leave unrelated servers and user saves alone.
- [ ] Parameterise output locations for [replays](../../../tests/parity/replay.mjs), [scenes](../../../tests/parity/scenes.mjs), [fabrics](../../../tests/parity/fabrics.mjs) and [world views](../../../tests/worlds/world-views.mjs). Give references and candidates separate directories. Publish a reference only after all captures succeed. Never overwrite or automatically refresh it after a failure.

### 3. Select tests conservatively and reuse evidence safely

- [ ] Include committed, staged, unstaged and untracked inputs, deletions and both sides of renames. Map affected consumers as well as edited files. Use the [repository check matrix](../../../AGENTS.md) as a minimum. Unknown impact, shared infrastructure changes or uncertain dependency mapping select full coverage. A missing or incompatible reference blocks parity claims.
- [ ] Start with fresh execution. Enable reuse only for complete deterministic passes with matching input, test, helper, configuration, lockfile, runtime, browser, environment, fixture and baseline hashes. Verify stored evidence is intact. Include build bytes for bundle checks. Re-run on any uncertainty. Never reuse failures, interrupted runs or timing and memory samples.
- [ ] Keep the full inventory visible. A quick pass cannot certify a release. Full verification must account for every required check, including those skipped during development. Allow a forced fresh run to audit reuse.

### 4. Compare results and limit output

- [ ] Compare movement per tick, fixed images byte for byte, ordered collectible IDs and positions, traversal, map and respawns. Verify fresh, legacy and returning saves, finishes and offline play of the exact tracked standalone. Preserve first-divergence evidence and stop dependent work on unexplained differences.
- [ ] Run performance checks alone. Match routes, warm-up, browser and rendering settings. Compare median and p95 frame times, draw calls, settled heap, resources, listeners and frame loops. Establish tolerances from repeated unchanged runs before evaluating changes. Automatically repeat noisy cases against the frozen source in a paired run. Persistent regressions fail. Inconclusive evidence blocks sign-off.
- [ ] Write a versioned JSON result and print a short summary with scope, status, counts, duration and artifact paths. Distinguish passed, reused, skipped, failed, blocked and inconclusive checks. Exit nonzero for failed or incomplete required coverage. Reports must flag stale results. Keep verbose logs local.
- [ ] Report the first affected system, scenario, tick or item, expected and actual values, diagnostic path and focused rerun command. Avoid dumping traces or screenshots into routine output.

### 5. Prove the runner before adopting it

- [ ] In disposable fixtures, delay a jump by one tick, change a rendered marker, alter a saved unlock and inject a measurable sustained slowdown. Verify each fails in the intended check with useful diagnostics. Exercise retained listeners, stale cache entries, unknown paths, interrupted captures and occupied ports. Confirm unchanged builds pass repeatedly. Never mutate the working game, personal saves or frozen evidence for these tests.
- [ ] Compare fresh full results against direct execution on identical inputs. Check that quick selection catches each affected regression and cached results agree with fresh runs. Measure tool calls and visible output using the workflow from step 1.
- [ ] Once proven, document the four commands in the README and update AGENTS.md. Capture one baseline per phase, read relevant sections once, run targeted checks between logical batches, keep verified rollback commits and run full verification on the integrated result. Inspect detailed logs only when needed. Prefer existing tooling to temporary scripts. Recheck affected cases after fixes and repeat full verification when impact is uncertain.

## Risks and open questions

The main risk is a false pass from incomplete selection or stale evidence. Keep direct test commands available for diagnosis and rollback. If the runner disagrees with them, disable reuse, preserve both reports and resolve the discrepancy before adoption. Browser and machine variation can invalidate visual or performance comparisons. Report that limitation explicitly.

## Acceptance checks

- [ ] Every previous assertion and scenario remains covered. Phase 3C recorded 1,620 replay ticks, six images, 1,645 traversals, 1,100 collectibles, 28 finishes, eight timing cases, 154 mobile HUD states and 81 gear textures. Derive results from evidence, including finish IDs rather than scene loads.
- [ ] All controlled regressions are detected, unchanged builds pass repeatedly and no skipped, stale or inconclusive result is presented as a full pass.
- [ ] A configured checkout completes routine verification unattended. No paid services, gameplay changes, visual changes or additional shipped instrumentation. Verify identical standalone bytes for the unchanged game.
- [ ] All four commands are documented and tested. Reports are concise and machine-readable. Both verification tool calls and model-visible output decrease on the matched workflow. Publish before and after counts, coverage and duration.

## Decisions

| UTC | Decided by | Decision | Reason and trade-offs |
| --- | --- | --- | --- |
| 2026-12-20T02:05:04Z | Project owner | Propose four local verification commands and a shorter agent workflow. | Reduce repetitive model work while retaining gameplay safeguards. |

## Reviews

| UTC | Reviewer | Finding | Response or follow-up |
| --- | --- | --- | --- |
| 2026-12-20T02:05:04Z | Codex | Existing checks provide the needed coverage. Selection, cache validity and noisy measurements require explicit safeguards. | Adopt conservative fallback, paired reruns and a measured comparison before changing agent guidance. |

## Progress and handoff

[Turn 1](PROGRESS.md#turn-1--review-the-verification-proposal) records the review. Await implementation approval. Begin with the coverage inventory and efficiency measurement.
