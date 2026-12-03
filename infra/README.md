# infra

Org config as code. `workspaces/default.yaml` declares groups and roles, `memberships.yaml` maps groups to placeholders, `schema.json` describes both.

- Check: `pip install -r infra/requirements.txt && python3 infra/validate.py`. It fails when an app manifest references an undeclared group.
- CI (`infra.yml`): pull requests validate and plan; pushes to `main` run `flutics infra apply`. Credentials come only from repo secrets.
- Members: set the optional `FLUTICS_MEMBERS` secret to `{"placeholder": "email"}`. A group is updated only when all its placeholders resolve, and then its list is replaced, which silently removes anyone added by hand (the pull request plan does not include members). The users must already be in the workspace.
- Agents get their own users (`agent-*`) and never join approval groups. Apply never deletes groups.
