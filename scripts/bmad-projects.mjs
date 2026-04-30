#!/usr/bin/env node
/**
 * BMAD SDA — Project Switcher
 *
 * Manages a per-user registry of target projects so you can switch between
 * them quickly when working on multiple BMAD-driven projects in parallel.
 *
 * Registry lives at:  ~/.bmad/projects.json
 * Active project at:  ~/.bmad/state.json
 *
 * Each project entry only stores `name`, `root`, `added`, `last_active`, and
 * `notes`. Everything else (jira key, sda.module_path, artifact_dir, feature
 * progress) is read on-demand from the project's own .sdlc/config.yaml so the
 * registry can never go stale relative to the project.
 *
 * Usage:
 *   bmad-projects                              # alias for `list`
 *   bmad-projects list
 *   bmad-projects current
 *   bmad-projects add [--path=<path>] [--name=<name>] [--current] [--notes=<text>]
 *   bmad-projects switch <name|path>
 *   bmad-projects remove <name>
 *   bmad-projects rename <old> <new>
 *   bmad-projects status [<name>]
 *   bmad-projects doctor
 *   bmad-projects path [<name>]                # prints just the absolute path
 *
 * Run from anywhere:
 *   node /path/to/bmad-sdlc-module/scripts/bmad-projects.mjs <command>
 *
 * Or from inside the SDA repo:
 *   npm run projects -- <command>
 */

import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import * as readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const HOME = os.homedir();
const BMAD_DIR = path.join(HOME, ".bmad");
const REGISTRY = path.join(BMAD_DIR, "projects.json");
const STATE = path.join(BMAD_DIR, "state.json");
const REGISTRY_VERSION = 1;
const NAME_RE = /^[a-zA-Z0-9][a-zA-Z0-9._-]{0,63}$/;

// ---------- I/O ----------

function ensureDir() {
  fs.mkdirSync(BMAD_DIR, { recursive: true });
}

function readJson(file, fallback) {
  if (!fs.existsSync(file)) return fallback;
  const raw = fs.readFileSync(file, "utf8").trim();
  if (!raw) return fallback;
  try {
    return JSON.parse(raw);
  } catch (err) {
    console.error(`bmad-projects: corrupt JSON at ${file}: ${err.message}`);
    process.exit(2);
  }
}

function writeJson(file, data) {
  ensureDir();
  fs.writeFileSync(file, `${JSON.stringify(data, null, 2)}\n`, "utf8");
}

function loadRegistry() {
  const data = readJson(REGISTRY, { version: REGISTRY_VERSION, projects: [] });
  if (!data.version) data.version = REGISTRY_VERSION;
  if (!Array.isArray(data.projects)) data.projects = [];
  return data;
}

function saveRegistry(reg) {
  writeJson(REGISTRY, reg);
}

function loadState() {
  return readJson(STATE, { version: REGISTRY_VERSION, current_project: null, updated: null });
}

function saveState(state) {
  writeJson(STATE, { ...state, updated: new Date().toISOString() });
}

// ---------- minimal config readers ----------

function readSdlcConfig(projectRoot) {
  const cfgPath = path.join(projectRoot, ".sdlc", "config.yaml");
  if (!fs.existsSync(cfgPath)) return { ok: false, reason: ".sdlc/config.yaml not found", path: cfgPath };
  const text = fs.readFileSync(cfgPath, "utf8");
  const findKey = (section, key) => {
    // Scan for a top-level `section:` block then a `  key: value` line beneath it.
    const lines = text.split(/\r?\n/);
    let inSection = false;
    let sectionIndent = 0;
    for (const line of lines) {
      const trimmed = line.replace(/#.*$/, "").trimEnd();
      if (!trimmed) continue;
      const m = trimmed.match(/^(\s*)([\w.-]+):\s*(.*)$/);
      if (!m) continue;
      const [, indent, k, rest] = m;
      if (!inSection) {
        if (indent.length === 0 && k === section) {
          inSection = true;
          sectionIndent = 0;
          continue;
        }
      } else {
        if (indent.length <= sectionIndent && k !== section) {
          // Left the section.
          inSection = false;
        } else if (k === key && indent.length > sectionIndent) {
          let v = rest.trim();
          v = v.replace(/^"(.*)"$/, "$1").replace(/^'(.*)'$/, "$1");
          return v;
        }
      }
    }
    return null;
  };

  return {
    ok: true,
    path: cfgPath,
    project_name: findKey("project", "name"),
    artifact_dir: findKey("project", "artifact_dir") || ".sdlc",
    sda_module_path: findKey("sda", "module_path"),
    jira_project_key: findKey("jira", "project_key"),
  };
}

function resolveModulePath(projectRoot, modulePath) {
  if (!modulePath) return null;
  return path.isAbsolute(modulePath) ? modulePath : path.resolve(projectRoot, modulePath);
}

function checkSdaModulePath(modulePathAbs) {
  if (!modulePathAbs) return false;
  return fs.existsSync(path.join(modulePathAbs, "bmad-sda-orchestrate", "SKILL.md"));
}

function listFeatures(projectRoot, artifactDir) {
  const dir = path.resolve(projectRoot, artifactDir);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir, { withFileTypes: true })
    .filter((d) => d.isDirectory())
    .map((d) => d.name);
}

