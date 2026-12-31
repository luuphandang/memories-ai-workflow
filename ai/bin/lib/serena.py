from __future__ import annotations

import json
import os
from pathlib import Path
import shutil
import subprocess
from typing import Any

import yaml


VALID_MODES = {"off", "optional", "required"}
READ_ONLY_TOOLS = [
    "find_declaration",
    "find_implementations",
    "find_referencing_symbols",
    "find_symbol",
    "get_diagnostics_for_file",
    "get_symbols_overview",
]


def mode() -> str:
    value = os.environ.get("AI_SERENA_MODE", "optional").strip().lower()
    if value not in VALID_MODES:
        raise SystemExit(
            f"Invalid AI_SERENA_MODE={value!r}; expected off, optional, or required"
        )
    return value


def executable() -> str | None:
    return shutil.which(os.environ.get("SERENA_COMMAND", "serena"))


def _safe_repo_name(name: str) -> str:
    return "serena_" + "".join(ch if ch.isalnum() else "_" for ch in name)


def _runtime_paths(runtime: Path, repo_name: str) -> tuple[Path, Path]:
    base = runtime / "serena" / repo_name
    return base / "home", base / "project-data"


def _write_yaml(path: Path, value: dict[str, Any]) -> None:
    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text(
        yaml.safe_dump(value, sort_keys=False, allow_unicode=True), encoding="utf-8"
    )


def _write_read_only_config(
    *, project_root: Path, project_name: str, home: Path, project_data: Path
) -> None:
    """Create isolated Serena metadata without writing into the source worktree."""
    _write_yaml(
        home / "serena_config.yml",
        {
            "language_backend": "LSP",
            "web_dashboard": False,
            "web_dashboard_open_on_launch": False,
            "gui_log_window": False,
            "ignored_paths": [],
            "read_only_memory_patterns": [".*"],
            "ignored_memory_patterns": [".*"],
            "excluded_tools": [],
            "included_optional_tools": [],
            "fixed_tools": [],
            "base_modes": [],
            "default_modes": [],
            "project_serena_folder_location": str(project_data),
            "projects": [str(project_root)],
        },
    )
    _write_yaml(
        project_data / "project.yml",
        {
            "project_name": project_name,
            "language_servers": ["typescript"],
            "encoding": "utf-8",
            "activation_command": None,
            "activation_command_timeout": 180,
            "line_ending": None,
            "language_backend": "LSP",
            "ignore_all_files_in_gitignore": True,
            "ls_specific_settings": {},
            "ls_workspace_folders": ["."],
            "ls_additional_workspace_folders": [],
            "ignored_paths": [
                "node_modules/**",
                "dist/**",
                "build/**",
                "coverage/**",
                ".git/**",
                ".ai/**",
            ],
            "read_only": True,
            "excluded_tools": [],
            "included_optional_tools": [],
            "fixed_tools": READ_ONLY_TOOLS,
            "default_modes": [],
            "added_modes": [],
            "initial_prompt": (
                "Read-only semantic navigation for the locked task worktree. "
                "Do not create memories, execute commands, or edit files."
            ),
            "symbol_info_budget": 10,
            "read_only_memory_patterns": [".*"],
            "ignored_memory_patterns": [".*"],
        },
    )


def inspect_repository(
    path: Path, *, repo_name: str, task_id: str, runtime: Path, health_check: bool = False
) -> dict[str, Any]:
    configured_mode = mode()
    home, project_data = _runtime_paths(runtime, repo_name)
    result: dict[str, Any] = {
        "mode": configured_mode,
        "path": str(path),
        "available": False,
        "configured": False,
        "ready": False,
        "home": str(home),
        "project_config": str(project_data / "project.yml"),
        "read_only": True,
        "tools": READ_ONLY_TOOLS,
    }
    if configured_mode == "off":
        result["reason"] = "disabled"
        return result
    if not path.is_dir():
        result["reason"] = "repository path does not exist"
        if configured_mode == "required":
            raise SystemExit(f"Serena repository path does not exist: {path}")
        return result
    local_serena = path / ".serena"
    if local_serena.exists():
        result["reason"] = (
            "project-local .serena conflicts with the isolated workflow configuration"
        )
        if configured_mode == "required":
            raise SystemExit(f"Serena isolation conflict for {path}: {result['reason']}")
        return result
    binary = executable()
    if not binary:
        result["reason"] = "serena command is not available on PATH"
        if configured_mode == "required":
            raise SystemExit(result["reason"])
        return result
    result["available"] = True
    result["command"] = binary
    _write_read_only_config(
        project_root=path,
        project_name=f"{task_id}-{repo_name}",
        home=home,
        project_data=project_data,
    )
    result["configured"] = True
    result["ready"] = True
    result.pop("reason", None)
    if health_check:
        env = os.environ.copy()
        env["SERENA_HOME"] = str(home)
        try:
            check = subprocess.run(
                [binary, "project", "health-check", str(path)],
                cwd=path,
                env=env,
                text=True,
                stdout=subprocess.PIPE,
                stderr=subprocess.STDOUT,
                timeout=300,
                check=False,
            )
            result["health_check_exit_code"] = check.returncode
            result["health_check_output"] = check.stdout[-4000:].strip()
            result["ready"] = check.returncode == 0
            if not result["ready"]:
                result["reason"] = f"serena health-check exited {check.returncode}"
        except subprocess.TimeoutExpired:
            result["ready"] = False
            result["reason"] = "serena health-check timed out after 300s"
        finally:
            # Serena 1.7 writes health-check logs to <project>/.serena even when
            # project metadata is redirected through SERENA_HOME. The workflow
            # never keeps metadata in source worktrees, so remove only this exact
            # directory that was absent before the isolated check started.
            if local_serena.exists():
                shutil.rmtree(local_serena)
    if configured_mode == "required" and not result["ready"]:
        raise SystemExit(f"Serena is not ready for {path}: {result.get('reason')}")
    return result


