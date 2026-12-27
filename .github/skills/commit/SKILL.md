---
name: commit
description: Creates a Conventional Commit after presenting two message options and pushes it only after the user approves the message.
---

# Commit

Use this skill when the user asks to create a commit or commit and push changes.

## Workflow

1. Inspect the current branch, upstream, working tree, staged changes, and relevant diffs. Do not include unrelated changes, `.env` files, credentials, or generated artifacts. Never stage everything blindly.
2. Summarize the intended commit scope and prepare exactly two distinct Conventional Commit message suggestions based on the actual changes.
3. Present both suggestions to the user before committing. Do not commit or push until the user explicitly approves one message. If the user asks to revise a suggestion, show the revised message and wait for approval.
4. Validate the approved message against Conventional Commits and this repository's commitlint rules. The repository uses `type(scope)!: description`, with optional scope and breaking-change marker; its documented types are `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `build`, `ci`, `chore`, and `revert`.
5. Run the relevant checks for the changes and confirm the exact staged diff contains only the approved scope. If checks fail or unrelated changes cannot be safely excluded, stop and report the issue rather than creating a commit.
6. Create the commit using exactly the approved message. Do not amend existing commits.
7. Push the new commit to the current branch's configured upstream immediately after the commit succeeds. Never force-push. If no upstream is configured, or the push fails, report the exact blocker; do not silently change remotes, branches, or history.
8. Report the commit hash, branch, push result, and checks performed.

## Approval

Only an explicit user selection or confirmation of the final message authorizes the commit. Approval of a change or a request to "prepare" a commit is not approval of its message. Approval authorizes the subsequent push of that commit as described above.
