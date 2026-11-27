import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Accordion } from "@/components/ui/accordion";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import type { ToolEntry } from "../../tools/registry";
import { PANE_W, ROW_H } from "./vars";

// A segment keeps its identity when shortened: ".scratch" → ".s", not ".".
const initial = (segment: string) => (segment.startsWith(".") ? segment.slice(0, 2) : segment[0] ?? "");

/**
 * The folder path shortens leading segments to their first letter
 * ("/h/z/k/b/.s/book-of-shapes") — tail segments stay full — until the
 * string fits the column; the widest fitting form wins. Measurement is a
 * twin span, so no typography is guessed. The tooltip carries the full path.
 */
function useAbbreviatedPath(path: string, columnRef: RefObject<HTMLSpanElement | null>) {
  const [text, setText] = useState(path);
  useLayoutEffect(() => {
    const column = columnRef.current;
    if (!column) return;
    const measure = document.createElement("span");
    measure.className = "absolute invisible whitespace-nowrap font-mono text-[10px]";
    document.body.appendChild(measure);
    try {
      const segments = path.split("/");
      let best = path;
      for (let keep = segments.length; keep >= 1; keep--) {
        const candidate = segments
          .map((s: string, i: number) => (i < segments.length - keep ? initial(s) : s))
          .join("/");
        measure.textContent = candidate;
        best = candidate;
        if (measure.offsetWidth <= column.clientWidth) break;
      }
      setText(best);
    } finally {
      measure.remove();
    }
  }, [path, columnRef]);
  return text;
}

// A Tool row carries its folder path on the right, clamped.
function ToolRow({ tool, selectedName, onSelect }: {
  tool: ToolEntry;
  selectedName: string | undefined;
  onSelect: (name: string) => void;
}) {
  const pathRef = useRef<HTMLSpanElement>(null);
  const shownPath = useAbbreviatedPath(tool.path, pathRef);
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(tool.name)}
        title={tool.path}
        className={cn(
          "flex w-full items-center gap-2 overflow-hidden px-4 py-2 text-left font-mono text-xs hover:bg-accent",
          tool.name === selectedName && "bg-accent",
        )}
      >
        <span className="truncate">{tool.title}</span>
        <span
          ref={pathRef}
          className="min-w-0 flex-1 truncate text-right text-[10px] text-muted-foreground"
        >
          {shownPath}
        </span>
      </button>
    </li>
  );
}

/** One "Tools" section listing the bundled registry. */
export function ToolSidebar({ tools, selectedName, onSelect }: {
  tools: ToolEntry[];
  selectedName: string | undefined;
  onSelect: (name: string) => void;
}) {
  return (
    <aside className={cn("flex shrink-0 flex-col border-r", PANE_W)}>
      <div className={cn("flex shrink-0 items-center border-b pl-4 pr-2", ROW_H)}>
        <span className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
          Tools
        </span>
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <div className={PANE_W}>
          <Accordion title="Tools" defaultOpen>
            <ul className="flex flex-col">
              {tools.map((t) => (
                <ToolRow key={t.name} tool={t} selectedName={selectedName} onSelect={onSelect} />
              ))}
            </ul>
          </Accordion>
        </div>
      </ScrollArea>
    </aside>
  );
}
