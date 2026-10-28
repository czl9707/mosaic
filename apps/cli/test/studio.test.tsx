// @vitest-environment jsdom
import { cleanup, render, screen, act, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { action, color, multiImage, readControlMeta, seed, slider } from "mosaic/tool-registry";
import { Studio, type StudioTool } from "../src/studio";
import { StudioShell } from "../src/components/layout/studio-shell";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";

// Metas come from the real Contract helpers — the same path the Studio's
// loader takes — never from hand-written fixtures.
const metaOf = (schema: unknown) => {
  const meta = readControlMeta(schema);
  if (!meta) throw new Error("expected Mosaic metadata on schema");
  return meta;
};

const renderStub = () => undefined;

// The Studio renders inside the App's shell and route table; the initial
// entry stands in for the URL. The Shell owns the header/sidebar chrome, so
// tests assert against the same tree the browser shows.
const studioPage = (tools: StudioTool[], route = "/") => (
  <MemoryRouter initialEntries={[route]}>
    <ThemeProvider defaultTheme="system">
      <TooltipProvider delayDuration={200}>
        <Routes>
          {/* The Studio keeps its old fallback-to-first semantics in tests,
              so the default entry mounts the page with the first Tool. */}
          <Route
            path="/"
            element={
              <StudioShell tools={tools} toolsRoot="/home/dev/tools">
                {(tool) => <Studio tools={tools} tool={tool ?? tools[0]} />}
              </StudioShell>
            }
          />
          <Route
            path="/tools/:toolName"
            element={
              <StudioShell tools={tools} toolsRoot="/home/dev/tools">
                {(tool) => <Studio tools={tools} tool={tool} />}
              </StudioShell>
            }
          />
        </Routes>
        <Toaster position="bottom-center" />
      </TooltipProvider>
    </ThemeProvider>
  </MemoryRouter>
);
const renderStudio = (tools: StudioTool[], route = "/") => render(studioPage(tools, route));

const validTool: StudioTool = {
  name: "orbit-rings",
  displayName: "Orbit Rings",
  path: "/home/dev/tools/orbit-rings",
  findings: [],
  kind: "motion",
  controls: {
    speed: metaOf(slider({ min: 0, max: 5, step: 0.1 }, { default: 1, label: "Speed", section: "Motion" })),
    hue: metaOf(color(undefined, { default: "#33ccff", label: "Hue", section: "Color" })),
    note: { ...metaOf(color(undefined, { default: "#33ccff", label: "Note", section: "Color" })), hidden: true },
  },
  render: renderStub,
};

const brokenTool: StudioTool = {
  name: "broken-circles",
  displayName: "broken-circles",
  path: "/home/dev/tools/broken-circles",
  kind: "motion",
  findings: [
    { rule: "R4", control: "radius", message: "Default 150 is out of range [10, 120]." },
    { rule: "R6", message: "source uses Math.random" },
  ],
  controls: {},
  render: renderStub,
};

afterEach(() => {
  cleanup();
  toast.dismiss();
});

describe("Studio page", () => {
  it("renders a valid Tool's panel rows from the real Manifest, skipping hidden Controls", () => {
    renderStudio([validTool]);
    // The display name shows in the sidebar and the breadcrumb.
    expect(screen.getAllByText("Orbit Rings").length).toBeGreaterThan(0);
    expect(screen.getByText("Speed")).toBeInTheDocument();
    expect(screen.getByText("Hue")).toBeInTheDocument();
    expect(screen.queryByText("Note")).not.toBeInTheDocument();
    expect(document.querySelector("canvas")).not.toBeNull();
  });

  it("a broken Tool's findings surface as a toast while its canvas still renders", async () => {
    renderStudio([brokenTool]);
    // Sonner dispatches asynchronously.
    await waitFor(() => {
      expect(screen.getByText("Validate: 2 problems")).toBeInTheDocument();
    });
    expect(screen.getByText(/R4 · radius: Default 150 is out of range/)).toBeInTheDocument();
    expect(screen.getByText(/R6: source uses Math\.random/)).toBeInTheDocument();
    expect(document.querySelector("canvas")).not.toBeNull();
  });

  it("lists every Tool in the sidebar and selects via the /tools/:toolName route", async () => {
    renderStudio([validTool, brokenTool], "/tools/broken-circles");
    expect(screen.getAllByText("Orbit Rings").length).toBeGreaterThan(0);
    expect(screen.getAllByText("broken-circles").length).toBeGreaterThan(0);
    // The selected (broken) Tool drives the main pane; the valid one sits in the sidebar.
    await waitFor(() => {
      expect(screen.getByText("Validate: 2 problems")).toBeInTheDocument();
    });
  });

  it("shows an empty state when no Tools are loaded", () => {
    renderStudio([]);
    // The sidebar's empty root line and the canvas empty state share the copy.
    expect(screen.getAllByText(/No Tools/i).length).toBeGreaterThan(0);
  });

  it("a sidebar row shows the Tool's folder path on the right, clamped, with no status icon", () => {
    renderStudio([validTool, brokenTool]);
    const row = screen.getAllByText("Orbit Rings").find((el) => el.closest("button"))!.closest("button")!;
    expect(row.textContent).toContain("/home/dev/tools/orbit-rings");
    expect(row.querySelector("svg")).toBeNull();
  });

  it("builds Control values for Tools that arrive after mount (discovery is async)", () => {
    const { rerender } = renderStudio([]);
    rerender(studioPage([validTool]));
    expect(screen.getByText("Speed")).toBeInTheDocument();
    expect(document.querySelector("canvas")).not.toBeNull();
  });

  it("honors /tools/:toolName for a Tool that arrives after mount", async () => {
    const { rerender } = renderStudio([], "/tools/broken-circles");
    rerender(studioPage([validTool, brokenTool], "/tools/broken-circles"));
    await waitFor(() => {
      expect(screen.getByText("Validate: 2 problems")).toBeInTheDocument();
    });
  });

  it("a multi-section Tool gets one accordion trigger per section in first-appearance order", () => {
    const multi: StudioTool = {
      ...validTool,
      controls: {
        hue: validTool.controls.hue, // Color section first
        speed: validTool.controls.speed, // Motion second
      },
    };
    renderStudio([multi]);
    const color = screen.getByText("Color");
    const motion = screen.getByText("Motion");
    expect(color.compareDocumentPosition(motion) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(screen.getByText("Speed")).toBeInTheDocument();
    expect(screen.getByText("Hue")).toBeInTheDocument();
  });

  it("a single-section Tool renders flat rows with no section trigger", () => {
    const single: StudioTool = {
      ...validTool,
      controls: { speed: validTool.controls.speed }, // Speed only — one section
    };
    renderStudio([single]);
    expect(screen.getByText("Speed")).toBeInTheDocument();
    expect(screen.queryByText("Motion")).not.toBeInTheDocument();
  });

  it("a Control edit updates values only — no re-validation, render keeps running", () => {
    const restore = stub2dContext();
    vi.useFakeTimers();
    try {
      renderStudio([validTool]);
      act(() => {
        vi.advanceTimersByTime(50);
      });
      expect(document.querySelector("canvas")).not.toBeNull();

      // Type a value the schema would reject (slider max is 5); edits feed
      // the values state alone — Validate runs on load and file change only.
      fireEvent.change(screen.getByDisplayValue("1"), { target: { value: "3" } });
      act(() => {
        vi.advanceTimersByTime(50);
      });

      expect(screen.getByDisplayValue("3")).toBeInTheDocument();
      expect(screen.queryByText(/Validate:/)).not.toBeInTheDocument();
      expect(document.querySelector("canvas")).not.toBeNull();
    } finally {
      vi.useRealTimers();
      restore();
      cleanup();
    }
  });

  // jsdom has no canvas implementation; stubs the browser API, never the
  // code under test.
  const stub2dContext = () => {
    const proto = HTMLCanvasElement.prototype as unknown as {
      getContext: HTMLCanvasElement["getContext"];
    };
    const original = proto.getContext;
    proto.getContext = (() => ({
      save: () => {},
      setTransform: () => {},
      clearRect: () => {},
      restore: () => {},
    })) as unknown as HTMLCanvasElement["getContext"];
    return () => {
      proto.getContext = original;
    };
  };

  // jsdom has no layout; the stub pins offsetWidth (layout box) apart from
  // getBoundingClientRect (transformed rect) so the zoom test can tell them
  // apart.
  const stubLayoutBox = (layout: { w: number; h: number }, transformed: { w: number; h: number }) => {
    const proto = HTMLCanvasElement.prototype as unknown as Record<string, PropertyDescriptor>;
    Object.defineProperty(proto, "offsetWidth", { configurable: true, get: () => layout.w });
    Object.defineProperty(proto, "offsetHeight", { configurable: true, get: () => layout.h });
    Object.defineProperty(proto, "getBoundingClientRect", {
      configurable: true,
      value: () =>
        ({ width: transformed.w, height: transformed.h, x: 0, y: 0, top: 0, left: 0, right: transformed.w, bottom: transformed.h, toJSON: () => ({}) }) as DOMRect,
    });
    return () => {
      Reflect.deleteProperty(HTMLCanvasElement.prototype, "offsetWidth");
      Reflect.deleteProperty(HTMLCanvasElement.prototype, "offsetHeight");
      Reflect.deleteProperty(HTMLCanvasElement.prototype, "getBoundingClientRect");
    };
  };

  it("zoom must not change the RenderArgs: their size comes from the layout box, not the transformed rect", () => {
    const restoreCtx = stub2dContext();
    const restoreBox = stubLayoutBox({ w: 200, h: 100 }, { w: 400, h: 200 });
    vi.useFakeTimers();
    try {
      const widths: number[] = [];
      renderStudio([
        { ...validTool, render: (args) => { widths.push(args.width); } },
      ]);
      act(() => {
        vi.advanceTimersByTime(50);
      });
      expect(widths.length).toBeGreaterThan(0);
      expect(widths[0]).toBe(200);
    } finally {
      vi.useRealTimers();
      restoreCtx();
      restoreBox();
      cleanup();
    }
  });

  it("a Tool that validates but throws at render stops, shows the error as a canvas overlay, and the Studio stays alive", () => {
    const restore = stub2dContext();
    vi.useFakeTimers();
    try {
      const throwingTool: StudioTool = {
        ...validTool,
        render: () => {
          throw new Error("radius became NaN");
        },
      };
      renderStudio([throwingTool]);
      act(() => {
        vi.advanceTimersByTime(100);
      });

      expect(screen.getByText("Render stopped")).toBeInTheDocument();
      expect(screen.getByText("radius became NaN")).toBeInTheDocument();
      expect(document.querySelector("canvas")).not.toBeNull();
      // The Studio never dies: the Tool is still listed and selectable chrome.
      expect(screen.getAllByText("Orbit Rings").length).toBeGreaterThan(0);
      expect(screen.getByText("Controls")).toBeInTheDocument();
    } finally {
      vi.useRealTimers();
      restore();
      cleanup();
    }
  });

  it("opening the color picker does not loop: the picker re-emits its value on mount and identical values must bail out", () => {
    const restore = stub2dContext();
    try {
      renderStudio([validTool]);
      // The vendored picker fires its emit effect on mount; if the Studio
      // allocated fresh state for the identical hex, React would throw
      // "Maximum update depth reached" right here.
      fireEvent.click(screen.getByText("#33ccff"));
      expect(screen.getByText("HEX")).toBeInTheDocument();
      expect(screen.queryByText(/Validate:/)).not.toBeInTheDocument();
    } finally {
      restore();
      cleanup();
    }
  });

  it("an action Control is a button; pressing bumps the press count in values", () => {
    const restore = stub2dContext();
    vi.useFakeTimers();
    try {
      const counts: number[] = [];
      renderStudio([
        {
          ...validTool,
          controls: {
            ...validTool.controls,
            go: metaOf(action(undefined, { default: 0, label: "Go", section: "Motion" })),
          },
          render: (args) => { counts.push(args.values.go); },
        },
      ]);
      act(() => {
        vi.advanceTimersByTime(50);
      });
      expect(counts.every((c) => c === 0)).toBe(true);

      fireEvent.click(screen.getByRole("button", { name: "Go" }));
      act(() => {
        vi.advanceTimersByTime(50);
      });
      expect(counts[counts.length - 1]).toBe(1);

      fireEvent.click(screen.getByRole("button", { name: "Go" }));
      act(() => {
        vi.advanceTimersByTime(50);
      });
      expect(counts[counts.length - 1]).toBe(2);
    } finally {
      vi.useRealTimers();
      restore();
      cleanup();
    }
  });

  it("a multiImage Control uploads to append, removes one, reorders, and caps at max", async () => {
    const withMulti: StudioTool = {
      ...validTool,
      controls: {
        ...validTool.controls,
        pics: metaOf(multiImage({ max: 2 }, { default: [], label: "Pics", section: "Color" })),
      },
    };
    renderStudio([withMulti]);
    const srcs = () => [...document.querySelectorAll("img")].map((el) => el.getAttribute("src"));

    const input = document.querySelector('input[type="file"]')!;
    expect(input).not.toBeNull();
    await act(async () => {
      fireEvent.change(input, { target: { files: [new File(["one"], "a.png", { type: "image/png" })] } });
    });
    await waitFor(() => {
      expect(srcs().length).toBe(1);
    });
    await act(async () => {
      fireEvent.change(input, { target: { files: [new File(["two"], "b.png", { type: "image/png" })] } });
    });
    await waitFor(() => {
      expect(srcs().length).toBe(2);
    });
    const [first, second] = srcs();
    expect(first).not.toBe(second);

    expect(screen.getByRole("button", { name: "Max 2 images" })).toBeDisabled();
    fireEvent.click(screen.getAllByTitle("Move down")[0]);
    expect(srcs()).toEqual([second, first]);
    fireEvent.click(screen.getAllByTitle("Move up")[1]);
    expect(srcs()).toEqual([first, second]);

    fireEvent.click(screen.getAllByTitle("Remove image")[0]);
    expect(srcs()).toEqual([second]);
    expect(screen.getByRole("button", { name: "Add image" })).toBeEnabled();
  });

  it("a seed Control's slot in values is a random stream seeded by its number", () => {
    const restore = stub2dContext();
    vi.useFakeTimers();
    try {
      const draws: number[][] = [];
      renderStudio([
        {
          ...validTool,
          controls: {
            ...validTool.controls,
            stream: metaOf(seed(undefined, { default: 5, label: "Seed", section: "Random" })),
          },
          render: (args) => { draws.push([args.values.stream(), args.values.stream()]); },
        },
      ]);
      act(() => {
        vi.advanceTimersByTime(50);
      });
      expect(draws.length).toBeGreaterThan(0);
      // Per-frame reset: every frame replays the same sequence.
      for (const d of draws) expect(d).toEqual(draws[0]);

      // Changing the seed switches to a different stream. The seed sits in
      // the third section, which starts collapsed — open it like a user.
      fireEvent.click(screen.getByText("Random"));
      fireEvent.change(screen.getByDisplayValue("5"), { target: { value: "9" } });
      act(() => {
        vi.advanceTimersByTime(50);
      });
      expect(draws[draws.length - 1]).not.toEqual(draws[0]);
    } finally {
      vi.useRealTimers();
      restore();
      cleanup();
    }
  });

  it("a motion Tool gets pause/resume on the canvas; pausing stops time", () => {
    const restore = stub2dContext();
    vi.useFakeTimers();
    try {
      const times: number[] = [];
      renderStudio([
        { ...validTool, render: (args) => { times.push(args.time); } },
      ]);
      act(() => {
        vi.advanceTimersByTime(50);
      });
      const framesAtPause = times.length;
      expect(framesAtPause).toBeGreaterThan(0);
      const frozen = times[framesAtPause - 1];

      fireEvent.click(screen.getByTitle("Pause"));
      act(() => {
        vi.advanceTimersByTime(50);
      });
      const afterPause = times.slice(framesAtPause);
      expect(afterPause.length).toBeGreaterThan(0);
      // Frames keep coming while paused, but time holds one frozen value.
      expect(new Set(afterPause).size).toBe(1);

      fireEvent.click(screen.getByTitle("Resume"));
      act(() => {
        vi.advanceTimersByTime(50);
      });
      expect(times[times.length - 1]).toBeGreaterThan(frozen);
    } finally {
      vi.useRealTimers();
      restore();
      cleanup();
    }
  });

  it("a static Tool renders once per Control value set, with no playback controls", () => {
    const restore = stub2dContext();
    vi.useFakeTimers();
    try {
      let frames = 0;
      renderStudio([
        { ...validTool, kind: "static", render: () => { frames++; } },
      ]);
      act(() => {
        vi.advanceTimersByTime(50);
      });
      expect(frames).toBe(1);
      expect(screen.queryByTitle("Pause")).not.toBeInTheDocument();

      // Time passing draws nothing further; an edit redraws exactly once.
      act(() => {
        vi.advanceTimersByTime(50);
      });
      expect(frames).toBe(1);
      fireEvent.change(screen.getByDisplayValue("1"), { target: { value: "3" } });
      expect(frames).toBe(2);
      act(() => {
        vi.advanceTimersByTime(50);
      });
      expect(frames).toBe(2);
    } finally {
      vi.useRealTimers();
      restore();
      cleanup();
    }
  });

  it("several seed Controls give independent streams through the Studio's per-frame view", () => {
    const restore = stub2dContext();
    vi.useFakeTimers();
    try {
      const draws: number[][] = [];
      renderStudio([
        {
          ...validTool,
          controls: {
            a: metaOf(seed(undefined, { default: 1, label: "Seed A", section: "Random" })),
            b: metaOf(seed(undefined, { default: 5, label: "Seed B", section: "Random" })),
          },
          render: (args) => { draws.push([args.values.a(), args.values.b()]); },
        },
      ]);
      act(() => {
        vi.advanceTimersByTime(50);
      });
      expect(draws.length).toBeGreaterThan(0);
      for (const d of draws) expect(d).toEqual(draws[0]);

      // Re-seeding one slot moves only that slot's stream.
      fireEvent.change(screen.getByDisplayValue("1"), { target: { value: "9" } });
      act(() => {
        vi.advanceTimersByTime(50);
      });
      const [a1, b1] = draws[draws.length - 1];
      expect(a1).not.toBe(draws[0][0]);
      expect(b1).toBe(draws[0][1]);
    } finally {
      vi.useRealTimers();
      restore();
      cleanup();
    }
  });

  it("switching Tools while paused restarts the clock instead of corrupting it", () => {
    const restore = stub2dContext();
    vi.useFakeTimers();
    try {
      const times: number[] = [];
      const render2 = (args: { time: number }) => { times.push(args.time); };
      const { rerender } = renderStudio(
        [{ ...validTool, render: render2 }],
      );
      act(() => {
        vi.advanceTimersByTime(50);
      });
      fireEvent.click(screen.getByTitle("Pause"));
      act(() => {
        vi.advanceTimersByTime(50);
      });
      const frozen = times[times.length - 1];

      // A fresh Tool object (file changed) — the Studio resets the pause flag,
      // and time must continue from ~0, never jump into the far past.
      rerender(studioPage([{ ...validTool, render: render2 }]));
      act(() => {
        vi.advanceTimersByTime(50);
      });
      const after = times[times.length - 1];
      expect(after).toBeGreaterThanOrEqual(0);
      expect(after).toBeLessThan(frozen);
    } finally {
      vi.useRealTimers();
      restore();
      cleanup();
    }
  });

  it("a fresh Tool (tool.ts edited) clears the render error and restarts the loop", () => {
    const restore = stub2dContext();
    vi.useFakeTimers();
    try {
      const throwingTool: StudioTool = {
        ...validTool,
        render: () => {
          throw new Error("radius became NaN");
        },
      };
      const { rerender } = renderStudio([throwingTool]);
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(screen.getByText("Render stopped")).toBeInTheDocument();

      // Live reload hands over a new Tool object for the same name.
      rerender(studioPage([{ ...validTool }]));
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(screen.queryByText("radius became NaN")).not.toBeInTheDocument();
      expect(document.querySelector("canvas")).not.toBeNull();
    } finally {
      vi.useRealTimers();
      restore();
      cleanup();
    }
  });
});
