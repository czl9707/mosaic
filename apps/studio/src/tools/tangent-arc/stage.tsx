import { useState } from "react";
import type { CompiledLoop, GridCircle, LoopArc } from "./engine/loop.ts";
import { computeGridRules } from "./engine/grid.ts";
import { hasStroke, type StyledPath } from "./engine/paths-store.ts";
import type { SnapCandidate } from "./engine/recipe.ts";
import { BUBBLE_R, type PathReference } from "./reference.ts";
import { resolveInk, type CanvasPalette } from "../../components/canvas-theme.ts";

export interface DragState {
  active: boolean;
  pathId: string | null;
  edgeIndex: number;
  cursorX: number;
  cursorY: number;
  snapped: SnapCandidate | null;
}

export interface CompiledPath {
  path: StyledPath;
  compiled: CompiledLoop;
}

export function Stage({
  circles,
  showGuides,
  width,
  height,
  palette,
  paths,
  activePathId,
  drag,
  selected,
  awaitingNewPathCircle,
  references,
  draftHairline,
  referenceBubbles,
  hairlineColor,
  background,
  onPointerDown,
  onDoubleClick,
  stageRef,
}: {
  circles: GridCircle[];
  showGuides: boolean;
  width: number;
  height: number;
  palette: CanvasPalette;
  paths: CompiledPath[];
  activePathId: string | null;
  drag: DragState;
  selected: { pathId: string; nodeIdx: number } | null;
  awaitingNewPathCircle: boolean;
  references: { pathId: string; reference: PathReference | null }[];
  draftHairline: boolean;
  referenceBubbles: boolean;
  hairlineColor: string;
  background: string;
  onPointerDown: (e: React.PointerEvent<SVGSVGElement>) => void;
  onDoubleClick: (e: React.MouseEvent<SVGSVGElement>) => void;
  stageRef: React.RefObject<HTMLDivElement | null>;
}) {
  const activeCompiled = paths.find((p) => p.path.id === activePathId) ?? null;
  const rules = computeGridRules(circles);
  const [hoverEdge, setHoverEdge] = useState<number | null>(null);
  const [hoverCycle, setHoverCycle] = useState<number | null>(null);

  const clearHover = () => {
    setHoverEdge(null);
    setHoverCycle(null);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (drag.active) {
      clearHover();
      return;
    }
    const target = e.target as Element;
    const edgeGroup = target.closest(".elastic-edge-group");
    const bead = target.closest(".wrapped-node-bead");
    const knob = target.closest(".remove-node-knob");
    const nextEdge = edgeGroup ? Number(edgeGroup.getAttribute("data-edge-index")) : null;
    const cycleEl = knob ?? bead;
    const nextCycle = cycleEl ? Number(cycleEl.getAttribute("data-node-index")) : null;
    if (nextEdge !== hoverEdge) setHoverEdge(nextEdge);
    if (nextCycle !== hoverCycle) setHoverCycle(nextCycle);
  };

  return (
    <div ref={stageRef} className="relative h-full w-full overflow-hidden">
      <svg
        id="studio-canvas"
        data-testid="studio-canvas"
        className="block h-full w-full touch-none"
        style={{ backgroundColor: background }}
        onPointerDown={onPointerDown}
        onPointerMove={handlePointerMove}
        onPointerLeave={clearHover}
        onDoubleClick={onDoubleClick}
      >
        {/* Layer 1: reference rules, extended to the viewport edges */}
        <g id="layer-guides">
          {showGuides &&
            rules.xs.map((x) => (
              <line key={`v${x}`} x1={x} y1={0} x2={x} y2={height} stroke={palette.guide} strokeWidth={1} />
            ))}
          {showGuides &&
            rules.ys.map((y) => (
              <line key={`h${y}`} x1={0} y1={y} x2={width} y2={y} stroke={palette.guide} strokeWidth={1} />
            ))}
        </g>

        {/* Layer 2: base matrix circles, part of the Guides toggle */}
        <g id="layer-grid-circles">
          {showGuides &&
            circles.map((c) => (
              <circle
                key={c.key}
                cx={c.x}
                cy={c.y}
                r={c.r}
                fill="none"
                stroke={palette.ink}
                strokeWidth={1}
              />
            ))}
        </g>

        {/* Layer 3: inactive closed paths */}
        <g id="layer-inactive-paths">
          {paths
            .filter((p) => p.path.visible && p.path.id !== activePathId && p.compiled.valid)
            .map(({ path, compiled }) => (
              <PathShape key={path.id} path={path} compiled={compiled} />
            ))}
        </g>

        {/* Layer 4: active path */}
        <g id="layer-active-path">
          {activeCompiled && activeCompiled.compiled.valid && (
            <>
              <PathShape path={activeCompiled.path} compiled={activeCompiled.compiled} dimmed={drag.active} />
              <path
                d={activeCompiled.compiled.d}
                fill="none"
                stroke={palette.accent}
                strokeWidth={1.25}
                strokeDasharray="4 3"
                opacity={drag.active ? 0.25 : 0.7}
                pointerEvents="none"
              />
            </>
          )}
        </g>

        {/* Layer 4b: draft hairlines and reference bubbles, drawn over the
            fills so the construction lines read through them */}
        {(draftHairline || referenceBubbles) && (
          <g id="layer-reference" pointerEvents="none">
            {references.map(({ pathId, reference }) =>
              reference ? (
                <g
                  key={pathId}
                  stroke={hairlineColor}
                  strokeOpacity={0.55}
                  strokeWidth={0.75}
                  fill="none"
                >
                  {draftHairline && (
                    <>
                      {reference.cycles.map((c) => (
                        <g key={`cycle${c.index}`}>
                          <circle cx={c.circle.x} cy={c.circle.y} r={c.circle.r} />
                          <line x1={c.circle.x - 3} y1={c.circle.y} x2={c.circle.x + 3} y2={c.circle.y} />
                          <line x1={c.circle.x} y1={c.circle.y - 3} x2={c.circle.x} y2={c.circle.y + 3} />
                        </g>
                      ))}
                      {reference.links.map((l, i) => (
                        <line key={`link${i}`} x1={l.x1} y1={l.y1} x2={l.x2} y2={l.y2} />
                      ))}
                    </>
                  )}
                  {referenceBubbles && (
                    <>
                      {reference.bubbles.map((b) => {
                        const dx = b.center.x - b.from.x;
                        const dy = b.center.y - b.from.y;
                        const len = Math.hypot(dx, dy);
                        const stop = len - BUBBLE_R;
                        return (
                          <g key={`bubble${b.index}`}>
                            <line
                              x1={b.from.x}
                              y1={b.from.y}
                              x2={b.from.x + (dx / len) * stop}
                              y2={b.from.y + (dy / len) * stop}
                            />
                            <circle cx={b.center.x} cy={b.center.y} r={BUBBLE_R} />
                            <text
                              x={b.center.x}
                              y={b.center.y}
                              fontSize={4.5}
                              textAnchor="middle"
                              dominantBaseline="central"
                              fill={hairlineColor}
                              stroke="none"
                            >
                              {b.index}
                            </text>
                          </g>
                        );
                      })}
                    </>
                  )}
                </g>
              ) : null,
            )}
          </g>
        )}

        {/* Layer 5: edge hit zones (hover highlights, press starts editing)
            and cycle hit zones (hover highlights the wrap, shows remove knob) */}
        <g id="layer-active-handles">
          {activeCompiled &&
            activeCompiled.compiled.valid &&
            !drag.active &&
            activeCompiled.compiled.edges.map((edge) =>
              edge.isCircleRing && edge.circle ? (
                <g key={`ring${edge.edgeIndex}`} className="elastic-edge-group cursor-grab" data-edge-index={edge.edgeIndex}>
                  <circle cx={edge.circle.x} cy={edge.circle.y} r={edge.circle.r} fill="none" stroke="transparent" strokeWidth={18} />
                  {hoverEdge === edge.edgeIndex && (
                    <circle
                      cx={edge.circle.x}
                      cy={edge.circle.y}
                      r={edge.circle.r}
                      fill="none"
                      stroke={palette.accent}
                      strokeWidth={2.5}
                      pointerEvents="none"
                    />
                  )}
                </g>
              ) : (
                <g key={`edge${edge.edgeIndex}`} className="elastic-edge-group cursor-grab" data-edge-index={edge.edgeIndex}>
                  <line
                    x1={edge.p1.x}
                    y1={edge.p1.y}
                    x2={edge.p2.x}
                    y2={edge.p2.y}
                    stroke="transparent"
                    strokeWidth={18}
                    strokeLinecap="round"
                  />
                  {hoverEdge === edge.edgeIndex && (
                    <line
                      x1={edge.p1.x}
                      y1={edge.p1.y}
                      x2={edge.p2.x}
                      y2={edge.p2.y}
                      stroke={palette.accent}
                      strokeWidth={3}
                      strokeLinecap="round"
                      pointerEvents="none"
                    />
                  )}
                </g>
              ),
            )}
          {activeCompiled &&
            activeCompiled.compiled.valid &&
            !drag.active &&
            activeCompiled.compiled.arcs.map((arc) => {
              const isSelected =
                selected?.pathId === activePathId && selected.nodeIdx === arc.nodeIndex;
              const isHovered = hoverCycle === arc.nodeIndex;
              // Remove knob floats just outside the wrap midpoint, radially
              // away from the circle center.
              const kx = arc.midPoint.x + ((arc.midPoint.x - arc.circle.x) / arc.circle.r) * 18;
              const ky = arc.midPoint.y + ((arc.midPoint.y - arc.circle.y) / arc.circle.r) * 18;
              const highlight = cycleHighlightPath(arc);
              return (
                <g key={`bead${arc.nodeIndex}`}>
                  <circle
                    className="wrapped-node-bead cursor-pointer"
                    data-node-index={arc.nodeIndex}
                    cx={arc.midPoint.x}
                    cy={arc.midPoint.y}
                    r={12}
                    fill="transparent"
                  />
                  {(isSelected || isHovered) && highlight && (
                    <path
                      d={highlight}
                      fill="none"
                      stroke={isSelected ? palette.rope : palette.accent}
                      strokeWidth={3}
                      strokeLinecap="round"
                      pointerEvents="none"
                    />
                  )}
                  {isSelected && (
                    <circle
                      cx={arc.midPoint.x}
                      cy={arc.midPoint.y}
                      r={5.5}
                      fill={palette.rope}
                      stroke="#ffffff"
                      strokeWidth={1.5}
                      pointerEvents="none"
                    />
                  )}
                  {isHovered && (
                    <g className="remove-node-knob cursor-pointer" data-node-index={arc.nodeIndex}>
                      <circle cx={kx} cy={ky} r={9} fill="#ffffff" stroke={palette.accent} strokeWidth={1.5} />
                      <line x1={kx - 3} y1={ky - 3} x2={kx + 3} y2={ky + 3} stroke={palette.accent} strokeWidth={1.75} strokeLinecap="round" pointerEvents="none" />
                      <line x1={kx + 3} y1={ky - 3} x2={kx - 3} y2={ky + 3} stroke={palette.accent} strokeWidth={1.75} strokeLinecap="round" pointerEvents="none" />
                    </g>
                  )}
                </g>
              );
            })}
        </g>

        {/* Layer 6: live elastic rope drag preview */}
        <g id="layer-drag-preview" pointerEvents="none">
          {drag.active &&
            activeCompiled &&
            (drag.snapped ? (
              <>
                <path
                  d={drag.snapped.compiled.d}
                  fill={activeCompiled.path.fillEnabled ? activeCompiled.path.fill : "none"}
                  fillOpacity={0.22}
                  stroke={palette.accent}
                  strokeWidth={2.5}
                  strokeLinejoin="round"
                />
                <circle
                  cx={drag.snapped.circle.x}
                  cy={drag.snapped.circle.y}
                  r={drag.snapped.circle.r + 4}
                  fill="none"
                  stroke={palette.accent}
                  strokeWidth={2}
                />
                <circle
                  cx={drag.snapped.arcMidpoint.x}
                  cy={drag.snapped.arcMidpoint.y}
                  r={5}
                  fill={palette.rope}
                  stroke="#ffffff"
                  strokeWidth={1.8}
                />
              </>
            ) : (
              (() => {
                const compiled = activeCompiled.compiled;
                const edge = compiled.edges[drag.edgeIndex];
                if (!edge) return null;
                const anchor1 = edge.isCircleRing && edge.circle
                  ? { x: edge.circle.x, y: edge.circle.y - edge.circle.r }
                  : edge.p1;
                const anchor2 = edge.isCircleRing && edge.circle
                  ? { x: edge.circle.x, y: edge.circle.y + edge.circle.r }
                  : edge.p2;
                return (
                  <>
                    <path
                      d={`M ${anchor1.x} ${anchor1.y} L ${drag.cursorX} ${drag.cursorY} L ${anchor2.x} ${anchor2.y}`}
                      fill="none"
                      stroke={palette.rope}
                      strokeWidth={2.25}
                      strokeDasharray="5 4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                    <circle cx={drag.cursorX} cy={drag.cursorY} r={5.5} fill={palette.rope} stroke="#ffffff" strokeWidth={2} />
                  </>
                );
              })()
            ))}
        </g>

        {/* Layer 7: starter-circle hit targets */}
        <g id="layer-circle-targets">
          {!drag.active &&
            (awaitingNewPathCircle || paths.length === 0) &&
            circles.map((c) => (
              <circle
                key={`starter${c.key}`}
                className="grid-circle-starter cursor-pointer"
                data-col={c.col}
                data-row={c.row}
                cx={c.x}
                cy={c.y}
                r={Math.max(c.r + 4, 16)}
                fill="transparent"
              />
            ))}
        </g>
      </svg>
    </div>
  );
}

