# Flutics default app suite

Official Flutics v1 apps maintained in this repository:

| App | Path | Purpose |
| --- | --- | --- |
| Inventory | `apps/inventory` | Stock, purchasing, suppliers |
| Sales | `apps/sales` | CRM: pipeline, companies, contacts, activities, quotes, orders |
| Billing | `apps/billing` | Invoices, subscriptions, payments |
| Inbox | `apps/inbox` | Instagram, Facebook and WhatsApp DMs and comments, linked to Sales |
| Roadmap | `apps/roadmap` | Issue boards, list and sprints, visible to board members and `ops-admin` |
| Command Center | `apps/command-center` | Company overview by area: health, orders, alerts, analytics and rules from live data |

Business Suite apps install with **empty data** by default (`demo_mode` false; no `*_seed_if_empty()` table hooks). Load Lumina-style demo data from each app’s settings actions when needed. Agents can use per-entity `delete_*` actions and `clear_all_data` (`confirm` must be `DELETE ALL`, ops-admin) documented in each app’s README.

Each app is a Flutics package:

```
apps/<slug>/
  flutics.yaml    # manifest (tables, queries, actions; optional `groups:` name+description, ≤10; toolchain: "2026.10")
  src/main.tsx    # default-exported React UI (@flutics/sdk + antd)
  tests/          # optional app tests
```

`require:` on `insert_data`, `merge_data` and `delete_data` actions is enforced like on transactions and queries: everyone outside that one group gets 403, `ops-admin` included. Let the table policies decide where they can. Name a group only where they admit people the action must refuse: `people` may update `time_off`, but only `people-manager` may call `decide_time_off`. `apps/requireGroups.test.ts` lists those actions.

Shared TypeScript types for `@flutics/sdk` live under [`toolchain/sdk.d.ts`](toolchain/sdk.d.ts). At publish time the platform serves the runtime SDK from its toolchain import map; locally you typecheck against those declarations.

Shared UI primitives live in [`packages/ui`](packages/ui/README.md) (`@flutics/ui`). Design tokens are under [`docs/design/tokens`](docs/design/tokens/). Agent guidance: [`skills/flutics-frontend-design/SKILL.md`](skills/flutics-frontend-design/SKILL.md).

## Localization

Business Suite apps ship English (`en`) source copy and a Brazilian Portuguese (`pt-BR`) catalog under `apps/<slug>/src/locales/`. They follow the shell locale from `@flutics/sdk` (`useLocale()` / `getLocale()`) and format dates, numbers and currencies with its `formatDate` / `formatNumber` / `formatCurrency` Intl helpers. The shell resolves the locale from the user setting, then the browser/OS language, else English. Shared `@flutics/ui` components use the same locale and base catalogs; apps must keep both catalog key sets and interpolation placeholders identical (`apps/i18n-catalogs.test.ts`).

Manifest `name` and `description` stay in English; localized display labels live in top-level `labels:` with `en` and `pt-BR` entries:

```yaml
name: Sales
description: Sales CRM, quotes, and orders for commercial operations.
labels:
  en:
    name: "Sales"
    description: "Sales CRM, quotes, and orders for commercial operations."
  pt-BR:
    name: "Vendas"
    description: "CRM de vendas, orçamentos e pedidos para operações comerciais."
```

## Local checks

From the repo root:

```bash
npm ci
npm run typecheck          # apps/*/src/**/*.{ts,tsx}
```

