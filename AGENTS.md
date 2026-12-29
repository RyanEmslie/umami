<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

## Tickets

Whoever opens a ticket in this repo, agent or person, gives it an assignee and a type: `RyanEmslie`, and `Bug` for something that should already work or `Task` for everything else.

- The command line and the API don't fill these in from the templates. Copy the layout of `bug.md` or `dev_task.md` in `.github/ISSUE_TEMPLATE/`, without the block between the `---` lines, then run: `gh issue create --repo RyanEmslie/umami --title "<title>" --body-file <file> --type <Bug or Task> --assignee RyanEmslie`
- Read it back: `gh issue view <number> --repo RyanEmslie/umami --json assignees,issueType`. If either is empty, fix that ticket with `gh issue edit`. Don't open a second one.
- Each "Done when" line is something a test, a command's output or a look can prove. Start a line with `(person check)` when only a person can check it, and leave that box for them.
