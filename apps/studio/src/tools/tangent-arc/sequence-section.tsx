import { useEffect, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import type { LoopNode } from "./engine/loop.ts";

export interface SerializedPath {
  name: string;
  nodes: LoopNode[];
}

/** The whole document as one JSON blob: every path's name and closed node
 * sequence. Pasting a valid blob back replaces all paths on the canvas. */
export function pathsJson(paths: SerializedPath[]): string {
  return JSON.stringify(paths);
}

export type PathsParseResult =
  | { ok: true; paths: SerializedPath[] }
  | { ok: false; error: string };

type NodesResult = { ok: true; nodes: LoopNode[] } | { ok: false; error: string };

function parseClosedNodes(value: unknown, label: string): NodesResult {
  if (!Array.isArray(value) || value.length < 2) {
    return { ok: false, error: `${label}: expected an array of at least 2 nodes` };
  }
  const nodes: LoopNode[] = [];
  for (const entry of value) {
    if (typeof entry !== "object" || entry === null) {
      return { ok: false, error: `${label}: each node must be an object with col, row, dir` };
    }
    const { col, row, dir } = entry as Record<string, unknown>;
    if (!Number.isInteger(col) || !Number.isInteger(row)) {
      return { ok: false, error: `${label}: col and row must be integers` };
    }
    if (dir !== "CW" && dir !== "CCW") {
      return { ok: false, error: `${label}: dir must be "CW" or "CCW"` };
    }
    nodes.push({ col: col as number, row: row as number, dir });
  }
  const first = nodes[0];
  const last = nodes[nodes.length - 1];
  if (first.col !== last.col || first.row !== last.row || first.dir !== last.dir) {
    return { ok: false, error: `${label}: sequence must be closed — last node repeats the first` };
  }
  return { ok: true, nodes };
}

/** Parses the all-paths document JSON: an array of
 * `{ name?, nodes }` entries, each nodes array a closed
 * `{ col, row, dir }` sequence matching the store's invariant. */
export function parsePathsJson(text: string): PathsParseResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return { ok: false, error: "Invalid JSON" };
  }
  if (!Array.isArray(parsed)) {
    return { ok: false, error: "Expected a JSON array of paths" };
  }
  const paths: SerializedPath[] = [];
  for (const entry of parsed) {
    if (typeof entry !== "object" || entry === null) {
      return { ok: false, error: "Each path must be an object with name and nodes" };
    }
    const { name, nodes } = entry as Record<string, unknown>;
    if (name !== undefined && typeof name !== "string") {
      return { ok: false, error: "Path name must be a string" };
    }
    const label = typeof name === "string" && name.length > 0 ? name : `Path ${paths.length + 1}`;
    const result = parseClosedNodes(nodes, label);
    if (!result.ok) return result;
    paths.push({ name: label, nodes: result.nodes });
  }
  return { ok: true, paths };
}

export function SequenceSectionBody({
  paths,
  onImport,
}: {
  paths: SerializedPath[];
  onImport?: (paths: SerializedPath[]) => void;
}) {
  const canonical = pathsJson(paths);
  const [draft, setDraft] = useState(canonical);
  const [edited, setEdited] = useState(false);
  useEffect(() => {
    if (!edited) setDraft(canonical);
  }, [canonical, edited]);

  const applyImport = (imported: SerializedPath[]) => {
    if (!onImport) return;
    setEdited(false);
    if (pathsJson(imported) === canonical) {
      setDraft(canonical);
      return;
    }
    onImport(imported);
  };

  // Pasting into the box is the import gesture: a valid document replaces
  // all paths immediately; anything else falls through to a normal paste so
  // the text can be hand-edited.
  const onPaste = (e: React.ClipboardEvent<HTMLTextAreaElement>) => {
    if (!onImport) return;
    const result = parsePathsJson(e.clipboardData.getData("text/plain"));
    if (result.ok) {
      e.preventDefault();
      applyImport(result.paths);
    }
  };

  const onBlur = () => {
    if (!edited || !onImport || draft === canonical) return;
    const result = parsePathsJson(draft);
    if (result.ok) {
      applyImport(result.paths);
    } else {
      toast(result.error);
    }
  };

  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
          {paths.length} {paths.length === 1 ? "path" : "paths"}
        </span>
        <Button
          variant="ghost"
          size="sm"
          className="h-6 px-2 font-mono text-[11px]"
          onClick={() => navigator.clipboard.writeText(canonical)}
        >
          Copy
        </Button>
      </div>
      <Textarea
        value={draft}
        onChange={(e) => {
          setDraft(e.target.value);
          setEdited(true);
        }}
        onPaste={onPaste}
        onBlur={onBlur}
        spellCheck={false}
        placeholder='Paste paths JSON, e.g. [{"name":"Path 1","nodes":[{"col":2,"row":1,"dir":"CW"},…]}]'
        className="h-32 resize-none font-mono text-[11px] [scrollbar-gutter:stable]"
      />
    </div>
  );
}
