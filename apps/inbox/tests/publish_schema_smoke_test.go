// Inbox publish smoke test for Flutics core (Sales first when inbox imports sales.*).
// scripts/inbox_schema_migrate_test.sh copies this into github.com/flutics/flutics
// as internal/core/flutics_apps_inbox_test.go before go test.
package core

import (
	"fmt"
	"os"
	"strings"
	"testing"
	"time"

	"github.com/flutics/flutics/internal/manifest"
)

func publishInbox(t *testing.T) (*fixture, string) {
	t.Helper()
	inboxPath := os.Getenv("FLUTICS_APPS_INBOX_MANIFEST")
	if inboxPath == "" {
		t.Fatal("FLUTICS_APPS_INBOX_MANIFEST must point at apps/inbox/flutics.yaml")
	}
	inboxYAML, err := os.ReadFile(inboxPath)
	if err != nil {
		t.Fatal(err)
	}
	f := setup(t)
	if strings.Contains(string(inboxYAML), "\nimports:") {
		publishDep := func(envKey, label string) {
			path := os.Getenv(envKey)
			if path == "" {
				t.Fatalf("%s required when inbox manifest has imports", envKey)
			}
			yaml, err := os.ReadFile(path)
			if err != nil {
				t.Fatal(err)
			}
			if _, err := f.publish(t, f.wsA, f.owner, string(yaml)); err != nil {
				t.Fatalf("publish %s: %v", label, err)
			}
			t.Logf("%s migrate: ok", label)
		}
		publishDep("FLUTICS_APPS_SALES_MANIFEST", "sales-stub")
	}
	pr, err := f.publishAllowRaw(t, f.wsA, f.owner, string(inboxYAML))
	if err != nil {
		t.Fatal("publish inbox:", err)
	}
	return f, pr.App.ID
}

func TestPublishFluticsAppsInboxSchema(t *testing.T) {
	publishInbox(t)
	t.Log("inbox schema migrate: ok")
}

