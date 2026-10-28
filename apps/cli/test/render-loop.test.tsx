// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  startRenderLoop,
  type LoopSource,
  type RenderLoopError,
} from "../src/helper/render-loop";
import type { RenderArgs } from "mosaic/tool";

// The loop under test is the real one — this doubles the seam, not the code.
function manualLoop() {
  const pending = new Map<number, () => void>();
  let next = 1;
  const loop: LoopSource = {
    request(cb) {
      const handle = next++;
      pending.set(handle, cb);
      return handle;
    },
    cancel(handle) {
      pending.delete(handle);
    },
  };
  return {
    loop,
    pump() {
      const cbs = [...pending.values()];
      pending.clear();
      for (const cb of cbs) cb();
    },
    pending: () => pending.size,
  };
}

const testArgs = () => ({ time: 0 }) as unknown as RenderArgs;

function loop(src: ReturnType<typeof manualLoop>, render: (args: RenderArgs) => void, tool = "orbit-rings") {
  const errors: RenderLoopError[] = [];
  const stop = startRenderLoop({
    tool,
    loop: src.loop,
    buildArgs: testArgs,
    render,
    onError: (e) => errors.push(e),
  });
  return { errors, stop };
}

describe("render loop", () => {
  it("a healthy Tool keeps looping: one render per tick, forever scheduled", () => {
    const f = manualLoop();
    let calls = 0;
    const { errors } = loop(f, () => {
      calls++;
    });

    f.pump();
    f.pump();
    f.pump();

    expect(calls).toBe(3);
    expect(f.pending()).toBe(1);
    expect(errors).toEqual([]);
  });

  it("a throw stops the loop and is captured with the Tool id", () => {
    const f = manualLoop();
    let calls = 0;
    const { errors } = loop(f, () => {
      calls++;
      throw new Error("boom at render");
    });

    f.pump();
    f.pump(); // must be inert — the loop stopped

    expect(calls).toBe(1);
    expect(errors).toEqual([{ tool: "orbit-rings", message: "boom at render" }]);
    expect(f.pending()).toBe(0);
  });

  it("a Tool that throws after N ticks renders the good ticks first", () => {
    const f = manualLoop();
    let calls = 0;
    const { errors } = loop(f, () => {
      calls++;
      if (calls === 3) throw new Error("NaN crept in");
    });

    f.pump();
    f.pump();
    f.pump();
    f.pump();

    expect(calls).toBe(3);
    expect(errors).toEqual([{ tool: "orbit-rings", message: "NaN crept in" }]);
    expect(f.pending()).toBe(0);
  });

  it("a non-Error throw is still captured, as text", () => {
    const f = manualLoop();
    const { errors } = loop(f, () => {
      throw "not an Error";
    });

    f.pump();

    expect(errors).toEqual([{ tool: "orbit-rings", message: "not an Error" }]);
  });

  it("stop() cancels the pending tick", () => {
    const f = manualLoop();
    let calls = 0;
    const { stop } = loop(f, () => {
      calls++;
    });

    f.pump();
    stop();
    f.pump();

    expect(calls).toBe(1);
    expect(f.pending()).toBe(0);
  });
});
