#!/usr/bin/env python3
"""Build a CareerTower portal: one self-contained HTML file from a workspace folder.

Usage:
    python3 build_portal.py <workspace> [--out FILE] [--lang CODE] [--today YYYY-MM-DD]

The workspace layout and file formats are described in references/data-schema.md.
Standard library only.
"""
from __future__ import annotations

import argparse
import csv
import datetime as dt
import hashlib
import json
import pathlib
import re
import sys

SKILL = pathlib.Path(__file__).resolve().parent.parent
ASSETS = SKILL / "assets"
SCHEMA_VERSION = 1

DEFAULT_PORTAL_NAME = "CareerTower"
PORTAL_NAME_MAX = 40

JOB_INT = ("fit", "priority", "salary_min", "salary_max")
STAGES = {"applied", "screening", "interview", "offer", "accepted", "rejected", "withdrawn", "no-reply"}
JOB_STATUS = {"open", "closed", "skipped"}


class Problems:
    """Collects warnings (portal still builds) and errors (build stops)."""

    def __init__(self) -> None:
        self.errors: list[str] = []
        self.warnings: list[str] = []

    def error(self, msg: str) -> None:
        self.errors.append(msg)

    def warn(self, msg: str) -> None:
        self.warnings.append(msg)


def read_json(path: pathlib.Path, problems: Problems, required: bool = True) -> dict:
    if not path.exists():
        (problems.error if required else problems.warn)(f"{path.name} is missing")
        return {}
    try:
        data = json.loads(path.read_text(encoding="utf-8"))
    except json.JSONDecodeError as exc:
        problems.error(f"{path.name} is not valid JSON: {exc}")
        return {}
    if data.get("schema_version") != SCHEMA_VERSION:
        problems.warn(f"{path.name}: schema_version should be {SCHEMA_VERSION}")
    return data


def read_csv(path: pathlib.Path, problems: Problems) -> list[dict]:
    if not path.exists():
        problems.warn(f"{path.name} is missing (treated as empty)")
        return []
    with path.open(newline="", encoding="utf-8") as fh:
        return [{k.strip(): (v or "").strip() for k, v in row.items() if k} for row in csv.DictReader(fh)]


def to_int(value: str) -> int | None:
    try:
        return int(float(value))
    except (TypeError, ValueError):
        return None


def iso_date(value: str) -> str | None:
    try:
        return dt.date.fromisoformat(value[:10]).isoformat()
    except (TypeError, ValueError):
        return None


def portal_name(settings: dict, problems: Problems) -> str:
    """The name the person chose for their portal (settings.portal_name), or the default."""
    value = settings.get("portal_name")
    if value in (None, ""):
        return DEFAULT_PORTAL_NAME
    if not isinstance(value, str):
        problems.warn(f"settings.json: portal_name should be text, using '{DEFAULT_PORTAL_NAME}'")
        return DEFAULT_PORTAL_NAME
    name = " ".join(value.split())
    if not name:
        return DEFAULT_PORTAL_NAME
    if len(name) > PORTAL_NAME_MAX:
        problems.warn(f"settings.json: portal_name is longer than {PORTAL_NAME_MAX} characters and may wrap")
    return name


DEFAULT_VERSION_FORMAT = "0.<YY>.<MMDD>"
VERSION_FORMAT_MAX = 40


