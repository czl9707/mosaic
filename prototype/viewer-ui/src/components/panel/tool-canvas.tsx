import { useEffect, useRef } from "react";
import { drawTool } from "@/lib/render";
import type { MockTool, Values } from "@/lib/mock";

// Canvas + rAF loop standing in for the Viewer's real render pipeline:
// frame = { ctx, width, height, time, random, values }.
export function ToolCanvas({ tool, values, className }: {
  tool: MockTool;
  values: Values;
  className?: string;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const valuesRef = useRef(values);
  valuesRef.current = values;

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let raf = 0;
    const start = performance.now();
    const tick = () => {
      const rect = canvas.getBoundingClientRect();
      if (canvas.width !== Math.round(rect.width) || canvas.height !== Math.round(rect.height)) {
        canvas.width = Math.max(1, Math.round(rect.width));
        canvas.height = Math.max(1, Math.round(rect.height));
      }
      drawTool(ctx, canvas.width, canvas.height, (performance.now() - start) / 1000, tool.id, valuesRef.current);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [tool.id]);

  return <canvas ref={canvasRef} className={className} />;
}
