# CareerTower

A control tower for your job search.

**English** · [Türkçe](README.tr.md)

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
![Agent Skill](https://img.shields.io/badge/Agent_Skill-open_format-555555.svg)

![CareerTower portal](docs/screenshots/hero.png)

CareerTower is an open-source Agent Skill that turns Claude into a control tower for your job search, kept in one folder on your computer. It started as *Kule* (Turkish for "tower"), the portal its author built for his own job search.

## What it does

- **Turns your CV into a personal portal.** A short setup interview builds a single HTML page you can open in any browser, with no server and no account.
- **Finds jobs that fit in any city.** Claude researches active job sites for your target city, scores matching roles, and tracks what is new.
- **Drafts applications in your own voice.** Claude writes cover letters, CV adjustments, and follow-ups from your real experience, and you always send them yourself.

## How it works

```mermaid
flowchart LR
  CV["Your CV"] --> Setup["Setup interview"] --> WS["Workspace folder on your computer"] --> Portal["portal.html"]
  Scan["“Scan for jobs”"] --> Jobs["Jobs added"] --> WS
  Write["“Write a cover letter”"] --> Letter["Letter in your voice"] --> WS
```

Start with a five-to-ten-minute setup interview using your CV, or answer five short questions if you do not have one yet. Claude saves your profile, preferences, jobs, and drafts as plain files in one folder on your computer (`~/CareerTower/` by default) and builds a self-contained `portal.html`. Each time you scan for jobs, draft a letter, or share application news, Claude updates those files and rebuilds the page. Status marks and notes you make in the browser can be exported as a small JSON file and merged back into the folder.

## Quick start

### Claude Code

CareerTower is not in the Claude plugin directory yet, so searching for it there will not find it. Install it straight from this repository; it is the same plugin. To share it, send a friend the two commands below.

Add the marketplace and install the plugin:

```text
/plugin marketplace add mystafe/careertower
/plugin install careertower@careertower
```

Or install in one step from your terminal:

```bash
claude plugin install careertower --marketplace mystafe/careertower
```

This installs CareerTower for your user, so it works in every folder and every session. To keep it to one project folder, add `--scope project` to the install command.

### claude.ai

1. Download the `plugins/careertower/skills/careertower` folder as a ZIP file (the `careertower` folder must be the top-level entry inside the ZIP).
2. In claude.ai, go to **Customize › Skills › + › Upload a skill** and upload the ZIP.
3. Make sure **Code execution** is turned on so Claude can build `portal.html`.

### Codex, Gemini CLI, Cursor and other agents

CareerTower's core is one [Agent Skill](https://agentskills.io) folder: `plugins/careertower/skills/careertower`. Other agents that read Agent Skills can use it too. You only need that folder. The short commands (`/careertower:start` and the rest) are for Claude Code only.

**From a copy of this repository.** There is one copy of the skill, and `git pull` updates it for every agent:

```bash
git clone https://github.com/mystafe/careertower.git
python3 careertower/tools/install_skill.py
```

This links the skill into `~/.agents/skills/careertower`. The [Codex](https://learn.chatgpt.com/docs/build-skills) and [Gemini CLI](https://geminicli.com/docs/cli/skills/) docs list that folder (December 2026). Cursor is reported to read it too; if it does not, use `--dest ~/.cursor/skills`. You can change what it does:

| Option | What it does |
|---|---|
| `--dest <folder>` | Installs into another skills folder, e.g. `~/.codex/skills` if Codex does not list the skill, or `~/.gemini/skills` for Antigravity CLI |
| `--project <folder>` | Installs for one project only, in `<folder>/.agents/skills` |
| `--copy` | Copies the folder instead of linking it (used on its own when links are not allowed, e.g. on some Windows setups) |
| `--remove` | Removes the install |

**Or use the agent's own installer.** These commands come from each agent's docs and have not been tested with CareerTower yet. They make a copy, so run them again to update:

| Agent | How |
|---|---|
| Codex | Ask Codex: `$skill-installer install https://github.com/mystafe/careertower/tree/main/plugins/careertower/skills/careertower` (installs into `~/.codex/skills`) |
| Gemini CLI | `gemini skills install https://github.com/mystafe/careertower.git --path plugins/careertower/skills/careertower` |
| Cursor and others | `npx skills add https://github.com/mystafe/careertower/tree/main/plugins/careertower/skills/careertower` |

**Then open a new session and ask.** Other agents have no CareerTower commands. Name the skill and say what you want:

| In Claude Code | In Codex | In other agents |
|---|---|---|
| `/careertower:start` | `$careertower start` | "Use CareerTower to start my job search" |
| `/careertower:scan Berlin` | `$careertower scan Berlin` | "CareerTower: scan for jobs in Berlin" |
| `/careertower:letter Tidewell` | `$careertower letter Tidewell` | "CareerTower: write a cover letter for Tidewell" |

The portal needs Python 3. CareerTower is tested with Claude. Support for other agents is new: the install script has been tested, but the full flow on those agents has not been tested yet.

### Start your search

Open a new chat, give Claude your CV (PDF, Word, or pasted text), and say:

> Help me start my job search.

Or type `/careertower:start` in Claude Code.

## Commands

In Claude Code, every command starts with `/careertower:`. Type `/careertower` and pick from the list.

| Command | What it does |
|---|---|
| `/careertower:start [CV]` | Set up or resume: reads your CV, runs the short interview, builds your portal |
| `/careertower:scan [focus]` | Looks for new jobs that fit you |
| `/careertower:letter <company>` | Drafts a cover letter or follow-up in your voice |
| `/careertower:update <news>` | Records news: "applied", "interview on Friday", "they said no" |
| `/careertower:portal` | Rebuilds your portal and tells you where it is |

You don't have to use commands. Plain requests like "help me start my job search" work too, in Claude Code and on claude.ai.

## Things you can say

- "Help me start my job search" (attach or paste your CV)
- "Scan for jobs" or "Anything new?"
- "Write a cover letter for Tidewell" or "Tailor my CV for this role"
- "I applied to Tidewell" / "I have an interview next week" / "They said no"
- "Help me follow up on my application"
- "Add my portal changes" (after exporting notes or status marks from the browser)
- "Call my portal Ana's Tower" (it is called CareerTower until you choose a name)

## What you get

| Section | What it shows |
|---|---|
| **Sky** | Live sky, local time, and skyline over your target city. |
| **Boarding pass** | Your route (home to target city), name, top target role, and next action. |
| **Gauges** | Open jobs, applications this week against your weekly goal, interviews, and offers. |
| **Departures** | Matching jobs on a sortable, filterable split-flap board, ten to a page. |
| **Job detail** | A side drawer: fit score and reason, salary (posted or estimate), when you applied and when to follow up, the cover letter draft, and the posting link and status at the bottom. ‹ › (or the arrow keys) step through the list you opened it from. |
| **Passport** | Your latest applications as stamps coloured by stage, then every application grouped by its follow-up day, with its priority. Ten to a page; on a wide screen the page grows until the list is as tall as the column beside it. **Rescan** asks Claude for a new scan. |
| **Radar** | Your latest job scan: when it ran, which sources were checked, and what was new. Each new job is a dot (closer to the middle = better fit) that opens its detail. **Rescan** opens a short form: places, roles and sources from your own preferences (all ticked), whether to recheck the jobs you applied to, and a free-text box. The request leaves with your exported changes. |
| **Logbook** | Free notes you keep directly in the portal. |

The portal uses a light theme for day and a dark theme for night. Motion can be paused in the page and respects your system reduced-motion setting.

| Day | Departures and job detail | Phone |
|---|---|---|
| ![Light theme](docs/screenshots/day.png) | ![Departures board and job detail](docs/screenshots/departures.png) | ![Phone, dark theme](docs/screenshots/phone.png) |

Want to look before you install? Clone the repository and open `examples/ana/portal.html`: the portal of Ana, a fictional product designer moving from Lisbon to Berlin.

## Privacy and safety

These rules are built into CareerTower and cannot be turned off:

- **Claude prepares, you send.** CareerTower never submits an application, fills in an application form, sends a message to an employer, creates an account, or asks for or types a password.
- **Your data stays on your computer.** Your CV, salary floor, contact details, and workspace files remain in your local folder and are never sent in web searches, URLs, or third-party forms.
- **No scraping of restricted sites.** CareerTower only reads public job pages and never scrapes sites whose terms forbid automated access (including LinkedIn). For login-gated sites, you can use email job alerts, sign in yourself while Claude only reads listings, or skip the site and use employers' own career pages.
- **Fonts.** When you open `portal.html`, your browser loads its fonts from Google Fonts. None of your workspace data is sent with that request.
- **Update check.** At most once a day, when Claude rebuilds your portal, it reads the newest CareerTower version number from GitHub; if there is a newer one, the portal shows how to update. The portal itself never goes online for this, and nothing about you is sent. Ask your assistant to turn it off (`update_check: false` in `settings.json`).

## Languages and cities

- **Any city:** CareerTower works for any city or remote search. During setup, Claude researches active job sites for your target city live and lets you choose which ones to use; `references/countries.json` only holds starting hints.
- **Portal and content languages:** The portal interface is available in English and Turkish today. Everything Claude writes (fit reasons, summaries, notes, cover letters) is written directly in the language you choose, never machine-translated afterwards. You can keep the portal in one language and write applications in another.
- **Add a UI language:** Copy `assets/i18n/en.json` to `<lang>.json` (inside `plugins/careertower/skills/careertower/`), translate the strings, and run `scripts/check_i18n.py` to check that every key matches.

## FAQ

**Is it free?**
Yes. CareerTower is free and licensed under the MIT license. You need an agent to run it: Claude (Claude Code, or claude.ai with code execution turned on) or another agent that reads Agent Skills.

**Does it apply for me?**
No, by design. Claude finds roles, tracks stages, and drafts applications in your voice, while you always review and send every application yourself.

**Where is my data?**
In one folder on your computer (`~/CareerTower/` by default) as plain JSON, CSV, and Markdown files, plus the generated `portal.html`. There is no CareerTower server or account. Notes and status marks made inside the browser stay in `localStorage` until you export them.

**Does it work with other agents?**
Yes. Agent Skills is an open format, and Codex, Gemini CLI, Cursor and others read skill folders. See [Codex, Gemini CLI, Cursor and other agents](#codex-gemini-cli-cursor-and-other-agents). CareerTower's setup and workflow are tested with Claude; support for other agents is new.

**Can I change the look?**
Yes. The portal is plain HTML, CSS, and JavaScript in `assets/portal/` with no framework and no build step. Edit the template or styles and rebuild `portal.html`, or switch between light and dark themes right in the page.

## Contributing

Contributions are welcome. See [CONTRIBUTING.md](CONTRIBUTING.md) for how to get started. Good places to help:

- Add a UI language in `assets/i18n/` and check it with `scripts/check_i18n.py`.
- Add or update job-site hints for your country in `references/countries.json`.
- Improve the portal layout, styles, or accessibility in `assets/portal/`.

## Credits and license

Idea and design: Mustafa Evleksiz (https://mustafaevleksiz.com)

License: [MIT](LICENSE)
