# Blocks — Plan

High-level structure only. An open, local-first studio where a coding agent builds parametric visual tools from plain-language briefs. Tools are plain project files; no lock-in.

## Audiences

- Primary: technical people who already use coding agents. Open source.
- The first user is us: every capability is dogfooded before it is published.

## Product shape

- Tools live as plain files (code + manifest + presets) inside the user's project.
- A coding agent creates and edits tools; a studio webapp renders them live with a generated control panel.
- A small CLI on the npm package carries operations the agent can't do with file edits alone (validate first; more later).
- Local only until most of the plan is done. Hosted version and gallery come last.

## Stage ladder

### Stage 1 — Minimal usable studio (publishable)

- Tool contract + manifest.
- Studio webapp: canvas, generated control panel, hot reload.
- Skill that lets an agent turn a brief into a tool + manifest.
- CLI `validate` (manifest ↔ code consistency; broken tool = error surface, not dead studio).
- 3–5 sample tools, built through the system itself (dogfooding).
- Local repo; publish happens at the end of this stage.

### Stage 2 — Quality loop

- Screenshot critique command (agent renders, looks, revises).
- Presets (named control-value sets).

### Stage 3 — Export

- Standalone tool file / embed.

### Later (order free, named when started)

- Page-effects tool class (scroll, cursor, embeddable site components).
- 3D tool class.
- Hosted version + gallery (upload/download).
- Video export, MIDI/timeline.

## Deferred decisions

- Final name — decide before publish.
- License — decide before publish.
- Screenshot/export mechanics — at their stages.

## Principles

- Plain files are the source of truth; the manifest is the lock-in insurance.
- Each stage ends with something usable end-to-end.
- The agent edits files directly; the CLI only does what file edits cannot.
