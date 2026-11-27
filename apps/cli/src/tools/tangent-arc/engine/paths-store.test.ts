import { describe, expect, it } from "vitest";
import {
  applyNodes,
  clearAllPaths,
  createPath,
  deletePath,
  newPathsState,
  redo,
  setActivePath,
  togglePathVisible,
  undo,
  updatePathStyle,
  type PathStyle,
} from "./paths-store";
import type { LoopNode } from "./loop";

const node = (col: number, row: number, dir: LoopNode["dir"]): LoopNode => ({ col, row, dir });

const inkStyle: PathStyle = {
  fill: "#18181B",
  fillEnabled: true,
  stroke: "#18181B",
  strokeEnabled: false,
  strokeWidth: 2.5,
};

describe("paths-store — createPath", () => {
  it("appends a single-circle path and makes it active", () => {
    const state = createPath(newPathsState(), 2, 3, inkStyle);
    expect(state.paths).toHaveLength(1);
    expect(state.activePathId).toBe(state.paths[0].id);
    expect(state.paths[0].nodes).toEqual([node(2, 3, "CW"), node(2, 3, "CW")]);
  });

  it("is undoable: undo restores the previous path set, redo reapplies", () => {
    const empty = newPathsState();
    const state = createPath(empty, 2, 3, inkStyle);
    const undone = undo(state);
    expect(undone.paths).toHaveLength(0);
    expect(undone.activePathId).toBeNull();
    const redone = redo(undone);
    expect(redone.paths).toHaveLength(1);
    expect(redone.paths[0].nodes).toEqual([node(2, 3, "CW"), node(2, 3, "CW")]);
  });

  it("clears the redo stack when a new edit follows an undo", () => {
    const one = createPath(newPathsState(), 0, 0, inkStyle);
    const two = createPath(one, 1, 1, inkStyle);
    const undone = undo(two);
    expect(undone.paths).toHaveLength(1);
    const edited = createPath(undone, 2, 2, inkStyle);
    expect(redo(edited).paths).toHaveLength(edited.paths.length);
  });
});

describe("paths-store — snapshots are isolated", () => {
  it("never lets later edits leak into an undo snapshot", () => {
    const one = createPath(newPathsState(), 0, 0, inkStyle);
    const two = createPath(one, 1, 1, inkStyle);
    const edited = applyNodes(two, two.paths[0].id, [
      node(0, 0, "CW"),
      node(3, 3, "CCW"),
      node(0, 0, "CW"),
    ]);
    const restored = undo(edited);
    const first = restored.paths[0];
    expect(first.nodes).toEqual([node(0, 0, "CW"), node(0, 0, "CW")]);
  });
});

describe("paths-store — applyNodes", () => {
  it("commits a wrap and is undoable", () => {
    const created = createPath(newPathsState(), 0, 0, inkStyle);
    const wrapped = applyNodes(created, created.paths[0].id, [
      node(0, 0, "CW"),
      node(1, 0, "CCW"),
      node(0, 0, "CW"),
    ]);
    expect(wrapped.paths[0].nodes).toEqual([
      node(0, 0, "CW"),
      node(1, 0, "CCW"),
      node(0, 0, "CW"),
    ]);
    expect(undo(wrapped).paths[0].nodes).toEqual([node(0, 0, "CW"), node(0, 0, "CW")]);
  });
});

describe("paths-store — deletePath", () => {
  it("falls back to the first remaining path when the active one dies", () => {
    const one = createPath(newPathsState(), 0, 0, inkStyle);
    const two = createPath(one, 1, 1, inkStyle);
    const after = deletePath(two, two.activePathId!);
    expect(after.paths).toHaveLength(1);
    expect(after.activePathId).toBe(after.paths[0].id);
  });

  it("ends with no active path when the last path dies", () => {
    const one = createPath(newPathsState(), 0, 0, inkStyle);
    const after = deletePath(one, one.activePathId!);
    expect(after.paths).toHaveLength(0);
    expect(after.activePathId).toBeNull();
  });
});

describe("paths-store — setActivePath", () => {
  it("switches the active path without touching history", () => {
    const one = createPath(newPathsState(), 0, 0, inkStyle);
    const two = createPath(one, 1, 1, inkStyle);
    const switched = setActivePath(two, two.paths[0].id);
    expect(switched.activePathId).toBe(two.paths[0].id);
    expect(switched.undoStack).toEqual(two.undoStack);
    expect(switched.redoStack).toEqual(two.redoStack);
  });
});

describe("paths-store — togglePathVisible", () => {
  it("flips visibility without pushing an undo entry", () => {
    const one = createPath(newPathsState(), 0, 0, inkStyle);
    const hidden = togglePathVisible(one, one.paths[0].id);
    expect(hidden.paths[0].visible).toBe(false);
    expect(hidden.undoStack).toEqual(one.undoStack);
    expect(hidden.redoStack).toEqual(one.redoStack);
  });
});

describe("paths-store — clearAllPaths", () => {
  it("empties everything and is undoable", () => {
    const one = createPath(newPathsState(), 0, 0, inkStyle);
    const two = createPath(one, 1, 1, inkStyle);
    const cleared = clearAllPaths(two);
    expect(cleared.paths).toHaveLength(0);
    expect(cleared.activePathId).toBeNull();
    const restored = undo(cleared);
    expect(restored.paths).toHaveLength(2);
    expect(restored.activePathId).toBe(two.activePathId);
  });
});

describe("paths-store — updatePathStyle", () => {
  it("edits the active path's style and is undoable", () => {
    const one = createPath(newPathsState(), 0, 0, inkStyle);
    const styled = updatePathStyle(one, one.paths[0].id, {
      fill: "#e0873a",
      fillEnabled: true,
      strokeEnabled: true,
    });
    expect(styled.paths[0].fill).toBe("#e0873a");
    expect(styled.paths[0].strokeEnabled).toBe(true);
    expect(styled.paths[0].strokeWidth).toBe(2.5);

    const restored = undo(styled);
    expect(restored.paths[0].fill).toBe("#18181B");
    expect(restored.paths[0].strokeEnabled).toBe(false);
  });
});