func TestInboxMetaBroker(t *testing.T) {
	f, app := publishInbox(t)
	schemaName := appSchema(t, f, app)
	schema := manifest.QuoteIdent(schemaName)
	// Publishing the same version again must not leave both the old and the new
	// inbox_meta_store overloads behind (their defaulted argument would be ambiguous).
	inboxYAML, err := os.ReadFile(os.Getenv("FLUTICS_APPS_INBOX_MANIFEST"))
	if err != nil {
		t.Fatal(err)
	}
	if _, err := f.publishAllowRaw(t, f.wsA, f.owner, string(inboxYAML)); err != nil {
		t.Fatal("republish inbox:", err)
	}
	var storeOverloads int
	must(t, f.s.DB.QueryRow(ctx, `select count(*) from pg_proc
		where pronamespace = (select oid from pg_namespace where nspname = $1)
		and proname = 'inbox_meta_store' and pronargs = 7`, schemaName).Scan(&storeOverloads))
	if storeOverloads != 1 {
		t.Fatalf("inbox_meta_store 7-argument overloads = %d, want 1", storeOverloads)
	}
	channelID := "00000000-0000-4000-8000-0000000000c1"
	if _, err := f.s.DB.Exec(ctx, fmt.Sprintf(
		`insert into %s.channels (id, kind, name, external_account_id, secret_name, status)
		 values ($1, 'instagram', 'Loja', '17841400000000001', 'meta_broker', 'active')`, schema), channelID); err != nil {
		t.Fatal("insert channel:", err)
	}
	g, err := f.s.CreateGroup(ctx, f.wsA.ID, "Sales", "", "local", nil)
	must(t, err)
	must(t, f.s.SetGroupMembers(ctx, f.wsA.ID, g.ID, []string{f.owner.ID}))

	mid := fmt.Sprintf("mid.%d", time.Now().UnixNano())
	event := map[string]any{
		"id": "17841400000000001", "time": 1,
		"messaging": []any{
			map[string]any{
				"sender":    map[string]any{"id": "17841455500000001"},
				"recipient": map[string]any{"id": "17841400000000001"},
				"timestamp": time.Now().UnixMilli(),
				"message":   map[string]any{"mid": mid, "text": "Oi, tudo bem?"},
			},
			map[string]any{
				"sender":    map[string]any{"id": "17841400000000001"},
				"recipient": map[string]any{"id": "17841455500000001"},
				"timestamp": time.Now().UnixMilli(),
				"message":   map[string]any{"mid": mid + ".echo", "text": "Resposta nossa", "is_echo": true},
			},
		},
	}
	args := map[string]any{"account_id": "17841400000000001", "delivery_id": "delivery-1", "event": event}
	var messages int64
	var conversationsBefore int64
	must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`select count(*) from %s.conversations`, schema)).Scan(&conversationsBefore))
	if _, err := f.s.RunAction(ctx, app, "meta_event", args, HookIdentity(), nil); err != nil {
		t.Fatal("hook action:", err)
	}
	// Core only retries a failed delivery and the action itself is idempotent on the message id.
	for _, delivery := range []string{"delivery-1", "delivery-2"} {
		args["delivery_id"] = delivery
		if _, err := f.s.RunAction(ctx, app, "meta_event", args, HookIdentity(), nil); err != nil {
			t.Fatal("repeat hook action:", err)
		}
	}
	if _, err := f.s.RunAction(ctx, app, "meta_event", args, f.ident(t, f.owner, f.wsA), nil); err == nil {
		t.Fatal("an ordinary user could run the hook action")
	}
	var conversations int64
	must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`select count(*) from %s.messages where source_key = $1`, schema), "meta:"+mid).Scan(&messages))
	must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`select count(*) from %s.conversations`, schema)).Scan(&conversations))
	if messages != 1 || conversations != conversationsBefore+1 {
		t.Fatalf("inbound stored %d messages in %d conversations, want 1 new", messages, conversations)
	}
	var channel string
	must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`select c.channel_id::text from %s.conversations c
		join %s.participants p on p.id = c.participant_id where p.external_id = $1`, schema, schema), "17841455500000001").Scan(&channel))
	if channel != channelID {
		t.Fatalf("conversation routed to %s, want %s", channel, channelID)
	}

	// An image-only message keeps its attachments and gets a usable queue preview. Unsafe
	// or URL-less attachments are dropped before they reach the renderer.
	attachmentMID := mid + ".att"
	attachmentEvent := map[string]any{
		"id": "17841400000000001",
		"messaging": []any{map[string]any{
			"sender":    map[string]any{"id": "17841455500000001"},
			"recipient": map[string]any{"id": "17841400000000001"},
			"timestamp": time.Now().Add(time.Minute).UnixMilli(),
			"message": map[string]any{"mid": attachmentMID, "attachments": []any{
				map[string]any{"type": "image", "payload": map[string]any{"url": "https://scontent.example/ig/foto.jpg"}},
				map[string]any{"type": "file", "payload": map[string]any{"url": "javascript:alert(1)", "name": "ruim.pdf"}},
				map[string]any{"type": "file", "payload": map[string]any{"url": "https://example.com/ficha.pdf", "name": "Ficha.pdf"}},
			}},
		}},
	}
	if _, err := f.s.RunAction(ctx, app, "meta_event", map[string]any{
		"account_id": "17841400000000001", "delivery_id": "delivery-attachment", "event": attachmentEvent,
	}, HookIdentity(), nil); err != nil {
		t.Fatal("attachment meta_event:", err)
	}
	var stored bool
	must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`select attachments = $2::jsonb from %s.messages where source_key = $1`, schema),
		"meta:"+attachmentMID,
		`[{"kind":"image","url":"https://scontent.example/ig/foto.jpg","name":null},{"kind":"file","url":"https://example.com/ficha.pdf","name":"Ficha.pdf"}]`,
	).Scan(&stored))
	if !stored {
		t.Fatal("inbound attachments were not normalized")
	}
	var preview string
	must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`select c.preview from %s.conversations c
		join %s.participants p on p.id = c.participant_id where p.external_id = $1`, schema, schema), "17841455500000001").Scan(&preview))
	if preview != "Anexo" {
		t.Fatalf("media-only preview %q, want Anexo", preview)
	}

	// Connecting an account creates its channel once; disconnect pauses it and a reconnect reactivates it.
	mg, err := f.s.CreateGroup(ctx, f.wsA.ID, "sales-manager", "", "local", nil)
	must(t, err)
	must(t, f.s.SetGroupMembers(ctx, f.wsA.ID, mg.ID, []string{f.owner.ID}))
	syncChannel := func(account, name string, connected bool) error {
		_, err := f.s.RunAction(ctx, app, "sync_meta_channel", map[string]any{"account_id": account, "name": name, "connected": connected}, f.ident(t, f.owner, f.wsA), nil)
		return err
	}
	channelState := func(account string) (n int, name, status string) {
		must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`select count(*), coalesce(max(name), ''), coalesce(max(status), '') from %s.channels
			where external_account_id = $1 and deleted_at is null`, schema), account).Scan(&n, &name, &status))
		return
	}
	for i, step := range []struct {
		name      string
		connected bool
		want      string
	}{{"@nova", true, "active"}, {"@outra", true, "active"}, {"", false, "paused"}, {"@outra", true, "active"}} {
		must(t, syncChannel("17841499999999999", step.name, step.connected))
		if n, name, status := channelState("17841499999999999"); n != 1 || name != "@nova" || status != step.want {
			t.Fatalf("step %d: channels=%d name=%q status=%q, want 1 @nova %s", i, n, name, status, step.want)
		}
	}
	if err := syncChannel("not-a-number", "x", true); err == nil {
		t.Fatal("a non-numeric account id was accepted")
	}

	var convID string
	must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`select c.id::text from %s.conversations c
		join %s.participants p on p.id = c.participant_id where p.external_id = $1`, schema, schema), "17841455500000001").Scan(&convID))
	who := f.ident(t, f.owner, f.wsA)
	conversationState := func() (unanswered, replied bool) {
		must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`select first_unanswered_at is not null, last_outbound_at is not null from %s.conversations where id = $1`, schema), convID).Scan(&unanswered, &replied))
		return
	}
	if unanswered, replied := conversationState(); !unanswered || replied {
		t.Fatalf("new inbound conversation: unanswered=%v replied=%v, want true/false", unanswered, replied)
	}

	// A failed send must leave the customer's message unanswered.
	reply := map[string]any{"conversation_id": convID, "body": "Tudo ótimo!", "client_ref": "00000000-0000-4000-8000-000000000001"}
	if _, err := f.s.RunAction(ctx, app, "send_reply", reply, who, nil); err != nil {
		t.Fatal("send_reply:", err)
	}
	if _, err := f.s.RunAction(ctx, app, "mark_reply_status", map[string]any{"client_ref": reply["client_ref"], "status": "failed", "error": "conta desconectada"}, who, nil); err != nil {
		t.Fatal("mark failed:", err)
	}
	if unanswered, replied := conversationState(); !unanswered || replied {
		t.Fatalf("after a failed send: unanswered=%v replied=%v, want true/false", unanswered, replied)
	}
	// Retrying the same reference queues it again; a repeat sent write is a no-op.
	if _, err := f.s.RunAction(ctx, app, "send_reply", reply, who, nil); err != nil {
		t.Fatalf("a failed reply must be retryable: %v", err)
	}
	for i := 0; i < 2; i++ {
		if _, err := f.s.RunAction(ctx, app, "mark_reply_status", map[string]any{"client_ref": reply["client_ref"], "status": "sent"}, who, nil); err != nil {
			t.Fatal("mark sent:", err)
		}
	}
	// A stale failure must not downgrade a delivered message.
	if _, err := f.s.RunAction(ctx, app, "mark_reply_status", map[string]any{"client_ref": reply["client_ref"], "status": "failed", "error": "stale"}, who, nil); err != nil {
		t.Fatal("stale mark failed:", err)
	}
	var status string
	must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`select delivery_status from %s.messages where client_ref = $1`, schema), reply["client_ref"]).Scan(&status))
	if status != "sent" {
		t.Fatalf("reply status %q, want sent", status)
	}
	if unanswered, replied := conversationState(); unanswered || !replied {
		t.Fatalf("after a sent reply: unanswered=%v replied=%v, want false/true", unanswered, replied)
	}

	// The broker rejects text over 1000 bytes, so the queue must too.
	if _, err := f.s.RunAction(ctx, app, "send_reply", map[string]any{
		"conversation_id": convID, "body": strings.Repeat("x", 1001), "client_ref": "00000000-0000-4000-8000-000000000003",
	}, who, nil); err == nil {
		t.Fatal("a 1001-byte reply was queued")
	}

	// An older event stores its message but must not move the clock or the 24h window backwards.
	var beforeIn, beforeWindow time.Time
	must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`select last_inbound_at, reply_window_ends_at from %s.conversations where id = $1`, schema), convID).Scan(&beforeIn, &beforeWindow))
	older := map[string]any{"account_id": "17841400000000001", "delivery_id": "delivery-old", "event": map[string]any{
		"id": "17841400000000001",
		"messaging": []any{map[string]any{
			"sender":    map[string]any{"id": "17841455500000001"},
			"recipient": map[string]any{"id": "17841400000000001"},
			"timestamp": time.Now().Add(-time.Hour).UnixMilli(),
			"message":   map[string]any{"mid": mid + ".old", "text": "Mensagem atrasada"},
		}},
	}}
	if _, err := f.s.RunAction(ctx, app, "meta_event", older, HookIdentity(), nil); err != nil {
		t.Fatal("older meta_event:", err)
	}
	var afterIn, afterWindow time.Time
	must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`select last_inbound_at, reply_window_ends_at from %s.conversations where id = $1`, schema), convID).Scan(&afterIn, &afterWindow))
	if !afterIn.Equal(beforeIn) || !afterWindow.Equal(beforeWindow) {
		t.Fatalf("older event moved the clock: %v/%v -> %v/%v", beforeIn, beforeWindow, afterIn, afterWindow)
	}

	// Older callers approved a draft without a client_ref; the action still queues it.
	var draftID string
	must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`insert into %s.messages (conversation_id, direction, source_key, body, sent_at, delivery_status)
		values ($1, 'outbound', 'draft:1', 'Rascunho', now(), 'draft') returning id::text`, schema), convID).Scan(&draftID))
	if _, err := f.s.RunAction(ctx, app, "approve_draft", map[string]any{"message_id": draftID, "body": "Rascunho aprovado"}, who, nil); err != nil {
		t.Fatalf("approve_draft without client_ref: %v", err)
	}
	var generated string
	must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`select client_ref::text from %s.messages where id = $1`, schema), draftID).Scan(&generated))
	if generated == "" {
		t.Fatal("approve_draft did not generate a client_ref")
	}

	// A comment-thread draft must never be sent as a direct message.
	var commentConv, commentDraft string
	must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`insert into %s.conversations (channel_id, participant_id, kind, status, source_key)
		select $1, id, 'comment_thread', 'open', 'comment:test' from %s.participants where external_id = $2 returning id::text`, schema, schema), channelID, "17841455500000001").Scan(&commentConv))
	must(t, f.s.DB.QueryRow(ctx, fmt.Sprintf(`insert into %s.messages (conversation_id, direction, source_key, body, sent_at, delivery_status)
		values ($1, 'outbound', 'draft:comment', 'Rascunho', now(), 'draft') returning id::text`, schema), commentConv).Scan(&commentDraft))
	if _, err := f.s.RunAction(ctx, app, "approve_draft", map[string]any{"message_id": commentDraft, "body": "Rascunho"}, who, nil); err == nil {
		t.Fatal("a comment-thread draft was approved as a DM")
	}

	if _, err := f.s.RunAction(ctx, app, "meta_event", map[string]any{
		"account_id": "999", "delivery_id": "delivery-3", "event": event,
	}, HookIdentity(), nil); err != nil {
		t.Fatalf("unknown account must be acknowledged: %v", err)
	}
}