function progressSummary(progressPath) {
  if (!fs.existsSync(progressPath)) return { phases: 0, statuses: {} };
  const text = fs.readFileSync(progressPath, "utf8");
  const statuses = {};
  // matches both inline `groom: { status: pending, ... }` and block `status: pending`
  const re = /\bstatus:\s*([a-zA-Z_-]+)/g;
  let m;
  while ((m = re.exec(text)) !== null) {
    const s = m[1].toLowerCase();
    statuses[s] = (statuses[s] || 0) + 1;
  }
  const total = Object.values(statuses).reduce((a, b) => a + b, 0);
  return { phases: total, statuses };
}

function projectHealth(p) {
  const issues = [];
  if (!fs.existsSync(p.root)) issues.push(`root missing: ${p.root}`);
  else if (!fs.statSync(p.root).isDirectory()) issues.push(`root is not a directory: ${p.root}`);
  const cfg = readSdlcConfig(p.root);
  if (!cfg.ok) issues.push(cfg.reason);
  let mpAbs = null;
  if (cfg.ok) {
    mpAbs = resolveModulePath(p.root, cfg.sda_module_path);
    if (!mpAbs) issues.push("sda.module_path not set in .sdlc/config.yaml");
    else if (!checkSdaModulePath(mpAbs))
      issues.push(`sda.module_path does not contain bmad-sda-orchestrate/: ${mpAbs}`);
  }
  return { issues, cfg, sdaModuleAbs: mpAbs };
}

// ---------- helpers ----------

function pad(s, n) {
  s = String(s);
  return s.length >= n ? s : s + " ".repeat(n - s.length);
}

function nowIso() {
  return new Date().toISOString();
}

function findProjectByName(reg, name) {
  return reg.projects.find((p) => p.name === name) || null;
}

function findProjectByPath(reg, p) {
  const abs = path.resolve(p);
  return reg.projects.find((q) => path.resolve(q.root) === abs) || null;
}

function findProject(reg, ident) {
  if (!ident) return null;
  return findProjectByName(reg, ident) || findProjectByPath(reg, ident);
}

function deriveDefaultName(rootAbs) {
  const base = path.basename(rootAbs).replace(/[^a-zA-Z0-9._-]/g, "-");
  return NAME_RE.test(base) ? base : `project-${Date.now().toString(36)}`;
}

function ensureUniqueName(reg, name) {
  if (!findProjectByName(reg, name)) return name;
  let n = 2;
  while (findProjectByName(reg, `${name}-${n}`)) n++;
  return `${name}-${n}`;
}

function parseFlags(args) {
  const positional = [];
  const flags = {};
  for (const a of args) {
    if (a === "--current" || a === "-c") flags.current = true;
    else if (a === "--yes" || a === "-y") flags.yes = true;
    else if (a === "--json") flags.json = true;
    else if (a.startsWith("--path=")) flags.path = a.slice("--path=".length);
    else if (a.startsWith("--name=")) flags.name = a.slice("--name=".length);
    else if (a.startsWith("--notes=")) flags.notes = a.slice("--notes=".length);
    else if (!a.startsWith("--")) positional.push(a);
  }
  return { positional, flags };
}

async function confirm(prompt, def = false) {
  const rl = readline.createInterface({ input, output });
  try {
    const hint = def ? "Y/n" : "y/N";
    const ans = (await rl.question(`${prompt} [${hint}]: `)).trim().toLowerCase();
    if (!ans) return def;
    return ans === "y" || ans === "yes";
  } finally {
    rl.close();
  }
}

// ---------- commands ----------

