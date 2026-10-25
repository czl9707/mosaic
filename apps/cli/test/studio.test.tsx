// @vitest-environment jsdom
import { cleanup, render, screen, act, fireEvent, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { toast } from "sonner";
import { color, readControlMeta, slider } from "blocks/tool-registry";
import { Studio, type StudioTool } from "../src/studio";

// Metas come from the real Contract helpers — the same path the Studio's
// loader takes — never from hand-written fixtures.
const metaOf = (schema: unknown) => {
  const meta = readControlMeta(schema);
  if (!meta) throw new Error("expected Blocks metadata on schema");
  return meta;
};

const renderStub = () => undefined;

const validTool: StudioTool = {
  name: "orbit-rings",
  path: "/home/dev/tools/orbit-rings",
  findings: [],
  controls: {
    speed: metaOf(slider({ min: 0, max: 5, step: 0.1 }, { default: 1, label: "Speed", section: "Motion" })),
    hue: metaOf(color(undefined, { default: "#33ccff", label: "Hue", section: "Color" })),
    note: { ...metaOf(color(undefined, { default: "#33ccff", label: "Note", section: "Color" })), hidden: true },
  },
  render: renderStub,
};

const brokenTool: StudioTool = {
  name: "broken-circles",
  path: "/home/dev/tools/broken-circles",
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
    render(<Studio tools={[validTool]} toolsRoot="/home/dev/tools" />);
    // The Tool's name shows in the sidebar and the breadcrumb.
    expect(screen.getAllByText("orbit-rings").length).toBeGreaterThan(0);
    expect(screen.getByText("Speed")).toBeInTheDocument();
    expect(screen.getByText("Hue")).toBeInTheDocument();
    expect(screen.queryByText("Note")).not.toBeInTheDocument();
    expect(document.querySelector("canvas")).not.toBeNull();
  });

  it("a broken Tool's findings surface as a toast while its canvas still renders", async () => {
    render(<Studio tools={[brokenTool]} toolsRoot="/home/dev/tools" />);
    // Sonner dispatches asynchronously.
    await waitFor(() => {
      expect(screen.getByText("Validate: 2 problems")).toBeInTheDocument();
    });
    expect(screen.getByText(/R4 · radius: Default 150 is out of range/)).toBeInTheDocument();
    expect(screen.getByText(/R6: source uses Math\.random/)).toBeInTheDocument();
    expect(document.querySelector("canvas")).not.toBeNull();
  });

  it("lists every Tool in the sidebar and selects via the tool URL param", async () => {
    window.history.replaceState(null, "", "/?tool=broken-circles");
    render(<Studio tools={[validTool, brokenTool]} toolsRoot="/home/dev/tools" />);
    expect(screen.getAllByText("broken-circles").length).toBeGreaterThan(0);
    // The selected (broken) Tool drives the main pane; the valid one sits in the sidebar.
    await waitFor(() => {
      expect(screen.getByText("Validate: 2 problems")).toBeInTheDocument();
    });
    window.history.replaceState(null, "", "/");
  });

  it("shows an empty state when no Tools are loaded", () => {
    render(<Studio tools={[]} toolsRoot="/home/dev/tools" />);
    // The sidebar's empty root line and the canvas empty state share the copy.
    expect(screen.getAllByText(/No Tools/i).length).toBeGreaterThan(0);
  });

  it("a sidebar row shows the Tool's folder path on the right, clamped, with no status icon", () => {
    render(<Studio tools={[validTool, brokenTool]} toolsRoot="/home/dev/tools" />);
    const row = screen.getAllByText("orbit-rings").find((el) => el.closest("button"))!.closest("button")!;
    expect(row.textContent).toContain("/home/dev/tools/orbit-rings");
    expect(row.querySelector("svg")).toBeNull();
  });

  it("builds Control values for Tools that arrive after mount (discovery is async)", () => {
    const { rerender } = render(<Studio tools={[]} toolsRoot="/home/dev/tools" />);
    rerender(<Studio tools={[validTool]} toolsRoot="/home/dev/tools" />);
    expect(screen.getByText("Speed")).toBeInTheDocument();
    expect(document.querySelector("canvas")).not.toBeNull();
  });

  it("honors ?tool= for a Tool that arrives after mount", async () => {
    window.history.replaceState(null, "", "/?tool=broken-circles");
    const { rerender } = render(<Studio tools={[]} toolsRoot="/home/dev/tools" />);
    rerender(<Studio tools={[validTool, brokenTool]} toolsRoot="/home/dev/tools" />);
    await waitFor(() => {
      expect(screen.getByText("Validate: 2 problems")).toBeInTheDocument();
    });
    window.history.replaceState(null, "", "/");
  });

  it("a multi-section Tool gets one accordion trigger per section in first-appearance order", () => {
    const multi: StudioTool = {
      ...validTool,
      controls: {
        hue: validTool.controls.hue, // Color section first
        speed: validTool.controls.speed, // Motion second
      },
    };
    render(<Studio tools={[multi]} toolsRoot="/home/dev/tools" />);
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
    render(<Studio tools={[single]} toolsRoot="/home/dev/tools" />);
    expect(screen.getByText("Speed")).toBeInTheDocument();
    expect(screen.queryByText("Motion")).not.toBeInTheDocument();
  });

  it("a Control edit updates values only — no re-validation, render keeps running", () => {
    const restore = stub2dContext();
    vi.useFakeTimers();
    try {
      render(<Studio tools={[validTool]} toolsRoot="/home/dev/tools" />);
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
    proto.getContext = (() => ({})) as unknown as HTMLCanvasElement["getContext"];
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
      render(
        <Studio
          tools={[{ ...validTool, render: (args) => { widths.push(args.width); } }]}
          toolsRoot="/home/dev/tools"
        />,
      );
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
      render(<Studio tools={[throwingTool]} toolsRoot="/home/dev/tools" />);
      act(() => {
        vi.advanceTimersByTime(100);
      });

      expect(screen.getByText("Render stopped")).toBeInTheDocument();
      expect(screen.getByText("radius became NaN")).toBeInTheDocument();
      expect(document.querySelector("canvas")).not.toBeNull();
      // The Studio never dies: the Tool is still listed and selectable chrome.
      expect(screen.getAllByText("orbit-rings").length).toBeGreaterThan(0);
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
      render(<Studio tools={[validTool]} toolsRoot="/home/dev/tools" />);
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
      const { rerender } = render(<Studio tools={[throwingTool]} toolsRoot="/home/dev/tools" />);
      act(() => {
        vi.advanceTimersByTime(100);
      });
      expect(screen.getByText("Render stopped")).toBeInTheDocument();

      // Live reload hands over a new Tool object for the same name.
      rerender(<Studio tools={[{ ...validTool }]} toolsRoot="/home/dev/tools" />);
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
