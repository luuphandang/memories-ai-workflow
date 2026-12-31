#!/usr/bin/env python3
"""Real runner gates with fake models, local Git only and no remote/network writes."""
from __future__ import annotations

import importlib.util
import json
import os
from pathlib import Path
import shutil
import subprocess
import tempfile

import yaml

SOURCE = Path(__file__).resolve().parents[2]


def main():
    spec = importlib.util.spec_from_file_location("foundation_smoke", SOURCE / "ai/tests/smoke_pipeline.py")
    smoke = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(smoke)
    with tempfile.TemporaryDirectory(prefix="foundation-gates-") as raw:
        root = Path(raw) / "project"
        root.mkdir()
        shutil.copytree(SOURCE / "ai", root / "ai")
        (root / "apps").mkdir(); (root / "worktrees").mkdir()
        smoke.create_repo(root)
        td = smoke.create_hierarchy(root)
        repo = root / "worktrees/TEST-1002/example-repo"
        (repo / "second.txt").write_text("second changed path\n")
        ai = root / "ai/bin/ai"
        env = {**os.environ, "CLAUDE_COMMAND": str(root / "ai/tests/fakes/fake_claude.py"), "CODEX_COMMAND": str(root / "ai/tests/fakes/fake_codex.py"), "AI_CAVEMAN_MODE": "off", "AI_CODEGRAPH_MODE": "off", "AI_SERENA_MODE": "off"}
        for name in ("fake_claude.py", "fake_codex.py"):
            (root / "ai/tests/fakes" / name).chmod(0o755)

        def run(*args, extra=None):
            return subprocess.run([str(ai), "task", *args, "TEST-1002"], cwd=root, env={**env, **(extra or {})}, capture_output=True, text=True, timeout=60)

        initial = run("run")
        assert initial.returncode == 0, initial.stdout + initial.stderr
        good_review = json.loads((td / "review.json").read_text())
        assert len(good_review["review_coverage"]["changed_files"]) == 2
        for mode in ("omit", "duplicate", "wrong_repo"):
            result = run("review", extra={"FAKE_CODEX_INVENTORY_MODE": mode})
            assert result.returncode != 0, mode
            state = yaml.safe_load((td / "state.yaml").read_text())
            assert state["status"] == "failed" and "coverage gate" in state["last_error"], state
            report = run("report")
            assert report.returncode != 0, "report accepted invalid inventory"

        good = run("review")
        assert good.returncode == 0, good.stdout + good.stderr
        drift = run("review", extra={"FAKE_CODEX_INVENTORY_MODE": "drift"})
        assert drift.returncode != 0
        assert "source changed while review" in yaml.safe_load((td / "state.yaml").read_text())["last_error"]
        # A local commit must also fail pre-review freshness; it cannot hide task paths.
        subprocess.run(["git", "add", "."], cwd=repo, check=True)
        subprocess.run(["git", "commit", "-qm", "local task checkpoint"], cwd=repo, check=True)
        stale = run("review")
        assert stale.returncode != 0, "local commit bypassed source freshness"
        detail = (stale.stdout + stale.stderr).lower()
        assert "stale" in detail or "source changed" in detail, detail
        print("Foundation runner gates PASSED: omitted/duplicate/wrong repo, in-review drift, committed-source freshness")


if __name__ == "__main__":
    main()
