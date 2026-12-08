# Setup interview

Goal: in 5–10 minutes, turn a CV and a few answers into a workspace and a first portal the person can open.

## How to run it

- **Speak the person's language.** Detect it from their messages and use it for every question.
- **One topic per message.** Offer choices (use a multiple-choice tool if you have one, otherwise a short
  numbered list) and always accept a free answer instead.
- **Never ask what the CV already says.** Confirm it instead ("You're in Lisbon, right?").
- **Save as you go.** Write each workspace file as soon as its step is done, so an interrupted setup can resume.
- **Say once, at the start:** everything stays in a folder on their computer; nothing is sent anywhere.
- Follow [`safety.md`](safety.md) throughout. Write files exactly as [`data-schema.md`](data-schema.md) says.

## 0 · Workspace

Use `~/CareerTower/` unless the person names another folder. If it already exists, read it, tell the person in one line
what is there, and continue from the first missing piece instead of starting over.

## 1 · CV → profile

Ask for the CV as a file (PDF, Word, text) or pasted text.

- PDF and text: read it directly.
- Word (`.docx`): extract the text with Python's standard library (`zipfile`, read `word/document.xml`,
  strip the tags). No extra packages.
- No CV: build the profile with five short questions (current role, years of experience, two or three
  roles before, top skills, languages).

Fill `profile.json`: `name`, `headline` (role · years · domain, under 80 characters), `summary` (two sentences),
`contact` (email, phone if they want it on the CV), `location`, `links`, `experience` (with highlights copied from the CV, numbers exactly
as written), `skills`, `languages`, `education`.

The portal turns the profile into a printable CV, which employers read: once the application language is known
(step 3), write `headline` and `summary` in that language. Keep highlights as the CV states them.

Show a short summary (name, headline, last three roles, top five skills, languages) and ask:
"Is this right? Anything to fix or add?" Correct and save. **Never invent** a title, date, number or skill.

## 2 · Target city

Ask where they want to work. One city drives the portal's sky; others go into `preferences.cities`.

- Remote only: use their home city for the sky and put `"Remote"` in `preferences.cities`.
- Fill `settings.target`: `city`, ISO `country`, `iata` (main airport), `lat`, `lon` (two decimals), IANA
  `timezone`, `currency`. Use [`countries.json`](countries.json) when the city is listed; otherwise use what you
  know and check anything uncertain with a web search for the city alone (never include the person's data).
- Fill `settings.home` from the CV location (`city`, `iata`) and confirm it.

## 3 · Languages

Two separate questions.

1. **Portal language** (`portal_language`): suggest the language of this conversation.
   e.g. "You're writing in Turkish. Shall the portal be in Turkish?"
2. **Application language** (`application_language`): mention the target market's norm from `countries.json`.
   e.g. "In Dubai, applications are usually in English. Shall I write yours in English or Turkish?"

The portal UI is available in the languages under `assets/i18n/`. If the chosen language has no file, say the
fixed labels will be in English while everything CareerTower writes will be in their language.

## 4 · Roles

Propose three to five role titles that fit the CV, including one stretch role, and let the person pick, edit or
add. Save to `preferences.roles` (most wanted first; the first one appears on the boarding pass).

## 5 · Wishes

Ask these together in one message, all optional, with choices where they help:

| Field | Ask |
|---|---|
| `work_mode` | On-site, hybrid, remote, or any? (store `onsite`, `hybrid`, `remote`, `any`) |
| `salary_floor` | The lowest salary they would accept, in the target currency, per year or per month (use the local norm from `countries.json`). Say it never leaves their computer. |
| `visa` | Do they need a visa or work permit for the target country? |
| `start` | Earliest start (month). |
| `avoid` | Companies or industries to skip. |
| `weekly_goal` | How many applications a week feels right? Suggest 3–5. |

## 6 · Job sites

Do not rely on a fixed list. **Research live** which job sites people in the target city actually use today
(search for the city and job sites, e.g. "most used job sites Berlin 2026"; use `countries.json` only as a
starting hint). Present three to six of them plus "company career pages" and ask:

- Which of these shall I scan? Any site you want to add?
- For each site that needs a login, offer the three choices from `safety.md`:
  you sign in and I only read · email job alerts · skip this site.

Save to `preferences.platforms` with `name`, `url` (may be empty, e.g. for "Company career pages"), and `access`
(`public`, `user-login`, `email-alerts`, `skip`). Use `public` only for sites whose job listings anyone can see
without signing in and whose terms do not forbid automated reading. LinkedIn is `email-alerts` (or `user-login`
if the person prefers). When unsure about a site, read only its public search pages, lightly.

## 7 · Voice

Four quick questions, then an optional sample:

1. **Tone:** formal · warm and professional · friendly
2. **Length:** short (about 150 words) · medium (about 250) · detailed (about 350)
3. **Humour:** none · a light touch
4. **Opening:** lead with a result · lead with why this company · lead with a personal detail
5. Optional: "Paste a paragraph you wrote yourself, like an email or a post, so I can match how you sound."
   And: "Any words or phrases you never want to see?"

Fill the "Sounds like" line from the sample (sentence length, word choice, how they talk about their work).
Without a sample, leave it out.

Write `voice.md`:

```markdown
# Voice

- Tone: warm and professional
- Length: about 250 words
- Humour: a light touch, never in the first line
- Opening: lead with a result and a number
- Never use: "passionate", "synergy", "I am writing to apply"
- Sounds like: short sentences, plain words, says "I built" not "I was responsible for"

## Their own words (sample)
> …paragraph they pasted, unchanged…
```

## 8 · First portal

1. Write the remaining files: `jobs.csv` and `applications.csv` with header rows only (copy the columns from
   `data-schema.md`), and `scans.json` as `{"schema_version": 1, "scans": []}`.
2. Ask once: "Have you already applied anywhere?" Add those to `applications.csv` (and a matching row in
   `jobs.csv`), using only what they tell you.
3. Optional, in its own short message: "Your portal is called CareerTower. Would you like to give it your own
   name?" Accept any short name (it shows in the page header, the browser tab and the boarding pass). Save it as
   `settings.portal_name`; if they skip or keep the default, leave the field out.
   Also set `settings.assistant` to your own name as people know it (`Claude`, `Codex`, `Gemini`, …); the
   portal uses it in its hints ("Ask Claude: scan for new jobs").
4. Build: `python3 "<skill-dir>/scripts/build_portal.py" <workspace>` (`<skill-dir>` is the folder that holds
   `SKILL.md`). Fix any error it prints.
5. Tell them where `portal.html` is and suggest opening it in their browser.
6. Offer the next step in one line: "Shall I scan for jobs now?"
