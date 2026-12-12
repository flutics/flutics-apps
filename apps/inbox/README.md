# Inbox

Flutics v1 app for Instagram, Facebook and WhatsApp DMs and comments, linked to Sales. A conversation can be tied to a Sales contact, company and opportunity (`sales_contact_id`, `sales_account_id`, `sales_opportunity_id`). Inbox exports `conversations_v1` to Sales and uses the Sales exports `contacts_v1` and `opportunities_v1` and the actions `create_contact_v1` and `create_opportunity_v1`.

The UI runs on the live queries and actions. Inbound messages arrive through the core Meta broker: the manifest declares `integrations: [{provider: meta, action: meta_event}]`, and the hook action stores each verified event in the channel whose `channels.external_account_id` matches the broker account (the Instagram account id). Outbound replies, including approved agent drafts, call `sendMetaMessage` and record `sent` or `failed` with the broker error. The app never sees a Meta token; it declares `permissions: [integrations:send]`, and the user needs `apps:execute`. The broker currently delivers Instagram DMs; comment replies stay internal notes. Inbound image and file attachments are normalized from the Meta event into `messages.attachments` and shown as links in the thread; only HTTP(S) URLs are kept. They are not rendered inline because the app iframe's CSP allows only same-origin images, so an external Meta CDN URL would show as a broken image. Sending attachments is not supported: the broker send contract and `sendMetaMessage` accept text only. The `meta_webhook_intake` SQL stub remains for older installs. Snoozed conversations are reopened by hand or by a new customer message. Row shapes: `packages/ui/src/placeholders/inbox.ts`.

Account connection is still manual. Cloud #40 exposes `/integrations/meta/connect`, `/connections` and `/disconnect` for a cell, but core `8f94505` exposes only the Meta send route and the SDK has no connect/list/disconnect calls. An app cannot call the control plane itself because the request must be signed with the cell assertion key. The channels form therefore stays the place where an operator stores `external_account_id`; a broker OAuth button waits on those core routes and SDK methods (see `docs/release-readiness.md`).

Postgres 16 migration smoke (CI uses [.github/workflows/inbox-schema-migrate.yml](../../.github/workflows/inbox-schema-migrate.yml); locally set `FLUTICS_CORE` and `FLUTICS_TEST_PG_URL`):

```bash
bash scripts/inbox_schema_migrate_test.sh
```

Routes: `/` (queue, thread and contact panes), `/conversas/:id`, `/respostas` (canned replies), `/canais`, `/ajustes`. On a phone, the queue and the conversation are separate screens, the reply box stays pinned to the bottom, and the contact opens as a bottom sheet.

## Screenshots

- `~/screenshots/inbox/`: step-2 approval set, `{desktop|mobile}-{light|dark}-{conversas|conversa|respostas|canais|ajustes}.png` plus `mobile-{light|dark}-contato.png` (contact sheet). Add `?state=empty|loading|error` to the harness URL to see a state; the clock is frozen at 26/11/2026 15:00 (São Paulo).
- Screenshots are not committed. They are written to `~/screenshots/<app>/` (override with `SHOTS_DIR`); attach the ones a pull request needs to its description.

Widths are 1440 (desktop) and 390 (phone); full-page captures grow the viewport to the page height.

```bash
npm run test:inbox               # from the repo root
npm run test:inbox:screenshots
/tmp/flutics validate apps/inbox
```
