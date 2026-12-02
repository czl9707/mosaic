import { describe, expect, it } from "vitest";
import { parsePathsJson, pathsJson, type SerializedPath } from "./sequence-section";
import type { LoopNode } from "./engine/loop";

const node = (col: number, row: number, dir: LoopNode["dir"]): LoopNode => ({ col, row, dir });

const closed = (...open: LoopNode[]): LoopNode[] => [...open, open[0]];

const path = (name: string, ...open: LoopNode[]): SerializedPath => ({ name, nodes: closed(...open) });

describe("pathsJson round-trip", () => {
  it("round-trips through parsePathsJson", () => {
    const paths = [path("Path 1", node(2, 1, "CW"), node(3, 1, "CCW")), path("Path 2", node(0, 0, "CCW"))];
    const result = parsePathsJson(pathsJson(paths));
    expect(result).toEqual({ ok: true, paths });
  });
});

describe("parsePathsJson", () => {
  it("accepts multiple paths", () => {
    const text = JSON.stringify([
      { name: "A", nodes: closed(node(0, 0, "CW"), node(1, 0, "CCW")) },
      { name: "B", nodes: closed(node(2, 2, "CW")) },
    ]);
    expect(parsePathsJson(text)).toEqual({
      ok: true,
      paths: [path("A", node(0, 0, "CW"), node(1, 0, "CCW")), path("B", node(2, 2, "CW"))],
    });
  });

  it("accepts an empty array as clear-the-canvas", () => {
    expect(parsePathsJson("[]")).toEqual({ ok: true, paths: [] });
  });

  it("defaults a missing name", () => {
    const text = '[{"nodes":[{"col":0,"row":0,"dir":"CW"},{"col":1,"row":0,"dir":"CW"},{"col":0,"row":0,"dir":"CW"}]}]';
    expect(parsePathsJson(text)).toEqual({ ok: true, paths: [path("Path 1", node(0, 0, "CW"), node(1, 0, "CW"))] });
  });

  it("rejects invalid JSON and non-arrays", () => {
    expect(parsePathsJson("not json")).toEqual({ ok: false, error: "Invalid JSON" });
    expect(parsePathsJson("{}")).toEqual({ ok: false, error: "Expected a JSON array of paths" });
  });

  it("rejects a non-object path entry", () => {
    expect(parsePathsJson("[3]")).toEqual({ ok: false, error: "Each path must be an object with name and nodes" });
  });

  it("rejects a non-string name", () => {
    expect(parsePathsJson('[{"name":3,"nodes":[]}]')).toEqual({ ok: false, error: "Path name must be a string" });
  });

  it("rejects node-level problems under the path's name", () => {
    expect(parsePathsJson('[{"name":"A","nodes":[{"col":0.5,"row":0,"dir":"CW"}]}]').ok).toBe(false);
    const open = '[{"name":"A","nodes":[{"col":0,"row":0,"dir":"CW"},{"col":1,"row":0,"dir":"CW"}]}]';
    expect(parsePathsJson(open)).toEqual({
      ok: false,
      error: "A: sequence must be closed — last node repeats the first",
    });
  });
});
