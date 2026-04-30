---
name: bmad-sda-projects
description: Manages a per-user registry of BMAD target projects so the user can switch between them quickly. Use when the user wants to "switch project", "list projects", "register a project", "what project am I on", "show project status", or works on multiple BMAD projects in parallel. Drives the registry at ~/.bmad/projects.json and ~/.bmad/state.json via the bundled CLI at <sda.module_path>/scripts/bmad-projects.mjs.
---

# Project Switcher

A lightweight registry of target projects. Lets the user list, add, switch, rename, remove, and inspect projects without remembering exact paths. State is per-user (lives under `~/.bmad/`), not per-project, so it works across IDE sessions and shells.

## Capabilities Menu

When the user invokes this skill, present the menu:

```
[LP] List Projects                — show all registered projects, current marked with `*`
[CP] Current Project              — show the active project and its features / progress
[AP] Add Project                  — register a new project (path, name, optional notes)
[SP] Switch Project               — set current to an existing registered project
[ST] Status                       — show feature progress for current (or named) project
[MV] Rename Project               — change the friendly name
[RP] Remove Project               — deregister (does NOT delete files)
[DR] Doctor                       — health-check every registered project
[PP] Print Path                   — print just the absolute path of the current (or named) project
[QH] Quick Help                   — print the CLI help text
```

## How To Run

The skill is a thin wrapper around the bundled CLI. Resolve `<sda.module_path>` from the **current** project's `.sdlc/config.yaml` if there is one; otherwise use the project containing this `SKILL.md` (the SDA module itself).

The CLI lives at:

```
<sda.module_path>/scripts/bmad-projects.mjs
```

For every menu action, run:

```
node <sda.module_path>/scripts/bmad-projects.mjs <command> [args]
```

via the Shell tool, and present the output verbatim to the user. Do not paraphrase the registry contents — show the rows the CLI prints.

## Mapping Menu → CLI

| Menu | Command |
|------|---------|
| `[LP]` List Projects | `node <module_path>/scripts/bmad-projects.mjs list` |
| `[CP]` Current Project | `node <module_path>/scripts/bmad-projects.mjs current` |
| `[AP]` Add Project | Ask the user for `path` (required), `name` (default = basename of path), `notes` (optional), `current` (Y/N). Then run: `node ... add --path=<path> --name=<name> --notes=<notes> [--current] --yes` |
| `[SP]` Switch Project | Ask which project (offer `list` first if registry is empty or the user is unsure). Then run: `node ... switch <name>` |
| `[ST]` Status | `node ... status [<name>]` |
| `[MV]` Rename Project | Ask for `old`, `new`. Run: `node ... rename <old> <new>` |
| `[RP]` Remove Project | Confirm with the user first. Run: `node ... remove <name> --yes` only after the user explicitly confirms. |
| `[DR]` Doctor | `node ... doctor` |
| `[PP]` Print Path | `node ... path [<name>]` |
| `[QH]` Quick Help | `node ... help` |

## Setup Conventions

- Registry: `~/.bmad/projects.json`. Created automatically on first write.
- Active pointer: `~/.bmad/state.json`. Holds `current_project` (a name string) and a timestamp.
- Each project entry stores **only**: `name`, `root` (absolute), `added`, `last_active`, `notes`. Everything else (Jira key, SDA module path, artifact directory, feature progress) is read **on demand** from the project's own `.sdlc/config.yaml`. This means renaming a Jira key, moving the SDA module, or running new features in a project requires no registry edits — the next `list` / `status` / `doctor` invocation picks it up.

## Switching Behavior

The agent **cannot** change the user's shell working directory. After `[SP] Switch Project`:

1. Update `~/.bmad/state.json` so the orchestrator and other skills can pick up the active project.
2. Print the absolute root path with a one-line shell hint:

   ```
   To work in this project, change to its root:
     cd <root>
   ```

3. Optionally, when the user is on a Unix shell, suggest:

   ```
   cd "$(node <module_path>/scripts/bmad-projects.mjs path)"
   ```

   so future switches re-evaluate the current pointer.

## Multi-Project Conventions

| Pattern | When to use | Setup |
|---------|-------------|-------|
| **Shared SDA, many projects** | Most teams. Single source of truth for skill / template versions. | Each project's `.sdlc/config.yaml` has the same `sda.module_path`. |
| **Pinned SDA per project** | Reproducibility / version drift. | Each project has its own `_bmad/` (copied) or `node_modules/bmad-sdlc-highspot` (npm). `sda.module_path` is per-project. |
| **Multiple features within one project** | Default. | Each feature lives at `<artifact_dir>/<feature-slug>/`. Use `[ST] Status` to see them all. |

## Health Check Rules

Each `doctor` / `list` invocation flags a project unhealthy if any of the following:

- `root` does not exist or is not a directory.
- `<root>/.sdlc/config.yaml` is missing.
- `sda.module_path` is unset in that config.
- `sda.module_path` does not resolve to a directory containing `bmad-sda-orchestrate/SKILL.md`.

The CLI never auto-fixes — it reports. The user resolves by running `npm run init` from the SDA repo (re-creates `.sdlc/config.yaml`), updating `sda.module_path` manually, or removing the entry with `[RP] Remove Project`.

## Auto-Registration

When the user runs `npm run init` (or `node scripts/init-sda.mjs`) in the SDA repo, the init flow automatically registers the just-initialized target project (and sets it current). The user does not need to call `[AP] Add Project` for projects they create through the wizard.

## When NOT to Use This Skill

- For *creating* a new project from scratch — that is `npm run init` / `bmad-sda-orchestrate` Setup. This skill only manages the registry.
- For editing `.sdlc/config.yaml` — open the file directly. This skill never writes into a target project's config.
- For running the SDLC pipeline — once you have switched and `cd`-ed into a project, invoke `bmad-sda-orchestrate` or any phase skill in the usual way.
