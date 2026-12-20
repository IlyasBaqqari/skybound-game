# How to maintain Skybound plans

Use the [task guidance](../../AGENTS.md#start-here). A question, review in chat or isolated fix usually needs no new files. Search existing plans by goal first. Continue a matching plan and preserve its approval boundaries.

## Resume

Read the current handover at the top of `PROGRESS.md`, the active phase and applicable execution rules, constraints and decisions in `PLAN.md`. Check the revision and working tree. For older plans start with the latest entry. Follow links or search history when information is missing, stale or conflicting. A handover grants no new approval.

## Create a plan

Check local and upstream directories. Use the highest numeric ID plus one, starting at 1. Never reuse or pad IDs. Create `<id>-<lowercase-hyphenated-name>/PLAN.md` from [the template](TEMPLATE.md). Recheck before publishing and renumber only a conflicting unpublished plan and its links.

Keep scope, acceptance checks, risks and decisions in the plan. Use draft, ready, in-review, in-progress, paused, completed or superseded. A proposal alone does not authorise implementation. Keep original authorship, timestamps and history intact. Link replacements both ways.

## Review and record decisions

Append a dated finding, recommendation and disposition to the plan for substantive reviews. Include unresolved risks and identify any decision being replaced. Link earlier reasoning. Write a replacement proposal only when the direction changes substantially.

## Record milestones

Update [the progress file](PROGRESS_TEMPLATE.md) at verified milestones, significant discoveries, changed constraints, blockers, pauses and completion. Combine related work into one entry. Skip routine turns without a durable outcome. For shared work, consolidate contributions with credit and check for concurrent edits.

Maintain one short current handover above the append-only history. Link the active section and evidence. Keep enough information to resume without local artifacts or chat. At completion account for every acceptance check and limitation. Correct historical errors in a new entry.

Use existing Git hashes, verification summaries and UTC dates. Include model and effort only when known. Omit secrets and private details.
