# Mosaic

An open, local-first studio where a coding agent builds small parametric visual tools (motion, generative, 2D) from plain-language briefs. Tools are plain project files — no platform lock-in.

## Language

### Artifacts

**Tool**:
A small parametric visual program stored as plain files in the project: code, a Manifest, and optional Presets. The unit users create, tune, and share.
_Avoid_: project (overloaded), app, brik

**Display name**:
The name the Studio shows for a Tool — the Manifest's optional `name`; absent, the Tool directory's name. Presentation only; the directory name stays the Tool's identity.
_Avoid_: title, label (a label names a Control, never a Tool)

**Manifest**:
The data file (`manifest.json`) declaring a Tool's every tunable parameter as a typed Control descriptor; array order is panel order. The contract that keeps a Tool portable and its UI generatable.
_Avoid_: config, spec, schema

**Control**:
A single named, typed, ranged parameter of a Tool (slider, color picker, toggle, upload, …), declared as one descriptor in the Manifest. The only way a value in Tool code may vary.
_Avoid_: param, knob, setting (settings = Control values at runtime)

**Section**:
The named panel group a Control belongs to; every Control declares exactly one. Presentation only — Control values stay flat.
_Avoid_: group, category, tab

**Preset**:
A named set of Control values for one Tool.
_Avoid_: profile, save state

**RenderArgs**:
Everything a Tool's render entry receives to draw one frame: where it draws, the canvas size, elapsed time, and its Control values. Size and time come from the system; they are not Controls.
_Avoid_: frame (reserved for the animation frame itself), props, tick, state, context

**Fill**:
A Control that is a solid color (with optional alpha) or an image — typically a Tool's background.
_Avoid_: background, background settings

**Seed**:
A Control holding a non-negative integer; the Tool sees the random stream seeded by it at the Control's slot in `values`. Several Seeds give independent streams. Same Control values ⇒ same output, every run.
_Avoid_: rng, nonce

**Action**:
A Control whose value is a press count: the panel button is stateless and only increments it, and the Tool's `render` reacts by comparing the count against its previous frame. The count lives in `values`, so Presets stay serializable.
_Avoid_: trigger, event, button (the button is the panel widget, not the Control)

**MultiImage**:
A Control holding an ordered list of image data URLs — upload appends, rows remove and reorder, `max` caps the list.
_Avoid_: gallery, album, image list

### System parts

**Contract**:
The rules Tool code must obey (structure, Manifest usage, no hidden tunables). What the Skill teaches and Validate checks.
_Avoid_: convention, guidelines

**Skill**:
The instructions that teach a coding agent the Contract, so a brief becomes a Tool plus Manifest.
_Avoid_: prompt, system prompt

**Studio**:
The webapp that renders a Tool live and generates its Control panel from the Manifest. In edit mode its panel writes the Manifest's `manifest.json` directly; every other edit happens in files. `pnpm studio` starts it.
_Avoid_: viewer, editor, playground

**Registry**:
The local, most-recently-used list of Tools roots the CLI tracks automatically; with no argument the Studio opens the newest entry that still exists. Tools themselves never move.
_Avoid_: bookmarks, workspace, global folder

### Operations

**Validate**:
Check that a Tool's code and Manifest agree — every Control wired, no undeclared tunables. A broken Tool must surface as an error, never kill the Studio.
_Avoid_: lint (Validate is semantic, not style)

**Brief**:
The plain-language description of what the user wants a Tool to do, given to the agent.
_Avoid_: prompt (reserved for lower-level agent messaging), request

## Naming rules for types

1. **Domain names come from this glossary first.** A new shared concept is added to Language, then code uses that word. No synonyms.
2. **Prefixes mark role, never source.** A layer's reshaping of a shared concept is Role + Concept: `ResolvedControl` (the Manifest Control with its options narrowed to what a renderer needs), `LoadedTool` (a Tool loaded into a host), `ValidationFinding` (one problem Validate reported). Which package a type lives in is what the import path says, never the name.
3. **No shuttle types.** A type that only ferries a key and its value between two files dies when a plain `Record`/tuple does the job. Nouns earn existence by carrying behavior or constraint — never `Entry`, `Item`, `Wrapper`, `Info`, `Data`.
