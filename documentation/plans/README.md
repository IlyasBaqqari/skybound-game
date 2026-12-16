# How to maintain Skybound plans

Use a plan for work that spans multiple changes, needs review or should carry across sessions. Search this directory for related work first. Continue an existing plan when the goal is the same.

## Create a plan

1. Check the latest plan directories on your branch and upstream. Start at **1**. Otherwise take the highest numeric ID plus one, including completed plans. Never reuse an ID or pad it with zeros.
2. Create `<id>-<plan-name>/` here. Use lowercase words separated by single hyphens. For example, `1-repository-cleanup/` could be followed by `2-battery-optimisation/`. Keep any supporting notes in the same folder.
3. Copy [TEMPLATE.md](TEMPLATE.md) into that folder as `PLAN.md`. Replace the placeholders and match the numeric ID to the directory. Give the plan a descriptive title and a short summary.
4. Record the authoring model and configured effort level as reported by the environment. Use `unknown` for unavailable values. Set both timestamps to the current UTC time using `date -u +%Y-%m-%dT%H:%M:%SZ`.
5. Before publishing, check for concurrent ID assignments. If another plan claimed the same ID, renumber only your unpublished plan and update its links.

## Keep the record useful

- Keep the original model, effort, creation time and ID intact. Refresh `updated_at` only in the section you edit. Identify subsequent contributors in their dated entries.
- Use `draft`, `in-review`, `in-progress`, `paused`, `completed` or `superseded` to reflect the current state. A proposal alone does not authorize implementation.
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
