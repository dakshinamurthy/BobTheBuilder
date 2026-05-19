#!/usr/bin/env node
/**
 * Interactive setup: BMad Method + custom SDA skills (with npm), or git clone (without npm),
 * then .sdlc/config.yaml with stack presets.
 *
 * Usage:
 *   npm run init
 *   node scripts/init-sda.mjs
 *   npm run init -- --yes --dir=/path/to/app --preset=ruby-react
 *
 * Env (non-interactive / CI): BMAD_SDLC_GIT_URL, BMAD_SDA_TARGET, BMAD_SDA_BMAD_DIR, BMAD_SDA_CUSTOM_SOURCE, BMAD_SDA_CLONE_TO
 */

import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import * as readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";
import { fileURLToPath } from "node:url";

const CONFIG_REL = path.join(".sdlc", "config.yaml");
const BMAD_REGISTRY_DIR = path.join(os.homedir(), ".bmad");
const BMAD_PROJECTS_FILE = path.join(BMAD_REGISTRY_DIR, "projects.json");
const BMAD_STATE_FILE = path.join(BMAD_REGISTRY_DIR, "state.json");

/** Set in CI or shell when using git fallback (no npm). Interactive mode prompts if unset. */
const DEFAULT_GIT_URL = process.env.BMAD_SDLC_GIT_URL || "";

/** Org-wide artifacts ledger. Override anytime via --artifacts-repo= or BMAD_ARTIFACTS_REPO. */
const DEFAULT_ARTIFACTS_REPO = "git@github.com:highspot/bmad-sdlc-artifacts.git";

const STACK_PRESETS = {
  "ruby-react": {
    label: "Ruby (Rails) backend + React frontend",
    yaml: `stack:
  backend:
    language: ruby
    framework: rails
    test_framework: rspec
    source_dirs:
      - app/
    test_dir: spec/
  frontend:
    language: typescript
    framework: react
    test_framework: jest
    source_dirs:
      - src/
    test_dir: src/__tests__/
`,
  },
  "python-react": {
    label: "Python (FastAPI) backend + React frontend",
    yaml: `stack:
  backend:
    language: python
    framework: fastapi
    test_framework: pytest
    source_dirs:
      - app/
    test_dir: tests/
  frontend:
    language: typescript
    framework: react
    test_framework: vitest
    source_dirs:
      - src/
    test_dir: src/__tests__/
`,
  },
  "python-api": {
    label: "Python (FastAPI) API-focused + React app (separate web tree)",
    yaml: `stack:
  backend:
    language: python
    framework: fastapi
    test_framework: pytest
    source_dirs:
      - app/
    test_dir: tests/
  frontend:
    language: typescript
    framework: react
    test_framework: vitest
    source_dirs:
      - web/src/
    test_dir: web/src/__tests__/
`,
  },
  "workspace-multi": {
    label:
      "Multi-stack workspace (e.g., Highspot: several backends + several frontends, polyglot)",
    yaml: `# Multi-stack workspace template. Each backend / frontend codebase appears as a
# named entry. Add or remove entries to match the repos you actually have.
# The orchestrator normalizes this into progress.yaml.stacks at Setup, and
# Phase 2 (Design) records progress.yaml.stacks_in_scope per feature so
# downstream phases only generate work for stacks the feature touches.
stack:
  backends:
    - name: api
      language: ruby
      framework: rails
      test_framework: rspec
      source_dirs:
        - api/app/
      test_dir: api/spec/
    - name: jobs
      language: python
      framework: celery
      test_framework: pytest
      source_dirs:
        - jobs/src/
      test_dir: jobs/tests/
    - name: search
      language: go
      framework: chi
      test_framework: go-test
      source_dirs:
        - search/
      test_dir: search/
  frontends:
    - name: web
      language: typescript
      framework: react
      test_framework: jest
      source_dirs:
        - web/src/
      test_dir: web/src/__tests__/
    - name: admin
      language: typescript
      framework: angular
      test_framework: karma
      source_dirs:
        - admin/src/
      test_dir: admin/src/
`,
  },
};

