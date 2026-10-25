import { useEffect, useRef } from "react";
import type { RenderArgs } from "blocks/tool";
import seedrandom from "seedrandom";
import { rafLoopSource, startRenderLoop, type RenderLoopError } from "../../helper/render-loop";
import type { LoadedTool, ControlValues } from "blocks/tool-loading";

/**
 * Canvas + frame loop executing the Tool's real `render` entry on the main
 * thread (Contract §2). A render throw stops this Tool's loop only
 * (docs/studio.md §4); the loop restarts when the Tool object is replaced.
 */
export function ToolCanvas({ tool, values, onError, className }: {
  tool: LoadedTool;
  values: ControlValues;
  onError: (error: RenderLoopError) => void;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const stateRef = useRef({ values, onError });
  stateRef.current = { values, onError };

  useEffect(() => {
    const canvas = canvasRef.current;
    const render = tool.render;
    if (!canvas || !render) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const start = performance.now();
    return startRenderLoop({
      tool: tool.name,
      loop: rafLoopSource,
      buildArgs: () => {
        // Layout box, never getBoundingClientRect: the zoom is a CSS
        // transform, and the RenderArgs a Tool sees must not include it.
        if (canvas.width !== canvas.offsetWidth || canvas.height !== canvas.offsetHeight) {
          canvas.width = Math.max(1, canvas.offsetWidth);
          canvas.height = Math.max(1, canvas.offsetHeight);
        }
        // The (first) Seed Control drives args.random (Contract §5) — found
        // by helper type, never by id.
        const seedId = Object.keys(tool.controls).find(
          (id) => tool.controls[id].type === "seed",
        );
        const seed = seedId === undefined ? undefined : stateRef.current.values[seedId];
        return {
          ctx,
          width: canvas.width,
          height: canvas.height,
          time: (performance.now() - start) / 1000,
          random: typeof seed === "number" ? seedrandom(String(seed)) : Math.random,
          values: stateRef.current.values,
        } satisfies RenderArgs;
      },
      render,
      onError: (error) => stateRef.current.onError(error),
    });
  }, [tool]);

  return <canvas ref={canvasRef} className={className} />;
}
