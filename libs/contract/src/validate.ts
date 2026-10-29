/**
 * Checks that a Tool obeys the Contract (docs/contract.md §6). Pure over the
 * Tool's source text, its evaluated module, and its Manifest data: how those
 * were obtained — filesystem, network, editor buffer — stays with the caller
 * (the ToolSource adapters, docs/studio.md §2).
 */

import { parseManifest, type ManifestIssue } from "./manifest-schema.js";
import { controlValueSchema } from "./values-schema.js";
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

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

/**
 * R5: deliberately crude text search over tool.ts — the id must appear in the
 * source beyond a single mention, so a Control referenced once (a bare
 * `values.<id>` read) is treated as unwired.
 */
function idReferenced(id: string, source: string): boolean {
  const hits = source.match(new RegExp(`\\b${escapeRegExp(id)}\\b`, "g")) ?? [];
  return hits.length >= 2;
}

function r2Issues(issues: ManifestIssue[]): ValidationFinding[] {
  return issues.map((issue) => ({
    rule: "R2" as const,
    message: issue.path ? `manifest.json: ${issue.path}: ${issue.message}` : `manifest.json: ${issue.message}`,
  }));
}

/** R2 over the Manifest as data alone — judgeable with or without a loadable
 * module (docs/contract.md §6): a broken tool.ts must not hide a broken
 * manifest.json. The stale-controls-export check needs the module and stays
 * in validateTool. */
export function manifestFindings(manifestData: unknown): ValidationFinding[] {
  const parsed = parseManifest(manifestData);
  return parsed.ok ? [] : r2Issues(parsed.issues);
}

/** R1 — a module that cannot load — is the loader's finding, never this
 * function's: the module argument is already evaluated. */
export function validateTool(
  source: string,
  mod: ToolModule,
  manifestData: unknown,
): ValidationFinding[] {
  const findings: ValidationFinding[] = [];

  const parsed = parseManifest(manifestData);
  if (!parsed.ok) {
    findings.push(...r2Issues(parsed.issues));
  }
  if (mod.controls !== undefined) {
    findings.push({
      rule: "R2",
      message: "the Manifest moved to manifest.json; delete the controls export",
    });
  }

  if (typeof mod.default !== "function") {
    findings.push({
      rule: "R3",
      message: "the default export (render) must be a function",
    });
  }

  // With no usable Manifest there are no Control ids, so the id-derived rules
  // (R4, R5, R7) have nothing to check; R3 and R6 above and below still run.
  if (parsed.ok) {
    for (const descriptor of parsed.manifest.controls) {
      // The seed schema transforms its parsed value to the random stream;
      // safeParse keeps that side effect local to the discarded result.
      const check = controlValueSchema(descriptor).safeParse(descriptor.default);
      if (!check.success) {
        const detail = check.error.issues.map((i) => i.message).join("; ");
        findings.push({
          rule: "R4",
          control: descriptor.id,
          message: `default ${JSON.stringify(descriptor.default)} is invalid for its ${descriptor.type} Control: ${detail}`,
        });
      }
      // The action schema accepts any non-negative count (that is what the
      // count becomes after presses); only R4 can demand a fresh Control
      // start at exactly 0 (docs/contract.md §4, §6).
      if (descriptor.type === "action" && descriptor.default !== 0) {
        findings.push({
          rule: "R4",
          control: descriptor.id,
          message: `default ${JSON.stringify(descriptor.default)} is invalid for action: a press count starts at 0`,
        });
      }

      if (!IDENTIFIER.test(descriptor.id)) {
        findings.push({ rule: "R7", control: descriptor.id, message: `Control id "${descriptor.id}" is not a valid JavaScript identifier` });
      } else if (RESERVED_WORDS.has(descriptor.id)) {
        findings.push({ rule: "R7", control: descriptor.id, message: `Control id "${descriptor.id}" is a reserved word` });
      }
      if (!idReferenced(descriptor.id, source)) {
        findings.push({
          rule: "R5",
          control: descriptor.id,
          message: `Control "${descriptor.id}" is declared but never referenced in the Tool's render code`,
        });
      }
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
