import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, CircleX, CircleCheck, Maximize, Minimize, Moon, RotateCcw, Sun, ZoomIn, ZoomOut } from "lucide-react";
import { Breadcrumb, BreadcrumbItem, BreadcrumbList, BreadcrumbPage } from "@/components/ui/breadcrumb";
import { Accordion } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { ScrollArea } from "@/components/ui/scroll-area";
import { ControlPanel } from "@/components/panel/control-panel";
import { ErrorPanel } from "@/components/panel/error-panel";
import { ToolCanvas } from "@/components/panel/tool-canvas";
import { cn } from "@/lib/utils";
import type { MockTool, Values } from "@/lib/mock";

export const ASPECTS = [
  { label: "16:9", w: 16, h: 9 },
  { label: "4:3", w: 4, h: 3 },
  { label: "1:1", w: 1, h: 1 },
  { label: "9:16", w: 9, h: 16 },
] as const;

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 4;
const ZOOM_STEP = 1.25;

const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

function PaneTitle({ children, trailing }: { children: React.ReactNode; trailing?: React.ReactNode }) {
  return (
    <div className="flex h-10 shrink-0 items-center justify-between border-b pl-4 pr-2">
      <span className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground">{children}</span>
      {trailing}
    </div>
  );
}

// Letterboxes a fixed-aspect canvas inside the available pane space. `zoom` is
// a display transform only: it scales the fitted box visually, never the
// render output or the frame size the Tool sees.
export function SizedCanvas({ w, h, zoom, children }: { w: number; h: number; zoom: number; children: React.ReactNode }) {
  return (
    <div className="min-h-0 flex-1 overflow-hidden p-6">
      <div
        ref={(el) => {
          if (!el) return;
          const fit = () => {
            const box = el.firstElementChild as HTMLElement | null;
            if (!box) return;
            const scale = Math.min(el.clientWidth / w, el.clientHeight / h);
            box.style.width = `${Math.floor(w * scale)}px`;
            box.style.height = `${Math.floor(h * scale)}px`;
          };
          const ro = new ResizeObserver(fit);
          ro.observe(el);
          fit();
        }}
        className="grid size-full place-items-center"
      >
        <div
          className="overflow-hidden border shadow-sm transition-transform duration-100"
          style={{ aspectRatio: `${w}/${h}`, transform: `scale(${zoom})` }}
        >
          {children}
        </div>
      </div>
    </div>
  );
}