function parseArgs(argv) {
  const flags = {
    yes: false,
    force: false,
    dir: null,
    bmadDir: null,
    customSource: null,
    cloneTo: null,
    gitUrl: null,
    preset: null,
    artifactDir: null,
    // Artifact ledger configuration
    artifactsEnabled: null,    // true | false | null (ask)
    artifactsRepo: null,
    artifactsMode: null,       // org_wide | per_project | per_team
    artifactsProject: null,
    artifactsTeam: null,
    artifactsAuth: null,       // ssh_deploy_key | github_app | pat_env
  };
  for (const a of argv) {
    if (a === "--yes" || a === "-y") flags.yes = true;
    else if (a === "--force" || a === "-f") flags.force = true;
    else if (a.startsWith("--dir=")) flags.dir = a.slice("--dir=".length);
    else if (a.startsWith("--bmad-dir=")) flags.bmadDir = a.slice("--bmad-dir=".length);
    else if (a.startsWith("--custom-source="))
      flags.customSource = a.slice("--custom-source=".length);
    else if (a.startsWith("--clone-to=")) flags.cloneTo = a.slice("--clone-to=".length);
    else if (a.startsWith("--git-url=")) flags.gitUrl = a.slice("--git-url=".length);
    else if (a.startsWith("--preset=")) flags.preset = a.slice("--preset=".length);
    else if (a.startsWith("--artifact-dir="))
      flags.artifactDir = a.slice("--artifact-dir=".length);
    else if (a === "--no-artifacts") flags.artifactsEnabled = false;
    else if (a === "--artifacts") flags.artifactsEnabled = true;
    else if (a.startsWith("--artifacts-repo="))
      flags.artifactsRepo = a.slice("--artifacts-repo=".length);
    else if (a.startsWith("--artifacts-mode="))
      flags.artifactsMode = a.slice("--artifacts-mode=".length);
    else if (a.startsWith("--artifacts-project="))
      flags.artifactsProject = a.slice("--artifacts-project=".length);
    else if (a.startsWith("--artifacts-team="))
      flags.artifactsTeam = a.slice("--artifacts-team=".length);
    else if (a.startsWith("--artifacts-auth="))
      flags.artifactsAuth = a.slice("--artifacts-auth=".length);
  }
  return flags;
}

function npmExecutable() {
  return process.platform === "win32" ? "npm.cmd" : "npm";
}

function npxExecutable() {
  return process.platform === "win32" ? "npx.cmd" : "npx";
}

function gitExecutable() {
  return "git";
}

function isNpmInstalled() {
  const r = spawnSync(npmExecutable(), ["--version"], {
    encoding: "utf8",
    shell: process.platform === "win32",
  });
  return r.status === 0 && Boolean(r.stdout?.trim());
}

function isGitInstalled() {
  const r = spawnSync(gitExecutable(), ["--version"], {
    encoding: "utf8",
    shell: process.platform === "win32",
  });
  return r.status === 0;
}

function findModuleRoot(startDir) {
  let dir = path.resolve(startDir);
  for (;;) {
    const marker = path.join(dir, "bmad-sda-orchestrate", "SKILL.md");
    if (fs.existsSync(marker)) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) return null;
    dir = parent;
  }
}

function verifySdaModuleAt(dirAbs) {
  return fs.existsSync(path.join(dirAbs, "bmad-sda-orchestrate", "SKILL.md"));
}

function ensurePackageJsonForNpm(targetAbs) {
  const p = path.join(targetAbs, "package.json");
  if (fs.existsSync(p)) return;
  const stub = {
    name: path.basename(targetAbs).replace(/[^a-z0-9-]/gi, "-").toLowerCase() || "app",
    private: true,
    version: "0.0.0",
  };
  fs.writeFileSync(p, `${JSON.stringify(stub, null, 2)}\n`, "utf8");
}

/**
 * @returns {{ ok: boolean, error?: string }}
 */
