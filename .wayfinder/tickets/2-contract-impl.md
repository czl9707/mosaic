---
id: 2-contract-impl
title: Implement the Contract — schema library and `validate` CLI
labels: [wayfinder:task]
blocked-by: [1-contract-spec]
assignee: zane
status: closed
---

## Question

Nothing to decide — build what [1-contract-spec](1-contract-spec.md) specified:

- Schema representation of the Manifest (parse + type it).
- `validate` CLI command checking every Contract rule (manifest↔code agreement, no undeclared tunables, every Control wired).
- Failure behavior: a broken Tool produces a precise error, never a crash downstream.

Resolved when the CLI passes against both hand-made valid and broken sample Tools.

## Resolution

Built and green: 29 tests pass (`npm test`), typecheck clean, CLI verified end-to-end from `dist/` against the fixtures (runs on plain `node` — Node 24 strips TS types natively; no runtime loader needed).

- **Package**: one npm package, `blocks` (name provisional). Tools import helpers from `blocks/tool`; node self-reference via the package's own `exports` makes that specifier resolve inside this repo. `bin` `blocks`; usage `blocks validate <tool-dir> [--json]`.
- **Schema library** (`src/control.ts`, public via `src/tool.ts`): the nine helpers, each `helper(typeOptions?, commonOptions?)`, return zod schemas carrying `ControlMeta` under a `CONTROL_META` symbol (helper, typeOptions, default, label, hidden, readonly). Defaults encoded with zod `.default()`; `z.infer<typeof controls>` types `values` as specified. `Frame<Values = any>` exported. Starter `CURATED_FONTS` (12 families) lives in the package so Validate's R4 font check and the Viewer's picker read one list.
- **R4 mechanics**: zod trusts `.default()` values, so Validate re-parses the stored default explicitly (`safeParse(meta.default)`); message = the zod issue text.
- **R5 implementation**: literal crude text search — word-boundary occurrences ≥ 2 (declaration alone = 1). A search of the region after `export default` was tried and rejected: it false-positives on `seed`, which the system consumes and Tool code may never reference. Consequence: an id appearing only in its declaration line escapes R5 — accepted crudity per spec.
- **R7**: identifier regex + reserved-word check.
- **Validate behavior**: imports with a cache-buster query (re-validating an edited Tool in one process sees the new module); import failure → R1 while the source rules still run; every rule runs, no early exit; findings sorted R1→R7, shape `{ rule, control?, message }`.
- **Fixtures** (`test/fixtures/`): one valid Tool using all nine helpers; one broken Tool per rule (R1 twice: syntax error, import throw). Tests: helper units, `validateTool` per fixture, CLI e2e via spawn (exit codes, human output, `--json`).

Limits carried unchanged from the spec: magic numbers convention-only; runtime throws belong to the Viewer; determinism is a runtime guarantee, not a static check.
