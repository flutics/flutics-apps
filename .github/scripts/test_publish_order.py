#!/usr/bin/env python3
import json
import shutil
import subprocess
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).with_name("publish_order.py")


def run_order(apps: dict[str, str], target_slugs: list[str] | None = None, all_apps: bool = False) -> list[str]:
    tmp = Path(tempfile.mkdtemp())
    try:
        root = tmp / "apps"
        root.mkdir()
        for slug, body in apps.items():
            d = root / slug
            d.mkdir()
            (d / "flutics.yaml").write_text(body, encoding="utf-8")
        cmd = ["python3", str(SCRIPT), "--apps-root", str(root)]
        if all_apps:
            cmd.append("--all")
        else:
            cmd += ["--targets", json.dumps([str(root / s) for s in (target_slugs or [])])]
        out = subprocess.check_output(cmd, text=True, stderr=subprocess.STDOUT)
        return [line.strip() for line in out.splitlines() if line.strip()]
    finally:
        shutil.rmtree(tmp)


def run_order_fail(apps: dict[str, str], target_slugs: list[str]) -> str:
    tmp = Path(tempfile.mkdtemp())
    try:
        root = tmp / "apps"
        root.mkdir()
        for slug, body in apps.items():
            d = root / slug
            d.mkdir()
            (d / "flutics.yaml").write_text(body, encoding="utf-8")
        proc = subprocess.run(
            ["python3", str(SCRIPT), "--apps-root", str(root), "--targets", json.dumps([str(root / s) for s in target_slugs])],
            capture_output=True,
            text=True,
        )
        return (proc.stdout or "") + (proc.stderr or "")
    finally:
        shutil.rmtree(tmp)


class PublishOrderTests(unittest.TestCase):
    def test_chain(self) -> None:
        apps = {
            "inventory": "slug: inventory\n",
            "sales": "slug: sales\nimports:\n  - inventory.items_v1\n",
            "inbox": "slug: inbox\nimports:\n  - sales.contacts_v1\n",
        }
        order = run_order(apps, ["inbox"])
        slugs = [Path(p).name for p in order]
        self.assertEqual(slugs, ["inventory", "sales", "inbox"])

    def test_diamond(self) -> None:
        apps = {
            "inventory": "slug: inventory\n",
            "sales": "slug: sales\nimports:\n  - inventory.items_v1\n",
            "billing": "slug: billing\nimports:\n  - sales.accounts_v1\n",
            "inbox": "slug: inbox\nimports:\n  - sales.contacts_v1\n  - billing.clients_v1\n",
        }
        order = run_order(apps, ["inbox"])
        slugs = [Path(p).name for p in order]
        self.assertEqual(slugs.index("inventory"), 0)
        self.assertEqual(slugs.index("sales"), 1)
        self.assertLess(slugs.index("billing"), slugs.index("inbox"))

    def test_cycle(self) -> None:
        apps = {
            "a": "slug: a\nimports:\n  - b.x\n",
            "b": "slug: b\nimports:\n  - a.x\n",
        }
        out = run_order_fail(apps, ["a"])
        self.assertIn("cycle", out)

    def test_missing_dep(self) -> None:
        apps = {"inbox": "slug: inbox\nimports:\n  - sales.contacts_v1\n"}
        out = run_order_fail(apps, ["inbox"])
        self.assertIn("sales", out)
        self.assertIn("not in this repository", out)


if __name__ == "__main__":
    unittest.main()