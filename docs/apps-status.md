# Flutics apps status (`flutics-apps`)

Snapshot of directories under `apps/` vs the target suite. **exists** = approved UI plus `flutics.yaml` backend wired to live `useQuery` / `useAction` on main paths (screenshot harness mocks are fine). **partial** = UI and/or manifest incomplete. **missing** = not in this repo.

| App (target) | Path / slug | Status | Notes |
| --- | --- | --- | --- |
| sales-crm | `apps/sales` | exists | CRM screens on live queries and actions. Order revision has no screen. |
| inbox | `apps/inbox` | partial | UI on live queries and actions. Sending to and receiving from Meta is not integrated (see its README). |
| billing | `apps/billing` | exists | Invoices, payments, clients and Sales import on live queries and actions. No Pix or boleto generation. |
| inventory (suite) | `apps/inventory` | exists | Stock/ERP UI with full `flutics.yaml` backend. |
| urna | — | missing | Voting simulator; not in `flutics-apps`. |
| cadastro | — | missing | Election registry admin (cargos, partidos, candidaturas); not in `flutics-apps`. |
| homework | `apps/homework` | partial | UI skeleton only (turmas, tarefas, correção; empty states). No `flutics.yaml` or backend yet. |
| roadmap | `apps/roadmap` | exists | Linear-style issue tracker on live queries and actions, all exposed to agents. Boards are visible to their members and `ops-admin`. Drag and drop on the board; boards and sprints can be deleted. |

## Legacy app manifests (reference only)

Names from the stage-3 brief; sources were historically in a separate **legacy apps** monorepo (`homework`, `roadmap`, `brf-billing`, `eleicoes-admin`, `urna-mundo-falsense`). On this machine there is **no** checked-out `meadow-apps` or equivalent apps tree with those manifests—only `skills/meadow-apps` documentation inside `meadow` / `flutics` platform worktrees. Readable platform copy: `flutics` repo `apps/plans` (roadmap/plans UI), not the homework/urna/cadastro apps themselves.