# Loops

Part of the orchestrator; steps and sections named here without a file are in `../SKILL.md`.

A **loop** hands work from one skill to the next without the user in between. Loops run only in moderate or aggressive mode and only when the feature has a `goal-contract.yaml`; otherwise each trigger below is reported to the user as a suggestion.

## 1. The loops

| Trigger | Runs | Then |
|---------|------|------|
| A required CI check goes red on the feature branch | `bob-fix` on the failing check | delta review |
| `bob-verify` reports a red gate | `bob-fix` on each failing test | `bob-verify` again |
| A review finding is Minor or Major | open a `docs/issues/` entry, then `bob-fix` | delta review |
| A fix commit lands | `bob-review` in PR mode, scope "delta since `reviewed_sha`" | close the loop if Approve |
| A design decision changes after `security` ran | `bob-security` on that decision only | back to the phase that changed it |

A Critical or High finding, a red gate the user must accept, and a GitHub issue (it leaves the machine) never start a loop: they go to the user (`autonomy.md` §4).

## 2. Every hop asks the arbiter

Before each hop, send `bob-arbiter` the proposal: the trigger, the skill about to run, the files it may touch and the evidence so far. **Inside** runs the hop. **Edge** runs it and lists it in the digest. **Outside** stops the loop and asks the user with the arbiter's reasons.

## 3. Budgets and the circuit breaker

Each loop instance has an id (`loop-<trigger>-<n>`) and counts its attempts against `budgets.attempts_per_loop` in the contract (default 2). The loop **breaks** and escalates to the user when any of these hold:

- the attempts are used up and the trigger still fires;
- a hop creates a new failure that was green at the loop's start (the `bob-fix` before-and-after table shows it);
- the same file is changed back and forth by two hops;
- the arbiter answers outside.

A broken loop leaves its last commit in place, uncommitted work stashed with a tagged message, and the reason recorded.

## 4. Record

```yaml
loops:
  loop-ci-1:
    trigger: "CI check 'e2e (preview)' red at a0c5636"
    hops:
      - {skill: bob-fix, fix: gh-12, verdict: inside, result: green, at: <timestamp>}
      - {skill: bob-review, mode: pr-delta, verdict: inside, result: approve, at: <timestamp>}
    attempts: 1
    status: closed            # open | closed | broken
    broken_reason: null
```

Every closed and broken loop appears in the phase summary the user sees.

Loops start from events in `events.jsonl`, and every result reaches the user through the digest (`events.md`).
