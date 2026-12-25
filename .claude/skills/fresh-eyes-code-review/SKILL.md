---
name: fresh-eyes-code-review
description: Finish a piece of Skybound work - a subagent with no context reviews the changes, you judge its comments, fix the valid ones, then merge to main or flag anything significant. Use only when the owner asks for a fresh-eyes review, or to review and merge the work. It pushes and merges, so never start it on your own.
---

# Fresh-eyes code review

The owner running this skill is their permission to start one reviewer subagent and to commit, push and merge **this piece of work**. It covers nothing else. If they say not to merge, stop after step 4 and report.

## 1. Pin down the change

1. Run `git status -sb` and `git fetch origin`. If the work is on `main`, move it to a new branch.
2. Commit the work, staging intended paths only. If you find changes you didn't make and can't account for, leave them alone and ask.
3. Note the base (`git merge-base origin/main HEAD`) and the head commit. If there is no diff, say so and stop.

## 2. Get the review

Start one new `general-purpose` agent. Don't use a fork, which would inherit this conversation. Send the prompt below with the placeholders filled in and nothing added: no summary of the work, reasons, known weak spots or hoped-for verdict. Its value is that it sees only the code.

```text
Review a code change as if it were a pull request from someone you don't know.

Repository: <absolute path of this checkout>
Change: git diff <base>..<head>

Skybound is a browser game. Read the diff, then as much surrounding code as you need to
judge it: callers, shared state and the tests that cover it. AGENTS.md has the project's
rules. Judge what the code does, not what commit messages or comments claim.

Look for:
- Engineering patterns that could hinder the game: tight coupling, duplicated rules or
  state, needless abstraction, or anything that makes worlds, levels or movement harder
  to change later.
- Bad or unsafe coding practices: unhandled failures, leaked listeners or GPU resources,
  unsafe HTML, broken or unmigrated saves, or test-only access reaching the game.
- Performance bottlenecks: above all, work or allocation in the frame loop or the 120 Hz
  step, extra draw calls, and slow loading or world building.
- Everything a good PR review covers: correctness, edge cases, regressions, naming,
  dead code and missing tests.

This is read-only. Don't edit files, commit, switch branches, push or start other agents.

For each finding give: severity (blocker, should fix, minor), file:line, what is wrong,
the concrete situation where it causes harm, and a suggested fix. Say whether you confirmed
it or suspect it. Mark problems that existed before this change. Leave out style
preferences and padding. If the change is sound, say so. End with what you did not check.
```

Leave the checkout alone until the review comes back.

## 3. Judge each comment

Check every finding against the code yourself. The reviewer lacks context, so it can be wrong, but don't dismiss a finding just because you wrote the code or meant it that way.

- **Fix:** it is real and belongs to this change.
- **Decline:** it is wrong, already handled, or costs more than it's worth. Write down the reason.
- **Leave for later:** it is real but predates or falls outside this change. Report it and don't widen the work.
- **Flag:** it meets the bar in step 5.

## 4. Fix and check

Make the fixes, with a regression case where practical, and commit them. Run the checks that [AGENTS.md](../../../AGENTS.md#check) lists for the whole change, including the full check for game changes.

If the fixes changed the design or added substantial logic, send the same reviewer the new commit range once for a second look. Don't go beyond two rounds.

## 5. Merge or flag

**Stop and flag it, without merging,** if any of these is true:

- A blocker remains, or fixing it means rethinking the approach.
- The right fix is the owner's call, such as a change to how the game plays, looks or progresses.
- Saves or progress could be lost.
- A required check failed, was inconclusive or couldn't run.
- `main` has moved and the conflicts aren't trivial.

Say what the problem is, what it affects, the options and which you recommend.

**Otherwise merge** through a pull request, as earlier work was:

1. If `origin/main` has moved, merge it into the branch and rerun the affected checks.
2. Review the final diff against `origin/main` for anything that shouldn't be public.
3. Push the branch. Use its open pull request or create one.
4. Run `gh pr merge <number> --merge --match-head-commit <checked commit>`. Never force-push, use `--admin` or get around a refused merge. Flag it instead.
5. Fetch and confirm that `origin/main` contains the checked commit. Leave branches and other worktrees in place.

## 6. Report

Keep it short:

- **Outcome:** merged, with the PR link and merge commit, or not merged and why.
- **Fixed:** each valid comment and what changed.
- **Declined:** each one with its reason.
- **Left for later:** real problems outside this change.
- **Checks:** what ran, the results and any gaps, including what the reviewer didn't check.
