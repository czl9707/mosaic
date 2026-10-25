import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";
import { CanvasPane } from "./components/layout/canvas-pane";
import { ControlSidebar } from "./components/layout/control-sidebar";
import { ToolSidebar } from "./components/layout/left-sidebar";
import { StudioHeader } from "./components/layout/header";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/theme-provider";
import type { RuleId } from "blocks/validate";
import type { ControlValues, LoadedTool } from "blocks/tool-loading";

export type { ControlValues, LoadedTool } from "blocks/tool-loading";

/** A LoadedTool as the Studio shows it: with the folder path for the sidebar. */
export type StudioTool = LoadedTool & { path: string };

// R4 (invalid default) still lets the Tool run — a warning. Every other
// rule breaks the Tool — an error (docs/studio.md §5).
const WARNING_RULES = new Set<RuleId>(["R4"]);
const WARNING_TOAST_MS = 5000;

function initialValues(controls: LoadedTool["controls"]): ControlValues {
  return Object.fromEntries(Object.entries(controls).map(([id, meta]) => [id, meta.default]));
}

export function Studio({ tools, toolsRoot }: { tools: StudioTool[]; toolsRoot: string }) {
  // Tools arrive after mount — discovery is async — so resolution falls
  // back to the first.
  const [toolName, setToolName] = useState<string | undefined>(() => {
    return new URLSearchParams(window.location.search).get("tool") ?? undefined;
  });
  const [valuesByName, setValuesByName] = useState<Record<string, ControlValues>>(() =>
    Object.fromEntries(tools.map((t) => [t.name, initialValues(t.controls)])),
  );
  // Render throws captured by the §4 boundary, keyed by Tool name.
  const [renderErrors, setRenderErrors] = useState<Record<string, string>>({});

  // Re-validating an edited Tool must not reset Control values.
  useEffect(() => {
    setValuesByName((prev) => {
      if (tools.every((t) => t.name in prev)) return prev;
      const next = { ...prev };
      for (const t of tools) {
        if (!(t.name in next)) next[t.name] = initialValues(t.controls);
      }
      return next;
    });
  }, [tools]);

  const onSelect = useCallback((name: string) => {
    setToolName(name);
    const url = new URL(window.location.href);
    url.searchParams.set("tool", name);
    window.history.replaceState(null, "", url);
  }, []);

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

  const tool = tools.find((t) => t.name === toolName) ?? tools[0];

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

  return (
    <ThemeProvider defaultTheme="system">
      <TooltipProvider delayDuration={200}>
        <div className="flex h-screen flex-col">
          <StudioHeader tool={tool} />
          <div className="flex min-h-0 flex-1">
            <ToolSidebar tools={tools} currentRoot={toolsRoot} selectedName={tool?.name} onSelect={onSelect} />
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
          </div>
        </div>
        <Toaster position="bottom-center" />
      </TooltipProvider>
    </ThemeProvider>
  );
}
