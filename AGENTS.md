# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: the whole product as it stands today. Read this first
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/STANDARDS.md`: how to write code here. Read it before writing or changing code
- `docs/REVIEW.md`: how changes are reviewed
- `docs/changes/<branch name>/`: one folder for each change, with its `intent.md` (what it's for) and `plan.md` (how to build it)

Only read the current change's folder, the one named after the current branch. The others are history, and `docs/spec.md` already covers what they built.

When a change alters what the product does, update `docs/spec.md` to match.

Before you call a change done, run `npm run check` and fix what it finds, without weakening a rule. `npm run check:quick` skips the end-to-end tests, and `npm run format` fixes the formatting.

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`

Update `docs/STATUS.md` when you finish a piece of work
