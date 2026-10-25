---
title: Blocks — first usable studio slice
labels: [wayfinder:map]
---

# Blocks — first usable studio slice

## Destination

A working first slice of the Blocks studio: the Tool Contract specified and enforced by a `validate` CLI, a Studio webapp rendering any valid Tool live with a generated Control panel, an agent-agnostic Skill that turns a Brief into a Tool plus Manifest, and at least one Tool dogfooded end-to-end through the system. A smaller split of plan.md's Stage 1; may be split further.

## Notes

- Tracker: local markdown under `.wayfinder/` (this file + `tickets/`). Blocking is the `blocked-by` field in a ticket's frontmatter; a ticket is unblocked when every `blocked-by` id is closed.
- Domain vocabulary lives in `GLOSSARY.md` — Tool, Manifest, Control, Preset, Contract, Skill, Studio, Validate, Brief. Keep it authoritative; sharpen it during sessions.
- Skills to consult per session: `grilling` + `domain-modeling` by default; `codebase-design` for the Contract and Studio tickets; `writing-for-agents` for the Skill ticket. Studio UI verdict lives on `prototype/viewer-ui` (split-pane layout won; losing bento-sidebar variant kept on the branch as primary source).
- Standing decisions: strict serial order (no parallel ticket work); the Skill is agent-agnostic (plain Contract doc as source of truth, skill wrappers thin); spec tickets end at decisions + written spec, implementation is its own ticket.
- Execution is carried inside this map (override of plan-only default): the destination includes built, working software.

## Decisions so far

- [Charting session](../docs/plan.md): destination fixed as the first usable studio slice; Stage 2+ features, name, and license ruled out of scope; ticket order strict serial.
- [Define the Tool Contract, Manifest schema, and Validate rules](tickets/1-contract-spec.md): Tool = one `tool.ts` (zod `controls` export + `render(frame)`), nine Control helpers, determinism via `seed`, Validate = 4 interface + 3 source rules; spec at [docs/contract.md](../docs/contract.md).
- [Implement the Contract — schema library and `validate` CLI](tickets/2-contract-impl.md): one provisional `blocks` package; helpers return zod schemas with symbol metadata; Validate runs R1–R7 with no early exit, emits `{ rule, control?, message }`; 29 tests green, CLI verified on valid + broken fixtures.
- [Viewer — render Tools live with a generated Control panel](tickets/3-viewer.md): prototype on `prototype/viewer-ui`; verdict = **split-pane layout** (fixed panes, real header, status strip); stack Vite + React + Tailwind + native shadcn + Kibo UI color picker; letterboxed canvas with aspect picker; broken Tool renders findings, Studio stays alive. Tip carries the split-pane variant only.
- [Viewer layout — sidebar, canvas overlay, Control sections](tickets/7-viewer-layout.md): titled panes dropped — Tools sidebar always visible with accordion collapse, canvas title strip gone in favor of a top-right overlay (aspect dropdown + zoom/fit/fullscreen, display-only zoom); Contract gains the mandatory `section` common option (R2 extended); panel accordions when 2+ sections; schema-lib impl lands in 6-viewer-impl.
- [Viewer build decisions — Tool loading, execution safety, layout sizing](tickets/5-viewer-build.md): `studio [root]` + `~/.blocks` registry (auto-track, stale-prune); Vite glob discovery + `?t=` re-import reload; main-thread render with try/catch (worker sandbox parked at czl9707/blocks#2); browser adapter over the validate core, findings gate render; five layout CSS vars (`--pane-w` sidebar, `--panel-w` Control panel); pnpm monorepo (`libs/contract`, `libs/ui`, `apps/cli` as package `cli` — its `bin` publishes the `studio` command); spec at [docs/studio.md](../docs/studio.md).
- [Implement the Viewer — live render, generated panel, error containment](tickets/6-viewer-impl.md): built on `prototype/viewer-ui` via the `viewer-impl-tdd` workflow; pnpm monorepo live (35 + 27 + 33 tests green), registry/CLI/loading/render-loop/panel at tested seams, `gate()` as the single findings gate, Kibo dot fixed; verifier finding (prod build vs `virtual:blocks-tools`) fixed via shared `tools-root-plugin.ts`; working tree uncommitted pending review.

## Not yet specified

- Registry UX beyond auto-track (remove command, listing) — sharpens after slice-one dogfooding.
- Panel ergonomics parity with brik (rename/reorder, undo, reset) — surface after the real Studio exists; slice one needs generate-and-render only.
- Eval method for the Skill: what counts as success, how many and which Briefs — sharpens once the Skill exists.
- Which dogfooded Tool(s) to build after the eval, beyond the eval Briefs.
- Curated sample Tool set for publish (count, selection) — destination needs only dogfooding, publish comes later.

## Out of scope

- Stage 2: screenshot critique loop, Presets (Preset stays in the glossary; nothing implements it here).
- Stage 3: standalone Tool export / embed.
- Hosted version, gallery, video export, MIDI/timeline, page-effects and 3D Tool classes.
- Final name and license (plan.md defers both to before publish; publish is beyond this split).
- Worker sandbox boundary for Tool execution — platform-era concern; main thread suffices for slice one; parked at [czl9707/blocks#2](https://github.com/czl9707/blocks/issues/2).
