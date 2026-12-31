from __future__ import annotations

import os
from pathlib import Path
import shutil


VALID_MODES = {"off", "auto", "required"}


def wrap_agent_command(
    command: str,
    arguments: list[str],
    *,
    agent: str,
    workflow: str,
    command_was_overridden: bool = False,
) -> tuple[list[str], bool]:
    """Build an agent command routed through Caveman when configured.

    Custom agent commands are intentionally left untouched in ``auto`` mode. This
    preserves test fakes and wrapper scripts whose semantics Caveman cannot infer.
    ``required`` is explicit and therefore wraps those commands with ``caveman run``.
    """
    mode = os.environ.get("AI_CAVEMAN_MODE", "auto").strip().lower()
    if mode not in VALID_MODES:
        raise SystemExit("AI_CAVEMAN_MODE must be off, auto, or required")

    direct = [command, *arguments]
    if mode == "off" or (mode == "auto" and command_was_overridden):
        return direct, False

    caveman = os.environ.get("CAVEMAN_COMMAND", "caveman")
    resolved = shutil.which(caveman)
    if resolved is None:
        if mode == "required":
            raise SystemExit(
                f"Caveman is required but {caveman!r} is not available on PATH; "
                "run: npm install -g @caveman-ai/cli && caveman setup --install"
            )
        return direct, False

    # Native shortcuts provide Caveman's agent-specific integration. An explicit
    # custom command in required mode uses the generic local-layer entry point.
    if not command_was_overridden and Path(command).name == agent:
        return [resolved, "wrap", "--workflow", workflow, agent, *arguments], True
    return [resolved, "run", "--", command, *arguments], True
