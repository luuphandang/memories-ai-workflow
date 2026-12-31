# Report {{TASK_ID}} — {{TITLE}}

## Technical result

- Workflow status: `{{STATUS}}`
- Implementation cycle: `{{IMPLEMENTATION_CYCLE}}`
- Current change cycle: `{{CHANGE_CYCLE}}`
- Claude implementation: `{{IMPLEMENTATION_STATUS}}`
- Codex verdict: `{{REVIEW_VERDICT}}`
- User acceptance: `{{USER_ACCEPTANCE}}`

{{ACCEPTANCE_NOTICE}}

## Effective requirements

{{REQUIREMENT_DOCUMENTS}}

## Implementation summary

{{IMPLEMENTATION_SUMMARY}}

{{CHANGED_FILES_SECTION}}

{{DIFF_STAT_SECTION}}

{{VALIDATION_SECTION}}

{{REVIEW_SECTION}}

{{KNOWLEDGE_SECTION}}

## Git

- Scripts and agents did not mutate Git remotes; local Git operations are permitted.
- Local branches/worktrees are task-scoped; evidence is bound to the current HEAD and source snapshot.
- A reopened task continues in its registered worktree; scripts do not create a new worktree.
- The developer remains responsible for inspecting the diff and following the project's Git workflow.
