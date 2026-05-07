#!/usr/bin/env node
/**
 * BMAD SDA — Artifact Sync Helper
 *
 * Versioned ledger for SDLC artifacts. Talks to a separate GitHub repo
 * (configured via .sdlc/config.yaml `artifacts:`) using plain `git` calls.
 *
 * Producer (called by orchestrator):
 *   init          --feature <slug>
 *   push          --feature <slug> --phase <name> [--verdict approve|wip|skip|stop] [--message <m>]
 *   push-pending  --feature <slug>                 # flush 'later' queue as one commit
 *   complete      --feature <slug>                 # open PR feature -> default_branch
 *   status        --feature <slug>                 # local vs remote diff summary
 *
 * Consumer (used by anyone):
 *   list          [--project <slug>] [--json]
 *   versions      --feature <slug>
 *   fetch         --feature <slug> [--version latest|vX.Y.Z|<sha>|branch:<n>|phase:<name>] [--dest <path>]
 *   show          --feature <slug> --artifact <file> [--version ...]
 *   checkout      --feature <slug> --version <selector>
 *
 * Environment:
 *   BMAD_ARTIFACTS_TOKEN          PAT (when auth.method = pat_env)
 *   BMAD_GH_APP_ID / _KEY         GitHub App credentials
 *   BMAD_ARTIFACTS_CACHE_DIR      Override cache_dir from config
 *   BMAD_PROJECT_ROOT             Override target project root (default: cwd)
 */

import { spawnSync } from "node:child_process";
import * as fs from "node:fs";
import * as os from "node:os";
import * as path from "node:path";
import * as readline from "node:readline/promises";
import { stdin as input, stdout as output } from "node:process";

const CONFIG_REL = path.join(".sdlc", "config.yaml");

const PHASE_FILE_MAP = {
  groom: ["feature-spec.md"],
  "ui-mock-wireframe": ["ui-mock.html"],
  design: ["technical-design.md"],
  "ui-mock-hifi": ["ui-mock.html"],
  "user-flows": ["user-flows.md"],
  "test-plan": ["test-plan.md"],
  "task-breakdown": ["tasks.md"],
  tdd: ["manual-test-checklist.md"],
  "review-tdd": ["review-tdd.md"],
  scaffold: [],
  "review-code": ["review-code.md"],
  "jira-sync": ["jira-sync.md"],
};

// ──────────────────────────────────────────────────────────────────────────────
// Argument parsing
// ──────────────────────────────────────────────────────────────────────────────
function parseArgs(argv) {
  const out = { _: [], flags: {} };
  for (const a of argv) {
    if (a.startsWith("--")) {
      const eq = a.indexOf("=");
      if (eq === -1) {
        out.flags[a.slice(2)] = true;
      } else {
        out.flags[a.slice(2, eq)] = a.slice(eq + 1);
      }
    } else {
      out._.push(a);
    }
  }
  return out;
}

// ──────────────────────────────────────────────────────────────────────────────
// Tiny YAML reader/writer (intentionally minimal — only supports the
// structures we actually emit/consume; no external deps to keep parity with
// init-sda.mjs).
// ──────────────────────────────────────────────────────────────────────────────
function readYamlFile(filePath) {
  if (!fs.existsSync(filePath)) return null;
  const raw = fs.readFileSync(filePath, "utf8");
  return parseYaml(raw);
}

/** Permissive YAML parser tuned for our config + progress files.
 *  Each frame is { indent, target } where `target` is the object/array currently being filled. */
function parseYaml(text) {
  const lines = text.split(/\r?\n/);
  const root = {};
  // The root frame's target is `root` itself; indent of -1 means "always parent".
  const stack = [{ indent: -1, target: root }];
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim() || line.trim().startsWith("#")) {
      i++;
      continue;
    }
    const indent = line.length - line.trimStart().length;
    const trimmed = line.trim();

    // Pop frames whose indent is >= current line's indent. Strictly greater
    // means we left their scope; equal means we're a sibling of the previous
    // child, so we should also pop.
    while (stack.length > 1 && indent <= stack[stack.length - 1].indent) {
      stack.pop();
    }
    const top = stack[stack.length - 1];

    // List item line: `- value`
    if (trimmed.startsWith("- ") || trimmed === "-") {
      const value = trimmed === "-" ? "" : trimmed.slice(2).trim();
      // Ensure the parent frame's target is an array. If it was just-set as {},
      // upgrade it to []. The parent frame's target IS the array.
      if (!Array.isArray(top.target)) {
        // Replace in the *grandparent* if possible; else leave object (won't hit for our shapes)
        const gp = stack[stack.length - 2];
        if (gp && top._key !== undefined) {
          const arr = [];
          gp.target[top._key] = arr;
          top.target = arr;
        }
      }
      if (Array.isArray(top.target)) {
        top.target.push(stripQuotes(value));
      }
      i++;
      continue;
    }

    const colon = trimmed.indexOf(":");
    if (colon === -1) {
      i++;
      continue;
    }
    const key = trimmed.slice(0, colon).trim();
    let rest = trimmed.slice(colon + 1).trim();
    rest = stripInlineComment(rest);

    if (!rest) {
      // Container — start as object, may be upgraded to array when first child is `- `.
      const sub = {};
      top.target[key] = sub;
      stack.push({ indent, target: sub, _key: key });
    } else if (rest.startsWith("[") && rest.endsWith("]")) {
      // Inline list
      const inner = rest.slice(1, -1).trim();
      top.target[key] = inner
        ? inner.split(",").map((s) => stripQuotes(s.trim()))
        : [];
    } else {
      top.target[key] = coerceScalar(rest);
    }
    i++;
  }
  return root;
}

