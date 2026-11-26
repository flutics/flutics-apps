# Flutics apps status (`flutics-apps`)

Snapshot of directories under `apps/` vs the target suite. **exists** = approved UI plus `flutics.yaml` backend wired to live `useQuery` / `useAction` on main paths (screenshot harness mocks are fine). **partial** = UI and/or manifest incomplete. **missing** = not in this repo.

| App (target) | Path / slug | Status | Notes |
| --- | --- | --- | --- |
| sales-crm | `apps/sales` | partial | Full CRM UI; manifest has core tables, queries, and actions. Gaps per [apps/sales/README.md](../apps/sales/README.md): `account_contacts`, `addresses_list`, `activities_list`, `inbox_conversations`, pipeline filters/columns. |
| inbox | `apps/inbox` | partial | Approved UI; schema on `main`; queries/actions/webhook on PR #17. UI still harness-backed for screenshots; live wiring is a follow-up PR. |
| billing | `apps/billing` | partial | Invoices UI + manifest with queries/actions; optional Sales imports declared. |
| inventory (suite) | `apps/inventory` | exists | Stock/ERP UI with full `flutics.yaml` backend. |
| urna | — | missing | Voting simulator; not in `flutics-apps`. |
| cadastro | — | missing | Election registry admin (cargos, partidos, candidaturas); not in `flutics-apps`. |
| homework | — | missing | Classes, assignments, audio answers, grading; not in `flutics-apps`. |
| roadmap | — | missing | Linear-style issue tracker app; not in `flutics-apps` (platform has a `plans` app in `flutics/flutics`, not this repo). |

## Legacy app manifests (reference only)

Names from the stage-3 brief; sources were historically in a separate **legacy apps** monorepo (`homework`, `roadmap`, `brf-billing`, `eleicoes-admin`, `urna-mundo-falsense`). On this machine there is **no** checked-out `meadow-apps` or equivalent apps tree with those manifests—only `skills/meadow-apps` documentation inside `meadow` / `flutics` platform worktrees. Readable platform copy: `flutics` repo `apps/plans` (roadmap/plans UI), not the homework/urna/cadastro apps themselves.