#!/usr/bin/env python3
"""Check that every UI string the portal uses exists in every language file, with the same {placeholders}.

Usage: python3 check_i18n.py        (exit code 1 if anything is missing)
"""
import json
import pathlib
import re
import sys

ASSETS = pathlib.Path(__file__).resolve().parent.parent / "assets"
code = "".join((ASSETS / "portal" / f).read_text(encoding="utf-8") for f in ("template.html", "app.js", "sky.js"))

used = set(re.findall(r'data-i18n="([\w.-]+)"', code))
used |= set(re.findall(r'\b(?:t|label|cvT)\("([\w.-]+)"', code))
used = {k for k in used if not k.endswith(".")}
# keys built at runtime from a prefix, e.g. t("stage." + s): list every value they can take
dynamic = {
    "stage.": ["none", "applied", "screening", "interview", "offer", "accepted", "rejected", "withdrawn", "no-reply"],
    "job.status.": ["open", "closed", "skipped"],
    "theme.": ["auto", "dark", "light"],
    "board.filter.": ["all", "open", "applied", "closed"],
    "board.sort.": ["fit", "new"],
    "mode.": ["onsite", "hybrid", "remote"],
    "detail.mark.": ["none", "applied", "skip"],
    "detail.salary.": ["posted", "estimate"],
    "salary.period.": ["year", "month", "hour"],
    "sky.phase.": ["day", "sunrise", "sunset", "dawn", "dusk", "night"],
    "notes.pending.": ["one", "other"],
    "docs.kind.": ["cv", "letter", "followup"],
    "docs.group.": ["draft", "sent", "parked"],
    "time.overdue.": ["one", "other"],
    "apps.count.": ["one", "other"],
    "cv.": ["summary", "experience", "skills", "languages", "education", "present"],
    "update.kind.": ["plugin", "git", "copy", "other"],
}
# read directly as S["..."], not through t()
used |= {"assistant.default"}
for prefix, values in dynamic.items():
    used |= {prefix + v for v in values}

langs = sorted((ASSETS / "i18n").glob("*.json"))
base = json.loads((ASSETS / "i18n" / "en.json").read_text(encoding="utf-8"))
ok = True
missing_en = sorted(k for k in used if k not in base)
if missing_en:
    ok = False
    print("en.json is missing:", ", ".join(missing_en))
unused = sorted(k for k in base if k not in used)
if unused:
    print("note: en.json has keys the portal does not use:", ", ".join(unused))
for path in langs:
    if path.name == "en.json":
        continue
    other = json.loads(path.read_text(encoding="utf-8"))
    gaps = sorted(k for k in base if k not in other)
    # {assistant} is filled in for every string, so a language may word a sentence without it
    marks = lambda v: set(re.findall(r"\{\w+\}", v)) - {"{assistant}"}
    wrong = sorted(k for k in base if k in other and marks(base[k]) != marks(other[k]))
    if gaps or wrong:
        ok = False
        print(f"{path.name}: missing {gaps or 'none'}; placeholder mismatch {wrong or 'none'}")
print("all strings present" if ok else "fix the keys above")
sys.exit(0 if ok else 1)
