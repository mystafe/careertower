---
name: scan
description: Scan for new jobs that fit the person's CareerTower profile, then update the portal.
argument-hint: "[optional focus, e.g. a city or role]"
disable-model-invocation: true
---

Use the CareerTower skill. Read `${CLAUDE_SKILL_DIR}/../careertower/SKILL.md` first, then follow
`${CLAUDE_SKILL_DIR}/../careertower/references/job-scan.md`. Wherever those files say `${CLAUDE_SKILL_DIR}`,
use `${CLAUDE_SKILL_DIR}/../careertower`. If there is no workspace yet, start with the setup interview instead.

Focus for this scan (may be empty): $ARGUMENTS
