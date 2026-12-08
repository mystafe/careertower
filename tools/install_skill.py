#!/usr/bin/env python3
"""Install the CareerTower skill for agents other than Claude Code (Codex, Gemini CLI, Cursor, ...).

Claude Code users install the plugin instead (see README). Every other agent that reads Agent Skills only
needs one folder: plugins/careertower/skills/careertower. This script links (or copies) that folder into a
skills folder the agent reads, so there is one source and `git pull` updates every agent at once.

Usage:
    python3 tools/install_skill.py                    # link into ~/.agents/skills/careertower
    python3 tools/install_skill.py --dest ~/.codex/skills
    python3 tools/install_skill.py --project ~/my-folder   # <folder>/.agents/skills/careertower
    python3 tools/install_skill.py --copy             # copy instead of linking
    python3 tools/install_skill.py --remove           # undo
    python3 tools/install_skill.py --check            # only check the skill folder, install nothing

Standard library only.
"""
from __future__ import annotations

import argparse
import json
import os
import pathlib
import re
import shutil
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
SKILL = ROOT / "plugins" / "careertower" / "skills" / "careertower"
NAME = SKILL.name
DEFAULT_DEST = pathlib.Path("~/.agents/skills")
# Written into copies this script makes, so --remove and --force never delete a folder it did not create.
MARKER = ".careertower-install"

# Agent Skills specification (agentskills.io/specification): allowed frontmatter fields and name rule.
SPEC_FIELDS = {"name", "description", "license", "compatibility", "metadata", "allowed-tools"}
NAME_RULE = re.compile(r"^[a-z0-9]+(-[a-z0-9]+)*$")
# Claude Code only: expanded by Claude Code, meaningless elsewhere. Allowed in the plugin's short commands,
# never in the shared skill folder.
CLAUDE_ONLY = [
    (re.compile(r"\$ARGUMENTS"), "$ARGUMENTS"),
    (re.compile(r"\$\{CLAUDE_SKILL_DIR\}/"), "${CLAUDE_SKILL_DIR}/ used as a path (write <skill-dir>/ instead)"),
    (re.compile(r"^disable-model-invocation:", re.M), "disable-model-invocation"),
]


def frontmatter(text: str) -> dict[str, str]:
    text = text.replace("\r\n", "\n")  # Windows checkouts may use CRLF
    match = re.match(r"^---\n(.*?)\n---\n", text, re.S)
    if not match:
        return {}
    fields = {}
    for line in match.group(1).splitlines():
        if line and not line.startswith((" ", "\t", "#")) and ":" in line:
            key, _, value = line.partition(":")
            fields[key.strip()] = value.strip().strip("\"'")
    return fields


def check(skill: pathlib.Path) -> list[str]:
    """Problems that would stop the skill from working outside Claude Code. Empty list = fine."""
    problems = []
    skill_md = skill / "SKILL.md"
    if not skill_md.is_file():
        return [f"{skill_md} is missing"]
    fields = frontmatter(skill_md.read_text(encoding="utf-8"))
    if not fields:
        return ["SKILL.md has no frontmatter"]
    name, description = fields.get("name", ""), fields.get("description", "")
    if name != skill.name:
        problems.append(f"name '{name}' must match the folder name '{skill.name}'")
    if not NAME_RULE.match(name) or len(name) > 64:
        problems.append(f"name '{name}' must be lowercase letters, digits and single hyphens, 64 characters at most")
    if not 1 <= len(description) <= 1024:
        problems.append(f"description must be 1-1024 characters (it is {len(description)})")
    extra = sorted(set(fields) - SPEC_FIELDS)
    if extra:
        problems.append(f"frontmatter fields outside the Agent Skills spec: {', '.join(extra)}")
    version_file = skill / "VERSION"
    version = version_file.read_text(encoding="utf-8").strip() if version_file.is_file() else ""
    manifest = skill.parent.parent / ".claude-plugin" / "plugin.json"
    if not re.match(r"^\d+(\.\d+){1,3}$", version):
        problems.append("VERSION is missing or not a version like 0.26.1205")
    elif manifest.is_file():
        listed = json.loads(manifest.read_text(encoding="utf-8")).get("version")
        if listed != version:
            problems.append(f"VERSION says {version} but .claude-plugin/plugin.json says {listed}; keep them the same")
    for path in sorted(skill.rglob("*.md")):
        text = path.read_text(encoding="utf-8")
        for pattern, label in CLAUDE_ONLY:
            if pattern.search(text):
                problems.append(f"{path.relative_to(skill)}: Claude Code only: {label}")
    return problems


