# Blocks

An open, local-first studio where a coding agent builds small parametric visual tools (motion, generative, 2D) from plain-language briefs. Tools are plain project files — no platform lock-in.

## Language

### Artifacts

**Tool**:
A small parametric visual program stored as plain files in the project: code, a Manifest, and optional Presets. The unit users create, tune, and share.
_Avoid_: project (overloaded), app, brik

**Manifest**:
The control schema of a Tool: every tunable parameter declared as a typed Control. The contract that keeps a Tool portable and its UI generatable.
_Avoid_: config, spec, schema

**Control**:
A single named, typed, ranged parameter of a Tool (slider, color picker, toggle, upload, …). The only way a value in Tool code may vary.
_Avoid_: param, knob, setting (settings = Control values at runtime)

**Preset**:
A named set of Control values for one Tool.
_Avoid_: profile, save state

**Frame**:
Everything a Tool's render entry receives to draw one frame: where it draws, the canvas size, elapsed time, its random source, and its Control values. Size and time come from the system; they are not Controls.
_Avoid_: tick, state, context

**Fill**:
A Control that is none, a solid color, or an image — typically a Tool's background.
_Avoid_: background, background settings

**Seed**:
A Control holding a non-negative integer that drives the Tool's random source. Same Control values ⇒ same output, every run.
_Avoid_: rng, nonce

### System parts

**Contract**:
The rules Tool code must obey (structure, Manifest usage, no hidden tunables). What the Skill teaches and Validate checks.
_Avoid_: convention, guidelines

**Skill**:
The instructions that teach a coding agent the Contract, so a brief becomes a Tool plus Manifest.
_Avoid_: prompt, system prompt

**Viewer**:
The webapp that renders a Tool live and generates its Control panel from the Manifest. Editing happens in files; the Viewer only displays.
_Avoid_: editor, playground, studio UI

**Studio**:
The whole local setup: project files + agent + Viewer + CLI.
_Avoid_: app, platform

### Operations

**Validate**:
Check that a Tool's code and Manifest agree — every Control wired, no undeclared tunables. A broken Tool must surface as an error, never kill the Viewer.
_Avoid_: lint (Validate is semantic, not style)

**Brief**:
The plain-language description of what the user wants a Tool to do, given to the agent.
_Avoid_: prompt (reserved for lower-level agent messaging), request
