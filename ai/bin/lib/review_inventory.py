"""The orchestrator owns the set of paths a review must cover."""
from __future__ import annotations

from collections import Counter


def expected_inventory(task_id: str, task: dict) -> dict[str, list[str]]:
    from .ai_common import ROOT, git_worktree_paths, task_repository_base
    return {item["repo"]: sorted(git_worktree_paths(ROOT / item["path"], task_repository_base(task_id, item["repo"]))) for item in task.get("worktrees", [])}


def inventory_errors(review: dict, expected: dict[str, list[str]]) -> list[str]:
    errors = []
    repos = review.get("reviewed_repositories", [])
    if set(repos) != set(expected) or len(repos) != len(set(repos)):
        errors.append("reviewed repositories do not match registered repositories")
    rows = review.get("review_coverage", {}).get("changed_files", [])
    keys = [(row.get("repo"), row.get("file")) for row in rows]
    if any(count > 1 for count in Counter(keys).values()):
        errors.append("duplicate reviewed paths")
    required = {(repo, path) for repo, paths in expected.items() for path in paths}
    actual = set(keys)
    missing = required - actual
    extra = actual - required
    if missing:
        errors.append("missing paths: " + ", ".join(f"{repo}:{path}" for repo, path in sorted(missing)))
    if extra:
        errors.append("unexpected paths: " + ", ".join(f"{repo}:{path}" for repo, path in sorted(extra)))
    if any(row.get("status") != "reviewed" or not str(row.get("evidence", "")).strip() for row in rows):
        errors.append("every required path needs reviewed status and non-empty evidence")
    return errors
