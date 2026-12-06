"""publish-apps.sh republishes an app that is unchanged in the push only when the cell copy is missing or differs."""
import json
import os
import subprocess
import tempfile
import unittest
from pathlib import Path

SCRIPT = Path(__file__).with_name("publish-apps.sh")
MANIFEST = "manifest: 1\nslug: demo\nversion: 1.0.0\n"

# Fake CLI: `apps get` prints $CELL_JSON (or fails when unset); `publish` is logged.
FAKE = """#!/bin/sh
case "$1" in
  validate) exit 0 ;;
  apps) [ -n "$CELL_JSON" ] || exit 1; printf '%s' "$CELL_JSON" ;;
  publish) echo "$2" >> "$PUBLISH_LOG" ;;
esac
"""


def run(cell_manifest, changed):
    with tempfile.TemporaryDirectory() as d:
        d = Path(d)
        (d / "apps" / "demo").mkdir(parents=True)
        (d / "apps" / "demo" / "flutics.yaml").write_text(MANIFEST)
        (d / "order.txt").write_text("apps/demo\n")
        (d / "bin").mkdir()
        (d / "bin" / "flutics").write_text(FAKE)
        (d / "bin" / "flutics").chmod(0o755)
        env = {
            **os.environ,
            "PATH": f"{d / 'bin'}:{os.environ['PATH']}",
            "APPS_ORDER": str(d / "order.txt"),
            "CHANGED_JSON": json.dumps(["apps/demo"] if changed else []),
            "FLUTICS_URL": "x", "FLUTICS_TOKEN": "x",
            "GITHUB_EVENT_NAME": "workflow_dispatch",
            "PUBLISH_LOG": str(d / "log"),
            "CELL_JSON": "" if cell_manifest is None else json.dumps({"manifest_yaml": cell_manifest}),
        }
        subprocess.run(["bash", str(SCRIPT)], cwd=d, env=env, check=True, capture_output=True)
        log = d / "log"
        return log.read_text().split() if log.exists() else []


class PublishGap(unittest.TestCase):
    def test_skips_unchanged_app_that_matches_the_cell(self):
        self.assertEqual(run(MANIFEST, changed=False), [])

    def test_ignores_trailing_whitespace(self):
        self.assertEqual(run(MANIFEST + "\n", changed=False), [])

    def test_republishes_when_cell_manifest_differs(self):
        self.assertEqual(run(MANIFEST.replace("1.0.0", "0.9.0"), changed=False), ["apps/demo"])

    def test_publishes_when_missing_on_the_cell(self):
        self.assertEqual(run(None, changed=False), ["apps/demo"])

    def test_publishes_changed_app_even_if_it_matches(self):
        self.assertEqual(run(MANIFEST, changed=True), ["apps/demo"])


if __name__ == "__main__":
    unittest.main()