export function VariantPanes({ tools, tool, values, onSelect, onValueChange, onResetControls, dark, onToggleTheme }: {
  tools: MockTool[];
  tool: MockTool;
  values: Values;
  onSelect: (id: string) => void;
  onValueChange: (id: string, value: unknown) => void;
  onResetControls: () => void;
  dark: boolean;
  onToggleTheme: () => void;
}) {
  const [aspect, setAspect] = useState<(typeof ASPECTS)[number]>(ASPECTS[0]);
  const [zoom, setZoom] = useState(1);
  const [toolsOpen, setToolsOpen] = useState(true);
  const [fullscreen, setFullscreen] = useState(false);
  const paneRef = useRef<HTMLElement>(null);
  const canvasAreaRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === paneRef.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  // Wheel over the canvas zooms (non-passive so the page never scrolls).
  useEffect(() => {
    const el = canvasAreaRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      setZoom((z) => clampZoom(e.deltaY < 0 ? z * ZOOM_STEP : z / ZOOM_STEP));
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, []);

  const zoomIn = useCallback(() => setZoom((z) => clampZoom(z * ZOOM_STEP)), []);
  const zoomOut = useCallback(() => setZoom((z) => clampZoom(z / ZOOM_STEP)), []);
  const zoomFit = useCallback(() => setZoom(1), []);
  const toggleFullscreen = useCallback(() => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void paneRef.current?.requestFullscreen();
  }, []);

  return (
    <div className="flex h-screen flex-col">
      <header className="flex h-14 shrink-0 border-b">
        <div className="flex w-64 shrink-0 items-center border-r px-4">
          <span className="text-sm font-semibold uppercase tracking-widest">Blocks</span>
        </div>
        <div className="flex min-w-0 flex-1 items-center px-4">
          <Breadcrumb>
            <BreadcrumbList className="font-mono text-xs">
              <BreadcrumbItem>
                <BreadcrumbPage>{tool.name}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
          <div className="ml-auto">
            <Button variant="ghost" size="icon" className="size-8" onClick={onToggleTheme}>
              {dark ? <Sun className="size-4" /> : <Moon className="size-4" />}
            </Button>
          </div>
        </div>
      </header>

      <div className="flex min-h-0 flex-1">
        <aside className="flex w-64 shrink-0 flex-col border-r">
          <Accordion title="Tools" open={toolsOpen} onOpenChange={setToolsOpen}>
            <ScrollArea className="max-h-[calc(100vh-7.5rem)]">
              <ul className="flex flex-col">
                {tools.map((t) => (
                  <li key={t.id}>
                    <button
                      type="button"
                      onClick={() => onSelect(t.id)}
                      className={cn(
                        "flex w-full items-center gap-2 px-4 py-2 text-left font-mono text-xs hover:bg-accent",
                        t.id === tool.id && "bg-accent",
                      )}
                    >
                      {t.valid
                        ? <CircleCheck className="size-3.5 shrink-0 text-emerald-500" />
                        : <CircleX className="size-3.5 shrink-0 text-destructive" />}
                      <span className="truncate">{t.name}</span>
                    </button>
                  </li>
                ))}
              </ul>
            </ScrollArea>
          </Accordion>
        </aside>

        <main ref={paneRef} className="relative flex min-w-0 flex-1 flex-col bg-background">
          {tool.valid && (
            <>
              <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-16 bg-gradient-to-b from-background/80 via-background/40 to-transparent backdrop-blur-[2px]" />
              <div className="pointer-events-auto absolute right-3 top-3 z-10 flex items-center gap-0.5">
                <DropdownMenu>
                  <DropdownMenuTrigger asChild>
                    <Button variant="ghost" size="sm" className="h-7 gap-1.5 px-2 font-mono text-xs">
                      {aspect.label}
                      <ChevronDown className="size-3" />
                    </Button>
                  </DropdownMenuTrigger>
                  <DropdownMenuContent align="end">
                    {ASPECTS.map((a) => (
                      <DropdownMenuItem key={a.label} className="font-mono text-xs"
                        onClick={() => setAspect(a)}>
                        {a.label}
                      </DropdownMenuItem>
                    ))}
                  </DropdownMenuContent>
                </DropdownMenu>
                <Button variant="ghost" size="icon" className="size-7" onClick={zoomOut} title="Zoom out">
                  <ZoomOut className="size-3.5" />
                </Button>
                <Button variant="ghost" size="sm" className="h-7 w-12 px-1 font-mono text-xs" onClick={zoomFit}
                  title="Fit (reset zoom)">
                  {Math.round(zoom * 100)}%
                </Button>
                <Button variant="ghost" size="icon" className="size-7" onClick={zoomIn} title="Zoom in">
                  <ZoomIn className="size-3.5" />
                </Button>
                <Button variant="ghost" size="icon" className="size-7" onClick={toggleFullscreen} title="Fullscreen">
                  {fullscreen ? <Minimize className="size-3.5" /> : <Maximize className="size-3.5" />}
                </Button>
              </div>
            </>
          )}
          <div ref={canvasAreaRef} className="flex min-h-0 flex-1 flex-col">
            {tool.valid ? (
              <SizedCanvas w={aspect.w} h={aspect.h} zoom={zoom}>
                <ToolCanvas tool={tool} values={values} className="size-full" />
              </SizedCanvas>
            ) : (
              <ErrorPanel tool={tool} className="min-h-0 flex-1 overflow-y-auto" />
            )}
          </div>
        </main>

        <aside className="flex w-80 shrink-0 flex-col border-l">
          <PaneTitle trailing={
            <Button variant="ghost" size="icon" className="size-7" onClick={onResetControls} title="Reset to defaults">
              <RotateCcw className="size-3.5" />
            </Button>
          }>
            Controls
          </PaneTitle>
          {tool.valid ? (
            <ControlPanel tool={tool} values={values} onChange={onValueChange} className="min-h-0 flex-1" />
          ) : (
            <div className="flex flex-1 items-center justify-center p-4">
              <p className="text-center text-xs text-muted-foreground">No panel for a broken Tool.</p>
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}
