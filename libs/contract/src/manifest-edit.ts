/**
 * Panel edit operations over a parsed Manifest: pure and immutable — each
 * operation returns a new manifest and never mutates its input. Array order
 * is panel order (docs/contract.md §4); renaming a Control's id is out of
 * scope by design: the id is the values slot Tools read (R5, R7), so a
 * rename is an edit to tool.ts too, never a panel-only operation.
 */

import type { ParsedManifest } from "./manifest-schema.js";
import { controlValueSchema } from "./values-schema.js";

export function renameControl(manifest: ParsedManifest, id: string, label: string): ParsedManifest {
  // The meta-schema requires a non-empty label; the op holds the constraint,
  // not the panel's blur handler. Stored trimmed, like the panel sends it.
  const name = label.trim();
  if (name.length === 0) throw new Error("renameControl: label must be non-empty");
  const known = manifest.controls.some((control) => control.id === id);
  if (!known) throw new Error(`renameControl: no Control "${id}" in the Manifest`);
  return {
    ...manifest,
    controls: manifest.controls.map((control) =>
      control.id === id ? { ...control, label: name } : control,
    ),
  };
}

export function reorderControl(manifest: ParsedManifest, id: string, toIndex: number): ParsedManifest {
  const moved = manifest.controls.find((control) => control.id === id);
  if (!moved) throw new Error(`reorderControl: no Control "${id}" in the Manifest`);
  const fromIndex = manifest.controls.indexOf(moved);
  const controls = [...manifest.controls];
  controls.splice(fromIndex, 1);
  controls.splice(toIndex, 0, moved);
  return { ...manifest, controls };
}

export function setControlHidden(manifest: ParsedManifest, id: string, hidden: boolean): ParsedManifest {
  const known = manifest.controls.some((control) => control.id === id);
  if (!known) throw new Error(`setControlHidden: no Control "${id}" in the Manifest`);
  return {
    ...manifest,
    controls: manifest.controls.map((control) =>
      control.id === id ? { ...control, hidden } : control,
    ),
  };
}

export function setControlDefault(manifest: ParsedManifest, id: string, value: unknown): ParsedManifest {
  const descriptor = manifest.controls.find((control) => control.id === id);
  if (!descriptor) throw new Error(`setControlDefault: no Control "${id}" in the Manifest`);
  // The value the panel will pin and Presets will save must be a legal value
  // slot's content, so the same runtime schema validate R4 reads judges it
  // here too. Fail fast: a bad default is an edit operation that never lands.
  const check = controlValueSchema(descriptor).safeParse(value);
  if (!check.success) {
    const detail = check.error.issues.map((issue) => issue.message).join("; ");
    throw new Error(`setControlDefault: "${id}" rejects ${JSON.stringify(value)}: ${detail}`);
  }
  return {
    ...manifest,
    controls: manifest.controls.map((control) =>
      // `value` passed the descriptor's own value schema above, so it holds
      // the default type the descriptor's variant declares.
      control.id === id ? ({ ...control, default: value } as typeof control) : control,
    ),
  };
}
