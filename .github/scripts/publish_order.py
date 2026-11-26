#!/usr/bin/env python3
"""Compute app publish order from manifest import dependencies (topological sort)."""

from __future__ import annotations

import argparse
import json
import re
import sys
from collections import defaultdict, deque
from pathlib import Path

IMPORT_RE = re.compile(r"^[a-z][a-z0-9_-]*\.[a-z0-9_.-]+$", re.I)


def app_dirs(roots: Path) -> list[Path]:
    out = []
    for d in sorted(roots.iterdir()):
        if d.is_dir() and (d / "flutics.yaml").is_file():
            out.append(d)
    return out


def read_slug(manifest: Path) -> str:
    text = manifest.read_text(encoding="utf-8")
    for line in text.splitlines():
        if line.startswith("slug:"):
            return line.split(":", 1)[1].strip().strip("'\"")
    raise ValueError(f"{manifest}: missing slug:")


def read_imports(manifest: Path) -> list[str]:
    text = manifest.read_text(encoding="utf-8")
    deps: list[str] = []
    in_imports = False
    for line in text.splitlines():
        stripped = line.strip()
        if stripped.startswith("imports:"):
            in_imports = True
            continue
        if in_imports:
            if not line.startswith(" ") and not line.startswith("\t"):
                break
            m = re.match(r"^-\s+(\S+)", stripped)
            if m:
                ref = m.group(1)
                if IMPORT_RE.match(ref):
                    deps.append(ref.split(".", 1)[0])
    return deps


def build_graph(apps_root: Path) -> tuple[dict[str, Path], dict[str, list[str]]]:
    by_slug: dict[str, Path] = {}
    graph: dict[str, list[str]] = defaultdict(list)
    for d in app_dirs(apps_root):
        slug = read_slug(d / "flutics.yaml")
        by_slug[slug] = d
        graph[slug]  # ensure key
        for dep in read_imports(d / "flutics.yaml"):
            graph[slug].append(dep)
    return by_slug, graph


def topo_order(target_slugs: set[str], graph: dict[str, list[str]], by_slug: dict[str, Path]) -> list[str]:
    # Validate deps exist in repo.
    for slug in sorted(target_slugs):
        for dep in graph.get(slug, []):
            if dep not in by_slug:
                raise SystemExit(f'import {slug} -> {dep}: dependency app "{dep}" is not in this repository')

    # Transitive closure.
    need: set[str] = set()

    def walk(s: str) -> None:
        if s in need:
            return
        if s not in by_slug:
            raise SystemExit(f'unknown app slug "{s}"')
        need.add(s)
        for dep in graph.get(s, []):
            walk(dep)

    for slug in sorted(target_slugs):
        walk(slug)

    # Kahn on induced subgraph.
    indeg = {s: 0 for s in need}
    adj: dict[str, list[str]] = defaultdict(list)
    for s in need:
        for dep in graph.get(s, []):
            if dep in need:
                adj[dep].append(s)
                indeg[s] += 1

    q = deque(sorted(s for s in need if indeg[s] == 0))
    order: list[str] = []
    while q:
        n = q.popleft()
        order.append(n)
        for m in sorted(adj[n]):
            indeg[m] -= 1
            if indeg[m] == 0:
                q.append(m)

    if len(order) != len(need):
        raise SystemExit(f"import cycle involving: {', '.join(sorted(need - set(order)))}")

    return order


def main() -> None:
    p = argparse.ArgumentParser()
    p.add_argument("--apps-root", default="apps")
    p.add_argument("--targets", help="JSON array of app directory paths (e.g. [\"apps/inbox\"])")
    p.add_argument("--all", action="store_true", help="all apps in the repository")
    args = p.parse_args()
    root = Path(args.apps_root)
    by_slug, graph = build_graph(root)

    if args.all:
        target_slugs = set(by_slug)
    elif args.targets:
        paths = json.loads(args.targets)
        target_slugs = set()
        for path in paths:
            slug = read_slug(Path(path) / "flutics.yaml")
            target_slugs.add(slug)
    else:
        p.error("pass --targets or --all")

    order = topo_order(target_slugs, graph, by_slug)
    for slug in order:
        print(by_slug[slug].as_posix())


if __name__ == "__main__":
    main()