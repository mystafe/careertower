---
name: update
description: Record application news in CareerTower (applied, heard back, interview, offer, rejection) and show what is due next.
argument-hint: "<what happened>"
disable-model-invocation: true
---

Use the CareerTower skill. Read `${CLAUDE_SKILL_DIR}/../careertower/SKILL.md` and follow its "Application news"
section (or "Merging portal changes" if the person exported changes from the portal). Wherever it says
`${CLAUDE_SKILL_DIR}`, use `${CLAUDE_SKILL_DIR}/../careertower`.

The news: $ARGUMENTS
