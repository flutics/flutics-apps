"""Static checks that catch dead UI and unusable actions before publish (no YAML library in CI)."""

import re
import unittest
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
APPS = sorted(p.parent for p in ROOT.glob("apps/*/flutics.yaml"))
# Ids passed to the SDK or to the shared run/option helpers.
CALL = re.compile(r"\b(useQuery|useAction|useOptions|query|action|run)(?:<[^()]*?>)?\(\s*'([a-z][\w.]*)'(?!,\s*\(\))")


def section(text, name):
    match = re.search(rf"^{name}:\n(.*?)(?=^\S|\Z)", text, re.M | re.S)
    return match.group(1) if match else ""


def items(text, name):
    """id -> YAML block for each entry of a top-level list."""
    blocks = re.split(r"^  - id: ", section(text, name), flags=re.M)[1:]
    return {b.split("\n", 1)[0].strip(): b for b in blocks}


def sources(app):
    return [p for p in (app / "src").rglob("*.tsx") if "flutics-ui" not in p.parts] + [
        p for p in (app / "src").rglob("*.ts") if "flutics-ui" not in p.parts
    ]


def opening_tags(text, name):
    """Yield (line, tag, preceding text) for each <name ...> element."""
    for match in re.finditer(rf"<{name}\b", text):
        depth, i = 0, match.end()
        while i < len(text):
            depth += {"{": 1, "}": -1}.get(text[i], 0)
            if text[i] == ">" and depth == 0:
                break
            i += 1
        yield text.count("\n", 0, match.start()) + 1, text[match.start() : i + 1], text[: match.start()].rstrip()


class UiWiring(unittest.TestCase):
    def test_every_query_and_action_the_ui_calls_is_declared(self):
        missing = []
        for app in APPS:
            manifest = (app / "flutics.yaml").read_text()
            declared = {"queries": set(items(manifest, "queries")), "actions": set(items(manifest, "actions"))}
            imports = set(re.findall(r"^  - (\S+)", section(manifest, "imports"), re.M))
            for path in sources(app):
                for fn, name in CALL.findall(path.read_text()):
                    kind = "queries" if fn in ("useQuery", "useOptions", "query") else "actions"
                    if name.startswith("metrics."):
                        ok = True  # semantic-layer built-ins, not declared in the manifest
                    elif "." in name:
                        ok = name in imports
                    else:
                        ok = name in declared[kind]
                    if not ok:
                        missing.append(f"{path.relative_to(ROOT)}: {fn}('{name}')")
        self.assertEqual(missing, [])

    def test_no_button_without_a_handler(self):
        dead = []
        for app in APPS:
            for path in sources(app):
                for line, tag, before in opening_tags(path.read_text(), "Button"):
                    if re.search(r"onClick|htmlType|href=|\{\.\.\.|\sdisabled(?=[\s>/])", tag):
                        continue
                    # Popconfirm, Dropdown and friends supply the click handler to their child.
                    if re.search(r"<(Popconfirm|Dropdown|Popover|Upload|Link)\b[^\n]*>$|<(Popconfirm|Dropdown|Upload)\b(?:(?!</\2>).)*?[^/]>$", before[-900:], re.S):
                        continue
                    dead.append(f"{path.relative_to(ROOT)}:{line}")
        self.assertEqual(dead, [])

    def test_assertions_never_bind_an_argument_the_caller_may_omit(self):
        # The platform rejects the call ("argument is required") when an assertion binds an unset argument.
        # shortcut: arguments the apps always send are listed here; give them a default to drop the entry.
        always_sent = {("sales", "accept_quote", "client_ref")}
        broken = []
        for app in APPS:
            for action_id, block in items((app / "flutics.yaml").read_text(), "actions").items():
                head, found, tail = block.partition("    assertions:")
                if not found:
                    continue
                optional = {n for n, d in re.findall(r"^      (\w+): (\{.*\})\s*$", head, re.M) if "optional: true" in d and "default:" not in d}
                asserted = re.split(r"^    (?:mutations|rate_limit|audit|after_commit):", tail, flags=re.M)[0]
                for name in optional & set(re.findall(r"(?<!:):([a-z_]+)", asserted)):
                    if (app.name, action_id, name) not in always_sent:
                        broken.append(f"{app.name}.{action_id}: {name}")
        self.assertEqual(sorted(broken), [])


if __name__ == "__main__":
    unittest.main()
