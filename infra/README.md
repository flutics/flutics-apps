# infra

Org config as code: `workspaces/default.yaml` declares groups and roles, `schema.json` describes it. Memberships are managed in the UI.

- Check: `pip install -r infra/requirements.txt && python3 infra/validate.py`. It fails when an app manifest references an undeclared group.
- CI (`infra.yml`): pull requests validate and plan; pushes to `main` run `flutics infra apply`. Credentials come only from repo secrets.
- Apply never deletes groups. Agents get their own users and never join approval groups (`sales-manager`, `purchasing-lead`, `finance-admin`, `inbox-admin`, `exec`, `ops-admin`, and any group that gates an `approve_*` action, such as `sales`).