function stripInlineComment(s) {
  let inSingle = false;
  let inDouble = false;
  for (let i = 0; i < s.length; i++) {
    const c = s[i];
    if (c === "'" && !inDouble) inSingle = !inSingle;
    else if (c === '"' && !inSingle) inDouble = !inDouble;
    else if (c === "#" && !inSingle && !inDouble) {
      return s.slice(0, i).trimEnd();
    }
  }
  return s;
}

function stripQuotes(s) {
  if (
    (s.startsWith('"') && s.endsWith('"')) ||
    (s.startsWith("'") && s.endsWith("'"))
  ) {
    return s.slice(1, -1);
  }
  return coerceScalar(s);
}

function coerceScalar(s) {
  if (s === "true") return true;
  if (s === "false") return false;
  if (s === "null" || s === "~" || s === "") return null;
  if (/^-?\d+$/.test(s)) return parseInt(s, 10);
  if (/^-?\d+\.\d+$/.test(s)) return parseFloat(s);
  if (
    (s.startsWith('"') && s.endsWith('"')) ||
    (s.startsWith("'") && s.endsWith("'"))
  ) {
    return s.slice(1, -1);
  }
  return s;
}

/** Minimal YAML writer for progress.yaml updates — supports nested objects, arrays of scalars, and primitives. */
function writeYaml(value, indent = 0) {
  const pad = "  ".repeat(indent);
  if (value === null || value === undefined) return "null\n";
  if (typeof value === "string") return `${formatScalar(value)}\n`;
  if (typeof value === "number" || typeof value === "boolean")
    return `${value}\n`;
  if (Array.isArray(value)) {
    if (value.length === 0) return "[]\n";
    return (
      "\n" +
      value
        .map((v) => `${pad}- ${formatScalar(v)}`)
        .join("\n") +
      "\n"
    );
  }
  if (typeof value === "object") {
    const keys = Object.keys(value);
    if (keys.length === 0) return "{}\n";
    let out = indent === 0 ? "" : "\n";
    for (const k of keys) {
      const v = value[k];
      if (v && typeof v === "object" && !Array.isArray(v)) {
        out += `${pad}${k}:`;
        out += writeYaml(v, indent + 1);
      } else if (Array.isArray(v)) {
        if (v.length === 0) {
          out += `${pad}${k}: []\n`;
        } else {
          out += `${pad}${k}:\n`;
          for (const item of v) {
            out += `${pad}  - ${formatScalar(item)}\n`;
          }
        }
      } else {
        out += `${pad}${k}: ${
          v === null || v === undefined ? "null" : formatScalar(v)
        }\n`;
      }
    }
    return out;
  }
  return `${value}\n`;
}

function formatScalar(s) {
  if (s === null || s === undefined) return "null";
  if (typeof s === "boolean" || typeof s === "number") return String(s);
  const str = String(s);
  if (
    /[#:[\]{},&*?]|^\s|\s$|^true$|^false$|^null$/i.test(str) ||
    str.includes("\n")
  ) {
    return `"${str.replace(/\\/g, "\\\\").replace(/"/g, '\\"')}"`;
  }
  return str;
}

// ──────────────────────────────────────────────────────────────────────────────
// Project / config resolution
// ──────────────────────────────────────────────────────────────────────────────
function resolveProjectRoot() {
  if (process.env.BMAD_PROJECT_ROOT) return path.resolve(process.env.BMAD_PROJECT_ROOT);
  let dir = process.cwd();
  for (;;) {
    if (fs.existsSync(path.join(dir, CONFIG_REL))) return dir;
    const parent = path.dirname(dir);
    if (parent === dir) break;
    dir = parent;
  }
  return process.cwd();
}

function loadConfig(projectRoot) {
  const configPath = path.join(projectRoot, CONFIG_REL);
  if (!fs.existsSync(configPath)) {
    fail(`Config not found: ${configPath}\nRun "npm run init" first.`);
  }
  const cfg = readYamlFile(configPath) || {};
  const a = cfg.artifacts || {};
  // Defaults
  const artifacts = {
    enabled: a.enabled === true,
    mode: a.mode || "org_wide",
    repo: a.repo || null,
    default_branch: a.default_branch || "main",
    project_slug:
      a.project_slug || slugify(cfg.project?.name || path.basename(projectRoot)),
    team_slug: a.team_slug || null,
    branch_strategy: a.branch_strategy || "mirror_source",
    prompt_after_each_phase:
      a.prompt_after_each_phase === undefined
        ? true
        : a.prompt_after_each_phase === true,
    default_answer: a.default_answer || "Y",
    push_on: {
      approve: a.push_on?.approve !== false,
      request_changes: a.push_on?.request_changes !== false,
      skip: a.push_on?.skip !== false,
      stop: a.push_on?.stop !== false,
    },
    pr_on_complete: a.pr_on_complete !== false,
    auth: {
      method: a.auth?.method || "ssh_deploy_key",
      pat_env_var: a.auth?.pat_env_var || "BMAD_ARTIFACTS_TOKEN",
      github_app_id_env: a.auth?.github_app_id_env || "BMAD_GH_APP_ID",
      github_app_key_env: a.auth?.github_app_key_env || "BMAD_GH_APP_PRIVATE_KEY",
    },
    approver_identity: a.approver_identity || "git_config",
    attribution: {
      bot_name: a.attribution?.bot_name || "bmad-sdlc-bot",
      bot_email:
        a.attribution?.bot_email || "bmad-sdlc-bot@users.noreply.github.com",
    },
    cache_dir:
      process.env.BMAD_ARTIFACTS_CACHE_DIR ||
      a.cache_dir ||
      path.join(os.homedir(), ".bmad", "artifacts-cache"),
  };
  const artifactDir = cfg.project?.artifact_dir || ".sdlc";
  return { config: cfg, artifacts, artifactDir };
}

function slugify(s) {
  return String(s)
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "");
}

