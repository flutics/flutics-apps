# `@flutics/ui`

Shared Flutics v1 UI primitives: design tokens, shell polish, status chips, tables styling hooks, empty/loading/error states, and placeholder row types.

## How apps import this at publish time

The Flutics bundler only allows **relative imports** under `src/` plus toolchain **externals** (`react`, `antd`, `@flutics/sdk`, etc.). A bare `@flutics/ui` import fails on MCP publish (`BuildFiles`); it is not a toolchain external.

**Approach in this repo (canonical source + vendored `src/flutics-ui`):**

1. Edit shared UI only in `packages/ui/src/`.
2. Sync into each wired app:

   ```bash
   ./scripts/sync-ui.sh inventory
   ```

   This copies to `apps/inventory/src/flutics-ui/` and fixes the design-token import path for the extra directory level.

3. App code imports with **relative** paths only, e.g. `from '../flutics-ui'`.

4. `flutics build` and remote MCP publish bundle those files into `dist/app.js`.

`tsconfig` path `@flutics/ui` → `packages/ui` is for editor/typecheck ergonomics on apps not yet vendored; **do not** import `@flutics/ui` from `apps/*/src` that gets published.

## Design tokens

Canonical token sources live under [`docs/design/tokens/`](../../docs/design/tokens/). `@flutics/ui` re-exports `buildFluticsTheme`, spacing, radius, and type ramp from there. Load [`global.css`](../../docs/design/tokens/global.css) in dev harnesses for Inter and base layout.

## Placeholder data

Types under `src/placeholders/` document the row shapes used by official apps. Screenshot harnesses should keep fixture objects aligned with these types so UI work can swap to live queries without reshaping screens.