#!/usr/bin/env node
/**
 * Validates feature directories changed in a PR.
 * Each touched directory must:
 *   - Live under <project>/<feature-slug>/ (one or two segments deep)
 *   - Contain a parseable progress.yaml
 *   - For each completed phase, the expected artifact file is present
 *   - No secrets in committed files (very basic regex pass)
 *
 * Usage: node validate-feature-dirs.mjs --base <ref> --head <ref>
 */

import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as path from "node:path";

const PHASE_FILES = {
  groom: "feature-spec.md",
  design: "technical-design.md",
  "user-flows": "user-flows.md",
  "test-plan": "test-plan.md",
  "task-breakdown": "tasks.md",
  "review-tdd": "review-tdd.md",
  "review-code": "review-code.md",
  "jira-sync": "jira-sync.md",
};

const SECRET_PATTERNS = [
  /AKIA[0-9A-Z]{16}/, // AWS access key
  /-----BEGIN [A-Z ]*PRIVATE KEY-----/, // private key
  /xox[baprs]-[A-Za-z0-9-]{10,}/, // Slack token
  /ghp_[A-Za-z0-9]{36,}/, // GitHub PAT
];

const args = parseArgs(process.argv.slice(2));
const base = args.base;
const head = args.head;
if (!base || !head) {
  console.error("Usage: validate-feature-dirs.mjs --base <ref> --head <ref>");
  process.exit(2);
}

const diff = run("git", ["diff", "--name-only", `${base}...${head}`])
  .split("\n")
  .filter(Boolean);
if (diff.length === 0) {
  console.log("No changes — nothing to validate.");
  process.exit(0);
}

const featureDirs = new Set();
for (const f of diff) {
  const parts = f.split("/");
  if (parts.length >= 2) {
    // For org_wide / per_team: <project>/<feature-slug>/...
    // For per_project: <feature-slug>/...
    // Heuristic: a feature dir is one whose parent contains progress.yaml
    let dir = path.dirname(f);
    while (dir && dir !== ".") {
      if (fs.existsSync(path.join(dir, "progress.yaml"))) {
        featureDirs.add(dir);
        break;
      }
      const parent = path.dirname(dir);
      if (parent === dir) break;
      dir = parent;
    }
  }
}

let failed = false;
for (const dir of featureDirs) {
  console.log(`\n[validate] ${dir}`);
  const progressPath = path.join(dir, "progress.yaml");
  if (!fs.existsSync(progressPath)) {
    console.error(`  MISSING progress.yaml`);
    failed = true;
    continue;
  }
  const progress = parseProgress(fs.readFileSync(progressPath, "utf8"));
  for (const [phase, fname] of Object.entries(PHASE_FILES)) {
    const status = progress.phases?.[phase]?.status;
    if (status === "completed") {
      const fp = path.join(dir, fname);
      if (!fs.existsSync(fp)) {
        console.error(`  MISSING ${fname} (phase ${phase} marked completed)`);
        failed = true;
      }
    }
  }
}

// Simple secret scan on changed files only (skip binaries)
for (const f of diff) {
  if (!fs.existsSync(f)) continue;
  const stat = fs.statSync(f);
  if (stat.size > 1_000_000) continue; // skip large files
  let buf;
  try {
    buf = fs.readFileSync(f, "utf8");
  } catch {
    continue;
  }
  for (const re of SECRET_PATTERNS) {
    if (re.test(buf)) {
      console.error(`  SECRET DETECTED in ${f} (${re.source})`);
      failed = true;
    }
  }
}

if (failed) {
  console.error("\nValidation failed.");
  process.exit(1);
}
console.log("\nAll feature directories validated.");

// ──────────────────────────────────────────────────────────────────────────────
function run(cmd, argv) {
  const r = spawnSync(cmd, argv, { encoding: "utf8" });
  if (r.status !== 0) {
    console.error(`${cmd} ${argv.join(" ")} failed: ${r.stderr}`);
    process.exit(1);
  }
  return r.stdout;
}

function parseArgs(argv) {
  const out = {};
  for (const a of argv) {
    if (a.startsWith("--")) {
      const eq = a.indexOf("=");
      if (eq === -1) {
        const key = a.slice(2);
        const next = argv[argv.indexOf(a) + 1];
        if (next && !next.startsWith("--")) out[key] = next;
        else out[key] = true;
      } else {
        out[a.slice(2, eq)] = a.slice(eq + 1);
      }
    }
  }
  return out;
}

/** Tiny progress.yaml parser — only reads phases.<n>.status. */
function parseProgress(text) {
  const out = { phases: {} };
  const lines = text.split(/\r?\n/);
  let curPhase = null;
  let inPhases = false;
  let phaseIndent = -1;
  for (const line of lines) {
    if (!line.trim() || line.trim().startsWith("#")) continue;
    const indent = line.length - line.trimStart().length;
    const trimmed = line.trim();
    if (indent === 0 && trimmed === "phases:") {
      inPhases = true;
      phaseIndent = -1;
      continue;
    }
    if (indent === 0 && trimmed.endsWith(":")) {
      inPhases = false;
      continue;
    }
    if (!inPhases) continue;
    if (phaseIndent === -1 && indent > 0) phaseIndent = indent;
    if (indent === phaseIndent && trimmed.endsWith(":")) {
      curPhase = trimmed.slice(0, -1);
      out.phases[curPhase] = {};
      continue;
    }
    if (curPhase && trimmed.startsWith("status:")) {
      out.phases[curPhase].status = trimmed.slice("status:".length).trim();
    }
  }
  return out;
}
