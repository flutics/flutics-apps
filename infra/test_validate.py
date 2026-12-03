import tempfile
import unittest
from pathlib import Path

import yaml

import validate


class ValidateTest(unittest.TestCase):
    def test_repo_is_valid(self):
        self.assertEqual(validate.check(validate.ROOT)[0], [])

    def test_every_reference_form_is_found(self):
        manifest = {
            "owners": ["group:a", "user:x@example.com"],
            "tables": {"t": {"policies": {"select": "has_group('b') or has_group(\"c\")"}}},
            "actions": [{"id": "approve_thing", "require": "d"}],
            "queries": [{"id": "q", "require": "i", "sql": "select 1 from flutics_groups g where g.slug in ('e', 'f')"},
                        {"sql": "join flutics_groups g on g.slug = 'h'"}],
        }
        self.assertEqual(validate.manifest_groups(manifest), (set("abcdefhi"), {"d"}))

    def test_undeclared_group_and_agent_approver_fail(self):
        with tempfile.TemporaryDirectory() as tmp:
            root = Path(tmp)
            (root / "infra/workspaces").mkdir(parents=True)
            (root / "apps/x").mkdir(parents=True)
            (root / "infra/schema.json").write_text((validate.ROOT / "infra/schema.json").read_text())
            (root / "infra/workspaces/default.yaml").write_text(
                "apiVersion: flutics/v1\nworkspace: default\ngroups: [{name: a}]\n")
            (root / "infra/memberships.yaml").write_text("approval_groups: []\nmemberships: {a: [agent-a]}\n")
            (root / "apps/x/flutics.yaml").write_text(
                "owners: [group:missing]\nactions: [{id: approve_x, require: a}]\n")
            errors = "\n".join(validate.check(root)[0])
        self.assertIn("group 'missing' is not declared", errors)
        self.assertIn("agent 'agent-a' is in approval group 'a'", errors)

    def test_render_never_writes_a_partial_member_list(self):
        docs = {Path("default.yaml"): {"groups": [{"name": "a"}, {"name": "b"}]}}
        with tempfile.TemporaryDirectory() as tmp:
            validate.render(docs, {"a": ["one"], "b": ["one", "two"]}, set(), {"one": "One@example.com"}, Path(tmp))
            out = yaml.safe_load((Path(tmp) / "workspaces/default.yaml").read_text())
        self.assertEqual(out["groups"], [{"name": "a", "members": ["one@example.com"]}, {"name": "b"}])

    def test_agent_cannot_share_a_user(self):
        with self.assertRaises(SystemExit):
            validate.render({}, {"a": ["one", "agent-a"]}, set(),
                            {"one": "x@example.com", "agent-a": "x@example.com"}, Path("unused"))


if __name__ == "__main__":
    unittest.main()
