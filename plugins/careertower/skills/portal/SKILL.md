---
name: portal
description: Rebuild the CareerTower portal from the workspace and say where to open it.
disable-model-invocation: true
---

Run `python3 "${CLAUDE_SKILL_DIR}/../careertower/scripts/build_portal.py" ~/CareerTower` (or the workspace the
person uses). Fix anything it reports as an error, then give the path to `portal.html` and suggest opening it in
the browser. Mention any warnings in one line each.
