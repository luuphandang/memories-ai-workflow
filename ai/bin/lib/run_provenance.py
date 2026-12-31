"""Versioned, content-free provenance for local agent invocations."""
from __future__ import annotations

import hashlib
import json
import os
import re
from pathlib import Path
import subprocess
import uuid

_active: dict = {}


def claude_metadata(output: str) -> tuple[str | None, str, dict]:
    session_id, final_text, usage = None, "", {}
    for line in output.splitlines():
        try:
            event = json.loads(line)
        except ValueError:
            continue
        if not isinstance(event, dict):
            continue
        session_id = event.get("session_id") or session_id
        if event.get("type") == "result":
            if isinstance(event.get("result"), str):
                final_text = event["result"]
            usage = dict(event.get("usage") or {})
            for key in ("total_cost_usd", "duration_ms", "duration_api_ms", "num_turns"):
                if key in event:
                    usage[key] = event[key]
    return session_id, final_text, usage


def digest(path: Path) -> str | None:
    return hashlib.sha256(path.read_bytes()).hexdigest() if path.is_file() else None


def start_run(task_id: str, phase: str, agent: str, command: str, prompt: str, context: dict, *, caveman_enabled: bool = False) -> dict:
    from .ai_common import AI_ROOT, ROOT, now_iso, read_yaml, runtime_dir, write_json, dirty_worktree_hash, git_value
    task_dir = AI_ROOT / "tasks" / task_id
    task = read_yaml(task_dir / "task.yaml")
    state = read_yaml(task_dir / "state.yaml")
    package = {}
    for folder in ("bin", "config", "agents", "shared", "schemas"):
        for path in sorted((AI_ROOT / folder).rglob("*")):
            if path.is_file() and "__pycache__" not in path.parts and path.suffix != ".pyc" and path.name != "settings.local.json" and not path.name.startswith(".env"):
                package[str(path.relative_to(ROOT))] = digest(path)
    version = None
    # A custom command may be a fake/wrapper with side effects: never probe it.
    if command == agent:
        try:
            result = subprocess.run([command, "--version"], capture_output=True, text=True, timeout=5, check=False)
            if result.returncode == 0:
                version = result.stdout.strip()[:200] or None
        except (OSError, subprocess.TimeoutExpired):
            pass
    requested_model = None
    if agent == "codex":
        # Only the top-level default, not an assertion about effective CLI config.
        top_level = (AI_ROOT / "config/codex/config.toml").read_text().split("\n[", 1)[0]
        match = re.search(r'^model\s*=\s*("[^"\n]*")\s*$', top_level, re.MULTILINE)
        if match:
            requested_model = json.loads(match.group(1))
    run_id = str(uuid.uuid4())
    manifest = {
        "schema_version": 1, "run_id": run_id, "task_id": task_id, "phase": phase,
        "agent": agent, "started_at": now_iso(), "status": "started",
        "implementation_cycle": state.get("implementation_cycle"), "change_cycle": state.get("change_cycle"),
        "runner_head": git_value(ROOT, ["rev-parse", "HEAD"]),
        "runner_package_sha256": hashlib.sha256(json.dumps(package, sort_keys=True).encode()).hexdigest(),
        "runner_files": package,
        "cli": {"command_name": Path(command).name, "version": version, "version_status": "known" if version else "unknown"},
        "model": {"requested": requested_model, "requested_source": "repository_config_only" if requested_model else "unknown", "observed": [], "status": "unknown"},
        "prompt_sha256": hashlib.sha256(prompt.encode()).hexdigest(),
        "context_lock_sha256": digest(task_dir / "context.lock.json"),
        "execution_plan_sha256": digest(task_dir / "execution-plan.json"),
        "requirements": {name: digest(ROOT / name) for name in context.get("requirements", [])},
        "skills": context.get("skills", {}).get("locked", {}),
        "tool_modes": {**{name: context.get(name, {}).get("mode", "unknown") for name in ("codegraph", "serena")}, "caveman_configured": os.environ.get("AI_CAVEMAN_MODE", "auto"), "caveman_enabled": caveman_enabled},
        "repositories": {item["repo"]: {"head": git_value(ROOT / item["path"], ["rev-parse", "HEAD"]), "dirty_snapshot_sha256": dirty_worktree_hash(ROOT / item["path"])} for item in task.get("worktrees", [])},
    }
    path = runtime_dir(task_id) / "metrics" / "runs" / f"{run_id}.json"
    write_json(path, manifest)
    _active.clear()
    _active.update(task_id=task_id, path=path, manifest=manifest)
    return manifest


def observe_output(output: str) -> None:
    if not _active:
        return
    models = set(_active["manifest"]["model"]["observed"])
    for line in output.splitlines():
        try:
            event = json.loads(line)
        except ValueError:
            continue
        if not isinstance(event, dict):
            continue
        # Only transport/control metadata, never arbitrary assistant prose.
        if event.get("type") in {"system", "result", "thread.started", "turn.started", "turn.completed"}:
            if isinstance(event.get("model"), str):
                models.add(event["model"])
            if isinstance(event.get("modelUsage"), dict):
                models.update(event["modelUsage"])
    _active["manifest"]["model"].update(observed=sorted(models), status="observed" if models else "unknown")


def enrich_metric(task_id: str, event: dict) -> dict:
    from .ai_common import now_iso, write_json
    event = {**event, "schema_version": 2, "event_id": str(uuid.uuid4())}
    usage = event.get("usage") or {}
    event["metric_sources"] = {"usage": "agent_cli" if usage else "unknown", "cost": "agent_cli_reported" if usage.get("total_cost_usd") is not None else "unknown"}
    if _active.get("task_id") == task_id:
        manifest = _active["manifest"]
        manifest.update(status=event.get("status", "unknown"), finished_at=now_iso())
        write_json(_active["path"], manifest)
        event.update(run_id=manifest["run_id"], provenance_path=str(_active["path"].name), model=manifest["model"])
    return event
