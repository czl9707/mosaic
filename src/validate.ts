/**
 * Validate: checks that a Tool obeys the Contract (docs/contract.md §6).
 * Imports the module, never calls render. Every rule runs — no early exit.
 * A broken Tool is data: the result is an array of findings, never a throw.
 *
 * Validate takes the Tool's source text plus a module loader, so how the
 * source was obtained (filesystem, network, editor buffer) stays with the
 * caller. The filesystem adapter lives in load-tool.ts.
 */

import { z } from "zod";
import { readControlMeta } from "./control.js";

export type RuleId = "R1" | "R2" | "R3" | "R4" | "R5" | "R6" | "R7";

export interface ValidateError {
  rule: RuleId;
  control?: string;
  message: string;
}

/** A Tool as Validate consumes it: its source text and a way to run it. */
export interface ToolSource {
  source: string;
  /**
   * Loads the module the source defines. May throw — a throw is a finding
   * (R1), never a crash. Must return the module's exports.
   */
  loadModule: () => Promise<Record<string, unknown>>;
}

const RULE_ORDER: Record<RuleId, number> = { R1: 1, R2: 2, R3: 3, R4: 4, R5: 5, R6: 6, R7: 7 };

const IDENTIFIER = /^[A-Za-z_$][A-Za-z0-9_$]*$/;

// Reserved words cannot be used as bare bindings, so a Control id that is one
// could never be read off `values`.
const RESERVED_WORDS = new Set([
  "break", "case", "catch", "class", "const", "continue", "debugger", "default",
  "delete", "do", "else", "enum", "export", "extends", "false", "finally", "for",
  "function", "if", "import", "in", "instanceof", "new", "null", "return",
  "super", "switch", "this", "throw", "true", "try", "typeof", "var", "void",
  "while", "with", "let", "static", "yield", "await",
]);

const BANNED_SOURCES = ["Math.random", "Date.now", "performance.now"];

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * R5: deliberately crude text search — the id must appear in the Tool source
 * beyond its own declaration line. A declared-but-unused id occurs exactly
 * once; any real reference (values.<id>, destructuring) makes two.
 * Notably `seed` may legitimately be consumed by the system alone
 * (`seed: seed(...)` = two occurrences) and still drive frame.random.
 */
function idReferenced(id: string, source: string): boolean {
  const hits = source.match(new RegExp(`\\b${escapeRegExp(id)}\\b`, "g")) ?? [];
  return hits.length >= 2;
}

export async function validateTool(tool: ToolSource): Promise<ValidateError[]> {
  const errors: ValidateError[] = [];
  const { source } = tool;

  let mod: Record<string, unknown> | null = null;
  try {
    mod = await tool.loadModule();
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    errors.push({ rule: "R1", message: `tool.ts failed to import: ${message}` });
  }

  if (mod !== null) {
    const controls = mod.controls;
    if (controls === undefined) {
      errors.push({ rule: "R2", message: "no `controls` export — the Manifest is missing" });
    } else if (!(controls instanceof z.ZodObject)) {
      errors.push({
        rule: "R2",
        message: "`controls` must be a zod object schema built from Blocks control helpers",
      });
    } else {
      const shape = controls.shape as Record<string, z.ZodType>;
      for (const id of Object.keys(shape)) {
        const prop = shape[id];
        if (prop === undefined) continue;
        const meta = readControlMeta(prop);
        if (meta === undefined) {
          errors.push({
            rule: "R2",
            control: id,
            message: `Control "${id}" is not declared with a Blocks control helper (bare zod schema or non-schema)`,
          });
          continue;
        }
        // R4: the default must be valid against its own schema. The schema
        // carries `.default(...)`, which zod trusts, so parse the stored
        // default explicitly to make it earn the trust.
        const check = prop.safeParse(meta.default);
        if (!check.success) {
          const detail = check.error.issues.map((i) => i.message).join("; ");
          errors.push({
            rule: "R4",
            control: id,
            message: `default ${JSON.stringify(meta.default)} is invalid for its own schema: ${detail}`,
          });
        }
      }
    }

    if (typeof mod.default !== "function") {
      errors.push({
        rule: "R3",
        message: "the default export (render) must be a function",
      });
    }
  }

  for (const id of Object.keys(
    mod !== null && mod.controls instanceof z.ZodObject
      ? (mod.controls.shape as Record<string, unknown>)
      : {},
  )) {
    if (!IDENTIFIER.test(id)) {
      errors.push({ rule: "R7", control: id, message: `Control id "${id}" is not a valid JavaScript identifier` });
    } else if (RESERVED_WORDS.has(id)) {
      errors.push({ rule: "R7", control: id, message: `Control id "${id}" is a reserved word` });
    }
    if (!idReferenced(id, source)) {
      errors.push({
        rule: "R5",
        control: id,
        message: `Control "${id}" is declared but never referenced in the Tool's render code`,
      });
    }
  }

  for (const banned of BANNED_SOURCES) {
    if (source.includes(banned)) {
      errors.push({
        rule: "R6",
        message: `source uses ${banned} — all variability must flow through frame.random, frame.time, and frame.values`,
      });
    }
  }

  return errors.sort((a, b) => RULE_ORDER[a.rule] - RULE_ORDER[b.rule]);
}
