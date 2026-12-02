---
name: letter
description: Draft a cover letter (or a follow-up) for one job in the person's own voice. The person sends it themselves.
argument-hint: "<company or job>"
disable-model-invocation: true
---

Use the CareerTower skill. Read `${CLAUDE_SKILL_DIR}/../careertower/SKILL.md` first, then follow
`${CLAUDE_SKILL_DIR}/../careertower/references/writing.md`. Wherever those files say `${CLAUDE_SKILL_DIR}`,
use `${CLAUDE_SKILL_DIR}/../careertower`.

The job (company, title or link): $ARGUMENTS
If that matches more than one job in `jobs.csv`, ask which one. If it matches none, ask for the posting link.
