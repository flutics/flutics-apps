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
		publishDep("FLUTICS_APPS_INVENTORY_MANIFEST", "inventory")
		publishDep("FLUTICS_APPS_SALES_MANIFEST", "sales")
	}
	if _, err := f.publish(t, f.wsA, f.owner, string(inboxYAML)); err != nil {
		t.Fatal("publish inbox:", err)
	}
	t.Log("inbox schema migrate: ok")
}