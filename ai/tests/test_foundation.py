from __future__ import annotations

import json
import os
from pathlib import Path
import subprocess
import sys
import tempfile
import unittest

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "bin"))
from lib.git_policy import check_git_arguments, check_shell_command, guarded_environment
from lib.metrics_summary import summarize
from lib.review_inventory import inventory_errors
from lib.ai_common import dirty_worktree_hash, git_worktree_paths, enforce_global_git_policy


class GitPolicyTests(unittest.TestCase):
    def test_local_and_remote_reads(self):
        for args in (["commit", "-m", "local"], ["worktree", "add", "x"], ["fetch", "origin"], ["remote", "get-url", "origin"], ["config", "--get", "remote.origin.url"], ["config", "user.name", "Fixture"]):
            with self.subTest(args=args):
                self.assertIsNone(check_git_arguments(args))

    def test_remote_mutations_and_overrides(self):
        for args in (["push"], ["-C", "/tmp", "push", "--delete", "origin", "main"], ["remote", "add", "x", "url"], ["config", "remote.origin.url", "url"], ["config", "--remove-section", "remote"], ["-c", "alias.publish=push", "publish"], ["--config-env=remote.origin.pushurl=VAR", "status"], ["receive-pack", "repo"], ["unknown-command"]):
            with self.subTest(args=args):
                self.assertIsNotNone(check_git_arguments(args))
        self.assertIsNotNone(check_git_arguments(["config", "remote.origin.url", "get"]))
        self.assertIsNotNone(check_git_arguments(["config", "--", "remote.origin.url", "--get"]))

    def test_shell_hook_absolute_git_and_chain(self):
        self.assertIsNotNone(check_shell_command('echo ok && env X=1 /usr/bin/git -C /tmp push origin HEAD'))
        self.assertIsNotNone(check_shell_command('git status\ngit push'))
        self.assertIsNone(check_shell_command('git commit -m "local only"'))

    def test_child_process_inherits_guard_without_changing_remote(self):
        env = guarded_environment()
        child = subprocess.run([sys.executable, "-c", 'import subprocess; raise SystemExit(subprocess.call(["git", "push", "--dry-run"]))'], env=env, capture_output=True, text=True)
        self.assertEqual(child.returncode, 2)
        self.assertIn("remote-write policy", child.stderr)
        self.assertEqual(subprocess.run(["git", "--version"], env=env, capture_output=True).returncode, 0)

    def test_legacy_flags_cannot_enable_remote(self):
        enforce_global_git_policy({"git": {"allow_commit": True, "allow_worktree": True}})
        with self.assertRaises(SystemExit):
            enforce_global_git_policy({"git": {"allow_push": True}})

    def test_hook_blocks_absolute_push_without_echoing_sensitive_command(self):
        hook = Path(__file__).resolve().parents[1] / "config/claude/hooks/block-destructive.sh"
        result = subprocess.run(["bash", str(hook)], input=json.dumps({"tool_input": {"command": "/usr/bin/git push https://fixture-secret.invalid/repo HEAD"}}), env=guarded_environment(), capture_output=True, text=True)
        self.assertEqual(result.returncode, 2)
        self.assertNotIn("fixture-secret", result.stderr)
        allowed = subprocess.run(["bash", str(hook)], input=json.dumps({"tool_input": {"command": "git commit -m local"}}), env=guarded_environment(), capture_output=True, text=True)
        self.assertEqual(allowed.returncode, 0)


class MetricsTests(unittest.TestCase):
    def test_missing_cost_is_not_zero(self):
        report = summarize([{"agent": "claude", "usage": {"total_cost_usd": 1.25}}, {"agent": "codex", "usage": {}}])
        self.assertIsNone(report["total_cost_usd"])
        self.assertEqual(report["known_totals"]["total_cost_usd"], 1.25)
        self.assertEqual(report["coverage"]["total_cost_usd"], {"known": 1, "total": 2})
        self.assertIsNone(report["by_slice"]["whole-task"]["cost_usd"])

    def test_zero_is_known_and_codex_cache_not_double_counted(self):
        report = summarize([{"agent": "codex", "usage": {"total_cost_usd": 0, "input_tokens": 100, "cache_read_input_tokens": 40}}])
        self.assertEqual(report["total_cost_usd"], 0)
        self.assertEqual(report["total_context_tokens"], 100)

    def test_claude_disjoint_cache_buckets_and_empty_data(self):
        report = summarize([{"agent": "claude", "usage": {"input_tokens": 100, "cache_creation_input_tokens": 20, "cache_read_input_tokens": 30}}])
        self.assertEqual(report["total_context_tokens"], 150)
        self.assertIsNone(summarize([])["total_cost_usd"])

    def test_event_deduplication_and_conflict(self):
        event = {"event_id": "one", "usage": {"total_cost_usd": 1}}
        self.assertEqual(summarize([event, event])["attempts"], 1)
        self.assertEqual(summarize([event, event])["duplicate_events"], 1)
        with self.assertRaises(ValueError):
            summarize([event, {**event, "usage": {"total_cost_usd": 2}}])

    def test_invalid_values_remain_unknown(self):
        for value in (True, -1, float("nan"), "0"):
            self.assertIsNone(summarize([{"usage": {"total_cost_usd": value}}])["total_cost_usd"])


class ReviewInventoryTests(unittest.TestCase):
    def review(self, paths):
        return {"reviewed_repositories": ["backend"], "review_coverage": {"changed_files": [{"repo": "backend", "file": path, "status": "reviewed", "evidence": "proof"} for path in paths]}}

    def test_exact_paths(self):
        self.assertEqual(inventory_errors(self.review(["a.ts", "space name.ts"]), {"backend": ["a.ts", "space name.ts"]}), [])

    def test_omitted_duplicate_wrong_repo_and_extra_paths(self):
        for paths in (["a.ts"], ["a.ts", "a.ts", "b.ts"], ["a.ts", "b.ts", "extra.ts"]):
            self.assertTrue(inventory_errors(self.review(paths), {"backend": ["a.ts", "b.ts"]}))
        review = self.review(["a.ts"])
        review["review_coverage"]["changed_files"][0]["repo"] = "frontend"
        self.assertTrue(inventory_errors(review, {"backend": ["a.ts"]}))

    def test_local_commit_remains_in_inventory_and_invalidates_snapshot(self):
        with tempfile.TemporaryDirectory() as raw:
            repo = Path(raw)
            def git(*args):
                return subprocess.check_output(["git", *args], cwd=repo, stderr=subprocess.DEVNULL).decode().strip()
            git("init", "-b", "main")
            git("config", "user.name", "Fixture")
            git("config", "user.email", "fixture@example.invalid")
            (repo / "a.ts").write_text("before")
            git("add", "."); git("commit", "-m", "base")
            base = git("rev-parse", "HEAD")
            before = dirty_worktree_hash(repo)
            (repo / "a.ts").write_text("after")
            git("add", "."); git("commit", "-m", "local task commit")
            self.assertNotEqual(before, dirty_worktree_hash(repo))
            self.assertEqual(git_worktree_paths(repo, base), {"a.ts"})
            (repo / "a.ts").rename(repo / "b.ts")
            git("add", "-A")
            # Relative to the registration base this is deletion + a new file:
            # content changed completely before the rename.
            self.assertEqual(git_worktree_paths(repo, base), {"a.ts", "b.ts"})


if __name__ == "__main__":
    unittest.main()