def is_our_copy(path: pathlib.Path) -> bool:
    skill_md = path / "SKILL.md"
    return (
        (path / MARKER).is_file()
        and skill_md.is_file()
        and frontmatter(skill_md.read_text(encoding="utf-8")).get("name") == NAME
    )


def remove(target: pathlib.Path, dry_run: bool) -> int:
    if target.is_symlink():
        print(f"remove link {target}")
        if not dry_run:
            target.unlink()
    elif target.is_dir() and is_our_copy(target):
        print(f"remove copy {target}")
        if not dry_run:
            shutil.rmtree(target)
    elif target.exists():
        print(f"error: {target} was not installed by this script; remove it yourself", file=sys.stderr)
        return 1
    else:
        print(f"nothing to remove at {target}")
    return 0


def install(target: pathlib.Path, copy: bool, force: bool, dry_run: bool) -> int:
    if target.is_symlink() and target.resolve() == SKILL.resolve() and not copy:
        print(f"already installed: {target} -> {SKILL}")
        return 0
    if target.exists() or target.is_symlink():
        if not force:
            print(f"error: {target} already exists. Use --force to replace it, or --remove first.", file=sys.stderr)
            return 1
        if remove(target, dry_run):
            return 1
    print(f"{'copy' if copy else 'link'} {SKILL} -> {target}")
    if dry_run:
        return 0
    target.parent.mkdir(parents=True, exist_ok=True)
    if not copy:
        try:
            os.symlink(SKILL, target, target_is_directory=True)
            return 0
        except (OSError, NotImplementedError) as exc:  # e.g. Windows without symlink rights
            print(f"could not create a link ({exc}); copying instead. Run again after `git pull` to update.")
    shutil.copytree(SKILL, target, ignore=shutil.ignore_patterns("__pycache__", "*.pyc", ".DS_Store", MARKER))
    (target / MARKER).write_text("Copied by tools/install_skill.py. --remove deletes this folder.\n", encoding="utf-8")
    return 0


def main() -> int:
    ap = argparse.ArgumentParser(description="Install the CareerTower skill for Codex, Gemini CLI, Cursor and other agents.")
    where = ap.add_mutually_exclusive_group()
    where.add_argument("--dest", type=pathlib.Path, help=f"skills folder to install into (default: {DEFAULT_DEST})")
    where.add_argument("--project", type=pathlib.Path, help="install for one project: <folder>/.agents/skills")
    ap.add_argument("--copy", action="store_true", help="copy the folder instead of linking it")
    ap.add_argument("--force", action="store_true", help="replace an existing CareerTower install")
    ap.add_argument("--remove", action="store_true", help="remove the install instead")
    ap.add_argument("--check", action="store_true", help="only check the skill folder")
    ap.add_argument("--dry-run", action="store_true", help="show what would happen, change nothing")
    args = ap.parse_args()

    problems = check(SKILL)
    for p in problems:
        print(f"problem: {p}", file=sys.stderr)
    if args.check:
        print("skill folder OK" if not problems else f"{len(problems)} problem(s)")
        return 1 if problems else 0
    if problems and not args.remove:
        return 1

    base = (args.project / ".agents" / "skills") if args.project else (args.dest or DEFAULT_DEST)
    target = base.expanduser().resolve() / NAME
    source = SKILL.resolve()
    if target == source or source in target.parents or target in source.parents:
        print(f"error: {target} overlaps the skill folder itself; choose another --dest", file=sys.stderr)
        return 1
    if args.remove:
        return remove(target, args.dry_run)
    code = install(target, args.copy, args.force, args.dry_run)
    if code == 0 and not args.dry_run:
        print("Done. Start a new session in your agent, then ask it to use CareerTower "
              "(in Codex: $careertower start). The portal needs python3.")
    return code


if __name__ == "__main__":
    sys.exit(main())
