# CareerTower architecture

CareerTower is an Agent Skill. It has no server, no account and no database. Everything a person
tells it stays in a folder on their own computer (the **workspace**). The skill reads that
folder and builds one self-contained HTML file: the person's job-search portal.

```
workspace (person's data)  ──►  scripts/build_portal.py  ──►  portal.html
        ▲                         uses assets/portal/*          (opens in any browser)
        │                         and assets/i18n/<lang>.json
   Claude writes here                                            
   (interview, scans, letters)
```

## Parts

| Part | Where | What it does |
|---|---|---|
| Instructions | `skills/careertower/SKILL.md`, `references/*.md` | How Claude runs setup, scans jobs, writes letters, and the safety rules it never breaks. |
| Template | `assets/portal/` | `template.html`, `styles.css`, `app.js`, `sky.js`, `ambience.js`. Plain HTML, CSS and JavaScript, no framework, no build step. |
| UI strings | `assets/i18n/<lang>.json` | Every fixed label in the portal, by key. One language per portal; switching language is a rebuild. |
| Build | `scripts/build_portal.py` | Python standard library only. Validates the workspace, inlines the template, data and strings into one HTML file. |

Content that Claude writes (fit reasons, company notes, cover letters, scan summaries) is written
directly in the person's chosen language. It is never machine-translated after the fact.

## Other agents

The skill folder `plugins/careertower/skills/careertower` is the single source for every agent. Claude Code
gets it through the plugin, which also adds five short commands (`skills/start`, `scan`, `letter`, `update`,
`portal`). Those commands use Claude Code features (`$ARGUMENTS`, `${CLAUDE_SKILL_DIR}`,
`disable-model-invocation`) and stay inside the plugin.

Other agents (Codex, Gemini CLI, Cursor, …) get only the core folder, linked or copied into a skills folder
they read, by `tools/install_skill.py` or by the agent's own installer. To keep the core usable everywhere:

- Only Agent Skills frontmatter fields (`name`, `description`, `license`), and `name` matches the folder.
- No Claude Code placeholders. Paths to bundled files are written as `<skill-dir>/…`, defined once in `SKILL.md`.
- Commands are words: a message that starts with `start`, `scan`, `letter`, `update` or `portal` routes the
  same way as the matching Claude Code command.

`python3 tools/install_skill.py --check` checks these rules.

## Workspace

The folder layout and every file format are specified in
[`plugins/careertower/skills/careertower/references/data-schema.md`](../plugins/careertower/skills/careertower/references/data-schema.md),
which ships inside the skill so Claude always has it.

## Portal sections (v1)

| Section | Shows |
|---|---|
| Sky | Target city's live sky and local time, a procedural skyline, the boarding pass (home → target, name, target role, next action) |
| Gauges | Open jobs, applications this week against the weekly goal, interviews, offers |
| Departures | Jobs as a split-flap board, sortable and filterable, ten to a page; selecting one opens its detail. On wide screens the board and the last scan sit on the left, the passport on the right |
| Job detail | A modal side drawer (native `<dialog>`): fit, salary, applied and follow-up dates, the cover letter; actions fixed at the bottom; ‹ › and the arrow keys walk the list it was opened from |
| Passport | The latest applications as stamps, coloured by stage; every application grouped by follow-up day, with its priority; ten to a page, more on a wide screen until the list matches the left column's height |
| Last scan | When, which sources, what was new; the radar's dots are the new jobs and open their detail. **Rescan** (here and above the applications) stores a scan request built from the person's own preferences; it travels in the exported changes as `scan_request` |
| Documents | The CV built from the profile (headings in the application language) and every cover letter and follow-up, grouped as waiting to send, sent (with the stage reached) and parked (with the reason), to copy or print as PDF |
| Notes | Free notes the person keeps in the portal |

## Writing back

The portal is a local file, so it cannot write to the workspace. Two ways back:

1. **Chat (main path).** "I applied to Tidewater" → Claude updates `applications.csv` and rebuilds.
2. **In the page.** Status changes and notes are kept in the browser (`localStorage`). *Export changes*
   saves them as a small JSON file; Claude merges it into the workspace on the next run.

## Safety rules (fixed)

Claude prepares, the person sends. CareerTower never submits an application, messages an employer,
creates an account or types a password. CV, salary and contact details never leave the workspace.
No scraping of sites that forbid automated access. See `references/safety.md`.
