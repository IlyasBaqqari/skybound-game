# Skybound plans

Small tasks, questions and isolated fixes need no plan. Use one for work that is large, risky or likely to span sessions. The owner's long-term ideas live in the [vision](../brainstorming/VISION.md). Each piece they choose to build gets its own small plan here.

## One file per plan

Copy [the template](TEMPLATE.md) to `<id>-<short-name>/PLAN.md`. Use the next free ID, checking other branches too. ID 3 is on `antigravity/developer-tools`, and ID 4 became the vision.

- **Resume here** sits at the top. Keep it to status, next step, blockers, anything unverified and the last checked commit. Update it at milestones, blockers and pauses, not every turn.
- **Replace outdated text** instead of adding corrections around it. Git keeps the history. Record a changed decision and its reason in one line.
- **A draft is not permission to build.** Respect any approval points in the plan.

## Resume a plan

Read **Resume here** and the section for the next step. Run `git log --oneline LAST_CHECKED..HEAD` and `git status -s`, then look only at changes that affect the work.

## Finish a plan

Move anything people still need into the live docs, set the status to `completed`, add its folder to `.ignore` and stop editing it. Live instructions, scripts and tests must not depend on a finished plan. Read one only to investigate a past decision or problem.