def portal_version(settings: dict, today: str | None, problems: Problems) -> dict:
    """The portal's own version and publish time, made on every build.

    settings.version_format holds the pattern (default 0.<YY>.<MMDD>, so 8 Dec 2026 gives 0.26.1208).
    Placeholders: <YYYY> <YY> <MM> <DD> <MMDD> <HH> <MIN>; anything else is kept as written.
    The time is the target city's local time (settings.target.timezone). A pinned build (--today)
    uses that date at 12:00, so screenshots and tests stay the same.
    """
    fmt = settings.get("version_format")
    if fmt in (None, ""):
        fmt = DEFAULT_VERSION_FORMAT
    elif not isinstance(fmt, str) or len(fmt) > VERSION_FORMAT_MAX:
        problems.warn(f"settings.json: version_format should be text of {VERSION_FORMAT_MAX} characters or fewer, using '{DEFAULT_VERSION_FORMAT}'")
        fmt = DEFAULT_VERSION_FORMAT
    target = settings.get("target") or {}
    zone_label = target.get("city") or ""
    try:
        from zoneinfo import ZoneInfo
        now = dt.datetime.now(ZoneInfo(str(target.get("timezone"))))
    except Exception:  # no tz database, or an unknown zone name: the computer's own clock
        now = dt.datetime.now().astimezone()
        off = now.strftime("%z")
        zone_label = f"UTC{off[:3]}:{off[3:]}" if off else ""
        problems.warn(f"settings.json: timezone '{target.get('timezone')}' not found, publish time uses this computer's clock")
    if today:
        now = dt.datetime.combine(dt.date.fromisoformat(today), dt.time(12, 0), tzinfo=now.tzinfo)
    parts = {"<YYYY>": f"{now.year:04d}", "<YY>": f"{now.year % 100:02d}", "<MMDD>": f"{now.month:02d}{now.day:02d}",
             "<MM>": f"{now.month:02d}", "<DD>": f"{now.day:02d}", "<HH>": f"{now.hour:02d}", "<MIN>": f"{now.minute:02d}"}
    version = fmt
    for part, value in parts.items():
        version = version.replace(part, value)
    return {"version": version, "published": now.strftime("%Y-%m-%d %H:%M"), "published_zone": zone_label}


# Where CareerTower lives. The portal itself never goes online for updates: the assistant reads the newest
# version number (see SKILL.md, "Updating CareerTower") and passes it in with --latest.
REPO_URL = "https://github.com/mystafe/careertower"
SKILL_VERSION_RULE = re.compile(r"^\d+(\.\d+){1,3}$")
# The assistant's name is put into UI sentences, so only plain name characters are allowed.
ASSISTANT_RULE = re.compile(r"^[\w][\w .\-]{0,29}$")


def install_kind() -> str:
    """How this skill folder was installed, so the portal can show the matching update steps.

    plugin: Claude Code plugin cache · git: inside a clone (also a link made by tools/install_skill.py)
    copy: a copy made by tools/install_skill.py --copy · other: an agent's own installer, claude.ai, ...
    """
    parts = SKILL.parts
    if any(a == ".claude" and b == "plugins" for a, b in zip(parts, parts[1:])):
        return "plugin"
    if (SKILL / ".careertower-install").is_file():
        return "copy"
    # the clone's root is three levels up (<root>/plugins/careertower/skills/careertower); a .git higher up
    # (a home folder kept in git, say) does not make this a CareerTower clone
    root = SKILL.parents[3] if len(SKILL.parents) > 3 else SKILL
    if (root / ".git").exists() and (root / "tools" / "install_skill.py").is_file():
        return "git"
    return "other"


def skill_info(settings: dict, latest: str | None, problems: Problems) -> dict:
    """The installed skill's version and install kind; latest (the newest published version) only when update checks are on."""
    path = SKILL / "VERSION"
    version = path.read_text(encoding="utf-8").strip() if path.is_file() else ""
    if not SKILL_VERSION_RULE.match(version):
        problems.warn("the skill's VERSION file is missing or not like 0.26.1205; the portal will not show updates")
        version = ""
    info = {"version": version, "install": install_kind(), "repo_url": REPO_URL}
    check = settings.get("update_check", True)
    if check not in (True, False):
        problems.warn("settings.json: update_check should be true or false, using true")
        check = True
    if latest and not SKILL_VERSION_RULE.match(latest):
        problems.warn(f"--latest '{latest}' is not a version like 0.26.1205, ignored")
        latest = None
    if check and version and latest:
        info["latest"] = latest
    return info


