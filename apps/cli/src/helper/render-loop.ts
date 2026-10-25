import type { RenderArgs } from "blocks/tool";

/**
 * Tests pump ticks by hand; production binds requestAnimationFrame
 * (docs/studio.md §4).
 */
export type LoopSource = {
  request(cb: () => void): number;
  cancel(handle: number): void;
};

export const rafLoopSource: LoopSource = {
  request: (cb) => requestAnimationFrame(cb),
  cancel: (handle) => cancelAnimationFrame(handle),
};

/** One render throw, captured with the Tool it stopped (Contract §7). */
export type RenderLoopError = { tool: string; message: string };

/**
 * Docs/studio.md §4: a throw stops the loop for that Tool and reports once
 * through `onError` — the Studio stays alive.
 */
export function startRenderLoop(opts: {
  tool: string;
  render: (args: RenderArgs) => void;
  buildArgs: () => RenderArgs;
  loop: LoopSource;
  onError: (error: RenderLoopError) => void;
}): () => void {
  const { tool, render, buildArgs, loop, onError } = opts;
  let stopped = false;
  let handle = 0;

  const tick = () => {
    if (stopped) return;
    try {
      render(buildArgs());
    } catch (err) {
      stopped = true;
      onError({ tool, message: err instanceof Error ? err.message : String(err) });
      return;
    }
    handle = loop.request(tick);
  };

  handle = loop.request(tick);
  return () => {
    stopped = true;
    loop.cancel(handle);
  };
}
