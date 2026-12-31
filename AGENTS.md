# AGENTS.md

Instructions for coding agents working in this repository.

## Engineering standards

1. **Subtract before you add:** delete dead code and weight first; smallest diff that solves the problem; no speculative abstractions, one-caller wrappers, or unnecessary layers.
2. **Model the domain:** define core types and data shapes first; encode stateful logic in types, state machines, or tables/registries instead of scattered conditionals; make illegal states unrepresentable.
3. **Boundary discipline and low reader load:** validate and parse external input at system boundaries; trust internal types; keep business logic pure; shrink mutable scope.
4. **Fix root causes and prove it works:** trace bugs to the first point of failure (guards only for legitimate states); test observable behavior, not internals; verify against the real build/test artifact, not “it compiles”.
5. **Migrate callers then delete legacy APIs:** no throwaway compatibility shims; migrate and delete in one wave.
6. **Encode lessons in structure:** prefer lints, types, tests, or scripts over more prose rules.
7. **Lean PRs and autonomy:** make reversible choices without blocking; open PRs ready for review titled `type(scope): subject` with a concise body (≤40 lines: Why, What changed, Scope, Verification).

## Repo hygiene

- Git author `flutics <354431609+flutics@users.noreply.github.com>`; no co-author trailers; never `git commit --no-verify`.
- Product name is **Flutics**; no personal names or personal domains in public copy, UI, seed data, or demos (`scripts/check.sh` enforces forbidden strings on staged files).
- Keep app UIs clean: antd + shared `@flutics/ui` patterns; design tokens in `docs/design/tokens/`.

## Always keep docs current

- Update `README.md` when app behavior, manifest fields, publish flow, or shared packages change.
- Bump `version` in each app's `flutics.yaml` on every publish; document manifest changes in the app README when present.
- Agent UI guidance: `skills/flutics-frontend-design/SKILL.md`.

## Project map

```
apps/<slug>/           flutics.yaml manifest, src/main.tsx UI, tests/
bundles/               marketplace bundle definitions (e.g. business-suite)
packages/ui/           shared React primitives (@flutics/ui)
toolchain/sdk.d.ts     TypeScript declarations for @flutics/sdk
tools/app-preview/     local app screenshot harness (Playwright)
skills/                agent skills for building apps
infra/                 workspace config-as-code (validate.py, workspaces/)
tests/behavior/        shell integration tests against a running Flutics instance
scripts/               check.sh, sync-ui, demo-company, marketplace publish helpers
```

Each app manifest uses toolchain `2026.10` unless noted. Shared types and UI sync are part of the normal pre-commit path.

## Local verify and test

```bash
npm ci
npm run typecheck
npm test                    # vitest at repo root
flutics validate apps/<slug>   # requires Flutics CLI on PATH or ../flutics checkout
```

Per-app tests and screenshots (examples):

```bash
npm run test:inventory
npm run test:sales
npm run test:billing
npm run test:inbox
npm run test:command-center
APP=marketing npm run preview:app
```

Pre-commit (`git config core.hooksPath .githooks`): runs `scripts/check.sh` — typecheck, `flutics validate` for touched apps, forbidden-string scan, optional `sync-ui.sh --check`.

Behavior tests under `tests/behavior/` need a running Flutics stack and CLI; see individual scripts.

## Cross-app changes

Additive exports shared across apps (new `@flutics/ui` APIs, manifest queries/actions consumed by another app, bundle membership) ship in **PR #1**, merge first, and are **released through the marketplace** before consumer changes land in **PR #2**. Do not break published manifests without a version bump and migration notes.

## Publishing

Self-hosted (instance admin, raw SQL manifests): `flutics publish apps/<slug> --allow-raw-sql`. Hosted cells: marketplace only (`scripts/publish-marketplace.mjs`). Always `flutics validate` and `flutics publish --dry-run` first.

```bash
flutics login --url https://<host>
flutics workspace use <workspace-slug>
flutics validate apps/<slug>
flutics publish --dry-run apps/<slug>
flutics publish apps/<slug> --allow-raw-sql   # self-hosted admin only
```

Workspace infra: `flutics infra plan` / `flutics infra apply` with manifests under `infra/workspaces/`.
