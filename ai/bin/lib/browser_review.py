"""Corroborate browser review from this Codex invocation's actual MCP events."""
from __future__ import annotations

import hashlib
import json
from pathlib import Path
import subprocess
from urllib.parse import urlsplit, urlunsplit

INTERACTIONS = {"browser_click", "browser_type", "browser_fill_form", "browser_press_key", "browser_select_option", "browser_drag", "browser_hover"}
OBSERVATIONS = {"browser_snapshot", "browser_take_screenshot"}


def browser_preflight(command: str) -> bool:
    # Do not probe custom wrappers/fakes, which need not implement CLI subcommands.
    if command != "codex":
        return True
    try:
        result = subprocess.run([command, "mcp", "list", "--json"], capture_output=True, text=True, timeout=15, check=False)
        servers = json.loads(result.stdout) if result.returncode == 0 else []
        return any(item.get("name") == "playwright" and item.get("enabled") is True for item in servers)
    except (OSError, ValueError, subprocess.TimeoutExpired, AttributeError):
        return False


def browser_events(output: str) -> list[dict]:
    events = []
    for line in output.splitlines():
        try:
            event = json.loads(line)
        except ValueError:
            continue
        if not isinstance(event, dict) or event.get("type") != "item.completed":
            continue
        item = event.get("item")
        if not isinstance(item, dict) or item.get("type") != "mcp_tool_call" or item.get("server") != "playwright":
            continue
        result = item.get("result") or {}
        success = item.get("status") == "completed" and not item.get("error") and isinstance(result, dict) and not result.get("isError") and not result.get("is_error")
        args = item.get("arguments") or {}
        args = args if isinstance(args, dict) else {}
        url = urlsplit(str(args.get("url", "")))
        # No query, credentials, typed input, DOM, cookies or response body in the proof.
        local = url.scheme in {"http", "https"} and url.hostname in {"localhost", "127.0.0.1", "::1"}
        events.append({"tool": item.get("tool"), "success": success, "local_url": urlunsplit((url.scheme, url.netloc.rsplit("@", 1)[-1], url.path, "", "")) if local else None})
    return events


def verified_session(events: list[dict]) -> bool:
    reset = opened = interacted = False
    for item in events:
        tool = item.get("tool")
        if tool in {"browser_close", "browser_tabs"}:
            reset = tool == "browser_close" and item.get("success") is True
            opened = interacted = False
            continue
        if not item.get("success"):
            continue
        if tool == "browser_navigate":
            opened = reset and bool(item.get("local_url"))
            interacted = False
        elif opened and tool in INTERACTIONS:
            interacted = True
        elif opened and interacted and tool in OBSERVATIONS:
            return True
    return False


def write_browser_proof(task_id: str, cycle: int, output: str, revisions: dict) -> dict:
    from .ai_common import runtime_dir, write_json, ROOT
    events = browser_events(output)
    status = "verified" if verified_session(events) else "missing"
    path = runtime_dir(task_id) / "exchange" / f"codex-browser-review-{cycle:03d}.json"
    write_json(path, {"review_cycle": cycle, "reviewed_revisions": revisions, "events": events})
    return {"status": status, "review_cycle": cycle, "trace_path": str(path.relative_to(ROOT)), "trace_sha256": hashlib.sha256(path.read_bytes()).hexdigest()}


def browser_errors(task_id: str, state: dict, review: dict, inventory: dict) -> list[str]:
    if not inventory.get("frontend"):
        return []
    from .ai_common import runtime_dir, ROOT
    proof = review.get("browser_verification") or {}
    cycle = int(state.get("review_cycle", 0))
    path = runtime_dir(task_id) / "exchange" / f"codex-browser-review-{cycle:03d}.json"
    if proof.get("status") != "verified" or proof.get("review_cycle") != cycle or proof.get("trace_path") != str(path.relative_to(ROOT)) or not path.is_file():
        return ["frontend requires browser open, interaction and observation in this reviewer invocation"]
    if hashlib.sha256(path.read_bytes()).hexdigest() != proof.get("trace_sha256"):
        return ["reviewer browser trace hash mismatch"]
    try:
        trace = json.loads(path.read_text())
    except ValueError:
        return ["invalid reviewer browser trace"]
    if trace.get("review_cycle") != cycle or trace.get("reviewed_revisions") != review.get("reviewed_revisions") or not verified_session(trace.get("events", [])):
        return ["reviewer browser trace is stale or lacks a same-session browser interaction"]
    return []