function ensureEnabled(artifacts) {
  if (!artifacts.enabled) {
    fail(
      "artifacts.enabled is false in .sdlc/config.yaml. Re-run `npm run init` or set artifacts.enabled: true."
    );
  }
  if (!artifacts.repo) {
    fail("artifacts.repo is not set in .sdlc/config.yaml.");
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// Git helpers
// ──────────────────────────────────────────────────────────────────────────────
function git(args, opts = {}) {
  const r = spawnSync("git", args, {
    encoding: "utf8",
    ...opts,
  });
  if (r.status !== 0) {
    const stderr = (r.stderr || "").trim();
    const stdout = (r.stdout || "").trim();
    throw new Error(
      `git ${args.join(" ")} failed (exit ${r.status})${stderr ? `: ${stderr}` : ""}${stdout ? `\n${stdout}` : ""}`
    );
  }
  return r.stdout || "";
}

function tryGit(args, opts = {}) {
  const r = spawnSync("git", args, { encoding: "utf8", ...opts });
  return { ok: r.status === 0, stdout: r.stdout || "", stderr: r.stderr || "" };
}

function repoSlug(repoUrl) {
  // Pull a stable directory name out of the URL
  const m =
    repoUrl.match(/[:/]([^/:]+)\/([^/]+?)(?:\.git)?$/) || [];
  if (m[1] && m[2]) return `${m[1]}__${m[2]}`;
  return slugify(repoUrl);
}

function cachePath(artifacts) {
  return path.join(artifacts.cache_dir, repoSlug(artifacts.repo));
}

function ensureCacheClone(artifacts) {
  const dir = cachePath(artifacts);
  if (!fs.existsSync(dir)) {
    fs.mkdirSync(path.dirname(dir), { recursive: true });
    info(`Cloning artifacts repo into ${dir}…`);
    const cloneEnv = buildGitEnv(artifacts);
    const r = spawnSync(
      "git",
      ["clone", artifacts.repo, dir],
      { stdio: "inherit", env: cloneEnv }
    );
    if (r.status !== 0) fail(`git clone failed (exit ${r.status})`);
  } else {
    // Refresh
    tryGit(["fetch", "--all", "--prune", "--tags"], { cwd: dir, env: buildGitEnv(artifacts) });
  }
  return dir;
}

function buildGitEnv(artifacts) {
  const env = { ...process.env };
  if (artifacts.auth.method === "pat_env") {
    const tok = process.env[artifacts.auth.pat_env_var];
    if (tok && /^https?:\/\//.test(artifacts.repo)) {
      // Use the token via an in-memory askpass helper script-free pattern:
      // git supports the URL form https://<token>@host/path which we apply
      // by adjusting GIT_ASKPASS via env if a helper isn't available.
      // Simpler: rely on user already having the token in their git creds,
      // or set GIT_HTTP_EXTRAHEADER.
      env.GIT_HTTP_EXTRAHEADER = `Authorization: Bearer ${tok}`;
    }
  }
  return env;
}

function pathPrefix(artifacts) {
  if (artifacts.mode === "per_project") return "";
  if (artifacts.mode === "per_team") {
    if (!artifacts.team_slug) fail("artifacts.team_slug required when mode is per_team");
    return `${artifacts.team_slug}/${artifacts.project_slug}`;
  }
  return artifacts.project_slug;
}

function branchName(artifacts, projectRoot, featureSlug) {
  if (artifacts.branch_strategy === "per_feature_slug") {
    return `${artifacts.project_slug}/${featureSlug}`;
  }
  // mirror_source — read source branch from the project's git
  const src = currentSourceBranch(projectRoot);
  return `${artifacts.project_slug}/${src || featureSlug}`;
}

function currentSourceBranch(projectRoot) {
  const r = tryGit(["rev-parse", "--abbrev-ref", "HEAD"], { cwd: projectRoot });
  if (!r.ok) return null;
  const b = r.stdout.trim();
  if (b === "HEAD") return null;
  return b;
}

function currentSourceSha(projectRoot) {
  const r = tryGit(["rev-parse", "--short", "HEAD"], { cwd: projectRoot });
  return r.ok ? r.stdout.trim() : "unknown";
}

function ensureBranch(cacheDir, branch, baseBranch) {
  const r = tryGit(["rev-parse", "--verify", `refs/heads/${branch}`], { cwd: cacheDir });
  if (r.ok) {
    git(["checkout", branch], { cwd: cacheDir });
    tryGit(["pull", "--ff-only", "origin", branch], { cwd: cacheDir });
    return;
  }
  // Try remote branch
  const rr = tryGit(["rev-parse", "--verify", `refs/remotes/origin/${branch}`], { cwd: cacheDir });
  if (rr.ok) {
    git(["checkout", "-B", branch, `origin/${branch}`], { cwd: cacheDir });
    return;
  }
  // Create from base
  const baseR = tryGit(["rev-parse", "--verify", `refs/remotes/origin/${baseBranch}`], { cwd: cacheDir });
  if (baseR.ok) {
    git(["checkout", "-B", branch, `origin/${baseBranch}`], { cwd: cacheDir });
  } else {
    git(["checkout", "-B", branch], { cwd: cacheDir });
  }
}

function copyDirRecursive(src, dest) {
  if (!fs.existsSync(src)) return;
  fs.mkdirSync(dest, { recursive: true });
  for (const entry of fs.readdirSync(src, { withFileTypes: true })) {
    const s = path.join(src, entry.name);
    const d = path.join(dest, entry.name);
    if (entry.isDirectory()) copyDirRecursive(s, d);
    else fs.copyFileSync(s, d);
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// Commit / push
// ──────────────────────────────────────────────────────────────────────────────
function buildCommitMessage({ project, feature, phases, model, tokens, sourceSha, verdict }) {
  const verbForm =
    verdict === "wip"
      ? "wip"
      : verdict === "skip"
        ? "skipped"
        : "approved";
  const head =
    phases.length === 1
      ? `[${project}] ${feature}: phase ${phases[0]} ${verbForm}`
      : `[${project}] ${feature}: phases ${phases.join(", ")} ${verbForm} (batch push)`;
  const lines = [head, ""];
  if (phases.length === 1 && model) {
    const tokIn = tokens?.input ? `${Math.round(tokens.input / 100) / 10}k` : "?";
    const tokOut = tokens?.output ? `${Math.round(tokens.output / 100) / 10}k` : "?";
    const cost = tokens?.estimated_cost || "?";
    lines.push(`model: ${model}  in: ${tokIn}  out: ${tokOut}  cost: ${cost}`);
  } else if (phases.length > 1) {
    lines.push("phases:");
    for (const p of phases) {
      lines.push(`  - ${p}`);
    }
  }
  if (sourceSha) lines.push(`source-sha: ${sourceSha}`);
  return lines.join("\n");
}

function approverIdentity(artifacts) {
  if (artifacts.approver_identity === "env") {
    const name = process.env.BMAD_APPROVER_NAME;
    const email = process.env.BMAD_APPROVER_EMAIL;
    if (name && email) return { name, email };
  }
  // git_config fallback
  const nameR = tryGit(["config", "user.name"]);
  const emailR = tryGit(["config", "user.email"]);
  return {
    name: (nameR.stdout || "").trim() || "BMAD User",
    email: (emailR.stdout || "").trim() || "bmad@users.noreply.github.com",
  };
}

function commitAndPush({ artifacts, cacheDir, branch, message }) {
  const ident = approverIdentity(artifacts);
  const env = {
    ...buildGitEnv(artifacts),
    GIT_AUTHOR_NAME: ident.name,
    GIT_AUTHOR_EMAIL: ident.email,
    GIT_COMMITTER_NAME: artifacts.attribution.bot_name,
    GIT_COMMITTER_EMAIL: artifacts.attribution.bot_email,
  };
  // Only commit if there are staged changes
  const status = tryGit(["status", "--porcelain"], { cwd: cacheDir });
  if (!status.stdout.trim()) {
    info("No changes to commit (idempotent no-op).");
    return null;
  }
  git(["add", "-A"], { cwd: cacheDir });
  const fullMsg = `${message}\n\nCo-authored-by: ${artifacts.attribution.bot_name} <${artifacts.attribution.bot_email}>\n`;
  git(["commit", "-m", fullMsg], { cwd: cacheDir, env });
  const sha = git(["rev-parse", "--short", "HEAD"], { cwd: cacheDir }).trim();
  const pushR = tryGit(["push", "-u", "origin", branch], { cwd: cacheDir, env });
  if (!pushR.ok) {
    fail(
      `Commit succeeded locally (${sha}) but push failed:\n${pushR.stderr}\nResolve and re-run: node scripts/sync-artifacts.mjs push --feature <slug>`
    );
  }
  return sha;
}

// ──────────────────────────────────────────────────────────────────────────────
// progress.yaml mutation helpers
// ──────────────────────────────────────────────────────────────────────────────
function progressPath(projectRoot, artifactDir, featureSlug) {
  return path.join(projectRoot, artifactDir, featureSlug, "progress.yaml");
}

function loadProgress(projectRoot, artifactDir, featureSlug) {
  const p = progressPath(projectRoot, artifactDir, featureSlug);
  return readYamlFile(p) || { feature: featureSlug, phases: {} };
}

function saveProgress(projectRoot, artifactDir, featureSlug, data) {
  const p = progressPath(projectRoot, artifactDir, featureSlug);
  fs.mkdirSync(path.dirname(p), { recursive: true });
  fs.writeFileSync(p, writeYaml(data, 0), "utf8");
}

function recordPushDecision(progress, phase, decision) {
  progress.phases ||= {};
  progress.phases[phase] ||= { status: "pending" };
  progress.phases[phase].push_decision = decision;
  progress.phases[phase].push_decision_at = new Date().toISOString();
}

// ──────────────────────────────────────────────────────────────────────────────
// Commands — Producer
// ──────────────────────────────────────────────────────────────────────────────
async function cmdInit(args) {
  const projectRoot = resolveProjectRoot();
  const { artifacts, artifactDir } = loadConfig(projectRoot);
  ensureEnabled(artifacts);
  const feature = required(args.flags, "feature");
  const cacheDir = ensureCacheClone(artifacts);
  const branch = branchName(artifacts, projectRoot, feature);
  ensureBranch(cacheDir, branch, artifacts.default_branch);
  const targetDir = path.join(cacheDir, pathPrefix(artifacts), feature);
  fs.mkdirSync(targetDir, { recursive: true });
  // Persist artifacts block in progress.yaml
  const progress = loadProgress(projectRoot, artifactDir, feature);
  progress.artifacts = {
    repo: artifacts.repo,
    branch,
    last_pushed_phase: progress.artifacts?.last_pushed_phase || null,
    last_pushed_sha: progress.artifacts?.last_pushed_sha || null,
    pending_push_queue: progress.artifacts?.pending_push_queue || [],
    session_prompt_disabled: false,
    pr_url: progress.artifacts?.pr_url || null,
  };
  saveProgress(projectRoot, artifactDir, feature, progress);
  ok(`Initialized artifacts branch:\n  branch:    ${branch}\n  cache:     ${cacheDir}\n  destination: ${path.relative(cacheDir, targetDir) || "."}`);
}

async function cmdPush(args) {
  const projectRoot = resolveProjectRoot();
  const { artifacts, artifactDir } = loadConfig(projectRoot);
  ensureEnabled(artifacts);
  const feature = required(args.flags, "feature");
  const phase = required(args.flags, "phase");
  const verdict = (args.flags.verdict || "approve").toString();

  const cacheDir = ensureCacheClone(artifacts);
  const branch = branchName(artifacts, projectRoot, feature);
  ensureBranch(cacheDir, branch, artifacts.default_branch);

  const srcDir = path.join(projectRoot, artifactDir, feature);
  if (!fs.existsSync(srcDir)) {
    fail(`Feature artifact directory not found: ${srcDir}`);
  }
  const destDir = path.join(cacheDir, pathPrefix(artifacts), feature);
  copyDirRecursive(srcDir, destDir);

  const progress = loadProgress(projectRoot, artifactDir, feature);
  const phaseEntry = progress.phases?.[phase] || {};
  const message = buildCommitMessage({
    project: artifacts.project_slug,
    feature,
    phases: [phase],
    model: phaseEntry.tokens?.model,
    tokens: phaseEntry.tokens,
    sourceSha: currentSourceSha(projectRoot),
    verdict: verdict === "approve" ? "approved" : verdict,
  });
  const sha = commitAndPush({ artifacts, cacheDir, branch, message });
  if (!sha) return;

  // Update local progress.yaml with the resolved SHA pin
  progress.artifacts = progress.artifacts || {};
  progress.artifacts.repo = artifacts.repo;
  progress.artifacts.branch = branch;
  progress.artifacts.last_pushed_phase = phase;
  progress.artifacts.last_pushed_sha = sha;
  progress.artifacts.pending_push_queue = (progress.artifacts.pending_push_queue || []).filter(
    (p) => p !== phase
  );
  progress.phases = progress.phases || {};
  progress.phases[phase] = progress.phases[phase] || {};
  progress.phases[phase].artifact_commit = sha;
  recordPushDecision(progress, phase, "Y");
  saveProgress(projectRoot, artifactDir, feature, progress);

  // Follow-up commit: pin progress.yaml so that `phase:<name>` selectors resolve
  // even when this is the last phase of an SDLC run (no later push to ride on).
  const pinSha = pinProgressFollowup({
    artifacts,
    cacheDir,
    branch,
    projectRoot,
    artifactDir,
    feature,
    phase,
    pushedSha: sha,
  });
  if (pinSha) {
    progress.artifacts.last_pushed_sha = pinSha;
    saveProgress(projectRoot, artifactDir, feature, progress);
  }

  ok(`Pushed ${phase} -> ${artifacts.repo}@${branch} (${pinSha || sha}).`);
}

function pinProgressFollowup({
  artifacts,
  cacheDir,
  branch,
  projectRoot,
  artifactDir,
  feature,
  phase,
  pushedSha,
}) {
  const srcProgress = path.join(projectRoot, artifactDir, feature, "progress.yaml");
  const destProgress = path.join(
    cacheDir,
    pathPrefix(artifacts),
    feature,
    "progress.yaml"
  );
  fs.mkdirSync(path.dirname(destProgress), { recursive: true });
  fs.copyFileSync(srcProgress, destProgress);
  const message =
    `[${artifacts.project_slug}] ${feature}: pin progress.yaml for ${phase} (${pushedSha})\n\n` +
    `Records artifact_commit so 'fetch --version phase:${phase}' resolves at any tag.`;
  return commitAndPush({ artifacts, cacheDir, branch, message });
}

async function cmdPushPending(args) {
  const projectRoot = resolveProjectRoot();
  const { artifacts, artifactDir } = loadConfig(projectRoot);
  ensureEnabled(artifacts);
  const feature = required(args.flags, "feature");

  const progress = loadProgress(projectRoot, artifactDir, feature);
  const queue = progress.artifacts?.pending_push_queue || [];
  if (queue.length === 0) {
    ok("Pending queue is empty — nothing to push.");
    return;
  }

  const cacheDir = ensureCacheClone(artifacts);
  const branch = branchName(artifacts, projectRoot, feature);
  ensureBranch(cacheDir, branch, artifacts.default_branch);
  const srcDir = path.join(projectRoot, artifactDir, feature);
  const destDir = path.join(cacheDir, pathPrefix(artifacts), feature);
  copyDirRecursive(srcDir, destDir);

  const message = buildCommitMessage({
    project: artifacts.project_slug,
    feature,
    phases: queue,
    model: null,
    tokens: null,
    sourceSha: currentSourceSha(projectRoot),
    verdict: "approve",
  });
  const sha = commitAndPush({ artifacts, cacheDir, branch, message });
  if (!sha) return;

  progress.artifacts.last_pushed_phase = queue[queue.length - 1];
  progress.artifacts.last_pushed_sha = sha;
  for (const p of queue) {
    progress.phases = progress.phases || {};
    progress.phases[p] = progress.phases[p] || {};
    progress.phases[p].artifact_commit = sha;
    recordPushDecision(progress, p, "Y");
  }
  progress.artifacts.pending_push_queue = [];
  saveProgress(projectRoot, artifactDir, feature, progress);

  // Follow-up pin so each phase's artifact_commit is fetchable by `phase:<n>`
  const pinSha = pinProgressFollowup({
    artifacts,
    cacheDir,
    branch,
    projectRoot,
    artifactDir,
    feature,
    phase: queue[queue.length - 1],
    pushedSha: sha,
  });
  if (pinSha) {
    progress.artifacts.last_pushed_sha = pinSha;
    saveProgress(projectRoot, artifactDir, feature, progress);
  }

  ok(`Pushed ${queue.length} pending phase(s) as one commit (${pinSha || sha}): ${queue.join(", ")}`);
}

async function cmdComplete(args) {
  const projectRoot = resolveProjectRoot();
  const { artifacts, artifactDir } = loadConfig(projectRoot);
  ensureEnabled(artifacts);
  const feature = required(args.flags, "feature");

  const cacheDir = ensureCacheClone(artifacts);
  const branch = branchName(artifacts, projectRoot, feature);
  ensureBranch(cacheDir, branch, artifacts.default_branch);

  const progress = loadProgress(projectRoot, artifactDir, feature);
  const epic = progress.jira?.epic_key || null;

  const title = `[${artifacts.project_slug}] ${feature}: SDLC complete${epic ? ` (EPIC ${epic})` : ""}`;
  const body =
    `Auto-generated PR by BMAD SDA.\n\n` +
    `- Project: ${artifacts.project_slug}\n` +
    `- Feature: ${feature}\n` +
    `- Branch:  ${branch}\n` +
    `- EPIC:    ${epic || "n/a"}\n\n` +
    `On merge, the validate-artifacts Action will tag this as the next vMAJOR.MINOR.PATCH release ` +
    `and update the project manifest at \`${pathPrefix(artifacts)}/.index.json\`.`;

  // Try gh first, fall back to printing a compare URL
  const ghCheck = spawnSync("gh", ["--version"], { encoding: "utf8" });
  if (ghCheck.status === 0) {
    const r = spawnSync(
      "gh",
      [
        "pr",
        "create",
        "--repo",
        repoOwnerNameFromUrl(artifacts.repo),
        "--head",
        branch,
        "--base",
        artifacts.default_branch,
        "--title",
        title,
        "--body",
        body,
      ],
      { cwd: cacheDir, stdio: "inherit", env: buildGitEnv(artifacts) }
    );
    if (r.status === 0) {
      progress.artifacts = progress.artifacts || {};
      progress.artifacts.pr_url = "see-gh-output";
      saveProgress(projectRoot, artifactDir, feature, progress);
      return;
    }
    warn("gh pr create failed; falling back to compare URL.");
  }
  const compare = compareUrl(artifacts.repo, artifacts.default_branch, branch);
  ok(`Open this URL to create the PR manually:\n  ${compare}`);
}

async function cmdStatus(args) {
  const projectRoot = resolveProjectRoot();
  const { artifacts, artifactDir } = loadConfig(projectRoot);
  ensureEnabled(artifacts);
  const feature = required(args.flags, "feature");

  const cacheDir = ensureCacheClone(artifacts);
  const branch = branchName(artifacts, projectRoot, feature);
  ensureBranch(cacheDir, branch, artifacts.default_branch);

  const srcDir = path.join(projectRoot, artifactDir, feature);
  const destDir = path.join(cacheDir, pathPrefix(artifacts), feature);

  const localFiles = listFiles(srcDir);
  const remoteFiles = listFiles(destDir);

  const allKeys = new Set([...Object.keys(localFiles), ...Object.keys(remoteFiles)]);
  const rows = [];
  for (const k of [...allKeys].sort()) {
    const l = localFiles[k];
    const r = remoteFiles[k];
    let state = "same";
    if (!r) state = "local-only";
    else if (!l) state = "remote-only";
    else if (l !== r) state = "modified";
    rows.push({ file: k, state });
  }
  const progress = loadProgress(projectRoot, artifactDir, feature);
  console.log(`Feature:  ${feature}`);
  console.log(`Branch:   ${branch}`);
  console.log(`Last push: ${progress.artifacts?.last_pushed_phase || "—"} @ ${progress.artifacts?.last_pushed_sha || "—"}`);
  console.log(`Pending:  [${(progress.artifacts?.pending_push_queue || []).join(", ")}]`);
  console.log("");
  if (rows.length === 0) {
    console.log("(no files)");
    return;
  }
  for (const row of rows) {
    console.log(`  ${row.state.padEnd(12)} ${row.file}`);
  }
}

// ──────────────────────────────────────────────────────────────────────────────
// Commands — Consumer
// ──────────────────────────────────────────────────────────────────────────────
async function cmdList(args) {
  const projectRoot = resolveProjectRoot();
  const { artifacts } = loadConfig(projectRoot);
  ensureEnabled(artifacts);
  const cacheDir = ensureCacheClone(artifacts);
  const projectFilter = args.flags.project || artifacts.project_slug;

  // Switch to default branch where the manifest lives
  ensureBranch(cacheDir, artifacts.default_branch, artifacts.default_branch);
  tryGit(["pull", "--ff-only", "origin", artifacts.default_branch], { cwd: cacheDir, env: buildGitEnv(artifacts) });

  const indexPath = path.join(cacheDir, pathPrefix(artifacts), ".index.json");
  if (!fs.existsSync(indexPath)) {
    warn(
      `No manifest at ${path.relative(cacheDir, indexPath)} — falling back to live repo scan. ` +
        `Add the validate-artifacts.yml Action to your artifacts repo to keep this fresh.`
    );
    listFromRepoScan(cacheDir, artifacts, projectFilter, args.flags.json);
    return;
  }
  const manifest = JSON.parse(fs.readFileSync(indexPath, "utf8"));
  if (args.flags.json) {
    console.log(JSON.stringify(manifest, null, 2));
    return;
  }
  console.log(`Project: ${manifest.project} (updated ${manifest.updated_at || "—"})`);
  console.log("");
  const rows = Object.entries(manifest.features || {});
  if (rows.length === 0) {
    console.log("(no features)");
    return;
  }
  console.log(
    "  feature".padEnd(50) + "latest".padEnd(12) + "merged_at".padEnd(28) + "in-flight"
  );
  console.log("  " + "─".repeat(96));
  for (const [name, info] of rows) {
    console.log(
      "  " +
        name.padEnd(48) +
        (info.latest || "—").padEnd(12) +
        (info.merged_at || "—").padEnd(28) +
        (info.in_flight_branch || "—")
    );
  }
}

function listFromRepoScan(cacheDir, artifacts, _projectFilter, asJson) {
  const root = path.join(cacheDir, pathPrefix(artifacts));
  if (!fs.existsSync(root)) {
    console.log("(no features)");
    return;
  }
  const features = fs
    .readdirSync(root, { withFileTypes: true })
    .filter((d) => d.isDirectory() && !d.name.startsWith("."))
    .map((d) => d.name);
  // Match tags artifacts/<project>/<feature>/vX.Y.Z
  const tagsR = tryGit(["tag", "-l", `artifacts/${artifacts.project_slug}/*/v*`], { cwd: cacheDir });
  const tags = tagsR.stdout.split("\n").filter(Boolean);
  const latestByFeature = {};
  for (const t of tags) {
    const m = t.match(/^artifacts\/[^/]+\/([^/]+)\/v(\d+)\.(\d+)\.(\d+)$/);
    if (!m) continue;
    const f = m[1];
    const v = `v${m[2]}.${m[3]}.${m[4]}`;
    const num = parseInt(m[2]) * 1e6 + parseInt(m[3]) * 1e3 + parseInt(m[4]);
    if (!latestByFeature[f] || latestByFeature[f].num < num) {
      latestByFeature[f] = { v, num };
    }
  }
  const out = {};
  for (const f of features) {
    out[f] = { latest: latestByFeature[f]?.v || null };
  }
  if (asJson) {
    console.log(JSON.stringify({ project: artifacts.project_slug, features: out }, null, 2));
    return;
  }
  console.log(`Project: ${artifacts.project_slug} (live scan, no manifest)`);
  console.log("");
  console.log("  feature".padEnd(50) + "latest");
  console.log("  " + "─".repeat(60));
  for (const [name, info] of Object.entries(out)) {
    console.log("  " + name.padEnd(48) + (info.latest || "—"));
  }
}

async function cmdVersions(args) {
  const projectRoot = resolveProjectRoot();
  const { artifacts } = loadConfig(projectRoot);
  ensureEnabled(artifacts);
  const feature = required(args.flags, "feature");
  const cacheDir = ensureCacheClone(artifacts);
  const tagsR = tryGit(
    ["tag", "-l", `artifacts/${artifacts.project_slug}/${feature}/v*`, "--sort=-v:refname"],
    { cwd: cacheDir }
  );
  const tags = tagsR.stdout.split("\n").filter(Boolean);
  const branch = branchName(artifacts, projectRoot, feature);
  const branchR = tryGit(["rev-parse", "--short", `origin/${branch}`], { cwd: cacheDir });
  console.log(`Feature: ${feature}`);
  console.log("");
  console.log("Tags (newest first):");
  for (const t of tags) console.log(`  ${t}`);
  if (tags.length === 0) console.log("  (no tags yet — feature not released)");
  console.log("");
  console.log(`In-flight branch: ${branch} -> ${branchR.ok ? branchR.stdout.trim() : "(not on remote)"}`);
}

async function cmdFetch(args) {
  const projectRoot = resolveProjectRoot();
  const { artifacts, artifactDir } = loadConfig(projectRoot);
  ensureEnabled(artifacts);
  const feature = required(args.flags, "feature");
  const version = (args.flags.version || "latest").toString();
  const dest =
    args.flags.dest || path.join(projectRoot, artifactDir, feature);

  const cacheDir = ensureCacheClone(artifacts);
  const ref = await resolveVersionRef({
    cacheDir,
    artifacts,
    projectRoot,
    feature,
    version,
  });
  // Checkout the ref (detached) and copy files
  const stash = "_bmad-fetch-tmp";
  git(["checkout", "-q", ref], { cwd: cacheDir, env: buildGitEnv(artifacts) });
  try {
    const featurePath = path.join(cacheDir, pathPrefix(artifacts), feature);
    if (!fs.existsSync(featurePath)) {
      fail(`Feature path not present at ${ref}: ${pathPrefix(artifacts)}/${feature}`);
    }
    fs.mkdirSync(dest, { recursive: true });
    copyDirRecursive(featurePath, dest);
    ok(`Fetched ${feature}@${version} (${ref}) -> ${dest}`);
  } finally {
    // Best-effort restore to default branch
    tryGit(["checkout", "-q", artifacts.default_branch], { cwd: cacheDir });
    void stash;
  }
}

async function cmdShow(args) {
  const projectRoot = resolveProjectRoot();
  const { artifacts } = loadConfig(projectRoot);
  ensureEnabled(artifacts);
  const feature = required(args.flags, "feature");
  const artifact = required(args.flags, "artifact");
  const version = (args.flags.version || "latest").toString();
  const cacheDir = ensureCacheClone(artifacts);
  const ref = await resolveVersionRef({
    cacheDir,
    artifacts,
    projectRoot,
    feature,
    version,
  });
  const filePath = `${pathPrefix(artifacts)}/${feature}/${artifact}`.replace(/\/+/, "/").replace(/^\//, "");
  const r = tryGit(["show", `${ref}:${filePath}`], { cwd: cacheDir });
  if (!r.ok) fail(`Cannot read ${filePath} at ${ref}: ${r.stderr.trim()}`);
  process.stdout.write(r.stdout);
}

async function cmdCheckout(args) {
  // Same as fetch but writes into the working .sdlc/<feature>/ deliberately
  return cmdFetch(args);
}

async function resolveVersionRef({ cacheDir, artifacts, projectRoot, feature, version }) {
  const env = buildGitEnv(artifacts);
  // 1) latest alias
  if (version === "latest") {
    const latestTag = `artifacts/${artifacts.project_slug}/${feature}/latest`;
    const r = tryGit(["rev-parse", "--verify", latestTag], { cwd: cacheDir, env });
    if (r.ok) return latestTag;
    // Fallback: highest semver tag for this feature
    const tagsR = tryGit(
      [
        "tag",
        "-l",
        `artifacts/${artifacts.project_slug}/${feature}/v*`,
        "--sort=-v:refname",
      ],
      { cwd: cacheDir, env }
    );
    const top = tagsR.stdout.split("\n").filter(Boolean)[0];
    if (top) return top;
    fail(`No released versions for ${feature}. Try --version branch:<name> for in-flight work.`);
  }
  // 2) explicit semver
  if (/^v\d+\.\d+\.\d+$/.test(version)) {
    const tag = `artifacts/${artifacts.project_slug}/${feature}/${version}`;
    const r = tryGit(["rev-parse", "--verify", tag], { cwd: cacheDir, env });
    if (r.ok) return tag;
    fail(`Tag not found: ${tag}`);
  }
  // 3) branch:<n>
  if (version.startsWith("branch:")) {
    const b = version.slice("branch:".length);
    const ref = `origin/${b}`;
    const r = tryGit(["rev-parse", "--verify", ref], { cwd: cacheDir, env });
    if (r.ok) return ref;
    fail(`Branch not found on remote: ${b}`);
  }
  // 4) phase:<name> — requires reading progress.yaml at the resolved 'latest' first
  if (version.startsWith("phase:")) {
    const phase = version.slice("phase:".length);
    const latestRef = await resolveVersionRef({
      cacheDir,
      artifacts,
      projectRoot,
      feature,
      version: "latest",
    });
    const progressFile = `${pathPrefix(artifacts)}/${feature}/progress.yaml`;
    const r = tryGit(["show", `${latestRef}:${progressFile}`], { cwd: cacheDir, env });
    if (!r.ok)
      fail(`Cannot read progress.yaml at ${latestRef} to resolve phase pin.`);
    const prog = parseYaml(r.stdout) || {};
    const sha = prog.phases?.[phase]?.artifact_commit;
    if (!sha) fail(`No artifact_commit for phase '${phase}' in latest progress.yaml.`);
    return sha;
  }
  // 5) raw SHA
  const r = tryGit(["rev-parse", "--verify", version], { cwd: cacheDir, env });
  if (r.ok) return version;
  fail(`Cannot resolve version selector: ${version}`);
  return version; // unreachable
}

// ──────────────────────────────────────────────────────────────────────────────
// Misc helpers
// ──────────────────────────────────────────────────────────────────────────────
function listFiles(dir, prefix = "") {
  const out = {};
  if (!fs.existsSync(dir)) return out;
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const rel = prefix ? `${prefix}/${entry.name}` : entry.name;
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      Object.assign(out, listFiles(full, rel));
    } else {
      const buf = fs.readFileSync(full);
      out[rel] = hashBytes(buf);
    }
  }
  return out;
}

function hashBytes(buf) {
  // Small non-crypto hash to avoid pulling Node's crypto for a simple diff
  let h = 5381;
  for (let i = 0; i < buf.length; i++) {
    h = ((h * 33) ^ buf[i]) >>> 0;
  }
  return h.toString(16);
}

function repoOwnerNameFromUrl(url) {
  const m =
    url.match(/[:/]([^/:]+)\/([^/]+?)(?:\.git)?$/) || [];
  if (m[1] && m[2]) return `${m[1]}/${m[2]}`;
  return url;
}

function compareUrl(repoUrl, base, head) {
  const slug = repoOwnerNameFromUrl(repoUrl);
  return `https://github.com/${slug}/compare/${encodeURIComponent(base)}...${encodeURIComponent(head)}?expand=1`;
}

function required(flags, name) {
  const v = flags[name];
  if (!v || v === true) fail(`Missing required flag: --${name}`);
  return v;
}

function info(msg) {
  console.error(`[bmad-sda] ${msg}`);
}
function ok(msg) {
  console.log(`[bmad-sda] ${msg}`);
}
function warn(msg) {
  console.error(`[bmad-sda] WARN: ${msg}`);
}
function fail(msg) {
  console.error(`[bmad-sda] ERROR: ${msg}`);
  process.exit(1);
}

// ──────────────────────────────────────────────────────────────────────────────
// Entry point
// ──────────────────────────────────────────────────────────────────────────────
async function main() {
  const argv = process.argv.slice(2);
  const cmd = argv[0];
  const rest = parseArgs(argv.slice(1));
  if (!cmd || cmd === "help" || cmd === "--help" || cmd === "-h") {
    printHelp();
    return;
  }
  const dispatch = {
    init: cmdInit,
    push: cmdPush,
    "push-pending": cmdPushPending,
    complete: cmdComplete,
    status: cmdStatus,
    list: cmdList,
    versions: cmdVersions,
    fetch: cmdFetch,
    show: cmdShow,
    checkout: cmdCheckout,
  };
  const fn = dispatch[cmd];
  if (!fn) {
    console.error(`Unknown command: ${cmd}\n`);
    printHelp();
    process.exit(1);
  }
  await fn(rest);
}

function printHelp() {
  console.log(
    `BMAD SDA — sync-artifacts

Producer (called by orchestrator):
  init          --feature <slug>
  push          --feature <slug> --phase <name> [--verdict approve|wip|skip|stop]
  push-pending  --feature <slug>
  complete      --feature <slug>
  status        --feature <slug>

Consumer (used by anyone):
  list          [--project <slug>] [--json]
  versions      --feature <slug>
  fetch         --feature <slug> [--version latest|vX.Y.Z|<sha>|branch:<n>|phase:<name>] [--dest <path>]
  show          --feature <slug> --artifact <file> [--version ...]
  checkout      --feature <slug> --version <selector>

Configuration: .sdlc/config.yaml -> artifacts: section (see bmad-sda-orchestrate/resources/config-schema.md).
`
  );
}

main().catch((err) => {
  console.error(err.message || err);
  process.exit(1);
});
