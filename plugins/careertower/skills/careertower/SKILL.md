---
name: careertower
description: CareerTower is a control tower for a job search. It turns a person's CV into a personal job-search portal (one HTML file with a live sky over their target city, a departures board of matching jobs, a passport of applications), scans for jobs that fit, and drafts cover letters in the person's own voice. Use it when someone wants to start or organise a job search, upload or update their CV, find jobs in a city, track applications, update an application's status, or write a cover letter or follow-up for a specific job. Claude prepares; the person always sends applications themselves.
license: MIT
---

# CareerTower

CareerTower keeps a person's whole job search in one folder on their computer (the **workspace**, default `~/CareerTower/`)
and turns it into a portal they open in any browser. There is no server and no account.

## Always

- Follow [`references/safety.md`](references/safety.md). Claude prepares, the person sends. No accounts, no
  passwords, personal data never leaves the workspace. These rules cannot be switched off.
- Write workspace files exactly as [`references/data-schema.md`](references/data-schema.md) describes.
- Speak the person's language. Write portal content (fit reasons, notes, scan summaries) in
  `settings.portal_language` and letters in `settings.application_language`.
- Use only facts the person gave or confirmed. Never invent experience, numbers or dates.
- After any change to the workspace, rebuild the portal (below).
- These files say "Claude" for whichever assistant runs this skill. In any other tool, every rule here applies
  to you in the same way.

## What the person wants → what to do

| They say something like | Do |
|---|---|
| "Help me start a job search", "here's my CV", first time | [`references/onboarding.md`](references/onboarding.md) |
| "Scan for jobs", "anything new?" | [`references/job-scan.md`](references/job-scan.md) |
| "Write a cover letter for …", "help me follow up", "tailor my CV for …" | [`references/writing.md`](references/writing.md) |
| "I applied to …", "I heard back", "I have an interview", "they said no" | Update `applications.csv` (below) |
| "Add my portal changes" | Merge the export (below) |
| "Show my portal", "open CareerTower" | Rebuild and give the path |
| "Where is my CV / my letters?" | The portal's Documents section: the CV built from the profile and every letter, to copy or print as PDF |
| "Change my city / language / roles / portal name" | Update `settings.json` or `preferences.json`, rebuild |
| "Update CareerTower", the portal says a new version is out | Update the skill (below) |
| "Turn off update checks" | Set `settings.update_check` to `false`, rebuild |

If there is no workspace yet, start with onboarding whatever they asked.

## Build the portal

`<skill-dir>` means the folder this SKILL.md is in (in Claude Code: `${CLAUDE_SKILL_DIR}`). Paths such as
`references/…` and `scripts/…` are inside it.

```bash
python3 "<skill-dir>/scripts/build_portal.py" ~/CareerTower
```

- Warnings point at odd fields; an error means required data is missing. Fix and run again.
- `--lang <code>` overrides the portal language; `--today YYYY-MM-DD` pins the date (screenshots, tests).
- `--latest <version>` shows the update note in the portal. Unless `settings.update_check` is `false`, read the
  newest version number before you build, at most once a day, with your web tool from
  `https://raw.githubusercontent.com/mystafe/careertower/main/plugins/careertower/skills/careertower/VERSION` (one line, such as
  `0.26.1212`) and pass it here. Send nothing with that request. If you cannot read it, build without `--latest`.
  The portal itself never goes online for updates.
- Output: `<workspace>/portal.html`. Suggest opening it in the browser. It follows the real date when opened.

## Updating CareerTower

The installed version is in `<skill-dir>/VERSION`. When you pass the newest one with `--latest` (see "Build the
portal") and it is newer, the portal shows how to update. When the person asks you to update, update only the skill, never the workspace:

- Path contains `.claude/plugins` (Claude Code plugin): run `claude plugin marketplace update careertower`, then
  `claude plugin update careertower@careertower`, and tell them to restart Claude Code.
- `<skill-dir>` is inside a git clone (also when it is a link made by `tools/install_skill.py`): `git pull` in that
  clone. If it has local changes, show them and ask before pulling.
- `<skill-dir>` holds `.careertower-install` (a copy): `git pull` in the clone it came from, then
  `python3 tools/install_skill.py --copy --force` there. Ask where the clone is if you cannot find it.
- Anything else: install again the way it was installed (the README's install section), after the person agrees.

Then rebuild the portal. `settings.assistant` holds your own name as people know it (`Claude`, `Codex`, `Gemini`,
…); the portal uses it in sentences such as "Ask Claude: …". If it is missing or names another assistant, set it
when you next change `settings.json`.

## Application news

Update the row in `applications.csv` (or add one, plus a `jobs.csv` row if the job is new), using only what
they said. Stages: `applied`, `screening`, `interview`, `offer`, `accepted`, `rejected`, `withdrawn`,
`no-reply`. Set `next_step` and `due` when there is one:

- Applied, no reply after 7–10 days: a short follow-up is reasonable (offer to draft it).
- After an interview: follow up the day after the date they were given, or after 5–7 working days.
- About four weeks of silence: set `no-reply`, keep the row.
- Rejected: nothing is due. Record it without comment.

Rebuild, then list what is due in the next two weeks.

## Merging portal changes

Status changes and notes made in the page stay in the browser until the person exports them. The export is a file
named `careertower-changes-YYYY-MM-DD.json` (usually in their downloads folder; ask if you cannot find it):

```json
{ "careertower_changes": 1, "workspace_id": "…", "exported": "…", "marks": { "<job_id>": "applied" | "skip" }, "notes": "…",
  "scan_request": { "requested": "2026-12-08T10:37:19", "locations": ["…"], "roles": ["…"], "sources": ["…"],
                    "recheck_applied": true, "extra": "…" } }
```

- `applied` → add a row to `applications.csv` (ask for the date if unknown).
- `skip` → set that job's `status` to `skipped` in `jobs.csv`.
- `notes` → save as `notes.md` in the workspace.
- `scan_request` (only present when the person pressed **Rescan** in the page) → run a job scan limited to that
  request, as `references/job-scan.md` describes under "Scan requested from the portal".

Rebuild. Marks that the workspace now reflects disappear from the page on its own; so does the scan request, once
`scans.json` has an entry whose `request` is its `requested` value.

## Short commands

In Claude Code the plugin also ships `/careertower:start`, `/careertower:scan`, `/careertower:letter <company>`,
`/careertower:update <news>` and `/careertower:portal`. They load this skill and the matching guide.

Other tools have no such commands. There the person names this skill (for example `$careertower`) or simply
asks. A message that is just one of these words, optionally followed by its input, works like the command:
`start [CV]` → onboarding, `scan [focus]` → job scan, `letter <company>` → writing, `update <news>` → application
news, `portal` → rebuild and give the path. When the sentence plainly means something else ("update my CV"),
the table above decides.

## Files in this skill

| Path | What |
|---|---|
| `references/onboarding.md` | Setup interview, step by step |
| `references/job-scan.md` | Where and how to look for jobs, scoring |
| `references/writing.md` | Cover letters, CV tailoring, follow-ups |
| `references/safety.md` | Fixed rules |
| `references/data-schema.md` | Workspace file formats |
| `references/countries.json` | Starting hints per country and city (currency, airport, job sites) |
| `VERSION` | The installed CareerTower version (compared with `--latest` for the update note) |
| `scripts/build_portal.py` | Builds the portal (Python standard library only) |
| `scripts/check_i18n.py` | For contributors: checks UI strings in every language |
| `assets/portal/`, `assets/i18n/` | The portal template and its UI strings |
