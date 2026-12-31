from __future__ import annotations

import os
from pathlib import Path
import sys
import unittest
from unittest import mock


ROOT = Path(__file__).resolve().parents[2]
sys.path.insert(0, str(ROOT / "ai" / "bin"))

from lib.caveman import wrap_agent_command


class CavemanIntegrationTests(unittest.TestCase):
    def test_off_preserves_arguments_even_when_cli_exists(self) -> None:
        with mock.patch.dict(os.environ, {"AI_CAVEMAN_MODE": "off"}, clear=False):
            command, enabled = wrap_agent_command(
                "codex", ["exec", "--sandbox", "read-only", "prompt"],
                agent="codex", workflow="test",
            )
        self.assertFalse(enabled)
        self.assertEqual(command, ["codex", "exec", "--sandbox", "read-only", "prompt"])

    def test_required_mode_fails_if_cli_is_missing(self) -> None:
        with mock.patch.dict(os.environ, {"AI_CAVEMAN_MODE": "required"}, clear=False), mock.patch(
            "lib.caveman.shutil.which", return_value=None
        ):
            with self.assertRaises(SystemExit):
                wrap_agent_command("codex", ["exec"], agent="codex", workflow="test")

    def test_auto_wraps_native_agent(self) -> None:
        with mock.patch.dict(os.environ, {"AI_CAVEMAN_MODE": "auto"}, clear=False), mock.patch(
            "lib.caveman.shutil.which", return_value="/tools/caveman"
        ):
            command, enabled = wrap_agent_command(
                "claude", ["-p", "hello"], agent="claude", workflow="memories-demo-implement"
            )
        self.assertTrue(enabled)
        self.assertEqual(command, [
            "/tools/caveman", "wrap", "--workflow", "memories-demo-implement", "claude", "-p", "hello"
        ])

    def test_auto_preserves_custom_agent_command(self) -> None:
        with mock.patch.dict(os.environ, {"AI_CAVEMAN_MODE": "auto"}, clear=False):
            command, enabled = wrap_agent_command(
                "/tmp/fake-claude", ["-p", "hello"], agent="claude", workflow="test",
                command_was_overridden=True,
            )
        self.assertFalse(enabled)
        self.assertEqual(command, ["/tmp/fake-claude", "-p", "hello"])

    def test_required_wraps_custom_command_generically(self) -> None:
        with mock.patch.dict(os.environ, {"AI_CAVEMAN_MODE": "required"}, clear=False), mock.patch(
            "lib.caveman.shutil.which", return_value="/tools/caveman"
        ):
            command, enabled = wrap_agent_command(
                "/tmp/custom", ["--flag"], agent="codex", workflow="test",
                command_was_overridden=True,
            )
        self.assertTrue(enabled)
        self.assertEqual(command, ["/tools/caveman", "run", "--", "/tmp/custom", "--flag"])

    def test_auto_falls_back_when_caveman_is_missing(self) -> None:
        with mock.patch.dict(os.environ, {"AI_CAVEMAN_MODE": "auto"}, clear=False), mock.patch(
            "lib.caveman.shutil.which", return_value=None
        ):
            command, enabled = wrap_agent_command(
                "codex", ["exec"], agent="codex", workflow="test"
            )
        self.assertFalse(enabled)
        self.assertEqual(command, ["codex", "exec"])


if __name__ == "__main__":
    unittest.main()
