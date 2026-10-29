import { useEffect, useMemo, useState } from "react";
import { useBlocker } from "react-router";
import { Pencil, PencilOff, RotateCcw } from "lucide-react";
import { toast } from "sonner";
import { ControlPanel, type PanelEditOps } from "../control-panel/control-panel";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import {
  renameControl,
  reorderControl,
  setControlDefault,
  setControlHidden,
} from "mosaic/manifest-edit";
import type { ParsedManifest } from "mosaic/manifest-schema";
import { controlSections, type ControlValues } from "mosaic/tool-loading";
import type { StudioTool } from "../../studio";
import { saveManifest } from "../../helper/manifest-save.ts";
import { PANEL_W, ROW_H } from "./vars";

function PaneTitle({ children, trailing }: { children: React.ReactNode; trailing?: React.ReactNode }) {
  return (
    <div className={cn("flex shrink-0 items-center justify-between border-b pl-4 pr-2", ROW_H)}>
      <span className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground">{children}</span>
      {trailing}
    </div>
  );
}

// A half-typed rename lives only in the input (uncontrolled defaultValue),
// so leaving the page loses it. While dirty, block in-app navigation
// (react-router useBlocker, data router only) and tab close/reload
// (beforeunload), asking once each.
function EditBlocker({ when }: { when: boolean }) {
  const blocker = useBlocker(when);
  useEffect(() => {
    if (blocker.state !== "blocked") return;
    if (window.confirm("Uncommitted control edit — leave anyway?")) {
      blocker.proceed();
    } else {
      blocker.reset();
    }
  }, [blocker]);
  useEffect(() => {
    if (!when) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
    };
    window.addEventListener("beforeunload", onBeforeUnload);
    return () => window.removeEventListener("beforeunload", onBeforeUnload);
  }, [when]);
  return null;
}

export function ControlSidebar({ tool, values, onValueChange, onReset }: {
  tool: StudioTool | undefined;
  values: ControlValues | undefined;
  onValueChange: (id: string, value: unknown) => void;
  onReset: (name: string) => void;
}) {
  const [editMode, setEditMode] = useState(false);
  // A rename typed but not committed — navigation must not discard it.
  const [dirty, setDirty] = useState(false);
  // Session Manifest: a committed edit lands here first, then as one POST to
  // the write endpoint. A failed write toasts and the session state stays —
  // no rollback; the file on disk is the user's.
  const [manifest, setManifest] = useState<ParsedManifest>(() => tool?.manifest ?? { controls: [] });

  // A reloaded Tool (file change, our own write-back included) replaces the
  // session Manifest wholesale; edit mode survives a reload of the same Tool
  // and resets only when a different Tool is opened. The reset happens DURING
  // render, not in an effect: a post-paint reset once let the panel draw one
  // frame of the previous Tool's descriptors against the new Tool's values —
  // a NaN slider, which cssstyle refuses to parse and the router surfaces as
  // an application error.
  const [lastTool, setLastTool] = useState<StudioTool | undefined>(tool);
  const [lastName, setLastName] = useState<string | undefined>(tool?.name);
  if (tool !== lastTool) {
    setLastTool(tool);
    setManifest(tool?.manifest ?? { controls: [] });
    setDirty(false);
    if (lastName !== tool?.name) {
      setLastName(tool?.name);
      setEditMode(false);
    }
  }

  const commit = (next: ParsedManifest) => {
    if (!tool) return;
    setManifest(next);
    saveManifest(tool.name, next).catch((err) => {
      toast.error(err instanceof Error ? err.message : String(err));
    });
  };

  // Grouping is the sidebar's: the panel receives resolved sections only.
  const sections = useMemo(() => controlSections(manifest.controls), [manifest]);

  const edit: PanelEditOps | undefined =
    editMode && tool !== undefined && values !== undefined
      ? {
          onRename: (id, label) => commit(renameControl(manifest, id, label)),
          onHide: (id, hidden) => commit(setControlHidden(manifest, id, hidden)),
          onMove: (id, toIndex) => commit(reorderControl(manifest, id, toIndex)),
          onSetDefault: (id) => commit(setControlDefault(manifest, id, values[id])),
          onDirty: setDirty,
        }
      : undefined;

  return (
    <aside className={cn("flex shrink-0 flex-col border-l", PANEL_W)}>
      <EditBlocker when={dirty} />
      <PaneTitle trailing={
        tool !== undefined && (
          <div className="flex items-center gap-0.5">
            <Button variant="ghost" size="icon" className="size-7"
              title="Edit controls" aria-pressed={editMode}
              onClick={() => setEditMode((m) => !m)}>
              {editMode ? <PencilOff className="size-3.5" /> : <Pencil className="size-3.5" />}
            </Button>
            <Button variant="ghost" size="icon" className="size-7"
              onClick={() => onReset(tool.name)} title="Reset to defaults">
              <RotateCcw className="size-3.5" />
            </Button>
          </div>
        )
      }>
        Controls
      </PaneTitle>
      {tool !== undefined && values !== undefined && (
        <ControlPanel
          sections={sections}
          values={values}
          onChange={onValueChange}
          edit={edit}
          className="min-h-0 flex-1"
        />
      )}
    </aside>
  );
}
