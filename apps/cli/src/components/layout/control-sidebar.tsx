import { RotateCcw } from "lucide-react";
import { ControlPanel } from "../control-panel/control-panel";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import type { LoadedTool, ControlValues } from "mosaic/tool-loading";
import { PANEL_W, ROW_H } from "./vars";

function PaneTitle({ children, trailing }: { children: React.ReactNode; trailing?: React.ReactNode }) {
  return (
    <div className={cn("flex shrink-0 items-center justify-between border-b pl-4 pr-2", ROW_H)}>
      <span className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground">{children}</span>
      {trailing}
    </div>
  );
}

export function ControlSidebar({ tool, values, onValueChange, onReset }: {
  tool: LoadedTool | undefined;
  values: ControlValues | undefined;
  onValueChange: (id: string, value: unknown) => void;
  onReset: (name: string) => void;
}) {
  return (
    <aside className={cn("flex shrink-0 flex-col border-l", PANEL_W)}>
      <PaneTitle trailing={
        tool !== undefined && (
          <Button variant="ghost" size="icon" className="size-7"
            onClick={() => onReset(tool.name)} title="Reset to defaults">
            <RotateCcw className="size-3.5" />
          </Button>
        )
      }>
        Controls
      </PaneTitle>
      {tool !== undefined && values !== undefined && (
        <ControlPanel
          controls={tool.controls}
          values={values}
          onChange={onValueChange}
          className="min-h-0 flex-1"
        />
      )}
    </aside>
  );
}
