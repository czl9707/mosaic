/**
 * Checks that a Tool obeys the Contract (docs/contract.md §6). Pure over the
 * Tool's source text and its evaluated module: how those were obtained —
 * filesystem, network, editor buffer — stays with the caller (the ToolSource
 * adapters, docs/studio.md §2).
 */

import { z } from "zod";
import { readControlMeta } from "./tool-registry.js";
import type { ToolModule } from "./tool.js";

export type RuleId = "R1" | "R2" | "R3" | "R4" | "R5" | "R6" | "R7";

/** One problem Validate reported (docs/contract.md §6). */
export interface ValidationFinding {
  rule: RuleId;
  control?: string;
  message: string;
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

// `instanceof z.ZodObject` would miss a Manifest built with the Tool
// project's own zod copy (docs/studio.md §3 unpackaged aliasing); helper
// metadata rides Symbol.for, so a shape is all R2 needs.
function isZodObject(v: unknown): v is { shape: Record<string, unknown> } {
  return typeof v === "object" && v !== null && "shape" in v;
}

function shapeOf(controls: unknown): Record<string, unknown> {
  return isZodObject(controls) ? controls.shape : {};
}

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * R5: deliberately crude text search — the id must appear in the Tool source
 * beyond its own declaration line. A declared-but-unused id occurs exactly
 * once; any real reference (values.<id>, destructuring) makes two.
 * Notably `seed` may legitimately be consumed by the system alone
 * (`seed: seed(...)` = two occurrences) and still seed its values-slot stream.
 */
function idReferenced(id: string, source: string): boolean {
  const hits = source.match(new RegExp(`\\b${escapeRegExp(id)}\\b`, "g")) ?? [];
  return hits.length >= 2;
}

/** R1 — a module that cannot load — is the loader's finding, never this
 * function's: the module argument is already evaluated. */
export function validateTool(
  source: string,
  mod: ToolModule,
): ValidationFinding[] {
  const findings: ValidationFinding[] = [];

  const controls = mod.controls;
  if (controls === undefined) {
    findings.push({ rule: "R2", message: "no `controls` export — the Manifest is missing" });
  } else if (!isZodObject(controls)) {
    findings.push({
      rule: "R2",
      message: "`controls` must be a zod object schema built from Mosaic control helpers",
    });
  } else {
    const shape = shapeOf(controls) as Record<string, z.ZodType>;
    for (const id of Object.keys(shape)) {
      const prop = shape[id];
      if (prop === undefined) continue;
      const meta = readControlMeta(prop);
      if (meta === undefined) {
        findings.push({
          rule: "R2",
          control: id,
          message: `Control "${id}" is not declared with a Mosaic control helper (bare zod schema or non-schema)`,
        });
        continue;
      }
      if (typeof meta.section !== "string" || meta.section.length === 0) {
        findings.push({
          rule: "R2",
          control: id,
          message: `Control "${id}" must declare a non-empty section`,
        });
        continue;
      }
      // R4: the default must be valid against its own schema. The schema
      // carries `.default(...)`, which zod trusts, so parse the stored
      // default explicitly to make it earn the trust.
      const check = prop.safeParse(meta.default);
      if (!check.success) {
        const detail = check.error.issues.map((i) => i.message).join("; ");
        findings.push({
          rule: "R4",
          control: id,
          message: `default ${JSON.stringify(meta.default)} is invalid for its own schema: ${detail}`,
        });
      }
      // The action schema accepts any non-negative count (that is what the
      // count becomes after presses); only R4 can demand a fresh Control
      // start at exactly 0 (docs/contract.md §4, §6).
      if (meta.type === "action" && meta.default !== 0) {
        findings.push({
          rule: "R4",
          control: id,
          message: `default ${JSON.stringify(meta.default)} is invalid for action: a press count starts at 0`,
        });
      }
    }
  }

  if (typeof mod.default !== "function") {
    findings.push({
      rule: "R3",
      message: "the default export (render) must be a function",
    });
  }

  for (const id of Object.keys(shapeOf(mod.controls))) {
    if (!IDENTIFIER.test(id)) {
      findings.push({ rule: "R7", control: id, message: `Control id "${id}" is not a valid JavaScript identifier` });
    } else if (RESERVED_WORDS.has(id)) {
      findings.push({ rule: "R7", control: id, message: `Control id "${id}" is a reserved word` });
    }
    if (!idReferenced(id, source)) {
      findings.push({
        rule: "R5",
        control: id,
        message: `Control "${id}" is declared but never referenced in the Tool's render code`,
      });
    }
  }

  for (const banned of BANNED_SOURCES) {
    if (source.includes(banned)) {
      findings.push({
        rule: "R6",
        message: `source uses ${banned} — all variability must flow through args.time and args.values`,
      });
    }
  }

  return findings.sort((a, b) => RULE_ORDER[a.rule] - RULE_ORDER[b.rule]);
}
