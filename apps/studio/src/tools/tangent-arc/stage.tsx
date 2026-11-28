import type { CompiledLoop, GridCircle } from "./engine/loop.ts";
import { computeGridRules } from "./engine/grid.ts";
import type { StyledPath } from "./engine/paths-store.ts";
import type { SnapCandidate } from "./engine/recipe.ts";
import { canvasPalette } from "../../components/canvas-theme.ts";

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
  paths,
  activePathId,
  drag,
  selected,
  awaitingNewPathCircle,
  onPointerDown,
  onPointerMove,
  onPointerUp,
  onDoubleClick,
  stageRef,
}: {
  circles: GridCircle[];
  showGuides: boolean;
  width: number;
  height: number;
  paths: CompiledPath[];
  activePathId: string | null;
  drag: DragState;
  selected: { pathId: string; nodeIdx: number } | null;
  awaitingNewPathCircle: boolean;
  onPointerDown: (e: React.PointerEvent<SVGSVGElement>) => void;
  onPointerMove: (e: React.PointerEvent<SVGSVGElement>) => void;
  onPointerUp: (e: React.PointerEvent<SVGSVGElement>) => void;
  onDoubleClick: (e: React.MouseEvent<SVGSVGElement>) => void;
  stageRef: React.RefObject<HTMLDivElement | null>;
}) {
  const activeCompiled = paths.find((p) => p.path.id === activePathId) ?? null;
  const rules = computeGridRules(circles);
  const palette = canvasPalette();

  return (
    <div ref={stageRef} className="relative h-full w-full overflow-hidden">
      <svg
        id="studio-canvas"
        data-testid="studio-canvas"
        className="block h-full w-full touch-none"
        style={{ backgroundColor: palette.background }}
        onPointerDown={onPointerDown}
        onPointerMove={onPointerMove}
        onPointerUp={onPointerUp}
        onPointerCancel={onPointerUp}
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

        {/* Layer 2: base matrix circles */}
        <g id="layer-grid-circles">
          {circles.map((c) => (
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

        {/* Layer 5: elastic edge hit zones + wrapped node beads */}
        <g id="layer-active-handles">
          {activeCompiled &&
            activeCompiled.compiled.valid &&
            !drag.active &&
            activeCompiled.compiled.edges.map((edge) =>
              edge.isCircleRing && edge.circle ? (
                <g key={`ring${edge.edgeIndex}`} className="elastic-edge-group cursor-grab" data-edge-index={edge.edgeIndex}>
                  <circle cx={edge.circle.x} cy={edge.circle.y} r={edge.circle.r} fill="none" stroke="transparent" strokeWidth={18} />
                  <circle cx={edge.circle.x + edge.circle.r} cy={edge.circle.y} r={4.5} fill="#ffffff" stroke={palette.accent} strokeWidth={2} />
                  <circle cx={edge.circle.x - edge.circle.r} cy={edge.circle.y} r={4.5} fill="#ffffff" stroke={palette.accent} strokeWidth={2} />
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
                  <circle
                    cx={(edge.p1.x + edge.p2.x) * 0.5}
                    cy={(edge.p1.y + edge.p2.y) * 0.5}
                    r={4.2}
                    fill="#ffffff"
                    stroke={palette.accent}
                    strokeWidth={2}
                  />
                </g>
              ),
            )}
          {activeCompiled &&
            activeCompiled.compiled.valid &&
            !drag.active &&
            activeCompiled.compiled.arcs.map((arc) => {
              const isSelected =
                selected?.pathId === activePathId && selected.nodeIdx === arc.nodeIndex;
              return (
                <circle
                  key={`bead${arc.nodeIndex}`}
                  className="wrapped-node-bead cursor-pointer"
                  data-node-index={arc.nodeIndex}
                  cx={arc.midPoint.x}
                  cy={arc.midPoint.y}
                  r={isSelected ? 5.5 : 3.5}
                  fill={isSelected ? palette.rope : palette.accent}
                  stroke="#ffffff"
                  strokeWidth={1.5}
                />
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
      fill={path.fillEnabled ? path.fill : "none"}
      fillRule="nonzero"
      stroke={path.strokeEnabled ? path.stroke : "none"}
      strokeWidth={path.strokeEnabled ? path.strokeWidth : 0}
      strokeLinecap="round"
      strokeLinejoin="round"
      opacity={dimmed ? 0.35 : 1}
      className="cursor-pointer"
    />
  );
}
