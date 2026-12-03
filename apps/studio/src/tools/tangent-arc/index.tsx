import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Redo2, RotateCcw, Undo2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CanvasPane } from "../../components/canvas-pane.tsx";
import {
  PanelSection,
  Sidebar,
  SliderRow,
  SwatchRow,
  ToggleRow,
} from "../../components/panel-kit.tsx";
import {
  applyNodes,
  clearAllPaths,
  createPath,
  deletePath,
  newPathsState,
  redo,
  replaceAllPaths,
  setActivePath,
  togglePathVisible,
  undo,
  updatePathStyle,
  type PathStyle,
  type PathsState,
  type StyledPath,
} from "./engine/paths-store.ts";
import { evaluateElasticSnap } from "./engine/recipe.ts";
import { compileClosedLoop, type GridCircle, type LoopNode } from "./engine/loop.ts";
import { computeGridCircles } from "./engine/grid.ts";
import { computePathReference, type PathReference } from "./reference.ts";
import { canvasPalette, useCanvasPalette } from "../../components/canvas-theme.ts";
import { buildExportSvg } from "./export-svg.ts";
import { PathsSection } from "./paths-section.tsx";
import { SequenceSectionBody, type SerializedPath } from "./sequence-section.tsx";
import { Stage, type CompiledPath, type DragState } from "./stage.tsx";

type StudioValues = {
  cellWidth: number;
  cellHeight: number;
  radius: number;
  columns: number;
  rows: number;
  guides: boolean;
  draftHairline: boolean;
  referenceBubbles: boolean;
  hairlineColor: string;
  canvasBg: string;
};

const DEFAULT_VALUES: Omit<StudioValues, "canvasBg"> = {
  cellWidth: 76,
  cellHeight: 76,
  radius: 20,
  columns: 5,
  rows: 6,
  guides: true,
  draftHairline: true,
  referenceBubbles: true,
  hairlineColor: "#8a8a8a",
};

/** Blank margin between the circle-grid extents and the canvas border. */
const CANVAS_MARGIN = 40;

/** Default style for every new path: the theme's current ink frozen into a
 * concrete hex. Stored colors never track the theme afterwards — switching
 * theme keeps whatever is already on the canvas. */
function pathDefaultStyle(): PathStyle {
  const ink = canvasPalette().ink;
  return { fill: ink, fillEnabled: true, stroke: ink, strokeEnabled: true, strokeWidth: 2 };
}

const IDLE_DRAG: DragState = {
  active: false,
  pathId: null,
  edgeIndex: -1,
  cursorX: 0,
  cursorY: 0,
  snapped: null,
};

function downloadBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export default function TangentArc() {
  const [values, setValues] = useState<StudioValues>(() => ({
    ...DEFAULT_VALUES,
    canvasBg: canvasPalette().background,
  }));
  const [pathsState, setPathsState] = useState<PathsState>(newPathsState);
  const [selected, setSelected] = useState<{ pathId: string; nodeIdx: number } | null>(null);
  const [awaitingNewPathCircle, setAwaitingNewPathCircle] = useState(false);
  const [drag, setDrag] = useState<DragState>(IDLE_DRAG);
  const dragRef = useRef<DragState>(IDLE_DRAG);
  const [stageSize, setStageSize] = useState({ width: 0, height: 0 });
  const stageRef = useRef<HTMLDivElement>(null);
  const palette = useCanvasPalette();
  const canvasBackground = values.canvasBg;

  const setValue = useCallback(
    <K extends keyof StudioValues>(key: K, value: StudioValues[K]) => {
      setValues((v) => {
        const next = { ...v, [key]: value };
        // A circle must fit its cell: r ≤ min(cellWidth, cellHeight) / 2,
        // otherwise neighbouring circles overlap and the rules grid breaks.
        const maxRadius = Math.min(next.cellWidth, next.cellHeight) / 2;
        next.radius = Math.min(next.radius, maxRadius);
        return next;
      });
    },
    [],
  );

  const circles = useMemo(
    () =>
      stageSize.width > 0
        ? computeGridCircles({
            cols: values.columns,
            rows: values.rows,
            dx: values.cellWidth,
            dy: values.cellHeight,
            radius: values.radius,
            width: stageSize.width,
            height: stageSize.height,
          })
        : [],
    [values, stageSize],
  );

  const compiledPaths = useMemo<CompiledPath[]>(
    () =>
      pathsState.paths.map((path) => ({
        path,
        compiled: compileClosedLoop(path.nodes, circles),
      })),
    [pathsState.paths, circles],
  );

  const references = useMemo<{ pathId: string; reference: PathReference | null }[]>(
    () =>
      pathsState.paths
        .filter((path) => path.visible && path.nodes.length >= 2)
        .map((path) => ({ pathId: path.id, reference: computePathReference(path.nodes, circles) })),
    [pathsState.paths, circles],
  );

  // The canvas box wraps the grid's extents plus a blank margin.
  const contentSize = useMemo(
    () => ({
      w: (values.columns - 1) * values.cellWidth + 2 * values.radius + 2 * CANVAS_MARGIN,
      h: (values.rows - 1) * values.cellHeight + 2 * values.radius + 2 * CANVAS_MARGIN,
    }),
    [values],
  );

  const stateRef = useRef({ pathsState, values, stageSize, circles });
  stateRef.current = { pathsState, values, stageSize, circles };

  useLayoutEffect(() => {
    const el = stageRef.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      setStageSize({ width: el.clientWidth, height: el.clientHeight });
    });
    observer.observe(el);
    setStageSize({ width: el.clientWidth, height: el.clientHeight });
    return () => observer.disconnect();
  }, []);

  // ---- interactions -------------------------------------------------------

  const canvasPoint = (e: { clientX: number; clientY: number }) => {
    const el = stageRef.current;
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    const scale = rect.width / el.clientWidth || 1;
    return { x: (e.clientX - rect.left) / scale, y: (e.clientY - rect.top) / scale };
  };

  const beginElasticDrag = useCallback((edgeIndex: number) => {
    const { pathsState: ps } = stateRef.current;
    setDrag({
      active: true,
      pathId: ps.activePathId,
      edgeIndex,
      cursorX: 0,
      cursorY: 0,
      snapped: null,
    });
    setSelected(null);

    const onMove = (e: PointerEvent) => {
      const { pathsState: ps2, stageSize: size, values: vals } = stateRef.current;
      const pt = canvasPoint(e);
      const cs =
        size.width > 0
          ? computeGridCircles({
              cols: vals.columns,
              rows: vals.rows,
              dx: vals.cellWidth,
              dy: vals.cellHeight,
              radius: vals.radius,
              width: size.width,
              height: size.height,
            })
          : [];
      const active = ps2.paths.find((p) => p.id === ps2.activePathId);
      let snapped = null;
      if (active) {
        let nearest: GridCircle | null = null;
        let bestDist = Infinity;
        for (const c of cs) {
          const d = Math.hypot(c.x - pt.x, c.y - pt.y);
          if (d <= c.r + 24 && d < bestDist) {
            bestDist = d;
            nearest = c;
          }
        }
        if (nearest) {
          snapped = evaluateElasticSnap(active.nodes, edgeIndex, nearest, pt.x, pt.y, cs);
        }
      }
      setDrag((prev) => {
        const next = { ...prev, active: true, edgeIndex, cursorX: pt.x, cursorY: pt.y, snapped };
        dragRef.current = next;
        return next;
      });
    };

    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      const snap = dragRef.current.snapped;
      const pathId = dragRef.current.pathId;
      if (snap && pathId) {
        setPathsState((ps) => applyNodes(ps, pathId, snap.newNodes));
      }
      dragRef.current = IDLE_DRAG;
      setDrag(IDLE_DRAG);
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  }, []);

  const onStagePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    const target = e.target as Element;

    const knob = target.closest(".remove-node-knob");
    if (knob && pathsState.activePathId) {
      e.preventDefault();
      unwrapNode(pathsState.activePathId, parseInt(knob.getAttribute("data-node-index") ?? "", 10));
      return;
    }

    const edgeGroup = target.closest(".elastic-edge-group");
    if (edgeGroup) {
      e.preventDefault();
      beginElasticDrag(parseInt(edgeGroup.getAttribute("data-edge-index") ?? "", 10));
      return;
    }

    const bead = target.closest(".wrapped-node-bead");
    if (bead) {
      setSelected({ pathId: pathsState.activePathId as string, nodeIdx: parseInt(bead.getAttribute("data-node-index") ?? "", 10) });
      return;
    }

    const inactivePath = target.closest("path[data-select-path]");
    if (inactivePath && !awaitingNewPathCircle) {
      const pid = inactivePath.getAttribute("data-select-path") as string;
      if (pid !== pathsState.activePathId) {
        setPathsState((ps) => setActivePath(ps, pid));
        setSelected(null);
        return;
      }
    }

    const starter = target.closest(".grid-circle-starter");
    if (starter) {
      const col = parseInt(starter.getAttribute("data-col") ?? "", 10);
      const row = parseInt(starter.getAttribute("data-row") ?? "", 10);
      const name = `Path ${stateRef.current.pathsState.nextPathNumber}`;
      setPathsState((ps) => createPath(ps, col, row, pathDefaultStyle()));
      toast(`Created ${name} — drag its ring onto another circle to expand`);
      setAwaitingNewPathCircle(false);
      setSelected(null);
    }
  };

  const unwrapNode = useCallback((pathId: string, nodeIdx: number) => {
    const target = stateRef.current.pathsState.paths.find((p) => p.id === pathId);
    if (!target) return;
    const k = target.nodes.length - 1;
    if (k <= 1) {
      setPathsState((ps) => deletePath(ps, pathId));
    } else {
      const updated = target.nodes.slice(0, k).filter((_, i) => i !== nodeIdx);
      const closed: LoopNode[] = [...updated, { ...updated[0] }];
      setPathsState((ps) => applyNodes(ps, pathId, closed));
    }
    toast("Unwrapped circle from loop");
    setSelected(null);
  }, []);

  const onStageDoubleClick = (e: React.MouseEvent<SVGSVGElement>) => {
    const bead = (e.target as Element).closest(".wrapped-node-bead");
    if (!bead || !pathsState.activePathId) return;
    unwrapNode(pathsState.activePathId, parseInt(bead.getAttribute("data-node-index") ?? "", 10));
  };

  // keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const tag = (e.target as HTMLElement)?.tagName;
      if (tag === "INPUT" || tag === "TEXTAREA") return;
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        setPathsState(e.shiftKey ? (p) => redo(p) : (p) => undo(p));
        return;
      }
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        setPathsState((p) => redo(p));
        return;
      }
      if ((e.key === "Backspace" || e.key === "Delete") && selected) {
        e.preventDefault();
        unwrapNode(selected.pathId, selected.nodeIdx);
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [selected, unwrapNode]);

  const importAllPaths = useCallback((imported: SerializedPath[]) => {
    const { circles: cs } = stateRef.current;
    for (const path of imported) {
      if (!compileClosedLoop(path.nodes, cs).valid) {
        toast(`"${path.name}" does not form a valid path on the current grid`);
        return;
      }
    }
    setPathsState((s) => replaceAllPaths(s, imported, pathDefaultStyle()));
    setSelected(null);
    toast(
      imported.length === 0
        ? "Cleared all paths"
        : `Imported ${imported.length} ${imported.length === 1 ? "path" : "paths"}`,
    );
  }, []);

  const buildExport = useCallback((): string | null => {
    const { pathsState: ps, circles: cs, values: vals } = stateRef.current;
    if (cs.length === 0 || ps.paths.length === 0) {
      toast("Nothing to export yet");
      return null;
    }
    return buildExportSvg(ps.paths, cs, {
      draftHairline: vals.draftHairline,
      referenceBubbles: vals.referenceBubbles,
      hairlineColor: vals.hairlineColor,
      backgroundColor: vals.canvasBg,
    });
  }, []);

  const doExportSvg = useCallback(() => {
    const svg = buildExport();
    if (!svg) return;
    downloadBlob(new Blob([svg], { type: "image/svg+xml" }), "elastic-twine-shape.svg");
    toast("Exported elastic-twine-shape.svg");
  }, [buildExport]);

  const doExportJpg = useCallback(async () => {
    const svg = buildExport();
    if (!svg) return;
    const image = new Image();
    await new Promise<void>((resolve, reject) => {
      image.onload = () => resolve();
      image.onerror = () => reject(new Error("JPEG export failed: could not rasterize the SVG"));
      image.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
    });
    const canvas = document.createElement("canvas");
    canvas.width = image.naturalWidth;
    canvas.height = image.naturalHeight;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("JPEG export failed: no 2D drawing context");
    ctx.fillStyle = stateRef.current.values.canvasBg;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.drawImage(image, 0, 0);
    const blob = await new Promise<Blob | null>((resolve) => canvas.toBlob(resolve, "image/jpeg", 0.92));
    if (!blob) throw new Error("JPEG export failed: encoder returned no data");
    downloadBlob(blob, "elastic-twine-shape.jpg");
    toast("Exported elastic-twine-shape.jpg");
  }, [buildExport]);

  return (
    <div className="flex min-w-0 flex-1 overflow-hidden">
      <CanvasPane contentSize={contentSize}>
        <Stage
          circles={circles}
          showGuides={values.guides}
          width={stageSize.width}
          height={stageSize.height}
          palette={palette}
          paths={compiledPaths}
          activePathId={pathsState.activePathId}
          drag={drag}
          selected={selected}
          awaitingNewPathCircle={awaitingNewPathCircle}
          references={references}
          draftHairline={values.draftHairline}
          referenceBubbles={values.referenceBubbles}
          hairlineColor={values.hairlineColor}
          background={canvasBackground}
          onPointerDown={onStagePointerDown}
          onDoubleClick={onStageDoubleClick}
          stageRef={stageRef}
        />
      </CanvasPane>

      <div className="h-full w-[var(--panel-w)] shrink-0 border-l border-border bg-card">
        <Sidebar className="h-full">
          <PanelSection title="Closed Paths" defaultOpen>
            <PathsSection
              paths={pathsState.paths as StyledPath[]}
              activePathId={pathsState.activePathId}
              awaitingNewPathCircle={awaitingNewPathCircle}
              onActivate={(id) => {
                setPathsState((ps) => setActivePath(ps, id));
                setAwaitingNewPathCircle(false);
                setSelected(null);
              }}
              onToggleVisible={(id) => setPathsState((ps) => togglePathVisible(ps, id))}
              onDelete={(id) => {
                setPathsState((ps) => deletePath(ps, id));
                setSelected(null);
              }}
              onNewPath={() => {
                setAwaitingNewPathCircle(true);
                setSelected(null);
              }}
              onCancelNewPath={() => setAwaitingNewPathCircle(false)}
              onStyleChange={(id, style) => setPathsState((ps) => updatePathStyle(ps, id, style))}
              onResetPath={(id) => {
                const target = pathsState.paths.find((p) => p.id === id);
                if (!target) return;
                const first = target.nodes[0];
                setPathsState((ps) => applyNodes(ps, id, [{ ...first }, { ...first }]));
                setSelected(null);
                toast(`Reset ${target.name} to single circle`);
              }}
            />
          </PanelSection>

          <PanelSection title="Grid" defaultOpen>
            <SliderRow
              id="cellWidth" label="Cell Width" min={36} max={160} step={2}
              value={values.cellWidth} onChange={(v) => setValue("cellWidth", v)}
            />
            <SliderRow
              id="cellHeight" label="Cell Height" min={36} max={160} step={2}
              value={values.cellHeight} onChange={(v) => setValue("cellHeight", v)}
            />
            <SliderRow
              id="radius" label="Circle Radius" min={6}
              max={Math.min(values.cellWidth, values.cellHeight) / 2} step={1}
              value={values.radius} onChange={(v) => setValue("radius", v)}
            />
            <SliderRow
              id="columns" label="Columns" min={2} max={10} step={1}
              value={values.columns} onChange={(v) => setValue("columns", v)}
            />
            <SliderRow
              id="rows" label="Rows" min={2} max={12} step={1}
              value={values.rows} onChange={(v) => setValue("rows", v)}
            />
          </PanelSection>

          <PanelSection title="View">
            <ToggleRow
              id="guides" label="Guides" checked={values.guides}
              onChange={(v) => setValue("guides", v)}
            />
            <ToggleRow
              id="draftHairline" label="Draft Hairline" checked={values.draftHairline}
              onChange={(v) => setValue("draftHairline", v)}
            />
            <ToggleRow
              id="referenceBubbles" label="Reference Bubble" checked={values.referenceBubbles}
              onChange={(v) => setValue("referenceBubbles", v)}
            />
            <SwatchRow
              id="hairlineColor" label="Hairline Color" value={values.hairlineColor}
              onChange={(v) => setValue("hairlineColor", v)}
            />
            <SwatchRow
              id="canvasBg" label="Background" value={canvasBackground}
              onChange={(v) => setValue("canvasBg", v)}
            />
          </PanelSection>

          <PanelSection title="Sequence">
            <SequenceSectionBody paths={pathsState.paths} onImport={importAllPaths} />
          </PanelSection>

          <PanelSection title="Actions">
            <div data-control-id="actions" className="flex flex-col gap-2">
              <div className="grid grid-cols-2 gap-2">
                <Button variant="outline" size="sm" className="h-8 font-mono text-xs" onClick={doExportSvg}>
                  Export SVG
                </Button>
                <Button variant="outline" size="sm" className="h-8 font-mono text-xs" onClick={() => void doExportJpg()}>
                  Export JPG
                </Button>
              </div>
              <div className="grid grid-cols-3 gap-2">
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  disabled={pathsState.undoStack.length === 0}
                  onClick={() => setPathsState((p) => undo(p))}
                >
                  <Undo2 className="size-3.5" />
                  Undo
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs"
                  disabled={pathsState.redoStack.length === 0}
                  onClick={() => setPathsState((p) => redo(p))}
                >
                  <Redo2 className="size-3.5" />
                  Redo
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="h-8 text-xs text-destructive hover:text-destructive"
                  disabled={pathsState.paths.length === 0}
                  onClick={() => {
                    setPathsState((p) => clearAllPaths(p));
                    setAwaitingNewPathCircle(true);
                    setSelected(null);
                    toast("Canvas cleared — click any circle to begin");
                  }}
                >
                  <RotateCcw className="size-3.5" />
                  Clear
                </Button>
              </div>
            </div>
          </PanelSection>
        </Sidebar>
      </div>
    </div>
  );
}
