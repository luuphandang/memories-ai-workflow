#!/usr/bin/env bash
set -euo pipefail
# Defense in depth; never print the command, which may contain secrets.
exec python3 -c 'import json, os, sys
sys.path.insert(0, os.path.join(os.environ["AI_ROOT"], "bin"))
from lib.git_policy import check_shell_command
try:
    payload = json.load(sys.stdin)
    error = check_shell_command(payload.get("tool_input", {}).get("command", ""))
except Exception:
    error = "invalid hook payload"
if error:
    print("Blocked by Git remote-write policy: " + error, file=sys.stderr)
    sys.exit(2)
'
