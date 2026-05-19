#!/usr/bin/env bash
# install.sh — BMAD SDLC Automation Module installer
#
# Checks prerequisites, locates (or clones) the SDA module, then delegates
# all setup logic to scripts/init-sda.mjs.
#
# USAGE
#   ./install.sh [OPTIONS]
#
#   Interactive (prompts for everything):
#     ./install.sh
#
#   Non-interactive (CI / one-liner):
#     ./install.sh --yes --dir=/path/to/app --preset=ruby-react
#
#   One-liner (run remotely before cloning):
#     curl -fsSL <raw-url>/install.sh | bash -s -- --yes \
#       --git-url=https://github.com/your-org/bmad-sdlc-module.git \
#       --clone-to=~/code/bmad/bmad-sdlc-module \
#       --dir=/path/to/app --preset=ruby-react
#
# OPTIONS (all forwarded to init-sda.mjs)
#   --yes                 Non-interactive; accept defaults
#   --dir=PATH            Target application root where .sdlc/ will be created
#   --preset=NAME         Stack preset: ruby-react | python-react | python-api
#   --tools=IDS           BMad tools to wire (e.g. cursor, claude-code, none)
#   --bmad-dir=PATH       Where to write the _bmad/ directory (defaults to --dir)
#   --custom-source=PATH  Explicit SDA module path passed to bmad-method install
#   --git-url=URL         Override SDA Git URL for the no-npm clone fallback
#   --clone-to=PATH       Destination for the git clone (no-npm fallback)
#   --force               Overwrite an existing .sdlc/config.yaml
#   --artifacts           Enable artifact versioning ledger
#   --no-artifacts        Skip artifact ledger prompt
#   --artifacts-repo=URL  Artifacts repo URL
#   --artifacts-mode=M    org_wide | per_project | per_team
#   --artifacts-project=S Project slug for the artifacts repo
#   --artifacts-team=S    Team slug (required when mode=per_team)
#   --artifacts-auth=M    ssh | app | pat
#
# ENVIRONMENT
#   BMAD_SDLC_GIT_URL          Default Git URL for no-npm fallback clone
#   BMAD_SDA_TARGET            Same as --dir
#   BMAD_SDA_BMAD_DIR          Same as --bmad-dir
#   BMAD_SDA_CUSTOM_SOURCE     Same as --custom-source
#   BMAD_SDA_TOOLS             Same as --tools
#   BMAD_SDA_PRESET            Same as --preset
#   BMAD_ARTIFACTS_REPO        Same as --artifacts-repo
#   BMAD_ARTIFACTS_MODE        Same as --artifacts-mode
#   BMAD_ARTIFACTS_PROJECT     Same as --artifacts-project
#   BMAD_ARTIFACTS_TEAM        Same as --artifacts-team
#   BMAD_ARTIFACTS_AUTH        Same as --artifacts-auth

set -euo pipefail

# ──────────────────────────────────────────────
# Helpers
# ──────────────────────────────────────────────

RED='\033[0;31m'; YELLOW='\033[1;33m'; GREEN='\033[0;32m'; BOLD='\033[1m'; RESET='\033[0m'

info()    { printf "${GREEN}▶${RESET}  %s\n" "$*"; }
warn()    { printf "${YELLOW}⚠${RESET}  %s\n" "$*"; }
error()   { printf "${RED}✖${RESET}  %s\n" "$*" >&2; }
die()     { error "$*"; exit 1; }
section() { printf "\n${BOLD}%s${RESET}\n" "$*"; }

# ──────────────────────────────────────────────
# Locate script / SDA module root
# ──────────────────────────────────────────────

# When sourced via curl | bash the script may have no path; $SDA_MODULE_DIR
# will remain empty and the no-npm git-clone path handles it.
SCRIPT_DIR=""
if [[ -n "${BASH_SOURCE[0]:-}" && "${BASH_SOURCE[0]}" != "bash" ]]; then
  SCRIPT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
fi

# Confirm this looks like the SDA module root (has the orchestrate skill).
_is_sda_root() {
  [[ -d "$1/bmad-sda-orchestrate" && -f "$1/scripts/init-sda.mjs" ]]
}

SDA_ROOT=""
if [[ -n "$SCRIPT_DIR" ]] && _is_sda_root "$SCRIPT_DIR"; then
  SDA_ROOT="$SCRIPT_DIR"
fi

# ──────────────────────────────────────────────
# Prerequisite checks
# ──────────────────────────────────────────────

section "Checking prerequisites"

# Node.js 20+
if ! command -v node &>/dev/null; then
  die "Node.js is not on PATH. Install Node.js 20+ from https://nodejs.org and re-run."
fi

NODE_VERSION="$(node --version 2>/dev/null | sed 's/v//')"
NODE_MAJOR="$(echo "$NODE_VERSION" | cut -d. -f1)"
if [[ "$NODE_MAJOR" -lt 20 ]]; then
  die "Node.js 20+ is required (found v${NODE_VERSION}). Upgrade from https://nodejs.org."
fi
info "Node.js v${NODE_VERSION} ✓"

# git (needed for clone fallback and branch operations)
if ! command -v git &>/dev/null; then
  warn "git not found on PATH. The no-npm clone fallback will not work."
else
  info "git $(git --version | awk '{print $3}') ✓"
fi

# npm (optional — init-sda.mjs has a graceful no-npm path)
if command -v npm &>/dev/null; then
  info "npm $(npm --version) ✓"
else
  warn "npm not found. The wizard will fall back to git clone for the SDA module."
fi

# ──────────────────────────────────────────────
# Locate or clone SDA module (when running remotely)
# ──────────────────────────────────────────────

# Parse --clone-to and --git-url early so we can do a pre-flight clone if
# the script was piped in and SDA_ROOT is not yet set.
_CLONE_TO=""
_GIT_URL="${BMAD_SDLC_GIT_URL:-}"

for arg in "$@"; do
  case "$arg" in
    --clone-to=*) _CLONE_TO="${arg#*=}" ;;
    --git-url=*)  _GIT_URL="${arg#*=}"  ;;
  esac
done

if [[ -z "$SDA_ROOT" ]]; then
  section "Locating SDA module"
  if [[ -n "$_CLONE_TO" && -n "$_GIT_URL" ]]; then
    if _is_sda_root "$_CLONE_TO"; then
      info "Using existing clone at $_CLONE_TO"
      SDA_ROOT="$_CLONE_TO"
    else
      info "Cloning SDA module from $_GIT_URL → $_CLONE_TO"
      git clone "$_GIT_URL" "$_CLONE_TO"
      SDA_ROOT="$_CLONE_TO"
    fi
  elif [[ -n "$_CLONE_TO" ]] && _is_sda_root "$_CLONE_TO"; then
    info "Using existing clone at $_CLONE_TO"
    SDA_ROOT="$_CLONE_TO"
  else
    die "Cannot locate the SDA module. Re-run from a clone of bmad-sdlc-module, or pass --git-url=<url> --clone-to=<dest>."
  fi
fi

info "SDA module: $SDA_ROOT"

# ──────────────────────────────────────────────
# Delegate to init-sda.mjs
# ──────────────────────────────────────────────

section "Running BMAD SDLC setup wizard"
echo ""

exec node "$SDA_ROOT/scripts/init-sda.mjs" "$@"
