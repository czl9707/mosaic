import type { LoopNode } from "./loop.ts";

export interface PathStyle {
  fill: string;
  fillEnabled: boolean;
  stroke: string;
  strokeEnabled: boolean;
  strokeWidth: number;
}

export interface PathObject {
  id: string;
  name: string;
  /** Always closed: nodes[0] === nodes[nodes.length − 1] by col/row/dir. */
  nodes: LoopNode[];
  visible: boolean;
}

export interface StyledPath extends PathObject, PathStyle {}

/** Zero width means no stroke: the width slider's 0 doubles as the
 * stroke on/off control, on the canvas, in previews, and in exports. */
export function hasStroke(p: { strokeEnabled: boolean; strokeWidth: number }): boolean {
  return p.strokeEnabled && p.strokeWidth > 0;
}

interface Snapshot {
  paths: StyledPath[];
  activePathId: string | null;
}

export interface PathsState {
  paths: StyledPath[];
  activePathId: string | null;
  undoStack: Snapshot[];
  redoStack: Snapshot[];
  nextPathNumber: number;
}

export function newPathsState(): PathsState {
  return { paths: [], activePathId: null, undoStack: [], redoStack: [], nextPathNumber: 1 };
}

const deepClone = <T>(value: T): T => JSON.parse(JSON.stringify(value)) as T;

function snapshotOf(state: PathsState): Snapshot {
  return deepClone({ paths: state.paths, activePathId: state.activePathId });
}

function withUndo(state: PathsState): PathsState {
  const undoStack = [...state.undoStack, snapshotOf(state)].slice(-60);
  return { ...state, undoStack, redoStack: [] };
}

function setPaths(state: PathsState, paths: StyledPath[], activePathId: string | null): PathsState {
  return { ...state, paths, activePathId };
}

export function createPath(state: PathsState, col: number, row: number, style: PathStyle): PathsState {
  const withHistory = withUndo(state);
  const path: StyledPath = {
    id: `path_${withHistory.nextPathNumber}`,
    name: `Path ${withHistory.nextPathNumber}`,
    nodes: [
      { col, row, dir: "CW" },
      { col, row, dir: "CW" },
    ],
    visible: true,
    ...style,
  };
  return {
    ...setPaths(withHistory, [...withHistory.paths, path], path.id),
    nextPathNumber: withHistory.nextPathNumber + 1,
  };
}

export function applyNodes(state: PathsState, pathId: string, nodes: LoopNode[]): PathsState {
  const withHistory = withUndo(state);
  return setPaths(
    withHistory,
    withHistory.paths.map((p) => (p.id === pathId ? { ...p, nodes: deepClone(nodes) } : p)),
    withHistory.activePathId,
  );
}

/** Replaces every path with `paths` (fresh ids, default style, first path
 * active) — the import path for a whole-document paste. An empty list
 * clears the canvas. */
export function replaceAllPaths(
  state: PathsState,
  paths: { name: string; nodes: LoopNode[] }[],
  style: PathStyle,
): PathsState {
  const withHistory = withUndo(state);
  let n = withHistory.nextPathNumber;
  const replaced = paths.map((p) => ({
    id: `path_${n++}`,
    name: p.name,
    nodes: deepClone(p.nodes),
    visible: true,
    ...style,
  }));
  return {
    ...setPaths(withHistory, replaced, replaced[0]?.id ?? null),
    nextPathNumber: n,
  };
}

export function deletePath(state: PathsState, pathId: string): PathsState {
  const withHistory = withUndo(state);
  const paths = withHistory.paths.filter((p) => p.id !== pathId);
  const activePathId =
    withHistory.activePathId === pathId ? (paths[0]?.id ?? null) : withHistory.activePathId;
  return setPaths(withHistory, paths, activePathId);
}

export function setActivePath(state: PathsState, pathId: string): PathsState {
  return { ...state, activePathId: pathId };
}

export function togglePathVisible(state: PathsState, pathId: string): PathsState {
  return setPaths(
    state,
    state.paths.map((p) => (p.id === pathId ? { ...p, visible: !p.visible } : p)),
    state.activePathId,
  );
}

export function clearAllPaths(state: PathsState): PathsState {
  const withHistory = withUndo(state);
  return setPaths(withHistory, [], null);
}

export function updatePathStyle(state: PathsState, pathId: string, style: Partial<PathStyle>): PathsState {
  const withHistory = withUndo(state);
  return setPaths(
    withHistory,
    withHistory.paths.map((p) => (p.id === pathId ? { ...p, ...style } : p)),
    withHistory.activePathId,
  );
}

export function undo(state: PathsState): PathsState {
  if (state.undoStack.length === 0) return state;
  const undoStack = [...state.undoStack];
  const previous = undoStack.pop() as Snapshot;
  return {
    ...state,
    ...deepClone(previous),
    undoStack,
    redoStack: [...state.redoStack, snapshotOf(state)],
  };
}

export function redo(state: PathsState): PathsState {
  if (state.redoStack.length === 0) return state;
  const redoStack = [...state.redoStack];
  const next = redoStack.pop() as Snapshot;
  return {
    ...state,
    ...deepClone(next),
    undoStack: [...state.undoStack, snapshotOf(state)],
    redoStack,
  };
}
