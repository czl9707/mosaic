// @vitest-environment jsdom
import { createContext, useContext } from "react";
import { cleanup, render, screen, act, fireEvent, waitFor } from "@testing-library/react";
import { RouterProvider, createMemoryRouter } from "react-router";
import { afterEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import type { ControlDescriptor } from "mosaic/tool";
import { Studio, type StudioTool } from "../src/studio";
import { StudioShell } from "../src/components/layout/studio-shell";
import { ThemeProvider } from "@/components/theme-provider";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";

const renderStub = () => undefined;

const speed: ControlDescriptor = {
  id: "speed", type: "slider", min: 0, max: 5, step: 0.1, default: 1,
  label: "Speed", section: "Motion",
};
const hue: ControlDescriptor = {
  id: "hue", type: "color", default: "#33ccff",
  label: "Hue", section: "Color",
};
const note: ControlDescriptor = {
  id: "note", type: "color", default: "#33ccff",
  label: "Note", section: "Color", hidden: true,
};

// The Manifest comes from the loader as parsed data — the same path the
// Studio's panel takes — never from hand-written meta records.
const validTool: StudioTool = {
  name: "orbit-rings",
  displayName: "Orbit Rings",
  path: "/home/dev/tools/orbit-rings",
  findings: [],
  kind: "motion",
  manifest: {
    name: "Orbit Rings",
    kind: "motion",
    controls: [speed, hue, note],
  },
  controls: [speed, hue, note],
  render: renderStub,
};

const secondTool: StudioTool = {
  name: "hue-shift",
  displayName: "Hue Shift",
  path: "/home/dev/tools/hue-shift",
  findings: [],
  kind: "static",
  manifest: {
    controls: [{ id: "h", type: "color", default: "#112233", label: "H", section: "Color" }],
  },
  controls: [{ id: "h", type: "color", default: "#112233", label: "H", section: "Color" }],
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
  manifest: { controls: [] },
  controls: [],
  render: renderStub,
};

// The Studio renders inside the App's shell and route table; the initial
// entry stands in for the URL. A data router (like the app's): the edit
// blocker under test only runs under one. Live tools flow through context,
// so a rerender with the SAME router replaces the tool set without losing
// component state — the write-back reload path.
const TestStudioCtx = createContext<{ tools: StudioTool[]; toolsRoot: string }>({
  tools: [],
  toolsRoot: "/home/dev/tools",
});

const TestIndexPage = () => {
  const { tools, toolsRoot } = useContext(TestStudioCtx);
  return (
    <StudioShell tools={tools} toolsRoot={toolsRoot}>
      {(tool) => <Studio tools={tools} tool={tool ?? tools[0]} />}
    </StudioShell>
  );
};

const TestToolPage = () => {
  const { tools, toolsRoot } = useContext(TestStudioCtx);
  return (
    <StudioShell tools={tools} toolsRoot={toolsRoot}>
      {(tool) => <Studio tools={tools} tool={tool} />}
    </StudioShell>
  );
};

const studioRoutes = [
  { path: "/", element: <TestIndexPage /> },
  { path: "/tools/:toolName", element: <TestToolPage /> },
];

const wrap = (router: ReturnType<typeof createMemoryRouter>, tools: StudioTool[]) => (
  <TestStudioCtx.Provider value={{ tools, toolsRoot: "/home/dev/tools" }}>
    <ThemeProvider defaultTheme="system">
      <TooltipProvider delayDuration={200}>
        <RouterProvider router={router} />
        <Toaster position="bottom-center" />
      </TooltipProvider>
    </ThemeProvider>
  </TestStudioCtx.Provider>
);

const studioHarness = (route = "/") => {
  const router = createMemoryRouter(studioRoutes, { initialEntries: [route] });
  return { render: (tools: StudioTool[]) => render(wrap(router, tools)), ui: (tools: StudioTool[]) => wrap(router, tools) };
};

const renderStudio = (tools: StudioTool[], route = "/") => {
  const harness = studioHarness(route);
  const view = harness.render(tools);
  return { ...view, rerenderPage: harness.ui };
};

afterEach(() => {
  cleanup();
  toast.dismiss();
  vi.unstubAllGlobals();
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
    const { rerender, rerenderPage } = renderStudio([]);
    rerender(rerenderPage([validTool]));
    expect(screen.getByText("Speed")).toBeInTheDocument();
    expect(document.querySelector("canvas")).not.toBeNull();
  });

  it("honors /tools/:toolName for a Tool that arrives after mount", async () => {
    const { rerender, rerenderPage } = renderStudio([], "/tools/broken-circles");
    rerender(rerenderPage([validTool, brokenTool]));
    await waitFor(() => {
      expect(screen.getByText("Validate: 2 problems")).toBeInTheDocument();
    });
  });

  it("a multi-section Tool gets one accordion trigger per section in first-appearance order", () => {
    const multi: StudioTool = {
      ...validTool,
      manifest: { ...validTool.manifest, controls: [hue, speed] },
      controls: [hue, speed], // Color section first, Motion second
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
      manifest: { ...validTool.manifest, controls: [speed] },
      controls: [speed], // Speed only — one section
    };
    renderStudio([single]);
    expect(screen.getByText("Speed")).toBeInTheDocument();
    expect(screen.queryByText("Motion")).not.toBeInTheDocument();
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
      const go: ControlDescriptor = {
        id: "go", type: "action", default: 0, label: "Go", section: "Motion",
      };
      renderStudio([
        {
          ...validTool,
          manifest: { ...validTool.manifest, controls: [...validTool.controls, go] },
          controls: [...validTool.controls, go],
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
    const pics: ControlDescriptor = {
      id: "pics", type: "multiImage", max: 2, default: [],
      label: "Pics", section: "Color",
    };
    const withMulti: StudioTool = {
      ...validTool,
      manifest: { ...validTool.manifest, controls: [...validTool.controls, pics] },
      controls: [...validTool.controls, pics],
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
      const stream: ControlDescriptor = {
        id: "stream", type: "seed", default: 5, label: "Seed", section: "Random",
      };
      renderStudio([
        {
          ...validTool,
          manifest: { ...validTool.manifest, controls: [...validTool.controls, stream] },
          controls: [...validTool.controls, stream],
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
      const a: ControlDescriptor = { id: "a", type: "seed", default: 1, label: "Seed A", section: "Random" };
      const b: ControlDescriptor = { id: "b", type: "seed", default: 5, label: "Seed B", section: "Random" };
      renderStudio([
        {
          ...validTool,
          manifest: { ...validTool.manifest, controls: [a, b] },
          controls: [a, b],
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
      const { rerender, rerenderPage } = renderStudio(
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
      rerender(rerenderPage([{ ...validTool, render: render2 }]));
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
      const { rerender, rerenderPage } = renderStudio([throwingTool]);
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(screen.getByText("Render stopped")).toBeInTheDocument();

      // Live reload hands over a new Tool object for the same name.
      rerender(rerenderPage([{ ...validTool }]));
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

describe("Studio edit mode", () => {
  // The component seam: edits POST to the write endpoint; the mock records
  // each request body (the new Manifest) so a flow asserts on what landed.
  const stubManifestPost = (status = 200) => {
    const bodies: Array<{ controls: Array<Record<string, unknown>> }> = [];
    const fetchMock = vi.fn(async (_url: RequestInfo | URL, init?: RequestInit) => {
      bodies.push(JSON.parse(String(init?.body)));
      return new Response(JSON.stringify(status === 200 ? { path: "/m/manifest.json" } : { error: "write refused" }), { status });
    });
    vi.stubGlobal("fetch", fetchMock);
    return { bodies, fetchMock };
  };

  const openEditor = () => {
    fireEvent.click(screen.getByTitle("Edit controls"));
  };

  it("normal mode is plain usage: no edit affordances anywhere", () => {
    renderStudio([validTool]);
    expect(screen.getByTitle("Edit controls")).toBeInTheDocument();
    expect(screen.queryByTitle("Drag to reorder")).toBeNull();
    expect(screen.queryByTitle("Hide control")).toBeNull();
    expect(screen.queryByTitle("Set default from current value")).toBeNull();
  });

  it("renaming a Control commits the new label through the write endpoint", async () => {
    const { bodies } = stubManifestPost();
    renderStudio([validTool]);
    openEditor();

    const input = screen.getByDisplayValue("Speed");
    fireEvent.change(input, { target: { value: "Velocity" } });
    fireEvent.blur(input);

    await waitFor(() => {
      expect(bodies.length).toBe(1);
    });
    const posted = bodies[0]!.controls.find((c) => c.id === "speed");
    expect(posted?.label).toBe("Velocity");
    // Everything else travels unchanged: the write replaces the whole file.
    expect(bodies[0]!.controls.find((c) => c.id === "hue")?.label).toBe("Hue");
  });

  it("hiding a Control dims it in place; unhiding restores it", async () => {
    const { bodies } = stubManifestPost();
    renderStudio([validTool]);
    openEditor();

    // Edit mode shows every Control at its Manifest position — hidden ones
    // dimmed, not removed. Labels are input values in edit mode.
    expect(screen.getByDisplayValue("Note")).toBeInTheDocument();
    expect(screen.queryByDisplayValue("Hue")).not.toBeNull();

    // Hide Hue (second row).
    fireEvent.click(screen.getAllByTitle("Hide control")[1]!);
    await waitFor(() => {
      expect(bodies.length).toBe(1);
    });
    expect(bodies[0]!.controls.find((c) => c.id === "hue")?.hidden).toBe(true);

    // Hue stays on the panel, dimmed; its eye brings it back.
    expect(screen.getByDisplayValue("Hue")).toBeInTheDocument();
    fireEvent.click(screen.getAllByTitle("Show control")[0]!);
    await waitFor(() => {
      expect(bodies.length).toBe(2);
    });
    expect(bodies[1]!.controls.find((c) => c.id === "hue")?.hidden).toBe(false);
  });

  it("dragging a Control by its grip reorders the Manifest's array — the panel order", async () => {
    const { bodies } = stubManifestPost();
    renderStudio([validTool]);
    openEditor();

    // jsdom has no layout: pin each row's box to its panel position so the
    // drag's midpoint math sees real geometry.
    const rectAt = (top: number) =>
      ({
        top, bottom: top + 32, height: 32, width: 200, left: 0, right: 200, x: 0, y: top,
        toJSON: () => ({}),
      }) as DOMRect;
    const rows = document.querySelectorAll<HTMLElement>("[data-control-id]");
    rows.forEach((el, i) => {
      vi.spyOn(el, "getBoundingClientRect").mockReturnValue(rectAt(i * 40));
    });

    const grip = () => screen.getAllByTitle("Drag to reorder");
    expect(grip().length).toBe(3); // one per row — hidden Controls show in edit mode

    // Hue's grip, dragged above Speed's midline: the live preview reorders,
    // the drop commits through the write endpoint.
    fireEvent.pointerDown(grip()[1]!);
    const move = new Event("pointermove");
    Object.defineProperty(move, "clientY", { value: 10 });
    window.dispatchEvent(move);
    window.dispatchEvent(new Event("pointerup"));

    await waitFor(() => {
      expect(bodies.length).toBe(1);
    });
    expect(bodies[0]!.controls.map((c) => c.id)).toEqual(["hue", "speed", "note"]);
    // The drop cleared the drag state: all grips remain, none ghosted.
    expect(screen.getAllByTitle("Drag to reorder").length).toBe(3);
  });

  it("a grip drag that lands back where it started writes nothing", () => {
    stubManifestPost();
    renderStudio([validTool]);
    openEditor();

    const rows = document.querySelectorAll<HTMLElement>("[data-control-id]");
    rows.forEach((el, i) => {
      vi.spyOn(el, "getBoundingClientRect").mockReturnValue({
        top: i * 40, bottom: i * 40 + 32, height: 32, width: 200, left: 0, right: 200, x: 0, y: i * 40,
        toJSON: () => ({}),
      } as DOMRect);
    });

    fireEvent.pointerDown(screen.getAllByTitle("Drag to reorder")[1]!);
    const move = new Event("pointermove");
    Object.defineProperty(move, "clientY", { value: 1000 });
    window.dispatchEvent(move);
    window.dispatchEvent(new Event("pointerup"));
    // Speed stays first; nothing was committed.
    expect(screen.getByDisplayValue("Speed")).toBeInTheDocument();
  });

  it("pinning the current value writes it as the Control's default", async () => {
    const { bodies } = stubManifestPost();
    renderStudio([validTool]);
    openEditor();

    fireEvent.change(screen.getByDisplayValue("1"), { target: { value: "3" } });
    fireEvent.click(screen.getAllByTitle("Set default from current value")[0]!);

    await waitFor(() => {
      expect(bodies.length).toBe(1);
    });
    expect(bodies[0]!.controls.find((c) => c.id === "speed")?.default).toBe(3);
    expect(bodies[0]!.controls.find((c) => c.id === "hue")?.default).toBe("#33ccff");
  });

  it("edit mode survives a write-back reload of the same Tool; exits only on switching", async () => {
    const { bodies } = stubManifestPost();
    const view = renderStudio([validTool]);
    openEditor();

    // Commit one edit: the write lands, Vite reloads the Tool, and the
    // Studio receives a fresh object for the same Tool name.
    const input = screen.getByDisplayValue("Speed");
    fireEvent.change(input, { target: { value: "Velocity" } });
    fireEvent.blur(input);
    await waitFor(() => {
      expect(bodies.length).toBe(1);
    });
    const reloaded: StudioTool = {
      ...validTool,
      manifest: {
        ...validTool.manifest,
        controls: validTool.manifest.controls.map((c) =>
          c.id === "speed" ? { ...c, label: "Velocity" } : c,
        ),
      },
      controls: validTool.controls.map((c) =>
        c.id === "speed" ? { ...c, label: "Velocity" } : c,
      ),
    };
    view.rerender(view.rerenderPage([reloaded]));

    // Same Tool: still in edit mode — the rename input for the new label and
    // the grips are both present.
    expect(screen.getByDisplayValue("Velocity")).toBeInTheDocument();
    expect(screen.getAllByTitle("Drag to reorder").length).toBeGreaterThan(0);
  });

  it("a half-typed rename blocks navigation; declining stays, confirming proceeds", async () => {
    stubManifestPost();
    const confirmSpy = vi.spyOn(window, "confirm");
    renderStudio([validTool, secondTool], "/tools/orbit-rings");
    openEditor();

    // Typed but uncommitted: dirty. Navigating away asks first.
    fireEvent.change(screen.getByDisplayValue("Speed"), { target: { value: "Velocity" } });
    confirmSpy.mockReturnValue(false);
    fireEvent.click(screen.getByTitle("/home/dev/tools/hue-shift"));
    await waitFor(() => {
      expect(confirmSpy).toHaveBeenCalled();
    });
    // Declined: still on orbit-rings, the half edit intact, still editing.
    expect(screen.getByDisplayValue("Velocity")).toBeInTheDocument();
    expect(screen.getAllByText("Orbit Rings").length).toBeGreaterThan(0);
    expect(screen.getAllByTitle("Drag to reorder").length).toBeGreaterThan(0);

    // Confirmed: navigation proceeds to hue-shift; plain usage there.
    confirmSpy.mockReturnValue(true);
    fireEvent.click(screen.getByTitle("/home/dev/tools/hue-shift"));
    await waitFor(() => {
      expect(screen.getAllByText("Hue Shift").length).toBeGreaterThan(0);
    });
    expect(screen.queryByTitle("Drag to reorder")).toBeNull();
  });

  it("while dirty, beforeunload is canceled; a clean panel lets it through", () => {
    stubManifestPost();
    renderStudio([validTool]);
    openEditor();
    const unloadPrevented = () => {
      const e = new Event("beforeunload", { cancelable: true });
      window.dispatchEvent(e);
      return e.defaultPrevented;
    };
    expect(unloadPrevented()).toBe(false);

    fireEvent.change(screen.getByDisplayValue("Speed"), { target: { value: "Velocity" } });
    expect(unloadPrevented()).toBe(true);
  });

  it("a failed write toasts the error and keeps the session state — no rollback", async () => {
    stubManifestPost(500);
    renderStudio([validTool]);
    openEditor();

    const input = screen.getByDisplayValue("Speed");
    fireEvent.change(input, { target: { value: "Velocity" } });
    fireEvent.blur(input);

    // Sonner dispatches asynchronously.
    await waitFor(() => {
      expect(screen.getByText("write refused")).toBeInTheDocument();
    });
    // The session keeps the edit; the panel shows the renamed label.
    expect(screen.getByDisplayValue("Velocity")).toBeInTheDocument();
  });
});