function cmdList({ json }) {
  const reg = loadRegistry();
  const state = loadState();
  if (json) {
    console.log(JSON.stringify({ current_project: state.current_project, projects: reg.projects }, null, 2));
    return 0;
  }
  if (reg.projects.length === 0) {
    console.log("No projects registered yet. Use:\n  bmad-projects add --path=/path/to/project");
    return 0;
  }
  const rows = reg.projects.map((p) => {
    const h = projectHealth(p);
    const status = h.issues.length === 0 ? "healthy" : "ISSUES";
    let progress = "";
    if (h.issues.length === 0 && h.cfg.ok) {
      const features = listFeatures(p.root, h.cfg.artifact_dir);
      const summary = features
        .map((f) => progressSummary(path.join(p.root, h.cfg.artifact_dir, f, "progress.yaml")))
        .reduce(
          (acc, s) => {
            for (const [k, v] of Object.entries(s.statuses)) acc[k] = (acc[k] || 0) + v;
            acc.total += s.phases;
            return acc;
          },
          { total: 0 }
        );
      const counts = Object.entries(summary)
        .filter(([k]) => k !== "total")
        .map(([k, v]) => `${k}=${v}`)
        .join(" ");
      progress = `${features.length} feature${features.length === 1 ? "" : "s"}${counts ? ` (${counts})` : ""}`;
    }
    return { p, status, progress, issues: h.issues };
  });
  const nameW = Math.max(8, ...rows.map((r) => r.p.name.length));
  const rootW = Math.max(8, ...rows.map((r) => r.p.root.length));
  for (const { p, status, progress, issues } of rows) {
    const marker = state.current_project === p.name ? "*" : " ";
    console.log(`${marker} ${pad(p.name, nameW)}  ${pad(p.root, rootW)}  ${pad(status, 8)}  ${progress}`);
    if (issues.length > 0) for (const issue of issues) console.log(`    - ${issue}`);
  }
  return 0;
}

function cmdCurrent({ json }) {
  const state = loadState();
  const reg = loadRegistry();
  if (!state.current_project) {
    if (json) {
      console.log(JSON.stringify({ current_project: null }, null, 2));
      return 0;
    }
    console.log("No current project. Use `bmad-projects switch <name>` to set one.");
    return 0;
  }
  const p = findProjectByName(reg, state.current_project);
  if (!p) {
    console.error(`State points to a missing project: ${state.current_project}. Run \`bmad-projects doctor\`.`);
    return 1;
  }
  const h = projectHealth(p);
  if (json) {
    console.log(JSON.stringify({ project: p, health: h, state }, null, 2));
    return 0;
  }
  console.log(`Current project: ${p.name}`);
  console.log(`  Root:        ${p.root}`);
  console.log(`  Added:       ${p.added}`);
  console.log(`  Last active: ${p.last_active}`);
  if (p.notes) console.log(`  Notes:       ${p.notes}`);
  if (h.cfg.ok) {
    console.log(`  Config:      ${h.cfg.path}`);
    console.log(`  SDA module:  ${h.sdaModuleAbs || "(not set)"}`);
    console.log(`  Jira key:    ${h.cfg.jira_project_key || "(not set)"}`);
    console.log(`  Artifacts:   ${path.join(p.root, h.cfg.artifact_dir)}`);
    const features = listFeatures(p.root, h.cfg.artifact_dir);
    if (features.length > 0) {
      console.log(`  Features (${features.length}):`);
      for (const f of features) {
        const s = progressSummary(path.join(p.root, h.cfg.artifact_dir, f, "progress.yaml"));
        const counts = Object.entries(s.statuses)
          .map(([k, v]) => `${k}=${v}`)
          .join(" ");
        console.log(`    - ${f}${counts ? `   (${counts})` : ""}`);
      }
    }
  } else {
    console.log(`  Health:      ISSUES`);
    for (const i of h.issues) console.log(`    - ${i}`);
  }
  return 0;
}

