# Inbox

Localization: the UI follows the shell locale (`@flutics/sdk`), with English source copy and a Brazilian Portuguese catalog under `src/locales/`; manifest display labels live in `flutics.yaml` under `labels:`.

Flutics v1 app for Instagram, Facebook and WhatsApp DMs and comments, linked to Sales. A conversation can be tied to a Sales contact, company and opportunity (`sales_contact_id`, `sales_account_id`, `sales_opportunity_id`). Inbox exports `conversations_v1` to Sales and uses the Sales exports `contacts_v1` and `opportunities_v1` and the actions `create_contact_v1` and `create_opportunity_v1`.

The UI runs on the live queries and actions. Inbound messages arrive through the core Meta broker: the manifest declares `integrations: [{provider: meta, action: meta_event}]`, and the hook action stores each verified event in the channel whose `channels.external_account_id` matches the broker account (the Instagram account id). Outbound replies, including approved agent drafts, call `sendMetaMessage` and record `sent` or `failed` with the broker error. The app never sees a Meta token; it declares `permissions: [integrations:send]`, and the user needs `apps:execute`. The broker currently delivers Instagram DMs; comment replies stay internal notes. Inbound image and file attachments are normalized from the Meta event into `messages.attachments` and shown as links in the thread; only HTTP(S) URLs are kept. They are not rendered inline because the app iframe's CSP allows only same-origin images, so an external Meta CDN URL would show as a broken image. Sending attachments is not supported: the broker send contract and `sendMetaMessage` accept text only. The `meta_webhook_intake` SQL stub remains for older installs. Snoozed conversations are reopened by hand or by a new customer message. Row shapes: `packages/ui/src/placeholders/inbox.ts`.

Needs core main after #160 (`a806812`; tag `v1.9.1` predates it). The Conexões screen (`/conexoes`) uses `connectMeta`, `listMetaConnections` and `disconnectMeta`, which core allows only for an organization administrator; other users see a note and a disabled button. Connect opens the broker link in a new tab; the page lists again when the user returns. Each listed account gets an Instagram channel (`sync_meta_channel`, which keeps an existing channel's name and reactivates a paused one) so `meta_event` can store its messages; disconnect pauses the channel and keeps its history. Messages that arrive before the account is first listed are acknowledged and dropped. Creating the channel needs the `sales-manager` group, which an org admin does not get from the role alone; without it the screen still lists the accounts and warns that messages will not arrive. The channels form still works for manual entries.

Postgres 16 migration smoke (CI uses [.github/workflows/inbox-schema-migrate.yml](../../.github/workflows/inbox-schema-migrate.yml); locally set `FLUTICS_CORE` and `FLUTICS_TEST_PG_URL`):

```bash
bash scripts/inbox_schema_migrate_test.sh
```

Routes: `/` (queue, thread and contact panes), `/conversas/:id`, `/respostas` (canned replies), `/canais`, `/ajustes`. On a phone, the queue and the conversation are separate screens, the reply box stays pinned to the bottom, and the contact opens as a bottom sheet. The queue exports the filtered conversation list to CSV.

## Agent / MCP

Fresh installs stay empty unless you run `seed_demo` (ops-admin). Agent deletes: `delete_conversation`, `delete_channel`. `clear_all_data` removes all inbox tables after `confirm=DELETE ALL` (ops-admin).

## Screenshots

- `~/screenshots/inbox/`: step-2 approval set, `{desktop|mobile}-{light|dark}-{conversas|conversa|respostas|canais|ajustes}.png` plus `mobile-{light|dark}-contato.png` (contact sheet). Add `?state=empty|loading|error` to the harness URL to see a state; the clock is frozen at 26/11/2026 15:00 (São Paulo).
- Screenshots are not committed. They are written to `~/screenshots/<app>/` (override with `SHOTS_DIR`); attach the ones a pull request needs to its description.

Widths are 1440 (desktop) and 390 (phone); full-page captures grow the viewport to the page height.

```bash
npm run test:inbox               # from the repo root
npm run test:inbox:screenshots
/tmp/flutics validate apps/inbox
```
