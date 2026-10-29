import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { CanvasPane } from "./components/layout/canvas-pane";
import { ControlSidebar } from "./components/layout/control-sidebar";
import type { RuleId } from "mosaic/validate";
import type { ParsedManifest } from "mosaic/manifest-schema";
import { valuesSchemaOf } from "mosaic/values-schema";
import type { ControlValues, LoadedTool } from "mosaic/tool-loading";

export type { ControlValues, LoadedTool } from "mosaic/tool-loading";

/** A LoadedTool as the Studio shows it: with the folder path for the sidebar
 * and the parsed Manifest the panel edits rewrite. */
export type StudioTool = LoadedTool & { path: string; manifest: ParsedManifest };

// R4 (invalid default) still lets the Tool run — a warning. Every other
// rule breaks the Tool — an error (docs/studio.md §5).
const WARNING_RULES = new Set<RuleId>(["R4"]);
const WARNING_TOAST_MS = 5000;

function initialValues(controls: LoadedTool["controls"]): ControlValues {
  return Object.fromEntries(controls.map((descriptor) => [descriptor.id, descriptor.default]));
}

export function Studio({ tools, tool }: { tools: StudioTool[]; tool: StudioTool | undefined }) {
  const [valuesByName, setValuesByName] = useState<Record<string, ControlValues>>(() =>
    Object.fromEntries(tools.map((t) => [t.name, initialValues(t.controls)])),
  );
  // Render throws captured by the §4 boundary, keyed by Tool name.
  const [renderErrors, setRenderErrors] = useState<Record<string, string>>({});

  // Re-validating an edited Tool must not reset Control values. Each newly
  // loaded value set parses through the value schema (docs/contract.md §4) —
  // the Studio's runtime drift net over Manifest↔code drift. A failing slot
  // warns (R4 semantics: the Tool still runs on the raw default) instead of
  // silently feeding the render a wrong-typed value.
  useEffect(() => {
    for (const t of tools) {
      const check = valuesSchemaOf(t.manifest).safeParse(initialValues(t.controls));
      if (check.success) {
        toast.dismiss(`values:${t.name}`);
        continue;
      }
      toast.warning(`Control values do not fit the Manifest: ${t.displayName}`, {
        id: `values:${t.name}`,
        duration: WARNING_TOAST_MS,
        description: check.error.issues
          .map((issue) => `${issue.path}: ${issue.message}`)
          .join("\n"),
      });
    }
    setValuesByName((prev) => {
      if (tools.every((t) => t.name in prev)) return prev;
      const next = { ...prev };
      for (const t of tools) {
        if (!(t.name in next)) next[t.name] = initialValues(t.controls);
      }
      return next;
    });
  }, [tools]);

  // Identical values bail out: the color picker's effect re-emits its value
  // after every parent render, so a fresh object here would loop forever.
  const onValueChange = useCallback((name: string, id: string, value: unknown) => {
    setValuesByName((prev) => {
      const current = prev[name];
      if (current !== undefined && current[id] === value) return prev;
      return { ...prev, [name]: { ...current, [id]: value } };
    });
  }, []);

  const onResetControls = useCallback((name: string) => {
    const tool = tools.find((t) => t.name === name);
    if (!tool) return;
    setValuesByName((prev) => ({ ...prev, [name]: initialValues(tool.controls) }));
  }, [tools]);

  const onRenderError = useCallback((name: string, message: string) => {
    setRenderErrors((prev) => ({ ...prev, [name]: message }));
  }, []);

  // Tools arrive after mount — discovery is async — so resolution falls
  // back to the first.
  // Stable per selected Tool — the color picker effect keys on this identity.
  const onControlChange = useCallback(
    (id: string, value: unknown) => {
      if (tool) onValueChange(tool.name, id, value);
    },
    [tool, onValueChange],
  );

  // A replaced Tool object (tool.ts reloaded) is a fresh chance for render.
  useEffect(() => {
    if (tool === undefined) return;
    setRenderErrors((prev) => {
      if (!(tool.name in prev)) return prev;
      const next = { ...prev };
      delete next[tool.name];
      return next;
    });
  }, [tool]);

  // Validate findings surface as a toast on the selected Tool: warnings
  // short-lived, errors sticky until the next validation run (§5). One id
  // per Tool, so a fresh run replaces the old toast.
  useEffect(() => {
    if (tool === undefined) return;
    if (tool.findings.length === 0) {
      toast.dismiss(tool.name);
      return;
    }
    const hasError = tool.findings.some((f) => !WARNING_RULES.has(f.rule));
    (hasError ? toast.error : toast.warning)(
      `Validate: ${tool.findings.length} problem${tool.findings.length === 1 ? "" : "s"}`,
      {
        id: tool.name,
        duration: hasError ? Infinity : WARNING_TOAST_MS,
        description: tool.findings
          .map((f) => `${f.rule}${f.control ? ` · ${f.control}` : ""}: ${f.message}`)
          .join("\n"),
      },
    );
  }, [tool]);

  const values = tool ? valuesByName[tool.name] : undefined;

  // Header and Tools sidebar come from the shell above the router; the page
  // contributes the working panes only.
  return (
    <>
      <CanvasPane
        tool={tool}
        values={values}
        renderError={tool ? renderErrors[tool.name] : undefined}
        onRenderError={onRenderError}
      />
      <ControlSidebar
        tool={tool}
        values={values}
        onValueChange={onControlChange}
        onReset={onResetControls}
      />
    </>
  );
}
