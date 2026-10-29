import { useCallback, useEffect, useRef } from "react";
import type { RenderArgs } from "mosaic/tool";
import { seedStreamOf } from "mosaic/values-schema";
import { rafLoopSource, startRenderLoop, type RenderLoopError } from "../../helper/render-loop";
import type { LoadedTool, ControlValues } from "mosaic/tool-loading";

// docs/contract.md §2: pause/resume is Studio chrome for motion Tools, and
// pausing stops `time` — the clock is the Studio's, never a Control. The
// toggle button lives on the canvas controls row (CanvasPane); this component
// owns the clock the flag drives.
export function ToolCanvas({ tool, values, paused, onError, className }: {
  tool: LoadedTool;
  values: ControlValues;
  paused: boolean;
  onError: (error: RenderLoopError) => void;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({ values, onError });
  stateRef.current = { values, onError };
  // Refs so the loop's buildArgs reads the clock and pause flag without the
  // effect re-binding on every toggle.
  const clockRef = useRef({ start: 0, pausedAt: 0 });
  const pausedRef = useRef(false);

  useEffect(() => {
    if (pausedRef.current === paused) return;
    const now = performance.now();
    const clock = clockRef.current;
    if (paused) clock.pausedAt = now;
    else clock.start += now - clock.pausedAt;
    pausedRef.current = paused;
  }, [paused]);

  useEffect(() => {
    const now = performance.now();
    // pausedRef carries the incoming flag rather than being forced false: the
    // parent clears it in its own effect, which runs after this one — forcing
    // false here sent the later unpause branch `now - pausedAt` with a
    // just-reset pausedAt of 0, jumping time far into the past.
    clockRef.current = { start: now, pausedAt: pausedRef.current ? now : 0 };
  }, [tool]);

  const buildArgs = useCallback(
    (canvas: HTMLCanvasElement): RenderArgs => {
      // Layout box, never getBoundingClientRect: the zoom is a CSS
      // transform, and the RenderArgs a Tool sees must not include it.
      if (canvas.width !== canvas.offsetWidth || canvas.height !== canvas.offsetHeight) {
        canvas.width = Math.max(1, canvas.offsetWidth);
        canvas.height = Math.max(1, canvas.offsetHeight);
      }
      const ctx = canvas.getContext("2d");
      if (!ctx) throw new Error("canvas 2D context unavailable");
      // render draws one whole frame, so the previous frame's pixels (and any
      // transform it left set) must not bleed into it — clear under identity.
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.clearRect(0, 0, canvas.width, canvas.height);
      ctx.restore();
      // Each seed Control's slot becomes its own random stream, seeded by the
      // stored number (Contract §5) — found by descriptor type, never by id.
      // The stored values stay plain; this per-frame view is what the Tool sees.
      const values = { ...stateRef.current.values };
      for (const descriptor of tool.manifest.controls) {
        const stored = values[descriptor.id];
        if (descriptor.type === "seed" && typeof stored === "number") {
          values[descriptor.id] = seedStreamOf(stored);
        }
      }
      const clock = clockRef.current;
      return {
        ctx,
        width: canvas.width,
        height: canvas.height,
        time: ((pausedRef.current ? clock.pausedAt : performance.now()) - clock.start) / 1000,
        values,
      } satisfies RenderArgs;
    },
    [tool],
  );

  // A static Tool is drawn per Control value set — no loop, no clock (§2).
  useEffect(() => {
    if (tool.kind !== "static") return;
    const canvas = canvasRef.current;
    const render = tool.render;
    if (!canvas || !render) return;
    try {
      render(buildArgs(canvas));
    } catch (err) {
      stateRef.current.onError({
        tool: tool.name,
        message: err instanceof Error ? err.message : String(err),
      });
    }
  }, [tool, values, buildArgs]);

  useEffect(() => {
    if (tool.kind !== "motion") return;
    const canvas = canvasRef.current;
    const render = tool.render;
    if (!canvas || !render) return;
    return startRenderLoop({
      tool: tool.name,
      loop: rafLoopSource,
      buildArgs: () => buildArgs(canvas),
      render,
      onError: (error) => stateRef.current.onError(error),
    });
  }, [tool, buildArgs]);

  return (
    <div className="relative size-full">
      <canvas ref={canvasRef} className={className} />
    </div>
  );
}
