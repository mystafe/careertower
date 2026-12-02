---
name: kule
description: Kule is a control tower for a job search. It turns a person's CV into a personal job-search portal (one HTML file with a live sky over their target city, a departures board of matching jobs, a passport of applications), scans for jobs that fit, and drafts cover letters in the person's own voice. Use it when someone wants to start or organise a job search, upload or update their CV, find jobs in a city, track applications, update an application's status, or write a cover letter for a specific job. Claude prepares; the person always sends applications themselves.
license: MIT
---

# Kule

Kule keeps a person's whole job search in one folder on their computer (the **workspace**, default `~/Kule/`)
and turns it into a portal they open in any browser. There is no server and no account.

> Status: the portal engine is ready. The guided setup, the job scan and the writing guide are being written
> (`references/onboarding.md`, `references/job-scan.md`, `references/writing.md`). Until they exist, follow
> the data format and safety rules below.

## Always

- Follow [`references/safety.md`](references/safety.md). Claude prepares, the person sends. No accounts,
  no passwords, personal data never leaves the workspace.
- Write workspace files exactly as [`references/data-schema.md`](references/data-schema.md) describes.
- Write all content (fit reasons, notes, letters, scan summaries) in the language the person chose:
  `portal_language` for the portal, `application_language` for letters.

## Build the portal

After any change to the workspace, rebuild and tell the person where the file is:

```bash
python3 "${CLAUDE_SKILL_DIR}/scripts/build_portal.py" ~/Kule
```

- It prints warnings for missing or odd fields and stops with an error if required data is missing.
- `--lang tr` overrides the portal language; `--today YYYY-MM-DD` pins the date (for screenshots).
- The output is `~/Kule/portal.html`. Suggest opening it in the browser.

## Changes made in the portal

Status changes and notes made in the page are kept in the browser. When the person exports them, a file named
`kule-changes-YYYY-MM-DD.json` appears in their downloads. Read it and merge:

- `marks[job_id] == "applied"` → add a row to `applications.csv` (ask for the date if unknown).
- `marks[job_id] == "skip"` → set that job's `status` to `skipped` in `jobs.csv`.
- `notes` → keep in the workspace as `notes.md`.

Then rebuild.
