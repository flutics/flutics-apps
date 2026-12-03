#!/usr/bin/env python3
"""Check infra/ against its schema and every app manifest."""
import json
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
    """Return the groups a manifest references."""
    refs = {o[len("group:"):] for o in manifest.get("owners") or [] if o.startswith("group:")}
    refs.update(e["require"] for e in (manifest.get("queries") or []) + (manifest.get("actions") or []) if e.get("require"))
    for text in strings(manifest):
        refs.update(HAS_GROUP.findall(text))
        if "flutics_groups" in text:
            for found in SLUG_FILTER.findall(text):
                refs.update(re.findall(r"'([^']*)'", found))
    return refs


def load(path):
    return yaml.safe_load(path.read_text(encoding="utf-8"))


def check(root):
    schema = json.loads((root / "infra/schema.json").read_text())
    documents = sorted((root / "infra/workspaces").glob("*.yaml"))
    errors = []
    if not documents:
        errors.append("no documents in infra/workspaces")
    declared = None
    for path in documents:
        doc = load(path)
        jsonschema.validate(doc, schema)
        names = {g["name"] for g in doc["groups"]}
        # Apps publish to every workspace listed here, so each one needs every group.
        declared = names if declared is None else declared & names
    declared = declared or set()
    manifests = sorted((root / "apps").glob("*/flutics.yaml"))
    if not manifests:
        errors.append("no app manifests found")
    for path in manifests:
        for name in sorted(manifest_groups(load(path)) - declared):
            errors.append(f"{path.relative_to(root)}: group '{name}' is not declared in infra/workspaces")
    return errors


def main():
    errors = check(ROOT)
    if errors:
        print("\n".join(errors), file=sys.stderr)
        return 1
    print("infra: ok")
    return 0


if __name__ == "__main__":
    sys.exit(main())
