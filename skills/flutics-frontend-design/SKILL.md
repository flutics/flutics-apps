---
name: flutics-frontend-design
description: Build or redesign official Flutics app UIs with @flutics/ui tokens and components. Covers placeholder data, screenshot approval, and publish-time bundling.
---

# Flutics frontend design

Official Flutics apps share one visual language. **Do not invent a new look.** Extend [`@flutics/ui`](../../packages/ui/README.md) and [`docs/design/tokens`](../../docs/design/tokens/).

## Product naming

User-visible copy, docs, commits, and PR text use **Flutics** only.

## Stack

- React 18 + **antd 5** + **i18next/react-i18next** + [`@flutics/sdk`](../../toolchain/sdk.d.ts)
- Theme: `buildFluticsTheme(mode, accent)` with per-app accent (`inventory` | `sales` | `billing` | `inbox`)
- Components: edit `packages/ui`, run `./scripts/sync-ui.sh <app>`, import `from '../flutics-ui'` (see package README)

## Design guidelines

1. **Layout** — App shell with sidebar (desktop), sticky header, mobile tab bar, max content width ~1320px. Use `fluticsShellCss`, `fluticsPageMainStyle` and `antdLocale`/`validateMessages` with `useLocale()`.
2. **Typography** — Inter (via `global.css`), page titles 24px/650, secondary 13–14px, KPIs use `tabular` nums.
3. **Surfaces** — `Panel` for cards, 14px radius, light shadow in light mode only (`Panel`, `StatTile`).
4. **Status** — `Pill` / `StatusChip` with `Tone` from domain label maps; never raw color hex in pages.
5. **Tables** — ant `Table` inside `inv-root` (or your root class) so shared table CSS applies; clickable rows use `inv-clickrows`.
6. **States** — `PageSkeleton` while loading, `EmptyState` for zero rows, `ErrorState` with retry for query failures.
7. **Locale** — English source copy wrapped in `t()` from `../i18n`; ship `src/locales/en.ts` and `src/locales/pt-BR.ts` with identical keys and placeholders. Manifest `name`/`description` stay English and display labels go under `labels: { en, pt-BR }`.

## New official app UI (checklist)

1. Add `apps/<slug>/src/main.tsx` with router + `AppShell` pattern from Inventory.
2. Set `buildFluticsTheme(..., '<accent>')` in the host or harness `ConfigProvider`.
3. Run `./scripts/sync-ui.sh <slug>` and import from `src/flutics-ui` with relative paths.
4. Add `tests/fixtures/sampleData.ts` whose objects match types in `packages/ui/src/placeholders/<domain>.ts`.
5. Add Playwright screenshot spec (desktop + mobile, light + dark) before pixel-polishing.

## Placeholder data rules

- Fixtures must use **real query column shapes** (same field names and types the app will load from Flutics SQL).
- Reuse fictional brand **Lumina Bronze Iluminação** / **Lumina Bronze** where Sales/Billing already do; Inventory uses its own supplier names.
- Cover edge cases in fixtures: empty lists, partial status, overdue buckets, shortage/stockout, draft in flight.
- Types live in `@flutics/ui` placeholders; when the schema changes, update fixtures and types together.

## Screenshot approval pipeline (two steps)

**Step 1 — Skeleton** — Approve layout and navigation only: shell, route map, page headers, panel grid, empty tables/skeletons. No dense demo data. Capture desktop + mobile, light + dark, into `~/screenshots/<slug>/` (not committed; attach to the PR description).

**Step 2 — Full UI** — Load placeholder data via harness mock SDK. Screens must show empty, loading (skeleton), error (where applicable), populated, **mobile**, and **dark** (`?theme=dark`). Compare against `docs/design/mockups/` when a screen exists.

Screenshots are written to `~/screenshots/<slug>/` (set `SHOTS_DIR` to change it) and attached to the PR description, never committed. Treat unintended drift against the last approved screenshots in step 2 as a bug.

## Verification

From repo root:

```bash
npm run typecheck
./scripts/check.sh
/tmp/flutics validate apps/<slug>   # or `flutics validate` from ../flutics
npm run test:inventory              # when touching inventory
npm run test:inventory:screenshots
```

## References

- Tokens: [`docs/design/tokens/fluticsTheme.ts`](../../docs/design/tokens/fluticsTheme.ts)
- Inventory reference UI: `apps/inventory/src`
- Package layout: [`packages/ui/README.md`](../../packages/ui/README.md)