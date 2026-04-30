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

function buildConfigYaml({
  projectName,
  modulePath,
  jiraKey,
  artifactDir,
  stackYaml,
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

conventions:
  feature_flags: none
  ci: github-actions
  branching: feature-branch

models:
  thinking: claude-sonnet-4-20250514
  generation: claude-sonnet-4-20250514
  review: claude-sonnet-4-20250514
`;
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

  fs.mkdirSync(path.dirname(configPath), { recursive: true });
  fs.writeFileSync(
    configPath,
    buildConfigYaml({
      projectName,
      modulePath,
      jiraKey,
      artifactDir,
      stackYaml,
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
