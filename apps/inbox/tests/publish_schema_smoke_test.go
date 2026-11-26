// Inbox publish smoke test for Flutics core (Sales first when inbox imports sales.*).
// scripts/inbox_schema_migrate_test.sh copies this into github.com/flutics/flutics
// as internal/core/flutics_apps_inbox_test.go before go test.
package core

import (
	"os"
	"strings"
	"testing"
)

func TestPublishFluticsAppsInboxSchema(t *testing.T) {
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
		salesPath := os.Getenv("FLUTICS_APPS_SALES_MANIFEST")
		if salesPath == "" {
			t.Fatal("FLUTICS_APPS_SALES_MANIFEST required when inbox manifest has imports")
		}
		salesYAML, err := os.ReadFile(salesPath)
		if err != nil {
			t.Fatal(err)
		}
		if _, err := f.publish(t, f.wsA, f.owner, string(salesYAML)); err != nil {
			t.Fatal("publish sales:", err)
		}
		t.Log("sales schema migrate: ok")
	}
	if _, err := f.publish(t, f.wsA, f.owner, string(inboxYAML)); err != nil {
		t.Fatal("publish inbox:", err)
	}
	t.Log("inbox schema migrate: ok")
}