function runBmadMethodInstall(bmadInstallDir, customSourceAbs, tools) {
  ensurePackageJsonForNpm(bmadInstallDir);
  const args = [
    "--yes",
    "bmad-method",
    "install",
    "--directory",
    bmadInstallDir,
    "--modules",
    "bmm",
    "--custom-source",
    customSourceAbs,
    "--tools",
    tools,
    "--yes",
  ];
  const r = spawnSync(npxExecutable(), args, {
    cwd: bmadInstallDir,
    encoding: "utf8",
    stdio: "inherit",
    shell: process.platform === "win32",
  });
  if (r.status !== 0) {
    return {
      ok: false,
      error: `npx bmad-method install failed (exit ${r.status ?? "unknown"})`,
    };
  }
  return { ok: true };
}

/**
 * @returns {{ ok: boolean, path?: string, error?: string }}
 */
function tryGitClone(gitUrl, destAbs) {
  if (verifySdaModuleAt(destAbs)) {
    return { ok: true, path: destAbs };
  }
  if (fs.existsSync(destAbs) && fs.readdirSync(destAbs).length > 0) {
    return {
      ok: false,
      error: `Clone destination is not empty: ${destAbs}`,
    };
  }
  fs.mkdirSync(path.dirname(destAbs), { recursive: true });
  const parent = path.dirname(destAbs);
  const r = spawnSync(
    gitExecutable(),
    ["clone", "--depth", "1", gitUrl, destAbs],
    {
      cwd: parent,
      encoding: "utf8",
      stdio: "inherit",
      shell: process.platform === "win32",
    }
  );
  if (r.status !== 0) {
    return {
      ok: false,
      error: `git clone failed (exit ${r.status ?? "unknown"})`,
    };
  }
  if (!verifySdaModuleAt(destAbs)) {
    return {
      ok: false,
      error: `Cloned repo but bmad-sda-orchestrate/SKILL.md not found under ${destAbs}`,
    };
  }
  return { ok: true, path: destAbs };
}

