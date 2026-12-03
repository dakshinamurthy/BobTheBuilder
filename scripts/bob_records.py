"""Reads each feature's .sdlc/<feature>/progress.yaml and retro.md into the numbers the dashboard shows.

Field meanings are in bob/resources/metrics.md. A value the record doesn't hold is None, never a guess.
"""
import datetime as dt
import glob
import os
import re

import yaml

PHASES = ["prototype", "spec", "design", "security", "plan", "build", "verify", "review"]
DONE = {"completed", "done"}


def read_features(project):
    """One entry per .sdlc/<feature>/, or the reason its record can't be read."""
    features = []
    for path in sorted(glob.glob(os.path.join(project, ".sdlc", "*", "progress.yaml"))):
        folder = os.path.dirname(path)
        entry = {"name": os.path.basename(folder), "retro": read_retro(folder)}
        try:
            with open(path) as f:
                progress = yaml.safe_load(f) or {}
        except yaml.YAMLError as error:
            # A broken record is itself something a manager should see, so it is shown, not skipped.
            mark = getattr(error, "problem_mark", None)
            entry["error"] = f"progress.yaml is not valid YAML (line {mark.line + 1 if mark else '?'})"
            features.append(entry)
            continue
        entry.update(summarise(progress))
        features.append(entry)
    return features


def summarise(progress):
    feature = progress.get("feature") if isinstance(progress.get("feature"), dict) else {}
    phases = progress.get("phases") or {}
    log = [e for e in progress.get("autonomy_log") or [] if isinstance(e, dict)]
    tasks = ((phases.get("build") or {}).get("tasks")) or {}
    return {
        "statuses": {name: (phases.get(name) or {}).get("status", "—") for name in PHASES if name in phases},
        "durations": {name: duration(phases.get(name) or {}) for name in PHASES if name in phases},
        "tasks": (sum(1 for t in tasks.values() if isinstance(t, dict) and t.get("status") in DONE), len(tasks)),
        "mode": (progress.get("autonomy") or {}).get("mode", "—"),
        "lane": feature.get("lane") or progress.get("lane") or "full",
        "outcome": outcome(feature, phases),
        "lead_days": lead_days(feature, phases),
        "sessions": [str(s)[:8] for s in feature.get("sessions") or []],
        "gates": gate_numbers(log),
        "rework": rework(phases, progress),
        "waivers": sum(1 for p in phases.values() if isinstance(p, dict) and (p.get("definition_of_done") or {}).get("waived") is True),
        "escaped": len(progress.get("escaped_defects") or []),
    }


def when(value):
    """A YAML date or date-time as an aware datetime; None when absent or unreadable."""
    if isinstance(value, dt.datetime):
        return value if value.tzinfo else value.replace(tzinfo=dt.timezone.utc)
    if isinstance(value, dt.date):
        return dt.datetime(value.year, value.month, value.day, tzinfo=dt.timezone.utc)
    if isinstance(value, str):
        try:
            return when(dt.datetime.fromisoformat(value.replace("Z", "+00:00")))
        except ValueError:
            return None
    return None


def days_between(start, end):
    start, end = when(start), when(end)
    if not start or not end:
        return None
    return max((end - start).total_seconds() / 86400, 0)


def duration(phase):
    return days_between(phase.get("started_at"), phase.get("completed_at"))


def outcome(feature, phases):
    if feature.get("outcome"):
        return feature["outcome"]
    # Older records have no outcome field: a completed review or verify is the nearest sign of shipping.
    finished = any((phases.get(p) or {}).get("status") in DONE for p in ("review", "verify"))
    return "shipped" if finished else "in_progress"


def lead_days(feature, phases):
    end = feature.get("merged_at") or feature.get("ended_at")
    if not end:
        ends = [when((p or {}).get("completed_at")) for p in phases.values() if isinstance(p, dict)]
        ends = [e for e in ends if e]
        end = max(ends) if ends and outcome(feature, phases) != "in_progress" else None
    return days_between(feature.get("started_at"), end)


def gate_numbers(log):
    """Who decided, how long people kept the work waiting, and how often the user reversed the agent."""
    by_agent = [e for e in log if e.get("by") == "agent"]
    waits = [days_between(e.get("asked_at"), e.get("at") or e.get("answered")) for e in log if e.get("by") == "user"]
    waits = [w for w in waits if w is not None]
    return {
        "agent": len(by_agent),
        "user": sum(1 for e in log if e.get("by") == "user"),
        "overridden": sum(1 for e in by_agent if e.get("overridden") is True),
        "wait_days": sum(waits) if waits else None,
    }


def rework(phases, progress):
    versions = len(((phases.get("prototype") or {}).get("versions")) or [])
    return max(versions - 1, 0) + len(progress.get("back_propagation_log") or [])


def read_retro(folder):
    """The first three findings, and the 'Change for next time' actions not yet marked landed."""
    path = os.path.join(folder, "retro.md")
    if not os.path.exists(path):
        return None
    findings, open_actions, section = [], 0, ""
    with open(path) as f:
        for line in f:
            if line.startswith("#"):
                section = line.lower()
            elif line.startswith("- "):
                findings.append(line[2:].strip())
                if "change for next time" in section and not re.search(r"\(landed:", line):
                    open_actions += 1
    return {"findings": findings[:3], "open_actions": open_actions}
