# How to maintain Skybound plans

Use a plan for work that spans multiple changes, needs review or should carry across sessions. Search this directory for related work first. Continue an existing plan when the goal is the same.

Each numbered directory holds two files. Keep the proposal, decisions and appended reviews in `PLAN.md`. Keep the chronological record of work and handovers in `PROGRESS.md`.

## Log every turn

1. Read the plan and the latest progress entries before resuming work. Respect any phase boundaries and outstanding approvals. A handover does not authorise the next phase.
2. **Every agent appends one entry per turn to each plan they work on**, including drafting, review, investigation, implementation and blocked turns. Each agent records their own actions, even when multiple agents contribute in one session.
3. For the first entry, copy [PROGRESS_TEMPLATE.md](PROGRESS_TEMPLATE.md) beside `PLAN.md` as `PROGRESS.md`. For later entries, append a blank line and the entire template, starting with `---`. Use the next entry number within that file, starting at 1. Check the latest entry before saving to avoid collisions.
4. Fill in metadata first using the model and effort guidance below. Use the plan’s existing ID and the current UTC timestamp. Keep the entry current during the turn and finish it before replying or handing off.
5. Record concrete outcomes and evidence. Identify earlier context separately from work done this turn. Leave enough detail for another agent to resume without the conversation. Omit secrets and private user details.
6. Preserve previous entries. Correct mistakes in a later entry referencing the original turn. For reviews, append the full proposal to `PLAN.md` as described below and summarise the outcome in the log.

## Create a plan

1. Check the latest plan directories on your branch and upstream. Start at **1**. Otherwise take the highest numeric ID plus one, including completed plans. Never reuse an ID or pad it with zeros.
2. Create `<id>-<plan-name>/` here. Use lowercase words separated by single hyphens. For example, `1-repository-cleanup/` could be followed by `2-battery-optimisation/`. Keep any supporting notes in the same folder.
3. Copy [TEMPLATE.md](TEMPLATE.md) into that folder as `PLAN.md`. Replace the placeholders and match the numeric ID to the directory. Give the plan a descriptive title and a short summary.
4. Record the authoring model and configured effort level as reported by the environment. For new plans, reviews and progress entries, if either value is unavailable and the user has not already supplied it, ask one brief question covering only the missing fields. For example, “Which model and effort level should I record?” Mark user-supplied labels as such. Set both timestamps to the current UTC time using `date -u +%Y-%m-%dT%H:%M:%SZ`.
5. Before publishing, check for concurrent ID assignments. If another plan claimed the same ID, renumber only your unpublished plan and update its links.

## Keep the record useful

- Keep the original model, effort, creation time and ID intact. Refresh `updated_at` only in the section you edit. Identify subsequent contributors in their dated entries.
- Use `draft`, `ready`, `in-review`, `in-progress`, `paused`, `completed` or `superseded` to reflect the current state. A proposal alone does not authorize implementation.
- Keep the summary and checklist current. Separate proposed options from decisions. Append a dated entry when a decision changes and explain which earlier decision it replaces.
- Record who reviewed the plan, what they found and how the feedback was handled. Keep unresolved questions visible. Link relevant commits or pull requests and omit private conversation details.
- At handoff, leave a concrete next action and any blockers. At completion, record evidence for each acceptance check and any remaining limitations. Keep the folder in place. If another plan replaces it, link both plans to each other.

## Append an agent review

For every review, read the original plan and all earlier reviews. Append your own plan at the end of the same `PLAN.md`, leaving the original proposal and prior reviews intact. Keep the same directory and plan ID. The Reviews table can index these entries, but each review needs its own full proposal.

Leave a blank line, then start with `---` and repeat the template metadata using your model, effort and the review’s UTC timestamps. Close the metadata with `---`. Give your plan a title and summary, explain what you would keep or change and why, then describe the steps and checks you recommend.

```markdown
---
model: "<reviewing model>"
effort: "<effort level>"
created_at: "YYYY-MM-DDTHH:MM:SSZ"
updated_at: "YYYY-MM-DDTHH:MM:SSZ"
id: <existing plan ID>
status: in-review
---

# Review 1 — <Proposed plan title>

## Summary

<What you recommend and why.>

## Findings

<What to keep, what to change and any unresolved risks.>

## Proposed plan

- [ ] <Action and expected result.>

## Acceptance checks

- [ ] <How to verify the result.>
```

Continue with Review 2, Review 3 and so on, including when the same agent reviews the plan again.