function yamlString(s) {
  if (
    /[#:[\]{},&*?]|\s|^true$|^false$|^null$/i.test(s) ||
    s.includes("\n") ||
    s.includes("\\")
  ) {
    const escaped = s.replace(/\\/g, "\\\\").replace(/"/g, '\\"');
    return `"${escaped}"`;
  }
  return s;
}

function defaultModulePath(targetAbs, moduleRootAbs) {
  const resolved = path.resolve(moduleRootAbs);
  const rel = path.relative(path.resolve(targetAbs), resolved);
  if (!rel || rel.startsWith("..") || path.isAbsolute(rel)) return resolved;
  return rel.split(path.sep).join("/");
}

/** Value for sda.module_path in YAML (relative when under target, else absolute). */
function toConfigModulePath(targetAbs, moduleRootAbs) {
  return defaultModulePath(targetAbs, moduleRootAbs);
}

function resolvePresetKey(raw) {
  const k = (raw || "").trim().toLowerCase();
  if (k === "1" || k === "ruby" || k === "ruby-react") return "ruby-react";
  if (k === "2" || k === "python-react" || k === "py-react") return "python-react";
  if (k === "3" || k === "python-api" || k === "python") return "python-api";
  return STACK_PRESETS[k] ? k : "ruby-react";
}

function buildArtifactsBlock(a) {
  if (!a || !a.enabled) {
    return `artifacts:
  enabled: false              # Set to true to enable the versioned artifact ledger.
  # repo: ${DEFAULT_ARTIFACTS_REPO}
  # mode: org_wide            # org_wide | per_project | per_team
  # project_slug: ${yamlString(a?.projectSlug || "your-project")}
  # default_branch: main
  # prompt_after_each_phase: true
  # default_answer: Y
  # auth:
  #   method: ssh_deploy_key  # ssh_deploy_key | github_app | pat_env
`;
  }
  const repo = yamlString(a.repo);
  const mode = yamlString(a.mode);
  const projectSlug = yamlString(a.projectSlug);
  const team = a.teamSlug ? `\n  team_slug: ${yamlString(a.teamSlug)}` : "";
  const auth = yamlString(a.authMethod);
  return `artifacts:
  enabled: true
  mode: ${mode}
  repo: ${repo}
  default_branch: main
  project_slug: ${projectSlug}${team}
  branch_strategy: mirror_source
  prompt_after_each_phase: true
  default_answer: Y
  pr_on_complete: true
  auth:
    method: ${auth}
    pat_env_var: BMAD_ARTIFACTS_TOKEN
    github_app_id_env: BMAD_GH_APP_ID
    github_app_key_env: BMAD_GH_APP_PRIVATE_KEY
  approver_identity: git_config
  attribution:
    bot_name: bmad-sdlc-bot
    bot_email: bmad-sdlc-bot@users.noreply.github.com
`;
}

function buildConfigYaml({
  projectName,
  modulePath,
  jiraKey,
  artifactDir,
  stackYaml,
  artifactsBlock,
}) {
  const mp = yamlString(modulePath);
  const jk = yamlString(jiraKey);
  const pn = yamlString(projectName);
  const ad = yamlString(artifactDir);
  return `# Generated by bmad-sdlc-module setup — edit models and jira for your project.
project:
  name: ${pn}
  artifact_dir: ${ad}

sda:
  module_path: ${mp}

${stackYaml}
templates:
  design: templates/cog-technical-design.md
  spec_evaluation: true

jira:
  project_key: ${jk}
  issue_defaults:
    task_type: Task
    subtask_type: Sub-task
    test_type: Test
    labels: [ai-generated, sdlc]

e2e:
  framework: playwright
  test_dir: e2e/tests/
  base_url: http://localhost:3000
  zephyr:
    enabled: false
    project_key: ${jk}
    folder: /Automated/Features
    labels: [automated, e2e]

${artifactsBlock}
conventions:
  feature_flags: none
  ci: github-actions
  branching: feature-branch
  base_branch: main

pr:
  provider: github
  mcp_server: github-mcp
  max_loc_per_pr: 400
  max_files_per_pr: 8
  title_template: "[{epic}][{task_ids}] {summary}"
  draft_by_default: false
  target_branch: main
  auto_link_jira: true
  commit_strategy: checkout-restore

models:
  thinking: claude-sonnet-4-20250514
  generation: claude-sonnet-4-20250514
  review: claude-sonnet-4-20250514
`;
}

function slugifyName(s) {
  return String(s)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function resolveArtifactsMode(raw) {
  const k = (raw || "").trim().toLowerCase();
  if (k === "1" || k === "org" || k === "org_wide" || k === "org-wide") return "org_wide";
  if (k === "2" || k === "per_project" || k === "per-project" || k === "project")
    return "per_project";
  if (k === "3" || k === "per_team" || k === "per-team" || k === "team") return "per_team";
  return null;
}

function resolveArtifactsAuth(raw) {
  const k = (raw || "").trim().toLowerCase();
  if (k === "1" || k === "ssh" || k === "ssh_deploy_key") return "ssh_deploy_key";
  if (k === "2" || k === "app" || k === "github_app") return "github_app";
  if (k === "3" || k === "pat" || k === "pat_env") return "pat_env";
  return null;
}

function resolveArtifactsNonInteractive(flags, projectName) {
  // Three signals enable artifacts in --yes mode:
  //   1) explicit --artifacts flag
  //   2) BMAD_ARTIFACTS_REPO env var
  //   3) --artifacts-repo=
  const explicit = flags.artifactsEnabled === true;
  const explicitDisable = flags.artifactsEnabled === false;
  // When --artifacts is passed without a repo, default to the org-wide repo
  // hosted at highspot/bmad-sdlc-artifacts. Override anytime with
  // --artifacts-repo= or BMAD_ARTIFACTS_REPO.
  const repo =
    flags.artifactsRepo ||
    process.env.BMAD_ARTIFACTS_REPO ||
    (explicit ? DEFAULT_ARTIFACTS_REPO : null);
  if (explicitDisable) return null;
  if (!explicit && !repo) return null;
  if (!repo) {
    console.error(
      "Artifacts enabled but no repo provided. Set --artifacts-repo=... or BMAD_ARTIFACTS_REPO."
    );
    process.exit(1);
  }
  const mode =
    resolveArtifactsMode(flags.artifactsMode || process.env.BMAD_ARTIFACTS_MODE) ||
    "org_wide";
  const projectSlug =
    flags.artifactsProject ||
    process.env.BMAD_ARTIFACTS_PROJECT ||
    slugifyName(projectName);
  const teamSlug =
    mode === "per_team"
      ? flags.artifactsTeam || process.env.BMAD_ARTIFACTS_TEAM || null
      : null;
  if (mode === "per_team" && !teamSlug) {
    console.error(
      "mode: per_team requires --artifacts-team= or BMAD_ARTIFACTS_TEAM."
    );
    process.exit(1);
  }
  const authMethod =
    resolveArtifactsAuth(flags.artifactsAuth || process.env.BMAD_ARTIFACTS_AUTH) ||
    "ssh_deploy_key";
  return { enabled: true, repo, mode, projectSlug, teamSlug, authMethod };
}

async function promptArtifacts(rl, flags, projectName) {
  // Allow flags to short-circuit either way
  if (flags.artifactsEnabled === false) return null;
  const flagShortCircuit =
    flags.artifactsRepo ||
    flags.artifactsMode ||
    flags.artifactsProject ||
    flags.artifactsAuth ||
    flags.artifactsEnabled === true ||
    process.env.BMAD_ARTIFACTS_REPO;
  if (flagShortCircuit) {
    return resolveArtifactsNonInteractive(flags, projectName);
  }

  console.log(
    "\nArtifact ledger (versioned record of every spec/design/test plan you approve)."
  );
  const enableRaw = await rl.question(
    "Enable the artifact ledger? [y/N]: "
  );
  if (!/^y(es)?$/i.test(enableRaw.trim())) return null;

  const repoRaw = await rl.question(
    `Artifacts repo URL (ssh or https) [${DEFAULT_ARTIFACTS_REPO}]: `
  );
  const repo = (repoRaw.trim() || DEFAULT_ARTIFACTS_REPO).trim();
  console.log(
    "\nTopology:\n  1) org-wide  — single repo, paths use <project>/<feature>/\n  2) per-project — one repo per source project\n  3) per-team — single repo, paths use <team>/<project>/<feature>/"
  );
  const modeRaw = await rl.question("Choose [1]: ");
  const mode = resolveArtifactsMode(modeRaw || "1") || "org_wide";
  const defaultProject = slugifyName(projectName);
  const projRaw = await rl.question(
    `Project slug (path/branch prefix) [${defaultProject}]: `
  );
  const projectSlug = (projRaw.trim() || defaultProject).trim();
  let teamSlug = null;
  if (mode === "per_team") {
    const teamRaw = await rl.question("Team slug (required for per_team): ");
    teamSlug = teamRaw.trim();
    if (!teamSlug) {
      console.error("Team slug is required when mode is per_team. Skipping artifact ledger.");
      return null;
    }
  }
  console.log(
    "\nAuth method:\n  1) ssh deploy key (default — uses your existing SSH keys)\n  2) GitHub App (env: BMAD_GH_APP_ID, BMAD_GH_APP_PRIVATE_KEY)\n  3) PAT in env var BMAD_ARTIFACTS_TOKEN"
  );
  const authRaw = await rl.question("Choose [1]: ");
  const authMethod = resolveArtifactsAuth(authRaw || "1") || "ssh_deploy_key";
  return { enabled: true, repo, mode, projectSlug, teamSlug, authMethod };
}

function parseStackMenu() {
  return `Stack preset:
  1) ${STACK_PRESETS["ruby-react"].label}
  2) ${STACK_PRESETS["python-react"].label}
  3) ${STACK_PRESETS["python-api"].label}`;
}

function readJsonSafe(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  try {
    const raw = fs.readFileSync(file, "utf8").trim();
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

function writeJson(file, data) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

function deriveProjectName(rootAbs) {
  const base = path.basename(rootAbs).replace(/[^a-zA-Z0-9._-]/g, "-");
  return /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(base) ? base : `project-${Date.now().toString(36)}`;
}

function registerInProjectRegistry({ targetAbs, projectName, makeCurrent }) {
  const registry = readJsonSafe(BMAD_PROJECTS_FILE, { version: 1, projects: [] });
  if (!Array.isArray(registry.projects)) registry.projects = [];
  const rootAbs = path.resolve(targetAbs);
  const existing = registry.projects.find((p) => path.resolve(p.root) === rootAbs);
  let entryName;
  const now = new Date().toISOString();
  if (existing) {
    existing.last_active = now;
    entryName = existing.name;
  } else {
    let name = projectName && /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/.test(projectName)
      ? projectName
      : deriveProjectName(rootAbs);
    if (registry.projects.find((p) => p.name === name)) {
      let n = 2;
      while (registry.projects.find((p) => p.name === `${name}-${n}`)) n++;
      name = `${name}-${n}`;
    }
    registry.projects.push({
      name,
      root: rootAbs,
      added: now,
      last_active: now,
      notes: "",
    });
    entryName = name;
  }
  writeJson(BMAD_PROJECTS_FILE, registry);
  if (makeCurrent) {
    writeJson(BMAD_STATE_FILE, {
      version: 1,
      current_project: entryName,
      updated: now,
    });
  }
  return { name: entryName, isNew: !existing };
}

async function main() {
  const flags = parseArgs(process.argv.slice(2));
  const scriptDir = path.dirname(fileURLToPath(import.meta.url));
  const selfModuleRoot =
    findModuleRoot(path.join(scriptDir, "..")) ?? findModuleRoot(process.cwd());

  const npmOk = isNpmInstalled();
  const gitOk = isGitInstalled();

  let targetAbs;
  let bmadInstallDir = null;
  let projectName;
  let jiraKey;
  let artifactDir;
  let stackKey;
  let modulePathAbs;
  let toolsChoice = "cursor";
  let artifactsCfg = null; // Filled in below; null disables ledger

  if (flags.yes) {
    targetAbs = path.resolve(flags.dir || process.env.BMAD_SDA_TARGET || process.cwd());
    bmadInstallDir = path.resolve(flags.bmadDir || process.env.BMAD_SDA_BMAD_DIR || targetAbs);
    projectName = path.basename(targetAbs);
    jiraKey = "PROJ";
    artifactDir = (flags.artifactDir || process.env.BMAD_SDA_ARTIFACT_DIR || ".sdlc").replace(
      /^\/+/,
      ""
    );
    stackKey = resolvePresetKey(flags.preset || process.env.BMAD_SDA_PRESET || "ruby-react");
    artifactsCfg = resolveArtifactsNonInteractive(flags, projectName);

    if (npmOk) {
      const custom =
        flags.customSource ||
        process.env.BMAD_SDA_CUSTOM_SOURCE ||
        (selfModuleRoot ? path.resolve(selfModuleRoot) : null);
      if (!custom || !verifySdaModuleAt(custom)) {
        console.error(
          "Non-interactive mode needs a valid SDA tree for --custom-source (or BMAD_SDA_CUSTOM_SOURCE). Run from the clone or pass --custom-source=/path/to/bmad-sdlc-module."
        );
        process.exit(1);
      }
      toolsChoice = process.env.BMAD_SDA_TOOLS || "cursor";
      const inst = runBmadMethodInstall(bmadInstallDir, custom, toolsChoice);
      if (!inst.ok) {
        console.error(inst.error);
        process.exit(1);
      }
      modulePathAbs = custom;
    } else {
      if (!gitOk) {
        console.error("Neither npm nor git was found on PATH. Install Node.js (npm) or Git, then re-run.");
        process.exit(1);
      }
      const gitUrl =
        flags.gitUrl || process.env.BMAD_SDLC_GIT_URL || DEFAULT_GIT_URL || null;
      if (!gitUrl) {
        console.error(
          "Set BMAD_SDLC_GIT_URL or pass --git-url=https://... when npm is not available."
        );
        process.exit(1);
      }
      const cloneTo =
        flags.cloneTo ||
        process.env.BMAD_SDA_CLONE_TO ||
        path.join(path.dirname(targetAbs), "bmad-sdlc-module");
      const cloneAbs = path.resolve(cloneTo);
      const cl = tryGitClone(gitUrl, cloneAbs);
      if (!cl.ok) {
        console.error(cl.error);
        process.exit(1);
      }
      modulePathAbs = cl.path;
    }
  } else {
    const rl = readline.createInterface({ input, output });
    try {
      console.log("\nBMAD SDA — project setup\n");

      const targetRaw = await rl.question(
        "Directory for your **application** (where .sdlc/config.yaml will be created): "
      );
      targetAbs = path.resolve(targetRaw.trim() || process.cwd());
      bmadInstallDir = targetAbs;

      if (npmOk) {
        const bmadRaw = await rl.question(
          `Directory to run **BMad Method** install into (\`npx bmad-method install --directory …\`) [${targetAbs}]: `
        );
        bmadInstallDir = path.resolve(bmadRaw.trim() || targetAbs);
      } else {
        console.log(
          "\n(npm not found — skipping npx bmad-method. You will clone the SDA skills repo with git.)\n"
        );
      }

      const defaultName = path.basename(targetAbs);
      const nameRaw = await rl.question(`Project name (artifact headers) [${defaultName}]: `);
      projectName = nameRaw.trim() || defaultName;

      const artRaw = await rl.question(
        "Artifact directory (under application root, for SDLC outputs) [.sdlc]: "
      );
      artifactDir = artRaw.trim() || ".sdlc";

      const jRaw = await rl.question("Jira project key (placeholder ok) [PROJ]: ");
      jiraKey = jRaw.trim() || "PROJ";

      console.log(`\n${parseStackMenu()}`);
      const pRaw = await rl.question("Choose [1]: ");
      stackKey = resolvePresetKey(pRaw || "1");

      artifactsCfg = await promptArtifacts(rl, flags, projectName);

      let moduleRootForConfig;

      if (npmOk) {
        const defCustom = selfModuleRoot
          ? path.resolve(selfModuleRoot)
          : "";
        const customRaw = await rl.question(
          `Path to this **SDA / custom skills** repo (\`--custom-source\`)${defCustom ? ` [${defCustom}]` : ""}: `
        );
        const customAbs = path.resolve(customRaw.trim() || defCustom);
        if (!verifySdaModuleAt(customAbs)) {
          console.error(`Not a valid SDA module (missing bmad-sda-orchestrate/SKILL.md): ${customAbs}`);
          process.exit(1);
        }
        const toolsRaw = await rl.question(
          "BMad tools to wire (comma-separated, e.g. cursor or claude-code,cursor) [cursor]: "
        );
        toolsChoice = toolsRaw.trim() || "cursor";
        console.log(
          `\nRunning: npx bmad-method install --directory <bmad> --modules bmm --custom-source <sda> --tools ${toolsChoice} --yes\n`
        );
        const inst = runBmadMethodInstall(bmadInstallDir, customAbs, toolsChoice);
        if (!inst.ok) {
          console.error(inst.error);
          process.exit(1);
        }
        const mpDef = defaultModulePath(targetAbs, customAbs);
        const mpRaw = await rl.question(
          `**sda.module_path** in config (directory containing bmad-sda-orchestrate/) [${mpDef}]: `
        );
        const mpAns = mpRaw.trim() || mpDef;
        moduleRootForConfig = path.isAbsolute(mpAns) ? mpAns : path.resolve(targetAbs, mpAns);
      } else {
        if (!gitOk) {
          console.error("git was not found on PATH. Install Git or Node.js (npm), then re-run.");
          process.exit(1);
        }
        const urlHint = DEFAULT_GIT_URL ? `[${DEFAULT_GIT_URL}]` : "(required)";
        const urlRaw = await rl.question(
          `Git URL for the **SDA skills** repository ${urlHint}: `
        );
        const gitUrl = urlRaw.trim() || DEFAULT_GIT_URL;
        if (!gitUrl) {
          console.error("A Git URL is required when npm is not installed.");
          process.exit(1);
        }
        const defClone = path.join(path.dirname(targetAbs), "bmad-sdlc-module");
        const cloneRaw = await rl.question(
          `**Clone destination** (absolute or relative path; repo will be cloned here) [${defClone}]: `
        );
        const raw = cloneRaw.trim() || defClone;
        const cloneAbs = path.isAbsolute(raw) ? path.resolve(raw) : path.resolve(targetAbs, raw);
        console.log(`\nCloning into ${cloneAbs} …\n`);
        const cl = tryGitClone(gitUrl, cloneAbs);
        if (!cl.ok) {
          console.error(cl.error);
          process.exit(1);
        }
        const mpDef = defaultModulePath(targetAbs, cloneAbs);
        const mpRaw = await rl.question(
          `**sda.module_path** in config (directory containing bmad-sda-orchestrate/) [${mpDef}]: `
        );
        const mpAns = mpRaw.trim() || mpDef;
        moduleRootForConfig = path.isAbsolute(mpAns) ? mpAns : path.resolve(targetAbs, mpAns);
      }

      if (!verifySdaModuleAt(moduleRootForConfig)) {
        console.error(`sda.module_path is not valid: ${moduleRootForConfig}`);
        process.exit(1);
      }
      modulePathAbs = moduleRootForConfig;
    } finally {
      rl.close();
    }
  }

  const modulePath = toConfigModulePath(targetAbs, modulePathAbs);

  const configPath = path.join(targetAbs, CONFIG_REL);

  if (fs.existsSync(configPath) && !flags.force) {
    if (flags.yes) {
      console.error(`Refusing to overwrite existing ${CONFIG_REL} (use --force).`);
      process.exit(1);
    }
    const rl2 = readline.createInterface({ input, output });
    try {
      const ans = await rl2.question(`${CONFIG_REL} already exists. Overwrite? [y/N]: `);
      if (!/^y(es)?$/i.test(ans.trim())) {
        console.log("Aborted.");
        process.exit(0);
      }
    } finally {
      rl2.close();
    }
  }

  const stackYaml = STACK_PRESETS[stackKey]?.yaml || STACK_PRESETS["ruby-react"].yaml;
  const artifactsBlock = buildArtifactsBlock(artifactsCfg);

  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(
    configPath,
    buildConfigYaml({
      projectName,
      modulePath,
      jiraKey,
      artifactDir,
      stackYaml,
      artifactsBlock,
    }),
    "utf8"
  );

  console.log(`\nWrote ${CONFIG_REL} in\n  ${targetAbs}\n`);
  console.log("Done. Open .sdlc/config.yaml to tune models and paths if needed.");
  if (npmOk) {
    console.log(
      `BMad Method install directory:\n  ${bmadInstallDir}\nSDA module_path (resolved):\n  ${path.resolve(targetAbs, modulePath)}\n`
    );
  } else {
    console.log(`SDA module_path (resolved):\n  ${path.resolve(targetAbs, modulePath)}\n`);
  }

  try {
    const reg = registerInProjectRegistry({
      targetAbs,
      projectName,
      makeCurrent: true,
    });
    console.log(
      `Registered in project switcher${reg.isNew ? "" : " (already present, refreshed)"}:\n  ~/.bmad/projects.json\n  Current project: ${reg.name}\n  List with:  node ${path.relative(targetAbs, path.join(selfModuleRoot || ".", "scripts", "bmad-projects.mjs")) || "scripts/bmad-projects.mjs"} list\n`
    );
  } catch (err) {
    console.warn(`(Skipped project-switcher registration: ${err?.message || err})`);
  }
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