def inspect_task_repositories(
    root: Path, task: dict, *, task_id: str, runtime: Path, health_check: bool = False
) -> dict[str, dict[str, Any]]:
    result: dict[str, dict[str, Any]] = {}
    resolved_root = root.resolve()
    for item in task.get("worktrees", []):
        path = (root / item["path"]).resolve()
        try:
            path.relative_to(resolved_root)
        except ValueError:
            raise SystemExit(f"Serena repository path escapes workspace: {item['path']}")
        result[item["repo"]] = inspect_repository(
            path,
            repo_name=item["repo"],
            task_id=task_id,
            runtime=runtime,
            health_check=health_check,
        )
    return result


def _named_ready_repositories(
    root: Path, context_lock: dict
) -> list[tuple[str, str, str, str]]:
    if mode() == "off":
        return []
    binary = executable()
    repositories = context_lock.get("repositories", {})
    graph = context_lock.get("serena", {}).get("repositories", {})
    seen: dict[str, str] = {}
    ready: list[tuple[str, str, str, str]] = []
    for name, details in graph.items():
        if not details.get("ready") or name not in repositories:
            continue
        safe_name = _safe_repo_name(name)
        if safe_name in seen and seen[safe_name] != name:
            raise SystemExit(
                f"Serena repository names {seen[safe_name]!r} and {name!r} both "
                f"normalize to MCP server {safe_name!r}"
            )
        repo_path = (root / repositories[name]["path"]).resolve()
        home = Path(details.get("home", ""))
        if not binary or not repo_path.is_dir() or not (home / "serena_config.yml").is_file():
            continue
        seen[safe_name] = name
        ready.append((safe_name, name, str(repo_path), str(home)))
    expected = len(repositories)
    if mode() == "required" and len(ready) != expected:
        raise SystemExit(
            "Serena became unavailable after context locking; run prepare-context again"
        )
    return ready


def claude_mcp_config(root: Path, context_lock: dict) -> dict[str, Any]:
    binary = executable() or os.environ.get("SERENA_COMMAND", "serena")
    servers = {}
    for safe_name, _name, path, home in _named_ready_repositories(root, context_lock):
        servers[safe_name] = {
            "type": "stdio",
            "command": binary,
            "args": [
                "start-mcp-server", "--project", path, "--context", "claude-code",
                "--enable-web-dashboard", "false", "--enable-gui-log-window", "false",
                "--open-web-dashboard", "false",
            ],
            "env": {"SERENA_HOME": home},
        }
    return {"mcpServers": servers}


def codex_mcp_overrides(root: Path, context_lock: dict) -> list[str]:
    binary = executable() or os.environ.get("SERENA_COMMAND", "serena")
    overrides: list[str] = []
    for safe_name, _name, path, home in _named_ready_repositories(root, context_lock):
        args = [
            "start-mcp-server", "--project", path, "--context", "codex",
            "--enable-web-dashboard", "false", "--enable-gui-log-window", "false",
            "--open-web-dashboard", "false",
        ]
        overrides.extend(["-c", f"mcp_servers.{safe_name}.command={json.dumps(binary)}"])
        overrides.extend(["-c", f"mcp_servers.{safe_name}.args={json.dumps(args)}"])
        overrides.extend([
            "-c", f"mcp_servers.{safe_name}.env.SERENA_HOME={json.dumps(home)}"
        ])
    return overrides


def prompt_guidance(root: Path, context_lock: dict) -> str:
    ready = _named_ready_repositories(root, context_lock)
    if not ready:
        return "Serena is unavailable for this task."
    mapping = ", ".join(f"{name}={path}" for _safe, name, path, _home in ready)
    return (
        "Serena read-only semantic navigation is ready (" + mapping + "). Use the matching "
        "serena_<repo> server for live declarations, implementations, symbol references, "
        "overviews, and diagnostics. It cannot edit files, execute commands, onboard, or use "
        "memories. Keep CodeGraph first for architecture and broad impact analysis."
    )