async function cmdAdd({ flags }) {
  const reg = loadRegistry();
  let rootIn = flags.path;
  let name = flags.name;
  if (!rootIn) {
    if (flags.yes) {
      console.error("--yes requires --path=<absolute-or-relative-path>.");
      return 2;
    }
    const rl = readline.createInterface({ input, output });
    try {
      rootIn = (await rl.question(`Project root path [${process.cwd()}]: `)).trim() || process.cwd();
      const def = deriveDefaultName(path.resolve(rootIn));
      const nameAns = (await rl.question(`Project name [${def}]: `)).trim();
      name = nameAns || def;
      const notesAns = (await rl.question("Notes (optional): ")).trim();
      if (notesAns) flags.notes = notesAns;
    } finally {
      rl.close();
    }
  }
  const rootAbs = path.resolve(rootIn);
  if (!fs.existsSync(rootAbs)) {
    console.error(`Path does not exist: ${rootAbs}`);
    return 1;
  }
  if (!name) name = deriveDefaultName(rootAbs);
  if (!NAME_RE.test(name)) {
    console.error(`Invalid name "${name}". Use letters, digits, dot, underscore, dash; 1-64 chars.`);
    return 1;
  }
  const existing = findProjectByPath(reg, rootAbs);
  if (existing) {
    console.error(`That path is already registered as "${existing.name}".`);
    return 1;
  }
  const uniqueName = ensureUniqueName(reg, name);
  if (uniqueName !== name) {
    console.log(`Name "${name}" is taken. Using "${uniqueName}" instead.`);
    name = uniqueName;
  }
  const entry = {
    name,
    root: rootAbs,
    added: nowIso(),
    last_active: nowIso(),
    notes: flags.notes || "",
  };
  reg.projects.push(entry);
  saveRegistry(reg);
  console.log(`Registered: ${name}`);
  console.log(`  Root: ${rootAbs}`);
  const h = projectHealth(entry);
  if (h.issues.length > 0) {
    console.log("  Health:  ISSUES (project added but flagged):");
    for (const i of h.issues) console.log(`    - ${i}`);
    console.log("  Run `bmad-projects doctor` after fixing, or `npm run init` from inside the SDA repo.");
  }
  if (flags.current) {
    saveState({ current_project: name });
    console.log(`Current project is now: ${name}`);
  }
  return 0;
}

function cmdSwitch({ positional }) {
  const ident = positional[0];
  if (!ident) {
    console.error("Usage: bmad-projects switch <name|path>");
    return 2;
  }
  const reg = loadRegistry();
  const p = findProject(reg, ident);
  if (!p) {
    console.error(`No project matches "${ident}". Use \`bmad-projects list\`.`);
    return 1;
  }
  p.last_active = nowIso();
  saveRegistry(reg);
  saveState({ current_project: p.name });
  console.log(`Current project: ${p.name}`);
  console.log(`  Root: ${p.root}`);
  console.log("");
  console.log(`To work in this project, change to its root:`);
  console.log(`  cd ${p.root}`);
  return 0;
}

async function cmdRemove({ positional, flags }) {
  const ident = positional[0];
  if (!ident) {
    console.error("Usage: bmad-projects remove <name>");
    return 2;
  }
  const reg = loadRegistry();
  const p = findProjectByName(reg, ident);
  if (!p) {
    console.error(`No project named "${ident}".`);
    return 1;
  }
  if (!flags.yes && !(await confirm(`Remove "${p.name}" from the registry?`, false))) {
    console.log("Aborted. (Project files on disk are NOT touched.)");
    return 0;
  }
  reg.projects = reg.projects.filter((q) => q.name !== p.name);
  saveRegistry(reg);
  const state = loadState();
  if (state.current_project === p.name) {
    saveState({ current_project: null });
    console.log("Cleared current project.");
  }
  console.log(`Removed: ${p.name} (project files on disk were not touched).`);
  return 0;
}

function cmdRename({ positional }) {
  const [oldName, newName] = positional;
  if (!oldName || !newName) {
    console.error("Usage: bmad-projects rename <old> <new>");
    return 2;
  }
  if (!NAME_RE.test(newName)) {
    console.error(`Invalid name "${newName}". Use letters, digits, dot, underscore, dash; 1-64 chars.`);
    return 1;
  }
  const reg = loadRegistry();
  const p = findProjectByName(reg, oldName);
  if (!p) {
    console.error(`No project named "${oldName}".`);
    return 1;
  }
  if (findProjectByName(reg, newName)) {
    console.error(`A project named "${newName}" already exists.`);
    return 1;
  }
  p.name = newName;
  saveRegistry(reg);
  const state = loadState();
  if (state.current_project === oldName) {
    saveState({ current_project: newName });
  }
  console.log(`Renamed: ${oldName} -> ${newName}`);
  return 0;
}

