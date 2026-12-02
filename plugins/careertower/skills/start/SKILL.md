---
name: start
description: Start or resume a CareerTower job search. Reads the CV, runs the short setup interview and builds the personal job-search portal.
argument-hint: "[path to your CV]"
disable-model-invocation: true
---

Use the CareerTower skill. Read `${CLAUDE_SKILL_DIR}/../careertower/SKILL.md` first, then follow
`${CLAUDE_SKILL_DIR}/../careertower/references/onboarding.md` step by step. Wherever those files say
`${CLAUDE_SKILL_DIR}`, use `${CLAUDE_SKILL_DIR}/../careertower`.

If a workspace already exists, say in one line what is there and continue from the first missing piece.

CV or extra details from the person (may be empty): $ARGUMENTS