/** SVG path along a wrapped cycle's arc on its circle, in the wrap
 * direction. Null for degenerate arcs (no visible wrap to highlight). */
function cycleHighlightPath(arc: LoopArc): string | null {
  const TWO_PI = Math.PI * 2;
  if (arc.delta < 1e-4 || Math.abs(arc.delta - TWO_PI) < 1e-4) return null;
  const r = arc.circle.r.toFixed(3);
  const p1 = {
    x: (arc.circle.x + arc.circle.r * Math.cos(arc.aIn)).toFixed(3),
    y: (arc.circle.y + arc.circle.r * Math.sin(arc.aIn)).toFixed(3),
  };
  const p2 = {
    x: (arc.circle.x + arc.circle.r * Math.cos(arc.aOut)).toFixed(3),
    y: (arc.circle.y + arc.circle.r * Math.sin(arc.aOut)).toFixed(3),
  };
  const largeArcFlag = arc.delta > Math.PI ? 1 : 0;
  const sweepFlag = arc.dir === "CW" ? 1 : 0;
  return `M ${p1.x} ${p1.y} A ${r} ${r} 0 ${largeArcFlag} ${sweepFlag} ${p2.x} ${p2.y}`;
}

function PathShape({
  path,
  compiled,
  dimmed = false,
}: {
  path: StyledPath;
  compiled: CompiledLoop;
  dimmed?: boolean;
}) {
  return (
    <path
      data-select-path={path.id}
      d={compiled.d}
      fill={path.fillEnabled ? resolveInk(path.fill) : "none"}
      fillRule="nonzero"
      stroke={hasStroke(path) ? resolveInk(path.stroke) : "none"}
      strokeWidth={hasStroke(path) ? path.strokeWidth : 0}
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity={dimmed ? 0.35 : 1}
      className="cursor-pointer"
    />
  );
}
