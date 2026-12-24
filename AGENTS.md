# Accountable

SIDENOTE: this repo is part of a course by Ed Donner. If the student needs help, read `course/for_agents/`

## Where to find things

- `docs/spec.md`: a short summary of the whole product as it stands today, with an index of the area files. Read this first
- `docs/specs/`: the detail, one file per product area, such as `docs/specs/deals.md`. Read only the ones the current change touches
- `docs/TECH_STACK.md`: the stack
- `docs/STATUS.md`: what's done so far
- `docs/STANDARDS.md`: how to write code here. Read it before writing or changing code
- `docs/REVIEW.md`: how changes are reviewed
- `docs/changes/<branch name>/`: one folder for each change, with its `intent.md` (what it's for) and `plan.md` (how to build it)

Only read the current change's folder, the one named after the current branch. The others are history, and the spec already covers what they built.

When a change alters what the product does, update every area file it affects in the same change. Update `docs/spec.md` too if its summary or index is no longer right.

Before you call a change done, run `npm run check` and fix what it finds, without weakening a rule. `npm run check:quick` skips the end-to-end tests, and `npm run format` fixes the formatting.

At Deploy, after the review fixes and before the merge, follow `docs/IMPROVE.md`

Update `docs/STATUS.md` when you finish a piece of work
