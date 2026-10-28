import { useCallback, useEffect, useRef, useState } from "react";
import { ChevronDown, Maximize, Minimize, Pause, Play, ZoomIn, ZoomOut } from "lucide-react";
import { ToolCanvas } from "../control-panel/tool-canvas";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import type { LoadedTool, ControlValues } from "mosaic/tool-loading";

const ASPECTS = [
  { label: "16:9", w: 16, h: 9 },
  { label: "4:3", w: 4, h: 3 },
  { label: "1:1", w: 1, h: 1 },
  { label: "9:16", w: 9, h: 16 },
] as const;

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 4;
const ZOOM_STEP = 1.25;

const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

// `zoom` scales the fitted box visually only — never the RenderArgs the Tool sees.
function SizedCanvas({ w, h, zoom, children }: { w: number; h: number; zoom: number; children: React.ReactNode }) {
  return (
    <div className="min-h-0 flex-1 overflow-hidden p-[var(--canvas-pad)]">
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

function CanvasOverlay({ title, messages }: { title: string; messages: string[] }) {
  return (
    <div className="absolute inset-0 z-10 flex items-center justify-center bg-background/85 p-6">
      <div className="flex max-w-md flex-col gap-2">
        <p className="text-sm font-medium text-destructive">{title}</p>
        {messages.map((m, i) => (
          <p key={i} className="font-mono text-xs text-muted-foreground">{m}</p>
        ))}
      </div>
    </div>
  );
}

export function CanvasPane({ tool, values, renderError, onRenderError }: {
  tool: LoadedTool | undefined;
  values: ControlValues | undefined;
  renderError: string | undefined;
  onRenderError: (name: string, message: string) => void;
}) {
  const paneRef = useRef<HTMLElement>(null);
  const canvasAreaRef = useRef<HTMLDivElement>(null);
  const [aspect, setAspect] = useState<(typeof ASPECTS)[number]>(ASPECTS[0]);
  const [zoom, setZoom] = useState(1);
  const [fullscreen, setFullscreen] = useState(false);
  // Pause chrome for motion Tools (docs/contract.md §2); ToolCanvas owns the
  // clock this flag drives.
  const [paused, setPaused] = useState(false);

  useEffect(() => {
    setPaused(false);
  }, [tool]);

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
    <main ref={paneRef} className="relative flex min-w-0 flex-1 flex-col bg-background">
      {tool !== undefined && tool.render !== undefined && (
        <>
          <div className="pointer-events-none absolute inset-x-0 top-0 z-10 h-16 bg-gradient-to-b from-background/80 via-background/40 to-transparent backdrop-blur-[2px]" />
          {tool.kind === "motion" && (
            <div className="pointer-events-auto absolute left-3 top-3 z-10 flex items-center gap-0.5">
              <Button
                variant="ghost"
                size="icon"
                className="size-7"
                title={paused ? "Resume" : "Pause"}
                onClick={() => setPaused((p) => !p)}
              >
                {paused ? <Play className="size-3.5" /> : <Pause className="size-3.5" />}
              </Button>
            </div>
          )}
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
      <div ref={canvasAreaRef} className="relative flex min-h-0 flex-1 flex-col">
        {tool === undefined ? (
          <div className="flex flex-1 items-center justify-center">
            <p className="text-xs text-muted-foreground">No Tools in this root yet.</p>
          </div>
        ) : tool.render === undefined ? (
          <CanvasOverlay
            title="Tool failed to load"
            messages={tool.findings.map((f) => f.message)}
          />
        ) : (
          values !== undefined && (
            <>
              <SizedCanvas w={aspect.w} h={aspect.h} zoom={zoom}>
                <ToolCanvas
                  tool={tool}
                  values={values}
                  paused={paused}
                  onError={(error) => onRenderError(tool.name, error.message)}
                  className="size-full"
                />
              </SizedCanvas>
              {renderError !== undefined && (
                <CanvasOverlay title="Render stopped" messages={[renderError]} />
              )}
            </>
          )
        )}
      </div>
    </main>
  );
}
