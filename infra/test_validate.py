import tempfile
import unittest
from pathlib import Path

import jsonschema

import validate


def repo(tmp, workspace, manifest):
    root = Path(tmp)
    (root / "infra/workspaces").mkdir(parents=True)
    (root / "apps/x").mkdir(parents=True)
    (root / "infra/schema.json").write_text((validate.ROOT / "infra/schema.json").read_text())
    (root / "infra/workspaces/default.yaml").write_text("apiVersion: flutics/v1\nworkspace: default\n" + workspace)
    (root / "apps/x/flutics.yaml").write_text(manifest)
    return root


class ValidateTest(unittest.TestCase):
    def test_repo_is_valid(self):
        self.assertEqual(validate.check(validate.ROOT), [])

    def test_every_reference_form_is_found(self):
        manifest = {
            "owners": ["group:a", "user:x@example.com"],
            "tables": {"t": {"policies": {"select": "has_group('b') or has_group(\"c\")"}}},
            "actions": [{"id": "approve_thing", "require": "d"}],
            "queries": [{"id": "q", "require": "i", "sql": "select 1 from flutics_groups g where g.slug in ('e', 'f')"},
                        {"sql": "join flutics_groups g on g.slug = 'h'"}],
        }
        self.assertEqual(validate.manifest_groups(manifest), set("abcdefhi"))

    def test_undeclared_group_fails(self):
        with tempfile.TemporaryDirectory() as tmp:
            errors = validate.check(repo(tmp, "groups: [{name: a}]\n", "owners: [group:missing]\n"))
        self.assertEqual(len(errors), 1)
        self.assertIn("group 'missing' is not declared", errors[0])

    def test_members_are_rejected(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = repo(tmp, "groups: [{name: a, members: [x@example.com]}]\n", "owners: [group:a]\n")
            with self.assertRaises(jsonschema.ValidationError):
                validate.check(root)


if __name__ == "__main__":
    unittest.main()
