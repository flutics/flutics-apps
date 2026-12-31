"""Every `security definer` function in an app manifest must pin its search_path."""

import re
import unittest
from pathlib import Path

REPO = Path(__file__).resolve().parents[2]
CREATE = re.compile(r"\bcreate\s+(?:or\s+replace\s+)?function\s+([^\s(]+)", re.I)
# A function body (not a `do` block, which can create functions), or a comment in the YAML or the SQL.
SKIP = re.compile(r"\bas\s+(\$\w*\$).*?\1|^\s*#.*?$|--.*?$", re.S | re.M | re.I)


def unpinned(text: str) -> list[str]:
    text = SKIP.sub(" ", text)
    starts = list(CREATE.finditer(text))
    ends = [m.start() for m in starts[1:]] + [len(text)]
    return [
        m[1]
        for m, end in zip(starts, ends)
        if re.search(r"\bsecurity\s+definer\b", text[m.start() : end], re.I)
        and not re.search(r"\bset\s+search_path\b", text[m.start() : end], re.I)
    ]


class SecurityDefinerTest(unittest.TestCase):
    def test_finds_unpinned(self):
        fn = "create or replace function {schema}.%s() returns int language sql %s as $$ select 1 $$\n"
        text = fn % ("bad", "security definer") + fn % ("good", "security definer set search_path = {schema}")
        self.assertEqual(unpinned(text + fn % ("plain", "")), ["{schema}.bad"])
        self.assertEqual(unpinned("do $do$ begin " + fn % ("bad", "security definer") + "end $do$"), ["{schema}.bad"])

    def test_apps(self):
        manifests = sorted(REPO.glob("apps/*/flutics.yaml"))
        self.assertTrue(manifests)
        found = {m.parent.name: names for m in manifests if (names := unpinned(m.read_text(encoding="utf-8")))}
        self.assertEqual(found, {}, "add `set search_path = {schema}, flutics_rt, public` to these functions")


if __name__ == "__main__":
    unittest.main()
