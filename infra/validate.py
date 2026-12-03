#!/usr/bin/env python3
"""Check infra/ against its schema and every app manifest. `--render DIR` also
writes a copy of the workspace documents with members filled from FLUTICS_MEMBERS."""
import json
import os
import re
import sys
from pathlib import Path

import jsonschema
import yaml

ROOT = Path(__file__).resolve().parent.parent
HAS_GROUP = re.compile(r"""has_group\(\s*['"]([^'"]+)['"]""")
# SQL that reads flutics_groups directly, e.g. g.slug = 'x' or g.slug in ('x', 'y').
SLUG_FILTER = re.compile(r"""slug\s*(?:=|in\s*\()\s*((?:'[^']*'[\s,]*)+)""", re.I)


def strings(node):
    if isinstance(node, str):
        yield node
    elif isinstance(node, dict):
        for value in node.values():
            yield from strings(value)
    elif isinstance(node, list):
        for value in node:
            yield from strings(value)


def manifest_groups(manifest):
    """Return (referenced groups, groups that gate an approve_* action)."""
    refs = {o[len("group:"):] for o in manifest.get("owners") or [] if o.startswith("group:")}
    approvers = set()
    for entry in (manifest.get("queries") or []) + (manifest.get("actions") or []):
        if entry.get("require"):
            refs.add(entry["require"])
            if entry["id"].startswith("approve"):
                approvers.add(entry["require"])
    for text in strings(manifest):
        refs.update(HAS_GROUP.findall(text))
        if "flutics_groups" in text:
            for found in SLUG_FILTER.findall(text):
                refs.update(re.findall(r"'([^']*)'", found))
    return refs, approvers


def load(path):
    return yaml.safe_load(path.read_text(encoding="utf-8"))


def check(root):
    schema = json.loads((root / "infra/schema.json").read_text())
    members = load(root / "infra/memberships.yaml")
    jsonschema.validate(members, {"$ref": "#/$defs/memberships", "$defs": schema["$defs"]})
    documents = {p: load(p) for p in sorted((root / "infra/workspaces").glob("*.yaml"))}
    errors = []
    if not documents:
        errors.append("no documents in infra/workspaces")
    declared = None
    for path, doc in documents.items():
        jsonschema.validate(doc, {"$ref": "#/$defs/workspace", "$defs": schema["$defs"]})
        names = {g["name"] for g in doc["groups"]}
        # Apps publish to every workspace listed here, so each one needs every group.
        declared = names if declared is None else declared & names
    declared = declared or set()
    approval = set(members["approval_groups"])
    manifests = sorted((root / "apps").glob("*/flutics.yaml"))
    if not manifests:
        errors.append("no app manifests found")
    for path in manifests:
        refs, approvers = manifest_groups(load(path))
        approval |= approvers
        for name in sorted(refs - declared):
            errors.append(f"{path.relative_to(root)}: group '{name}' is not declared in infra/workspaces")
    for name in sorted((approval | set(members["memberships"])) - declared):
        errors.append(f"infra/memberships.yaml: group '{name}' is not declared in infra/workspaces")
    for group, placeholders in members["memberships"].items():
        for p in placeholders:
            if group in approval and p.startswith("agent-"):
                errors.append(f"infra/memberships.yaml: agent '{p}' is in approval group '{group}'")
    return errors, documents, members["memberships"], approval


def render(documents, memberships, approval, emails, out):
    """Fill members only where every placeholder resolves; a partial list would remove people."""
    emails = {k: v.strip().lower() for k, v in emails.items()}
    known = {p for ps in memberships.values() for p in ps}
    bad = sum(k not in known or "@" not in v for k, v in emails.items())
    if bad:
        # Names no entry: a swapped key and value would print an email.
        raise SystemExit(f"FLUTICS_MEMBERS: {bad} entries have an unknown placeholder or a value that is not an email")
    agents = {v for k, v in emails.items() if k.startswith("agent-")}
    if len(agents) != sum(k.startswith("agent-") for k in emails):
        raise SystemExit("FLUTICS_MEMBERS: every agent needs its own user")
    if agents & {v for k, v in emails.items() if not k.startswith("agent-")}:
        raise SystemExit("FLUTICS_MEMBERS: an agent shares a user with a person")
    (out / "workspaces").mkdir(parents=True, exist_ok=True)
    for path, doc in documents.items():
        groups = []
        for group in doc["groups"]:
            wanted = memberships.get(group["name"], [])
            if wanted and all(p in emails for p in wanted):
                group = {**group, "members": sorted({emails[p] for p in wanted})}
            elif any(p in emails for p in wanted):
                print(f"::warning::group {group['name']}: some placeholders unresolved, members left unchanged")
            groups.append(group)
        (out / "workspaces" / path.name).write_text(yaml.safe_dump({**doc, "groups": groups}, sort_keys=False))


def main(argv):
    errors, documents, memberships, approval = check(ROOT)
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    if argv[:1] == ["--render"]:
        emails = json.loads(os.environ.get("FLUTICS_MEMBERS") or "{}")
        if os.environ.get("GITHUB_ACTIONS"):
            for email in emails.values():
                print(f"::add-mask::{email}")
                print(f"::add-mask::{email.strip().lower()}")
        render(documents, memberships, approval, emails, Path(argv[1]))
    print("infra: ok")
    return 0


if __name__ == "__main__":
    sys.exit(main(sys.argv[1:]))
