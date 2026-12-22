## Current handover

[Plan 4](PLAN.md) · draft, no gameplay phase started

Saves from before Plan 4 will be [reset once](PLAN.md#save-reset), so migration no longer blocks step 1. The plan edit was made on `main` after `fdac40f`. Implementation still needs approval. Start with steps 1 and 1a.

[Check on resume](../README.md#resume) from the repository root.

```sh
(
  verified='fdac40f'
  set -- documentation/plans/4-movement-and-progression/PLAN.md src README.md
  [ "$#" -gt 0 ] && [ -n "$verified" ] || { echo Unknown; exit 2; }
  git merge-base --is-ancestor "$verified" HEAD || { echo Unknown; exit 2; }
  changes=$(git diff --name-status --no-renames "$verified" HEAD -- "$@" &&
    git status --short --untracked-files=all -- "$@") || { echo Unknown; exit 2; }
  if [ -n "$changes" ]; then printf 'Review\n%s\n' "$changes"; else echo Unchanged; fi
)
```

---
plan_id: 4
turn: 1
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "High"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-19T03:20:54Z"
revision: "bd6ec082a4d5e31511a426fc1a9cc90fb5fcea8a"
phase: "planning"
status: "draft"
---

## Turn 1 — Record the movement and progression design

### Progress

Consolidated the project owner's earlier design discussion into [Plan 4](PLAN.md) on
`codex/phase-1-regression-baseline`. Used a separate worktree to leave existing edits
on the developer-tools branch alone. That branch already contains Plan 3.

Recorded the latest rules for Flow, FIFO storage, badge tiers, charged powers,
equipment and rewards. Separated tuning candidates and future world concepts from
decisions. Added a proposed delivery order, course compatibility checks, open questions
and acceptance criteria. This turn changes only the plan and its progress log.

### Verification

Compared the target branch with origin and checked plan IDs across remote branches.
Reviewed the game README and trial definitions, including the 61 m climb, 48 m crossing
and reverse placement of mixed pickups. Verified Markdown links, section targets,
referenced npm scripts and staged whitespace. No game tests or build were needed
for this documentation change. All movement measurements remain future work.

### Handover

Review the [open questions](PLAN.md#risks-and-open-questions), especially returning
players' equipment and storage. Once implementation is requested, begin with the
single-equipment rules and grounded switching. Keep independent course inventories
and check the existing flight lessons before changing controls.

---
plan_id: 4
turn: 2
agent: "Codex"
model: "GPT-6.3 Astra"
effort: "High"
metadata_source: "User-supplied model and effort labels"
logged_at: "2026-12-19T04:00:58Z"
revision: "59d34231c9a7cfedf4d052dafd79956b920dd7d7"
phase: "planning"
status: "draft"
---

## Turn 2 — Record quiet inhabitants and the playable ending

### Progress

Updated [Plan 4](PLAN.md) with the dialogue-free parkour direction, ambient
inhabitants and the uninhabited worlds. Restricted cave leaves to the column
of sunlight and its pool. Resolved the open ending with the Heavy Artefact,
storm gauntlet, guided wing flight, directional dodges, pulse recovery and
final title. Left postgame flight courses and presentation details open.

### Verification

Checked the Phase 1 branch against origin, reviewed the staged changes, verified
links and referenced npm scripts, and checked staged whitespace. Only this log
and the plan changed. Gameplay and cinematic checks await implementation.

### Handover

Use the [finale](PLAN.md#above-the-clouds) and [acceptance checks](PLAN.md#acceptance-checks)
when prototyping. The scripted fall must occur even after perfect flying, and
recovery cannot fail. This update does not change the proposed first equipment phase.

---

### 2026-12-22 — Replace save migration with a one-time reset (Claude Opus 5.6)

The project owner decided that older saves reset on the first load of Plan 4. Added the [save reset](PLAN.md#save-reset), step 1a, an acceptance check and the decision. Existing plan text stays, with dated notes where the decision replaces it.

Read the save code at `fdac40f` and found that `src/levels/campaign.js` converts older progress at import, so the reset must run first. Documentation only. No game tests run.