def assistant_name(settings: dict, problems: Problems) -> str:
    """settings.assistant: the name of the assistant running the skill (Claude, Codex, ...). Empty = generic wording."""
    name = settings.get("assistant")
    if name in (None, ""):
        return ""
    if not isinstance(name, str) or not ASSISTANT_RULE.match(name.strip()):
        problems.warn("settings.json: assistant should be a plain name of 30 characters or fewer (letters, digits, spaces, . -), ignored")
        return ""
    return name.strip()


def load_workspace(ws: pathlib.Path, problems: Problems) -> dict:
    settings = read_json(ws / "settings.json", problems)
    profile = read_json(ws / "profile.json", problems)
    prefs = read_json(ws / "preferences.json", problems, required=False)
    scans = read_json(ws / "scans.json", problems, required=False).get("scans", [])

    target = settings.get("target") or {}
    for key in ("city", "lat", "lon", "timezone"):
        if target.get(key) in (None, ""):
            problems.error(f"settings.json: target.{key} is required")
    if not profile.get("name"):
        problems.error("profile.json: name is required")

    jobs = []
    seen: set[str] = set()
    for i, row in enumerate(read_csv(ws / "jobs.csv", problems), start=2):
        if not row.get("id"):
            problems.warn(f"jobs.csv line {i}: no id, skipped")
            continue
        if row["id"] in seen:
            problems.warn(f"jobs.csv line {i}: duplicate id {row['id']}")
        seen.add(row["id"])
        for key in JOB_INT:
            row[key] = to_int(row.get(key, ""))
        row["status"] = row.get("status") or "open"
        if row["status"] not in JOB_STATUS:
            problems.warn(f"jobs.csv line {i}: unknown status '{row['status']}'")
        for key in ("first_seen", "last_checked"):
            row[key] = iso_date(row.get(key, ""))
        if row.get("url") and not row["url"].startswith("https://"):
            problems.warn(f"jobs.csv line {i}: url should start with https://")
        jobs.append(row)

    applications = []
    for i, row in enumerate(read_csv(ws / "applications.csv", problems), start=2):
        if row.get("job_id") and row["job_id"] not in seen:
            problems.warn(f"applications.csv line {i}: job_id {row['job_id']} is not in jobs.csv")
        if row.get("stage") and row["stage"] not in STAGES:
            problems.warn(f"applications.csv line {i}: unknown stage '{row['stage']}'")
        row["applied"] = iso_date(row.get("applied", ""))
        row["due"] = iso_date(row.get("due", ""))
        applications.append(row)

    # letters/<job_id>.md is the cover letter; letters/<job_id>-followup.md a follow-up message.
    letters, followups = {}, {}
    letters_dir = ws / "letters"
    if letters_dir.is_dir():
        for f in sorted(letters_dir.glob("*.md")):
            job_id, target_dict = f.stem, letters
            if job_id.endswith("-followup"):
                job_id, target_dict = job_id[: -len("-followup")], followups
            if job_id not in seen:
                problems.warn(f"letters/{f.name}: no job with id '{job_id}' in jobs.csv (not shown)")
                continue
            target_dict[job_id] = f.read_text(encoding="utf-8").strip()

    # The whole profile goes in: the portal shows it as a printable CV. It never leaves this computer.
    public_profile = {k: v for k, v in profile.items() if k != "schema_version"}
    public_prefs = {k: prefs.get(k) for k in ("roles", "cities", "work_mode", "weekly_goal", "salary_floor", "start", "platforms")}
    return {
        "schema_version": SCHEMA_VERSION,
        "settings": settings,
        "profile": public_profile,
        "preferences": public_prefs,
        "jobs": jobs,
        "applications": applications,
        "scans": sorted(scans, key=lambda s: s.get("date", "")),
        "letters": letters,
        "followups": followups,
    }


def load_strings(lang: str, problems: Problems) -> dict:
    base = json.loads((ASSETS / "i18n" / "en.json").read_text(encoding="utf-8"))
    path = ASSETS / "i18n" / f"{lang}.json"
    if lang == "en":
        return base
    if not path.exists():
        problems.warn(f"no UI strings for '{lang}', using English")
        return base
    chosen = json.loads(path.read_text(encoding="utf-8"))
    missing = [k for k in base if k not in chosen]
    if missing:
        problems.warn(f"{lang}.json is missing {len(missing)} keys (English used): {', '.join(missing[:5])}")
    return {**base, **chosen}