function cmdStatus({ positional }) {
  const reg = loadRegistry();
  const state = loadState();
  const ident = positional[0] || state.current_project;
  if (!ident) {
    console.error("No current project and no <name> given.");
    return 1;
  }
  const p = findProject(reg, ident);
  if (!p) {
    console.error(`No project matches "${ident}".`);
    return 1;
  }
  const h = projectHealth(p);
  console.log(`${p.name}    ${p.root}`);
  if (h.issues.length > 0) {
    console.log("  Health: ISSUES");
    for (const i of h.issues) console.log(`    - ${i}`);
    return 1;
  }
  const features = listFeatures(p.root, h.cfg.artifact_dir);
  if (features.length === 0) {
    console.log("  No features yet. Start the orchestrator from the project root.");
    return 0;
  }
  console.log(`  Features (${features.length}):`);
  for (const f of features) {
    const s = progressSummary(path.join(p.root, h.cfg.artifact_dir, f, "progress.yaml"));
    const counts = Object.entries(s.statuses)
      .map(([k, v]) => `${k}=${v}`)
      .join("  ");
    console.log(`    - ${pad(f, 32)} ${counts || "(no progress.yaml)"}`);
  }
  return 0;
}

function cmdDoctor() {
  const reg = loadRegistry();
  const state = loadState();
  if (reg.projects.length === 0) {
    console.log("No projects registered.");
    return 0;
  }
  let bad = 0;
  for (const p of reg.projects) {
    const h = projectHealth(p);
    const isCurrent = state.current_project === p.name;
    if (h.issues.length === 0) {
      console.log(`${isCurrent ? "*" : " "} ${pad(p.name, 24)} healthy`);
    } else {
      bad++;
      console.log(`${isCurrent ? "*" : " "} ${pad(p.name, 24)} ISSUES`);
      for (const i of h.issues) console.log(`    - ${i}`);
    }
  }
  if (state.current_project && !findProjectByName(reg, state.current_project)) {
    bad++;
    console.log(`! state.current_project points to missing project: ${state.current_project}`);
  }
  return bad === 0 ? 0 : 1;
}

function cmdPath({ positional }) {
  const reg = loadRegistry();
  const state = loadState();
  const ident = positional[0] || state.current_project;
  if (!ident) {
    console.error("No current project and no <name> given.");
    return 1;
  }
  const p = findProject(reg, ident);
  if (!p) {
    console.error(`No project matches "${ident}".`);
    return 1;
  }
  process.stdout.write(`${p.root}\n`);
  return 0;
}

function cmdHelp() {
  console.log(
    [
      "BMAD SDA — Project Switcher",
      "",
      "Usage:",
      "  bmad-projects                              # alias for `list`",
      "  bmad-projects list [--json]",
      "  bmad-projects current [--json]",
      "  bmad-projects add [--path=<path>] [--name=<name>] [--current] [--notes=<text>] [--yes]",
      "  bmad-projects switch <name|path>",
      "  bmad-projects remove <name> [--yes]",
      "  bmad-projects rename <old> <new>",
      "  bmad-projects status [<name>]",
      "  bmad-projects doctor",
      "  bmad-projects path [<name>]                # print just the absolute path",
      "",
      "Registry: ~/.bmad/projects.json     Active: ~/.bmad/state.json",
      "",
      "Tip:",
      "  cd \"$(node /path/to/sda/scripts/bmad-projects.mjs path)\"     # cd into current",
    ].join("\n")
  );
  return 0;
}

// ---------- entry ----------

async function main(argv) {
  const args = argv.slice(2);
  if (args.length === 0) return cmdList(parseFlags([]).flags);
  const cmd = args[0];
  const { positional, flags } = parseFlags(args.slice(1));
  switch (cmd) {
    case "help":
    case "-h":
    case "--help":
      return cmdHelp();
    case "list":
    case "ls":
      return cmdList(flags);
    case "current":
      return cmdCurrent(flags);
    case "add":
      return await cmdAdd({ positional, flags });
    case "switch":
    case "use":
      return cmdSwitch({ positional });
    case "remove":
    case "rm":
      return await cmdRemove({ positional, flags });
    case "rename":
    case "mv":
      return cmdRename({ positional });
    case "status":
      return cmdStatus({ positional });
    case "doctor":
      return cmdDoctor();
    case "path":
      return cmdPath({ positional });
    default:
      console.error(`Unknown command: ${cmd}\n`);
      cmdHelp();
      return 2;
  }
}

main(process.argv).then((code) => process.exit(code ?? 0)).catch((err) => {
  console.error(err);
  process.exit(1);
});
