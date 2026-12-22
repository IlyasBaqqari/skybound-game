# How to maintain Skybound plans

Use the [task guidance](../../AGENTS.md#start-here). A question, review in chat or isolated fix usually needs no new files. Search existing plans by goal first. Continue a matching plan and preserve its approval boundaries.

## Resume

Read the current handover at the top of `PROGRESS.md`, the active phase and applicable rules, constraints and decisions in `PLAN.md`. A handover grants no new approval.

Once per resume, review the handover's paths against the task and run its Git check from the repository root. It compares the verified commit with HEAD and separately lists staged, unstaged and untracked changes. Keep the normal repository status and Phase 4B checks.

- **Unchanged** means the scoped files match. Still check approvals and blockers.
- **Review** means the handover may be stale. Inspect only the reported differences that affect the task. Reconcile decisions, outstanding work and verification before relying on it.
- **Unknown**, errors, incomplete scope or missing metadata require a manual check. Start with the latest milestone and scoped Git history. For older plans use the latest entry and add the check at the next milestone.

## Create a plan

Check local and upstream directories. Use the highest numeric ID plus one, starting at 1. Never reuse or pad IDs. Create `<id>-<lowercase-hyphenated-name>/PLAN.md` from [the template](TEMPLATE.md). Recheck before publishing and renumber only a conflicting unpublished plan and its links.

Keep scope, acceptance checks, risks and decisions in the plan. Use draft, ready, in-review, in-progress, paused, completed or superseded. A proposal alone does not authorise implementation. Keep original authorship, timestamps and history intact. Link replacements both ways.

## Review and record decisions

Append a dated finding, recommendation and disposition to the plan for substantive reviews. Include unresolved risks and identify any decision being replaced. Link earlier reasoning. Write a replacement proposal only when the direction changes substantially.

## Record milestones

Update [the progress file](PROGRESS_TEMPLATE.md) at verified milestones, significant discoveries, changed constraints, blockers, pauses and completion. Combine related work into one entry. Skip routine turns without a durable outcome. For shared work, consolidate contributions with credit and check for concurrent edits.

Refresh the short handover above the append-only history at each milestone, pause and completion. Link the active section and evidence. Record the last verified commit hash in the [template](PROGRESS_TEMPLATE.md) check. Leave it empty if none exists. Keep unverified edits explicit. Never advance the hash just to clear a warning.

Include the plan, affected directories and shared inputs in the check. Use root-relative paths, including directories for new files. Exclude the progress log itself so recording a handover alone stays quiet. Keep enough information to resume without local artifacts or chat. Account for every acceptance check and limitation at completion. Correct historical errors in a new entry.

Use existing Git hashes, verification summaries and UTC dates. Include model and effort only when known. Omit secrets and private details.
