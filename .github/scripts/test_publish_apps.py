"""publish-apps.sh validates and dry-runs every app in APPS_ORDER; never publishes without --dry-run."""
import os
import subprocess
import tempfile
import unittest
from contextlib import contextmanager
from pathlib import Path

SCRIPT = Path(__file__).with_name("publish-apps.sh")
MANIFEST = "manifest: 1\nslug: {slug}\nversion: 1.0.0\n"

FAKE = """#!/bin/sh
case "$1" in
  validate)
    echo validate "$2" >> "$ACTION_LOG"
    for f in $VALIDATE_FAIL; do [ "$2" = "$f" ] && exit 1; done
    exit 0 ;;
  publish)
    echo "$@" >> "$PUBLISH_LOG"
    case "$*" in *--dry-run*) ;; *) exit 1 ;; esac
    echo dry-run "$2" >> "$ACTION_LOG"
    for f in $DRYRUN_FAIL; do [ "$2" = "$f" ] && exit 1; done
    exit 0 ;;
esac
"""


@contextmanager
def workspace(apps):
    with tempfile.TemporaryDirectory() as tmp:
        d = Path(tmp)
        paths = []
        for slug in apps:
            app = d / "apps" / slug
            app.mkdir(parents=True)
            (app / "flutics.yaml").write_text(MANIFEST.format(slug=slug))
            paths.append(f"apps/{slug}")
        (d / "order.txt").write_text("\n".join(paths) + "\n")
        yield d, paths


def run(d, *, event="pull_request", ref="refs/heads/main", validate_fail="", dryrun_fail=""):
    (d / "bin").mkdir(exist_ok=True)
    (d / "bin" / "flutics").write_text(FAKE)
    (d / "bin" / "flutics").chmod(0o755)
    env = {
        **os.environ,
        "PATH": f"{d / 'bin'}:{os.environ['PATH']}",
        "APPS_ORDER": str(d / "order.txt"),
        "FLUTICS_URL": "x",
        "FLUTICS_TOKEN": "x",
        "GITHUB_EVENT_NAME": event,
        "GITHUB_REF": ref,
        "PUBLISH_LOG": str(d / "publish.log"),
        "ACTION_LOG": str(d / "action.log"),
        "VALIDATE_FAIL": validate_fail,
        "DRYRUN_FAIL": dryrun_fail,
    }
    return subprocess.run(
        ["bash", str(SCRIPT)], cwd=d, env=env, capture_output=True, text=True,
    )


class DryRunOnly(unittest.TestCase):
    def test_every_app_validated_and_dry_run_in_order(self):
        with workspace(["alpha", "beta", "gamma"]) as (d, paths):
            r = run(d)
            self.assertEqual(r.returncode, 0, r.stderr)
            log = (d / "publish.log").read_text().splitlines()
            self.assertEqual(len(log), 3)
            for line, path in zip(log, paths):
                self.assertIn(path, line)
                self.assertIn("--dry-run", line)
            expected_actions = []
            for p in paths:
                expected_actions += [f"validate {p}", f"dry-run {p}"]
            self.assertEqual((d / "action.log").read_text().splitlines(), expected_actions)

    def test_events_only_dry_run_never_real_publish(self):
        cases = [
            ("pull_request", "refs/pull/1/merge"),
            ("push", "refs/heads/main"),
            ("workflow_dispatch", "refs/heads/main"),
        ]
        for event, ref in cases:
            with self.subTest(event=event):
                with workspace(["demo"]) as (d, _):
                    r = run(d, event=event, ref=ref)
                    self.assertEqual(r.returncode, 0, r.stderr)
                    for line in (d / "publish.log").read_text().splitlines():
                        self.assertIn("--dry-run", line)


class Failures(unittest.TestCase):
    def test_validate_failure_exits_nonzero_other_apps_still_checked(self):
        with workspace(["bad", "good"]) as (d, paths):
            r = run(d, validate_fail="apps/bad")
            self.assertNotEqual(r.returncode, 0)
            actions = (d / "action.log").read_text().splitlines()
            self.assertIn("validate apps/bad", actions)
            self.assertIn("validate apps/good", actions)
            self.assertIn("dry-run apps/good", actions)
            self.assertNotIn("dry-run apps/bad", actions)

    def test_dry_run_failure_exits_nonzero_other_apps_still_checked(self):
        with workspace(["one", "two"]) as (d, paths):
            r = run(d, dryrun_fail="apps/one")
            self.assertNotEqual(r.returncode, 0)
            actions = (d / "action.log").read_text().splitlines()
            self.assertIn("dry-run apps/one", actions)
            self.assertIn("dry-run apps/two", actions)


if __name__ == "__main__":
    unittest.main()
