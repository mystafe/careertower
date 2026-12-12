# CareerTower workspace format

This is the contract between Claude and `scripts/build_portal.py`. Write files exactly in this shape.

## Folder

Default location `~/CareerTower/`. Every JSON file carries `"schema_version": 1`.

```
~/CareerTower/
├─ settings.json       portal name, languages, home city, target city
├─ profile.json        what the CV says, confirmed by the person
├─ preferences.json    what the person wants (roles, cities, salary floor, platforms)
├─ voice.md            how the person writes (used by Claude, not shown in the portal)
├─ jobs.csv            every job CareerTower found
├─ applications.csv    every application the person sent
├─ scans.json          log of job scans
├─ letters/<job_id>.md cover letter drafts
├─ letters/<job_id>-followup.md follow-up drafts
└─ portal.html         the built portal (output)
```

### settings.json

```json
{
  "schema_version": 1,
  "portal_language": "en",
  "application_language": "en",
  "home": { "city": "Lisbon", "iata": "LIS" },
  "target": {
    "city": "Berlin", "country": "DE", "iata": "BER",
    "lat": 52.52, "lon": 13.405, "timezone": "Europe/Berlin", "currency": "EUR"
  }
}
```

`target` drives the portal's sky: sun position and colours follow the target city's real local time.

`portal_name` is optional. Add it only when the person picks their own name for the portal:

```json
"portal_name": "Ana's Tower"
```

It is shown in the page header, the browser tab (`<name> · <portal_name>`) and, in capitals, on the boarding pass. Plain text,
ideally 40 characters or fewer. Without it (or when it is empty) the portal is called `CareerTower`. The name is for
display only: the export file `careertower-changes-YYYY-MM-DD.json` and its `careertower_changes` key stay the same.

`version_format` is optional. Every build gives the portal a version from this pattern and shows it as a small
tag beside the name (hidden on phones) and in the footer: `Version 0.26.1208 · published 2026-12-08 11:40 (Berlin time)`.

```json
"version_format": "0.<YY>.<MMDD>"
```

The default is `0.<YY>.<MMDD>` (8 December 2026 → `0.26.1208`). Placeholders: `<YYYY>`, `<YY>`, `<MM>`, `<DD>`, `<MMDD>`,
`<HH>`, `<MIN>`; other text stays as written (40 characters at most). The date and time are the target city's local
time from `target.timezone`. This is the portal's own build version, not the version of the CareerTower skill.

`assistant` is the name of the assistant running the skill, as people know it. The portal puts it into its hints
("Ask Codex: “scan for new jobs”"). Plain name, 30 characters at most. Without it the portal says "your assistant".

```json
"assistant": "Claude"
```

`update_check` is optional (default `true`). At most once a day, before a build, the assistant reads the newest
CareerTower version number from GitHub and passes it to `build_portal.py --latest`; when it is newer than the
installed `VERSION`, the portal shows a short note with update steps for the way the skill is installed. The
portal itself never goes online for this, and nothing about the person is sent. `false` turns the check off.

### profile.json

```json
{
  "schema_version": 1,
  "name": "Ana Ferreira",
  "headline": "Product designer · 6 years · fintech and health apps",
  "summary": "…",
  "location": "Lisbon, Portugal",
  "contact": { "email": "ana@example.com", "phone": "" },
  "links": [{ "label": "Portfolio", "url": "https://…" }],
  "experience": [{ "company": "…", "title": "…", "start": "2021-03", "end": null, "highlights": ["…"] }],
  "skills": ["Figma", "Design systems", "User research"],
  "languages": [{ "name": "Portuguese", "level": "native" }, { "name": "English", "level": "C1" }],
  "education": [{ "school": "…", "degree": "…", "year": 2018 }]
}
```

### preferences.json

```json
{
  "schema_version": 1,
  "roles": ["Senior Product Designer", "Design Systems Designer"],
  "cities": ["Berlin", "Remote (EU)"],
  "work_mode": "hybrid",
  "salary_floor": { "min": 70000, "currency": "EUR", "period": "year" },
  "visa": "EU citizen",
  "start": "2027-03",
  "avoid": { "companies": [], "industries": ["gambling"] },
  "weekly_goal": 4,
  "platforms": [
    { "name": "LinkedIn", "url": "https://www.linkedin.com/jobs", "access": "email-alerts" },
    { "name": "StepStone", "url": "https://www.stepstone.de", "access": "public" }
  ]
}
```

In `experience`, `start` and `end` are `"YYYY-MM"` or `"YYYY"` (as precise as the CV); `end` is `null` for the current job.

`work_mode` is one of `onsite`, `hybrid`, `remote`, `any`. A platform's `url` may be empty (for example
"Company career pages"). `contact` in `profile.json` is optional; it is used only for letter sign-offs and is
shown only in the portal's CV view (the portal stays on this computer).

`access` is one of `public`, `user-login` (the person signs in, Claude only reads),
`email-alerts` (Claude reads job alert emails) or `skip`. Claude never holds a password.

Salary is stored as `min`, `max`, `currency`, `period` everywhere. It never leaves the workspace.

### jobs.csv

| Column | Meaning |
|---|---|
| `id` | Stable slug, e.g. `tidewater-pay-senior-product-designer` |
| `company`, `title`, `location`, `work_mode` | As posted. `work_mode`: `onsite`, `hybrid`, `remote` |
| `url` | The employer's own posting (ATS or careers page), not a job-board copy |
| `source` | Where CareerTower found it |
| `first_seen`, `last_checked` | ISO dates |
| `status` | `open`, `closed`, `skipped` |
| `fit` | 0–100 |
| `fit_reason` | One or two sentences, in the portal language |
| `priority` | 1 (highest) – 3 |
| `salary_min`, `salary_max`, `salary_currency`, `salary_period`, `salary_source` | `salary_source`: `posted`, `estimate`, empty |
| `company_note` | What the company does, one line |
| `notes` | Anything else |

### applications.csv

| Column | Meaning |
|---|---|
| `job_id` | Links to `jobs.csv` |
| `company`, `title` | Copied for readability |
| `applied` | ISO date |
| `stage` | `applied`, `screening`, `interview`, `offer`, `accepted`, `rejected`, `withdrawn`, `no-reply` |
| `next_step`, `due` | What happens next and when |
| `contact`, `notes` | Optional |

### scans.json

```json
{ "schema_version": 1,
  "scans": [{ "date": "2026-12-02", "sources": ["StepStone", "Greenhouse"], "new": ["job-id"], "summary": "…" }] }
```

`request` is optional: when a scan answers the portal's **Rescan** request, it holds that request's `requested`
value (`"request": "2026-12-08T10:37:19"`), and the page stops showing the request as waiting.

The **Rescan** form offers the person's own `preferences.cities` (plus `settings.target.city` and its country),
`preferences.roles` and the names of `preferences.platforms` whose `access` is not `skip`.
