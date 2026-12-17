---
plan_id: 1
turn: 1
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "Light"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-16T23:33:45Z"
revision: "412e74f"
phase: "planning"
status: "draft"
---

## Turn 1 — Start the progress log

### Progress

The [plan](PLAN.md) predates this log. Added this file and documented per-turn logging in the shared plans guide, templates and AGENTS.md. All changes remain local and uncommitted.

### Verification

Checked the entry fields against the template, plan ID and relative links. Game tests were unnecessary for documentation changes.

### Handover

The restructure is a draft. No implementation phase has started. Await authorisation for Phase 1, then inventory test dependencies and establish the regression baseline. Stop after that phase for review.

---
plan_id: 1
turn: 2
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "Light"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-16T23:36:07Z"
revision: "412e74f"
phase: "planning"
status: "draft"
---

## Turn 2 — Prepare the local planning commit

### Progress

Marked the [restructure plan](PLAN.md) ready and included the shared planning guidance and templates. The separate battery draft stays outside this commit.

### Verification

Checked local links, phase stops and staged whitespace. Documentation only. No gameplay tests required.

### Handover

Phase 1 is ready to start when requested. Inventory the test dependencies and establish baselines before moving files. Stop for review at the end of Phase 1. This commit is local to the cloud checkout.

---
plan_id: 1
turn: 3
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "Light"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-16T23:42:13Z"
revision: "0ef2c55"
phase: "planning"
status: "draft"
---

## Turn 3 — Publish the planning documents

### Progress

Prepared both plans for publication together. Implementation remains separate.

### Verification

Checked the planned files and upstream branch. Documentation only, so gameplay tests do not apply.

### Handover

Preserve the previous handover. Capture game design and engineering context before implementation.

---
plan_id: 1
turn: 4
agent: "Codex"
model: "Astra-6.3"
effort: "High"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-17T19:27:02Z"
revision: "89c8d9a"
phase: "1"
status: "completed"
---

## Turn 4 — Establish the regression baseline and portable fixtures

### Progress

Completed Phase 1 against a clean main matching origin at `89c8d9a`. Recorded the [baseline and injection inventory](BASELINE.md). Moved the gate test first and confirmed its assertions with a failing in-memory control. Centralised Chromium launch, localhost port, entry-module injection and common saves. Added repeatable three-world captures. Corrected test assumptions about dialog events, the reset destination and clearance over curved ramps. Game code, saved progress formats, seeded generation and the standalone HTML are unchanged.

### Verification

Ran a locked install and two builds. Both matched the tracked HTML byte for byte. All 47 original browser scripts use the shared launcher, and all 40 original entry probes use the page-scoped helper. The default port and port 3100 both worked. Verified the 24 course outcomes, eight timed chain cases, 359 Rift and 1,286 Isles traversal cases, 154 mobile states and all 1,100 collectible IDs and positions.

Passed `npm test` including Isles and the campaign, chains, refinements, bundle and views scripts. The standalone smoke check opened every level from disk. Three fixed-clock reference PNGs matched repeated captures byte for byte. Captures remain local under `test-artifacts/`. Only macOS arm64 was exercised.

### Handover

No Phase 1 blockers. Stop here and wait for explicit Phase 2 approval under the [plan](PLAN.md). The next authorised phase would move files by responsibility in small batches and compare against this baseline. Keep the injection helper aligned with the entry path. The plan-wide offline onboarding playthrough remains outstanding. No changes published to GitHub.

---
plan_id: 1
turn: 5
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "Medium"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-17T19:49:43Z"
revision: "663d8e7"
phase: "2"
status: "completed"
---

## Turn 5 — Reorganise files by responsibility

### Progress

Confirmed the Phase 1 branch matches origin at `663d8e7`.
Moved tests and fixtures into responsibility folders, then moved styles and icons, the entry and worlds, and remaining game modules. Moved the historical handoff and snapshot notes under `documentation/`. Updated paths in npm scripts, module imports, CSS, the entry page, the test helper, lesson fixture, baseline link and root guidance. Captures now use ignored `test-artifacts/`. Left the existing untracked IDE directory alone.

### Verification

- Checked imports, links and npm paths. All 83 renames matched the originals after normalising path changes. Ran `npm ci` in the checkout and repeated the locked install offline in a clean export of the staged files. Builds matched the [Phase 1 SHA-256](BASELINE.md), including the clean export. No tracked HTML change was needed.
- Repeated `npm run test:views` after each batch. All three PNGs, cameras, spawn points and ordered coordinates and IDs for 1,100 collectibles matched.
- Ran Vite on localhost port 3000 with Node 26.13.1 and Chromium 160.0.8195.19 on macOS arm64. Campaign, refinements and bundle checks passed, including 24 course outcomes, 154 mobile states and returning profiles.
- Opened the standalone file from disk and loaded all 28 levels. A temporary offline Playwright debugger check on the unchanged file simulated the first three gate sequences with rendering suppressed, completed the Highland tour and Playground cards and verified reload. This was automated, with no production test hooks.
- `npm test` including Isles passed with 359 Rift and 1,286 Isles traversal cases. `npm run test:chains` passed all eight timed cases and touch retries. Reviewed the staged changes and checked whitespace.

### Handover

Phase 2 is complete on `codex/phase-1-regression-baseline`. No blockers. Local commit only. Wait for explicit approval before starting [Phase 3](PLAN.md).
