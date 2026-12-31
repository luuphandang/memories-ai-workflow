"""Local Git is permitted; remote writes are not. Not an OS security boundary."""
from __future__ import annotations

import os
from pathlib import Path
import shlex
import shutil
import sys

GUARD_DIR = Path(__file__).resolve().parents[1] / "guarded"
LOCAL_COMMANDS = set("add am apply archive bisect blame branch bundle cat-file check-attr check-ignore check-ref-format checkout checkout-index cherry cherry-pick clean clone commit config describe diff diff-files diff-index diff-tree fetch for-each-ref format-patch fsck gc grep help init log ls-files ls-remote ls-tree maintenance merge merge-base mv notes pack-refs prune range-diff read-tree rebase reflog remote repack replace reset restore rev-list rev-parse revert rm shortlog show show-branch show-ref sparse-checkout stash status submodule switch symbolic-ref tag update-index update-ref version worktree write-tree".split())
READ_CONFIG = {"--get", "--get-all", "--get-regexp", "--get-urlmatch", "--list", "-l"}


def protected_key(key: str) -> bool:
    key = key.lower().split("=", 1)[0]
    return key.startswith(("remote.", "url.", "alias.", "include.", "includeif.")) or key in {"core.hookspath", "core.gitproxy", "core.sshcommand"}


def check_git_arguments(args: list[str]) -> str | None:
    i = 0
    while i < len(args) and args[i].startswith("-"):
        value = args[i]
        if value in {"--version", "--help"}:
            return None
        if value in {"-C", "--git-dir", "--work-tree", "--namespace", "-c", "--config-env"}:
            if i + 1 >= len(args):
                return "incomplete global option"
            if value in {"-c", "--config-env"} and protected_key(args[i + 1]):
                return "protected Git configuration override"
            i += 2
        elif value.startswith(("--git-dir=", "--work-tree=", "--namespace=")) or value in {"--no-pager", "--paginate", "--bare", "--no-replace-objects", "--literal-pathspecs", "--no-optional-locks"}:
            i += 1
        elif value.startswith(("-c", "--config-env=")):
            key = value[2:] if value.startswith("-c") else value.split("=", 1)[1]
            if protected_key(key):
                return "protected Git configuration override"
            i += 1
        else:
            return "unsupported global option (fail closed)"
    if i == len(args):
        return None
    command, rest = args[i], args[i + 1:]
    if command not in LOCAL_COMMANDS:
        return "remote-writing or unknown Git command"
    if any(value.startswith(("--upload-pack", "--receive-pack", "--exec=")) for value in rest):
        return "custom remote executable"
    if command == "remote":
        subcommand = next((value for value in rest if not value.startswith("-")), None)
        if subcommand not in {None, "show", "get-url", "prune", "update"}:
            return "remote configuration mutation"
    if command == "config":
        before_separator = rest[:rest.index("--")] if "--" in rest else rest
        positional = []
        skip_value = False
        for value in before_separator:
            if skip_value:
                skip_value = False
            elif value in {"--file", "-f", "--type", "-t", "--default"}:
                skip_value = True
            elif not value.startswith("-"):
                positional.append(value)
        read_only = any(value in READ_CONFIG for value in before_separator) or bool(positional and positional[0] in {"get", "list"})
        if not read_only:
            if any(value in {"--edit", "-e", "edit", "--rename-section", "--remove-section", "rename-section", "remove-section"} for value in rest):
                return "unrestricted configuration mutation"
            if any(protected_key(value) or value.lower() in {"remote", "url", "alias", "include", "includeif"} for value in rest if not value.startswith("-")):
                return "protected Git configuration mutation"
    return None


def check_shell_command(command: str) -> str | None:
    """Inspect explicit Git invocations, including absolute paths and shell chains."""
    try:
        lexer = shlex.shlex(command, posix=True, punctuation_chars=";&|()\n")
        lexer.whitespace_split = True
        tokens = list(lexer)
    except ValueError:
        return "cannot parse command"
    for i, token in enumerate(tokens):
        if Path(token).name != "git":
            continue
        end = i + 1
        while end < len(tokens) and not all(c in ";&|()\n" for c in tokens[end]):
            end += 1
        error = check_git_arguments(tokens[i + 1:end])
        if error:
            return error
    return None


def guarded_environment(env: dict[str, str] | None = None) -> dict[str, str]:
    result = dict(os.environ if env is None else env)
    paths = [value for value in result.get("PATH", "").split(os.pathsep) if Path(value or ".").resolve() != GUARD_DIR.resolve()]
    real_git = shutil.which("git", path=os.pathsep.join(paths))
    if not real_git:
        raise RuntimeError("Git executable is required for the remote-write guard")
    result["AI_REAL_GIT"] = real_git
    result["AI_ROOT"] = str(GUARD_DIR.parent.parent)
    result["PATH"] = os.pathsep.join([str(GUARD_DIR), *paths])
    return result


def main() -> None:
    error = check_git_arguments(sys.argv[1:])
    if error:
        print("Git blocked by remote-write policy: " + error, file=sys.stderr)
        raise SystemExit(2)
    executable = os.environ.get("AI_REAL_GIT")
    if not executable or Path(executable).resolve() == (GUARD_DIR / "git").resolve():
        raise SystemExit("Git guard has no trusted delegate")
    os.execv(executable, [executable, *sys.argv[1:]])
