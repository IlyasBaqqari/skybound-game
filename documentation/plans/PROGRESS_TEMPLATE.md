## Current handover

[Plan](PLAN.md) · <phase and status>

<Outcome, verification evidence or gaps, constraints, blockers and next authorised action>

Run from the repository root after filling in the verified hash and scope.

```sh
(
  verified=''
  set -- # Add the plan path, affected directories and shared inputs here.
  [ "$#" -gt 0 ] && [ -n "$verified" ] || { echo Unknown; exit 2; }
  git merge-base --is-ancestor "$verified" HEAD || { echo Unknown; exit 2; }
  changes=$(git diff --name-status --no-renames "$verified" HEAD -- "$@" &&
    git status --short --untracked-files=all -- "$@") || { echo Unknown; exit 2; }
  if [ -n "$changes" ]; then printf 'Review\n%s\n' "$changes"; else echo Unchanged; fi
)
```

---

### <UTC date> — <milestone and contributor>

<Change and reason, commits, checks and results, remaining issues>
