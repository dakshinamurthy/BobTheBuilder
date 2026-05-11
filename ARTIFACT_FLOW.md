# How BMAD pushes your work to the artifacts repo (in plain English)

When you build a feature with BMAD SDA, every approved phase (spec, design, test plan, etc.) can be saved into a separate GitHub repo called **`bmad-sdlc-artifacts`**. Think of that repo as a long-term filing cabinet — every version of every spec is kept there, tagged, and easy to fetch back later.

This file explains, in everyday language, what happens behind the scenes.

## The three things involved

```text
   YOU                     BMAD                       FILING CABINET
   ───                     ────                       ──────────────
You work on        →   The orchestrator          →   bmad-sdlc-artifacts
your project           runs phases and asks          (a separate GitHub repo
                       "save this?"                   that stores every
                                                      approved version)
```

You only ever interact with **YOU** and **BMAD**. The filing cabinet updates itself.

## The basic loop (one phase at a time)

For each phase of the SDLC pipeline, BMAD does the same five things:

```text
┌──────────────────────────────────────────────────────────────────────┐
│  1. BMAD writes a draft (e.g. feature-spec.md)                       │
│  2. BMAD shows it to you                                             │
│  3. You answer:  Approve / Request Changes / Skip / Stop             │
│  4. BMAD records your answer in progress.yaml                        │
│  5. BMAD asks: "Save this to the filing cabinet?"  ◄── the magic     │
└──────────────────────────────────────────────────────────────────────┘
```

Step 5 is the part that talks to `bmad-sdlc-artifacts`. It only runs if you turned the filing cabinet on in `.sdlc/config.yaml` (`artifacts.enabled: true`).

## Step 5 — the one prompt you actually see

```text
Phase 'groom' approved. Push feature-spec.md to bmad-sdlc-artifacts?

  [Y] save now      [n] don't save this one      [later] save next time      [never] stop asking
```

What each answer does, in simple terms:

| You press | What happens |
|---|---|
| `Y` | BMAD copies the file to the filing cabinet right now. Done. |
| `n` | BMAD remembers you said "no" and moves on. Your work is still on your laptop. |
| `later` | BMAD adds this phase to a "to-do later" list. Next time you press `Y`, everything in the list is saved together as one neat package. |
| `never` | BMAD stops asking for the rest of the session. You can turn it back on later. |

That's the entire user-facing automation. Press `Y` and the file is in the cabinet.

## What BMAD actually does when you press `Y`

You don't need to know this to use the system, but here's what happens under the hood. It's the same script we ran by hand earlier (`scripts/sync-artifacts.mjs`):

```text
[YOU press Y]
     │
     ▼
[BMAD downloads the cabinet onto your laptop into a hidden cache]
     │
     ▼
[BMAD makes a new branch named after your project + feature]
     │
     ▼
[BMAD copies your .sdlc/<feature>/ folder onto that branch]
     │
     ▼
[BMAD makes a commit — author = YOU, helper = bmad-sdlc-bot]
     │
     ▼
[BMAD pushes the branch to GitHub]
     │
     ▼
[BMAD writes a tiny "pin" commit so the version is easy to find later]
     │
     ▼
[Done. You see "Pushed groom -> ...@<sha>" and BMAD goes to the next phase.]
```

Average time: a few seconds. You don't have to remember any commands.

## When the whole feature is done

After the last phase (Jira Sync), BMAD asks two more friendly questions:

1. **"You have N saves still in your 'later' list. Save them all now?"** — press `Y` to flush them as one tidy commit.
2. **"Open a Pull Request to merge this feature into the cabinet's `main` branch?"** — press `Y` and BMAD opens a PR for you. (Uses `gh` if installed, otherwise gives you a clickable URL.)

When somebody reviews and merges that PR, a GitHub Action in the cabinet repo automatically:

- Stamps the version: `artifacts/<your-project>/<your-feature>/v1.0.0` (then `v1.1.0`, `v1.2.0`, ...)
- Updates a `latest` shortcut so anyone can fetch the most recent version with one command
- Refreshes a list of all features so `sync-artifacts list` is fast

You don't trigger any of this. The Action does it the moment the PR is merged.

## "I want to skip the prompt entirely" (for CI / robots)

Set this in `.sdlc/config.yaml`:

```yaml
artifacts:
  prompt_after_each_phase: false
  push_on:
    approve: true   # auto-save every approved phase
```

Now there's no prompt. Approval = automatic save.

## "My teammate started this feature on their laptop"

You clone the project, run BMAD, and it notices your `.sdlc/<feature>/` folder is missing. It asks:

```text
Looks like 'my-feature' was started somewhere else. Pull it from the cabinet? [Y/n]
```

Press `Y`. BMAD downloads the latest state of the feature and you continue from where your teammate left off. No copy-paste, no Slack messages.

## "I want to look at the spec from two weeks ago"

```bash
node scripts/sync-artifacts.mjs fetch --feature=<slug> --version=v1.0.0
```

Or by phase:

```bash
node scripts/sync-artifacts.mjs fetch --feature=<slug> --version=phase:design
```

Both give you the exact files that were in the cabinet at that point. Useful for audits, "what did we agree on then?", and onboarding.

## One-time setup (do this once per organization)

Before any of this works, somebody needs to bootstrap the cabinet. From the BMAD module:

```bash
git clone git@github.com:highspot/bmad-sdlc-artifacts.git
cd bmad-sdlc-artifacts
git checkout -b chore/bootstrap
cp -r /path/to/bmad-sdlc-module/templates/artifacts-repo/. ./
git add . && git commit -m "chore: starter from bmad-sdlc-module"
git push -u origin chore/bootstrap
gh pr create --fill --base main
```

Review and merge that PR. After this, every project in the org just sets `artifacts.enabled: true` and starts pressing `Y`.

## Quick visual recap

```text
    ┌────────────────┐
    │   You answer   │
    │   "Approve"    │
    └────────┬───────┘
             │
             ▼
    ┌────────────────┐
    │  BMAD asks:    │
    │  Save? [Y/n/   │
    │   later/never] │
    └────────┬───────┘
             │
        ┌────┴────┐
        │         │
       [Y]      [n/later/never]
        │         │
        ▼         ▼
   ┌─────────┐  ┌──────────────┐
   │ Push to │  │  Note your   │
   │ cabinet │  │  choice and  │
   │ branch  │  │  move on     │
   └────┬────┘  └──────────────┘
        │
        ▼
  next phase…
        │
   (after last phase)
        │
        ▼
  ┌──────────────┐
  │ Open PR to   │
  │ cabinet main │
  └──────┬───────┘
         │
       merge
         │
         ▼
  ┌────────────────────┐
  │ Action stamps      │
  │ vMAJOR.MINOR.PATCH │
  │ and updates latest │
  └────────────────────┘
```

That's the whole system. Press `Y`, get a versioned audit trail of every spec, design, and review your team has ever approved.
