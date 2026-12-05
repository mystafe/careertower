# Contributing to CareerTower

Thank you for helping. CareerTower is small on purpose: plain HTML, CSS and JavaScript, Python standard library,
no framework, no build step. Please keep it that way.

## Good first contributions

### Add a UI language

1. Copy `plugins/careertower/skills/careertower/assets/i18n/en.json` to `<code>.json` (for example `de.json`).
2. Translate the values. Keep every `{placeholder}` exactly as it is. Keep the airport metaphor
   (Departures, Boarding pass, Passport) in whatever form sounds natural in your language.
3. Run `python3 plugins/careertower/skills/careertower/scripts/check_i18n.py`. It must print `all strings present`.
4. Build the example in your language and look at it:
   `python3 plugins/careertower/skills/careertower/scripts/build_portal.py examples/ana --lang <code> --out /tmp/careertower.html`

### Add job-site hints for your country

`plugins/careertower/skills/careertower/references/countries.json` holds starting hints: currency, the usual salary period,
which language applications are usually written in, a few job sites people really use, and major cities with
their airport code, coordinates and time zone. CareerTower always researches job sites live and lets the person choose;
these hints only give it a good start. Add your country or city, keep the list short and current.

### Improve the portal

The template lives in `plugins/careertower/skills/careertower/assets/portal/`:

| File | What |
|---|---|
| `template.html` | Page skeleton with placeholders the build fills in |
| `styles.css` | All styles; colours are tokens with light and dark values |
| `app.js` | Renders every section from the workspace data |
| `sky.js` | Sun position, sky colours, moon, procedural skyline |
| `ambience.js` | The animated background |

Rules that keep it trustworthy:

- Every piece of workspace data goes through `esc()` or `textContent`. Links must start with `https://`.
- Respect `prefers-reduced-motion` and the pause button. Nothing should move when motion is paused.
- Test at 375 px wide, in light and dark, and with the Turkish build (long words).
- Run `check_i18n.py` and rebuild `examples/ana` before you open a pull request.

### Keep the skill usable in every agent

The core skill (`plugins/careertower/skills/careertower`) also runs in Codex, Gemini CLI, Cursor and other
agents. Do not use Claude Code placeholders such as `$ARGUMENTS` or `${CLAUDE_SKILL_DIR}/…` there; write
`<skill-dir>/…` for bundled files. Claude Code only features belong in the short commands under
`plugins/careertower/skills/{start,scan,letter,update,portal}`. Check with
`python3 tools/install_skill.py --check`.

## Privacy

Never commit a real CV, a real workspace or anyone's personal data. Use the fictional `examples/ana` profile
for screenshots and tests. Screenshots in `docs/screenshots/` come only from fictional data.

## Safety rules are not up for change

`references/safety.md` (Claude prepares, the person sends; no accounts, no passwords; data stays local) is
the heart of the project. Pull requests that weaken it will not be merged.
