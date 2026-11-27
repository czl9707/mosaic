import { Eye, EyeOff, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ColorSwatch } from "./panel.tsx";
import { Slider } from "@/components/ui/slider";
import { cn } from "@/lib/utils";
import type { StyledPath } from "./engine/paths-store.ts";

export function PathsSection({
  paths,
  activePathId,
  awaitingNewPathCircle,
  onActivate,
  onToggleVisible,
  onDelete,
  onNewPath,
  onCancelNewPath,
  onStyleChange,
  onResetShape,
}: {
  paths: StyledPath[];
  activePathId: string | null;
  awaitingNewPathCircle: boolean;
  onActivate: (id: string) => void;
  onToggleVisible: (id: string) => void;
  onDelete: (id: string) => void;
  onNewPath: () => void;
  onCancelNewPath: () => void;
  onStyleChange: (id: string, style: Partial<StyledPath>) => void;
  onResetShape: () => void;
}) {
  const active = paths.find((p) => p.id === activePathId) ?? null;

  return (
    <div className="flex flex-col gap-2">
      <Button variant="outline" size="sm" className="h-7 text-[11px]" onClick={onNewPath}>
        + New Path
      </Button>

      {awaitingNewPathCircle && (
        <div className="flex items-center justify-between rounded-md border border-primary/40 bg-primary/10 px-2 py-1.5 text-[11px]">
          <span>Click any circle to start the loop</span>
          <button className="font-semibold underline" onClick={onCancelNewPath}>
            Cancel
          </button>
        </div>
      )}

      <div className="flex flex-col gap-1.5">
        {paths.length === 0 ? (
          <div className="rounded-md border border-dashed border-border p-3 text-center text-[11px] text-muted-foreground">
            Click any circle on the grid to create your first closed loop.
          </div>
        ) : (
          paths.map((p) => {
            const isActive = p.id === activePathId;
            const loopCount = Math.max(1, p.nodes.length - 1);
            return (
              <div
                key={p.id}
                data-path-card={p.id}
                className={cn(
                  "flex cursor-pointer items-center justify-between gap-2 rounded-lg border px-2.5 py-2 transition",
                  isActive
                    ? "border-primary/60 bg-primary/10"
                    : "border-border bg-secondary/50 hover:bg-background",
                )}
                onClick={() => onActivate(p.id)}
              >
                <div className="flex min-w-0 items-center gap-2">
                  <span
                    className="size-4 shrink-0 rounded-sm border-2"
                    style={{
                      backgroundColor: p.fillEnabled ? p.fill : "transparent",
                      borderColor: p.strokeEnabled ? p.stroke : "#d6d3c9",
                    }}
                  />
                  <div className="min-w-0 truncate">
                    <div className="truncate text-xs font-semibold">{p.name}</div>
                    <div className="text-[10px] text-muted-foreground">
                      {loopCount} {loopCount === 1 ? "circle" : "circles"}
                    </div>
                  </div>
                </div>
                <div className="flex shrink-0 items-center gap-0.5">
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-6"
                    title={p.visible ? "Hide Path" : "Show Path"}
                    onClick={(e) => {
                      e.stopPropagation();
                      onToggleVisible(p.id);
                    }}
                  >
                    {p.visible ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5 opacity-50" />}
                  </Button>
                  <Button
                    variant="ghost"
                    size="icon"
                    className="size-6 text-muted-foreground hover:text-destructive"
                    title="Delete Path"
                    onClick={(e) => {
                      e.stopPropagation();
                      onDelete(p.id);
                    }}
                  >
                    <Trash2 className="size-3.5" />
                  </Button>
                </div>
              </div>
            );
          })
        )}
      </div>

      {active && (
        <div className="flex flex-col gap-3 border-t border-border pt-3">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold">{active.name} Style</span>
            <button
              className="text-[11px] text-destructive hover:underline"
              onClick={onResetShape}
            >
              Reset Shape
            </button>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">Fill</span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                className={cn("h-7 px-2 text-[11px]", active.fillEnabled && "border-primary/60 bg-primary/10")}
                onClick={() => onStyleChange(active.id, { fillEnabled: !active.fillEnabled })}
              >
                {active.fillEnabled ? "Solid" : "None"}
              </Button>
              <ColorSwatch
                className="h-7"
                value={active.fill}
                onChange={(v) => onStyleChange(active.id, { fill: v, fillEnabled: true })}
              />
            </div>
          </div>

          <div className="flex items-center justify-between gap-2">
            <span className="text-xs text-muted-foreground">Stroke</span>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                className={cn("h-7 px-2 text-[11px]", active.strokeEnabled && "border-primary/60 bg-primary/10")}
                onClick={() => onStyleChange(active.id, { strokeEnabled: !active.strokeEnabled })}
              >
                {active.strokeEnabled ? "On" : "Off"}
              </Button>
              <ColorSwatch
                className="h-7"
                value={active.stroke}
                onChange={(v) => onStyleChange(active.id, { stroke: v, strokeEnabled: true })}
              />
            </div>
          </div>

          <div className="flex flex-col gap-1">
            <div className="flex items-center justify-between text-xs">
              <span className="text-muted-foreground">Stroke Width</span>
              <span className="font-mono text-xs">{active.strokeWidth}px</span>
            </div>
            <Slider
              min={0.5}
              max={16}
              step={0.5}
              value={[active.strokeWidth]}
              onValueChange={(v) => onStyleChange(active.id, { strokeWidth: v[0], strokeEnabled: true })}
            />
          </div>
        </div>
      )}
    </div>
  );
}