def embed_json(value) -> str:
    return json.dumps(value, ensure_ascii=False, separators=(",", ":")).replace("<", "\\u003c")


def build(ws: pathlib.Path, out: pathlib.Path, lang: str | None, today: str | None, latest: str | None = None) -> Problems:
    problems = Problems()
    data = load_workspace(ws, problems)
    if problems.errors:
        return problems
    lang = lang or data["settings"].get("portal_language") or "en"
    strings = load_strings(lang, problems)
    data["built"] = today or dt.date.today().isoformat()
    data.update(portal_version(data["settings"], today, problems))
    # Only a pinned build freezes "today"; normal portals follow the viewer's clock.
    data["pinned_today"] = today
    data["lang"] = lang
    # The CV is read by employers, so its headings use the application language.
    cv_lang = data["settings"].get("application_language") or lang
    data["cv_lang"] = cv_lang
    data["cv_strings"] = {k: v for k, v in load_strings(cv_lang, Problems()).items() if k.startswith("cv.")}
    seed = f"{data['profile'].get('name')}|{data['settings']['target'].get('city')}"
    data["workspace_id"] = hashlib.sha1(seed.encode("utf-8")).hexdigest()[:10]
    name = portal_name(data["settings"], problems)
    data["portal_name"] = name
    data["skill"] = skill_info(data["settings"], latest, problems)
    data["assistant"] = assistant_name(data["settings"], problems)

    portal = ASSETS / "portal"
    html = (portal / "template.html").read_text(encoding="utf-8")
    styles = (portal / "styles.css").read_text(encoding="utf-8")
    scripts = "\n".join((portal / f).read_text(encoding="utf-8") for f in ("sky.js", "ambience.js", "app.js"))
    title = f"{data['profile'].get('name') or name} · {name}"

    def text(value: str) -> str:
        return value.replace("&", "&amp;").replace("<", "&lt;")

    # Each placeholder is replaced once, at its first match. The fixed parts go in first; the person's data
    # (the JSON near the end of the page, then {{BRAND}} in the header, then {{TITLE}} in <head>) can only
    # land after the spot the next replacement matches first, so text in their data is never replaced.
    replacements = {
        "{{LANG}}": lang,
        "/*PORTAL_STYLES*/": styles,
        "/*PORTAL_STRINGS*/{}": embed_json(strings),
        "/*PORTAL_SCRIPTS*/": scripts,
        "/*PORTAL_DATA*/null": embed_json(data),
        "{{BRAND}}": text(name),
        "{{TITLE}}": text(title),
    }
    for key, value in replacements.items():
        if key not in html:
            problems.error(f"template.html has no {key} placeholder")
            return problems
        html = html.replace(key, value, 1)
    out.write_text(html, encoding="utf-8")
    return problems


def main() -> int:
    ap = argparse.ArgumentParser(description="Build a CareerTower portal from a workspace folder.")
    ap.add_argument("workspace", type=pathlib.Path)
    ap.add_argument("--out", type=pathlib.Path, help="output file (default: <workspace>/portal.html)")
    ap.add_argument("--lang", help="UI language code, overrides settings.json")
    ap.add_argument("--today", help="pretend today is this date (YYYY-MM-DD), for screenshots and tests")
    ap.add_argument("--latest", help="newest published CareerTower version, read by the assistant; shows the update note")
    args = ap.parse_args()

    ws = args.workspace.expanduser().resolve()
    out = (args.out or ws / "portal.html").expanduser().resolve()
    problems = build(ws, out, args.lang, args.today, args.latest)
    for w in problems.warnings:
        print(f"warning: {w}", file=sys.stderr)
    if problems.errors:
        for e in problems.errors:
            print(f"error: {e}", file=sys.stderr)
        return 1
    print(f"built {out}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