With the [Flutics CLI](https://github.com/flutics/flutics) on your `PATH` (or a sibling checkout at `../flutics`):

```bash
flutics validate apps/<slug>
```

The pre-commit hook runs [`scripts/check.sh`](scripts/check.sh): TypeScript, manifest validation for touched apps, and a scan for disallowed product/host strings.

## Publishing

On a **self-hosted** Flutics instance, an **instance admin** can publish these apps to a workspace with raw SQL manifests:

```bash
flutics login --url https://<your-flutics-host>
flutics workspace use <workspace-slug>
flutics validate apps/inventory
flutics publish apps/inventory --allow-raw-sql
```

The hosted Flutics cloud does not accept direct workspace publish for raw SQL apps; use the **marketplace** flow below instead.

Config-as-code for workspace settings (groups, SSO, storage, etc.) uses `flutics infra plan` / `flutics infra apply`. Agents can apply the same manifests with MCP `apply_config` after `validate_manifest` and a dry-run publish.

Bump `version` in each app's `flutics.yaml` on every publish. Use `flutics publish --dry-run` before the real push.

### Marketplace

To submit apps to the public Flutics marketplace (admin review, not a workspace publish), use [`scripts/publish-marketplace.mjs`](scripts/publish-marketplace.mjs). It discovers packages under `apps/`, skips versions already in the catalog, and runs `flutics publish --marketplace` for the rest. Apps that import other apps are published with `--unlisted` so only standalone apps appear in the public catalog; bundle manifests under `bundles/` are published afterward as listed products. Bump the bundle `version` in `flutics-bundle.yaml` whenever any included app version changes.

```bash
export FLUTICS_PUBLISHER_TOKEN=flmp_…   # publisher token from the login origin
# optional: FLUTICS_MARKETPLACE_URL=https://login.flutics.com  FLUTICS_BIN=flutics
node scripts/publish-marketplace.mjs              # all apps
node scripts/publish-marketplace.mjs inventory sales  # subset
node scripts/publish-marketplace.mjs --dry-run     # list only
```

The script maps `FLUTICS_PUBLISHER_TOKEN` into `FLUTICS_MARKETPLACE_TOKEN` for the CLI (the token is never passed on the command line). Exit status is non-zero if any app failed; skipped apps (already listed or duplicate submission) are not failures.

## Infra and deploy

GitHub Actions applies workspace config and **validates and dry-runs** apps against the owner's cell (no direct publish to `default`). **Releases** go through [`scripts/publish-marketplace.mjs`](scripts/publish-marketplace.mjs); workspaces install from the marketplace and pick up updates via marketplace auto-update. A workspace that still has apps that were published by CLI must **install each app once from the marketplace** to receive marketplace updates. The CLI is **built in CI** from [`flutics/flutics`](https://github.com/flutics/flutics) (pinned with `FLUTICS_CLI_REF` when set; otherwise `main`). Nothing in this repo runs builds on the Flutics cell.

| Kind | Name | Purpose |
| --- | --- | --- |
| Variable | `FLUTICS_URL` | HTTPS origin of the Flutics cell (scheme + host only; not stored in git) |
| Variable | `FLUTICS_CLI_REF` | Optional git ref for the core repo when building the CLI |
| Secret | `FLUTICS_DEPLOY_TOKEN` | Workspace service token (`apps`, `groups`, `workspaces` scopes) for `default` |
| Secret | `CORE_APP_ID` | GitHub App id with read access to `flutics/flutics` |
| Secret | `CORE_APP_KEY` | GitHub App private key for `CORE_APP_ID` |

Workflows:

- **`.github/workflows/infra.yml`** — on PR: validate app group references (`infra/validate.py`), then `flutics infra plan` over `infra/` with one PR comment. On push to `main`: `flutics infra apply` in the `production` environment.
- **`.github/workflows/apps.yml`** — computes the check set as changed apps plus their `imports:` dependencies (transitive), in topological order (`.github/scripts/publish_order.py`). PRs, pushes to `main`, and manual runs all **validate** and **`publish --dry-run`** in that order only. Manual `workflow_dispatch` with optional `check_all` validates and dry-runs every app in dependency order.

Org config lives under [`infra/`](infra/README.md).

## Contributing

Install hooks once per clone:

```bash
git config core.hooksPath .githooks
```

Open issues and pull requests against this repository. Keep manifests valid (`toolchain: "2026.10"`, semver `version`, quoted where YAML would coerce numbers).

## Manifest fields

Besides tables, queries, and actions, a manifest may declare `groups:` with `name` (slug, ≤64 characters) and `description` (≤200 characters), up to 10 entries. Built-in reserved roles (`admin`, `builder`, `member`, `owner`, `viewer`) must not appear in `groups`. Marketplace install creates any missing groups from the manifest without changing existing descriptions.

## License

Apps in this repository are released under the [MIT License](LICENSE).