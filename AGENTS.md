# Mosaic

## Agent skills

### Issue tracker

Issues live in GitHub Issues for `czl9707/mosaic` (via `gh` CLI). See `docs/agents/issue-tracker.md`.

### Triage labels

Five canonical triage roles, label string = role name. See `docs/agents/triage-labels.md`.

### Domain docs

Single-context: root `GLOSSARY.md` + `docs/adr/`. See `docs/agents/domain.md`.

### Vendored UI code

`libs/ui/src/components/ui/` holds registry-copied components (shadcn primitives, kibo-ui blocks). Never edit anything in that folder unless the user asked.
