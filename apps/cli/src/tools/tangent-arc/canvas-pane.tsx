import { useCallback, useEffect, useRef, useState, type ReactNode } from "react";
import { Maximize, Minimize, ZoomIn, ZoomOut } from "lucide-react";
import { Button } from "@/components/ui/button";

const MIN_ZOOM = 0.25;
const MAX_ZOOM = 4;
const ZOOM_STEP = 1.25;

const clampZoom = (z: number) => Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, z));

/** Blank margin between the circle-grid extents and the canvas border. */
export const CANVAS_MARGIN = 40;

/**
 * The canvas box wraps the drawing content at its natural size (scaled down
 * to fit the pane when needed, centered otherwise); zoom scales it visually
 * only — the drawing surface inside stays at layout resolution.
 */
export function CanvasPane({
  contentSize,
  children,
}: {
  contentSize: { w: number; h: number };
  children: ReactNode;
}) {
  const paneRef = useRef<HTMLElement>(null);
  const areaRef = useRef<HTMLDivElement>(null);
  const [zoom, setZoom] = useState(1);
  const [fit, setFit] = useState({ w: 0, h: 0 });
  const [fullscreen, setFullscreen] = useState(false);

  useEffect(() => {
    const el = areaRef.current;
    if (!el) return;
    const compute = () => {
      const scale = Math.min(
        1,
        contentSize.w > 0 ? el.clientWidth / contentSize.w : 1,
        contentSize.h > 0 ? el.clientHeight / contentSize.h : 1,
      );
      setFit({
        w: Math.max(0, Math.floor(contentSize.w * scale)),
        h: Math.max(0, Math.floor(contentSize.h * scale)),
      });
    };
    const ro = new ResizeObserver(compute);
    ro.observe(el);
    compute();
    return () => ro.disconnect();
  }, [contentSize]);

  useEffect(() => {
    const sync = () => setFullscreen(document.fullscreenElement === paneRef.current);
    document.addEventListener("fullscreenchange", sync);
    return () => document.removeEventListener("fullscreenchange", sync);
  }, []);

  // Wheel over the canvas zooms (non-passive so the page never scrolls).
  useEffect(() => {
    const el = areaRef.current;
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
    <main
      ref={paneRef}
      data-app-zone
      className="relative flex h-full min-w-0 flex-1 flex-col bg-background"
    >
      <div className="pointer-events-auto absolute right-3 top-3 z-10 flex items-center gap-0.5">
        <Button variant="ghost" size="icon" className="size-7" onClick={zoomOut} title="Zoom out">
          <ZoomOut className="size-3.5" />
        </Button>
        <Button
          variant="ghost"
          size="sm"
          className="h-7 w-12 px-1 font-mono text-xs"
          onClick={zoomFit}
          title="Fit (reset zoom)"
        >
          {Math.round(zoom * 100)}%
        </Button>
        <Button variant="ghost" size="icon" className="size-7" onClick={zoomIn} title="Zoom in">
          <ZoomIn className="size-3.5" />
        </Button>
        <Button variant="ghost" size="icon" className="size-7" onClick={toggleFullscreen} title="Fullscreen">
          {fullscreen ? <Minimize className="size-3.5" /> : <Maximize className="size-3.5" />}
        </Button>
      </div>

      <div className="flex min-h-0 flex-1 flex-col p-[var(--canvas-pad)]">
        <div ref={areaRef} className="grid min-h-0 flex-1 place-items-center overflow-hidden">
          <div
            className="border shadow-sm transition-transform duration-100"
            style={{ transform: `scale(${zoom})` }}
          >
            <div className="overflow-hidden" style={{ width: fit.w, height: fit.h }}>
              {children}
            </div>
          </div>
        </div>
      </div>
    </main>
  );
}
