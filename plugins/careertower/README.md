# CareerTower

A control tower for your job search. CareerTower turns your CV into a personal job-search portal, finds jobs that fit in any city and drafts cover letters in your own voice. Claude prepares; you always send.

![CareerTower portal](https://raw.githubusercontent.com/mystafe/careertower/main/docs/screenshots/hero.png)

## Install

In Claude Code:

```text
/plugin install careertower --marketplace mystafe/careertower
```

On Claude Code versions before 2.1.275, add the marketplace first: `/plugin marketplace add mystafe/careertower`, then `/plugin install careertower@careertower`.

## Use it

Say "Help me start my job search" and give Claude your CV, or use a command:

| Command | What it does |
|---|---|
| `/careertower:start [CV]` | Set up or resume: reads your CV, runs a short interview, builds your portal |
| `/careertower:scan [focus]` | Looks for new jobs that fit you |
| `/careertower:letter <company>` | Drafts a cover letter or follow-up in your voice |
| `/careertower:update <news>` | Records news such as "applied" or "interview on Friday" |
| `/careertower:portal` | Rebuilds your portal and tells you where it is |

The portal is one HTML file with a live sky over your target city, a departures board of matching jobs, a passport of your applications, and a documents section with your CV and letters to copy or print.

## What it runs, reads, fetches and sends

- **Runs:** `skills/careertower/scripts/build_portal.py`, with Python's standard library only, on your computer. It turns your workspace into `portal.html`. Nothing is installed.
- **Reads and writes:** your workspace folder (`~/CareerTower` by default) and the CV file you give it. Nothing else.
- **Fetches:** when you ask for a job scan, Claude searches the web and opens public job pages: employers' career pages and the job sites you choose. Searches contain roles, companies and places, never your personal data. Before a rebuild, at most once a day, Claude also reads the newest CareerTower version number (one line) from GitHub, unless you turn update checks off.
- **Sends:** nothing. CareerTower never submits an application, sends a message, creates an account or asks for a password. When you open the portal in a browser, the page loads its fonts from Google Fonts; none of your data is sent with that request. The page makes no other network request.

## Privacy and safety

Your CV, salary floor and contact details stay in your workspace on your computer. Sites that forbid automated access (LinkedIn included) are never scraped; you can use their email job alerts instead, or sign in yourself while Claude only reads listings. These rules are part of the skill and cannot be switched off.

## More

Screenshots, the full guide and a Turkish README: [github.com/mystafe/careertower](https://github.com/mystafe/careertower).

Idea and design: Mustafa Evleksiz. License: MIT.
