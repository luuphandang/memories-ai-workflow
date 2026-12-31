from __future__ import annotations

import os
from pathlib import Path
import tempfile
import unittest
from unittest.mock import patch

import yaml

import sys
sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bin"))
from lib.serena import (  # noqa: E402
    READ_ONLY_TOOLS,
    claude_mcp_config,
    codex_mcp_overrides,
    inspect_repository,
    inspect_task_repositories,
    prompt_guidance,
)


class SerenaIntegrationTests(unittest.TestCase):
    def test_optional_mode_falls_back_when_binary_is_missing(self):
        with tempfile.TemporaryDirectory() as directory, patch.dict(
            os.environ,
            {"AI_SERENA_MODE": "optional", "SERENA_COMMAND": "missing-serena"},
            clear=False,
        ):
            result = inspect_repository(
                Path(directory), repo_name="backend", task_id="T-1", runtime=Path(directory) / "runtime"
            )
        self.assertFalse(result["ready"])
        self.assertIn("not available", result["reason"])

    def test_required_mode_fails_when_binary_is_missing(self):
        with tempfile.TemporaryDirectory() as directory, patch.dict(
            os.environ,
            {"AI_SERENA_MODE": "required", "SERENA_COMMAND": "missing-serena"},
            clear=False,
        ):
            with self.assertRaises(SystemExit):
                inspect_repository(
                    Path(directory), repo_name="backend", task_id="T-1", runtime=Path(directory) / "runtime"
                )

    def test_config_is_isolated_and_read_only(self):
        with tempfile.TemporaryDirectory() as directory, patch.dict(
            os.environ, {"AI_SERENA_MODE": "optional"}, clear=False
        ), patch("lib.serena.executable", return_value="/tools/serena"):
            root = Path(directory)
            repo = root / "worktrees" / "T-1" / "backend"
            repo.mkdir(parents=True)
            runtime = root / "ai" / "runtime" / "T-1"
            result = inspect_repository(
                repo, repo_name="backend", task_id="T-1", runtime=runtime
            )
            project = yaml.safe_load(Path(result["project_config"]).read_text())
        self.assertTrue(result["ready"])
        self.assertFalse((repo / ".serena").exists())
        self.assertTrue(project["read_only"])
        self.assertEqual(project["fixed_tools"], READ_ONLY_TOOLS)
        self.assertEqual(project["ignored_memory_patterns"], [".*"])

    def test_task_paths_cannot_escape_workspace(self):
        with tempfile.TemporaryDirectory() as directory, patch.dict(
            os.environ, {"AI_SERENA_MODE": "off"}, clear=False
        ):
            task = {"worktrees": [{"repo": "backend", "path": "../outside"}]}
            with self.assertRaises(SystemExit):
                inspect_task_repositories(
                    Path(directory), task, task_id="T-1", runtime=Path(directory) / "runtime"
                )

    def test_existing_project_local_config_is_rejected(self):
        with tempfile.TemporaryDirectory() as directory, patch.dict(
            os.environ, {"AI_SERENA_MODE": "optional"}, clear=False
        ), patch("lib.serena.executable", return_value="/tools/serena"):
            root = Path(directory)
            (root / ".serena").mkdir()
            result = inspect_repository(
                root, repo_name="backend", task_id="T-1", runtime=root / "runtime"
            )
        self.assertFalse(result["ready"])
        self.assertIn("conflicts with the isolated", result["reason"])

    def test_mcp_is_scoped_per_repository_and_client(self):
        with tempfile.TemporaryDirectory() as directory, patch.dict(
            os.environ, {"AI_SERENA_MODE": "optional"}, clear=False
        ), patch("lib.serena.executable", return_value="/tools/serena"):
            root = Path(directory)
            repo = root / "worktrees" / "T-1" / "backend"
            home = root / "runtime" / "serena" / "backend" / "home"
            repo.mkdir(parents=True)
            home.mkdir(parents=True)
            (home / "serena_config.yml").write_text("projects: []\n")
            lock = {
                "repositories": {"backend": {"path": "worktrees/T-1/backend"}},
                "serena": {"repositories": {"backend": {"ready": True, "home": str(home)}}},
            }
            claude = claude_mcp_config(root, lock)
            codex = codex_mcp_overrides(root, lock)
            guidance = prompt_guidance(root, lock)
        server = claude["mcpServers"]["serena_backend"]
        self.assertEqual(server["env"]["SERENA_HOME"], str(home))
        self.assertIn("claude-code", server["args"])
        self.assertIn("--project", server["args"])
        self.assertIn("mcp_servers.serena_backend.env.SERENA_HOME", " ".join(codex))
        self.assertIn("read-only semantic navigation", guidance)

    def test_off_mode_disconnects_mcp(self):
        lock = {"repositories": {}, "serena": {"repositories": {}}}
        with patch.dict(os.environ, {"AI_SERENA_MODE": "off"}, clear=False):
            self.assertEqual(claude_mcp_config(Path("/workspace"), lock), {"mcpServers": {}})
            self.assertEqual(codex_mcp_overrides(Path("/workspace"), lock), [])

    def test_required_mode_rejects_old_context_without_serena(self):
        lock = {"repositories": {"backend": {"path": "worktrees/T-1/backend"}}}
        with patch.dict(os.environ, {"AI_SERENA_MODE": "required"}, clear=False):
            with self.assertRaises(SystemExit):
                claude_mcp_config(Path("/workspace"), lock)
            with self.assertRaises(SystemExit):
                codex_mcp_overrides(Path("/workspace"), lock)


if __name__ == "__main__":
    unittest.main()
