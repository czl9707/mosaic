---
title: Blocks — first usable studio slice
labels: [wayfinder:map]
---

# Blocks — first usable studio slice

## Destination

A working first slice of the Blocks studio: the Tool Contract specified and enforced by a `validate` CLI, a Viewer webapp rendering any valid Tool live with a generated Control panel, an agent-agnostic Skill that turns a Brief into a Tool plus Manifest, and at least one Tool dogfooded end-to-end through the system. A smaller split of plan.md's Stage 1; may be split further.

## Notes

- Tracker: local markdown under `.wayfinder/` (this file + `tickets/`). Blocking is the `blocked-by` field in a ticket's frontmatter; a ticket is unblocked when every `blocked-by` id is closed.
- Domain vocabulary lives in `GLOSSARY.md` — Tool, Manifest, Control, Preset, Contract, Skill, Viewer, Studio, Validate, Brief. Keep it authoritative; sharpen it during sessions.
- Skills to consult per session: `grilling` + `domain-modeling` by default; `codebase-design` for the Contract and Viewer tickets; `prototype` for the Viewer ticket; `writing-for-agents` for the Skill ticket.
- Standing decisions: strict serial order (no parallel ticket work); the Skill is agent-agnostic (plain Contract doc as source of truth, skill wrappers thin); spec tickets end at decisions + written spec, implementation is its own ticket.
- Execution is carried inside this map (override of plan-only default): the destination includes built, working software.

## Decisions so far

- [Charting session](../docs/plan.md): destination fixed as the first usable studio slice; Stage 2+ features, name, and license ruled out of scope; ticket order strict serial.
- [Define the Tool Contract, Manifest schema, and Validate rules](tickets/1-contract-spec.md): Tool = one `tool.ts` (zod `controls` export + `render(frame)`), nine Control helpers, determinism via `seed`, Validate = 4 interface + 3 source rules; spec at [docs/contract.md](../docs/contract.md).
- [Implement the Contract — schema library and `validate` CLI](tickets/2-contract-impl.md): one provisional `blocks` package; helpers return zod schemas with symbol metadata; Validate runs R1–R7 with no early exit, emits `{ rule, control?, message }`; 29 tests green, CLI verified on valid + broken fixtures.

## Not yet specified

- Package layout beyond slice one (split, final package name, where the Viewer's Tools-root convention is configured) — slice one settled on one provisional `blocks` package exporting `blocks/tool` with a `blocks` bin; sharpens with the Viewer architecture.
- Panel ergonomics parity with brik (groups, rename/reorder, undo, reset) — surface when the Viewer ticket's panel design lands; slice one needs generate-and-render only.
- Eval method for the Skill: what counts as success, how many and which Briefs — sharpens once the Skill exists.
- Which dogfooded Tool(s) to build after the eval, beyond the eval Briefs.
- Curated sample Tool set for publish (count, selection) — destination needs only dogfooding, publish comes later.

## Out of scope

- Stage 2: screenshot critique loop, Presets (Preset stays in the glossary; nothing implements it here).
- Stage 3: standalone Tool export / embed.
- Hosted version, gallery, video export, MIDI/timeline, page-effects and 3D Tool classes.
- Final name and license (plan.md defers both to before publish; publish is beyond this split).
