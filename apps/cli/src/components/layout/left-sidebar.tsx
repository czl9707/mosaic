import { useLayoutEffect, useRef, useState, type RefObject } from "react";
import { Accordion } from "@/components/ui/accordion";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import type { StudioTool } from "../../studio";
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
          .map((s, i) => (i < segments.length - keep ? initial(s) : s))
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

// A Tool row carries its folder path on the right, clamped; no status icon —
// findings surface as a toast, never as row chrome.
function ToolRow({ tool, selectedName, onSelect }: {
  tool: StudioTool;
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
        <span className="truncate">{tool.displayName}</span>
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

function ToolList({ tools, selectedName, onSelect }: {
  tools: StudioTool[];
  selectedName: string | undefined;
  onSelect: (name: string) => void;
}) {
  return (
    <ul className="flex flex-col">
      {tools.map((t) => (
        <ToolRow key={t.path} tool={t} selectedName={selectedName} onSelect={onSelect} />
      ))}
    </ul>
  );
}

/**
 * The registry's roots, grouped: the opened root is what the user is working
 * on (open by default); every other registered root stays one click away.
 * Only the opened root is watched, so the split is also the live-reload
 * boundary (docs/studio.md §1).
 */
export function ToolSidebar({ tools, currentRoot, selectedName, onSelect }: {
  tools: StudioTool[];
  currentRoot: string;
  selectedName: string | undefined;
  onSelect: (name: string) => void;
}) {
  const prefix = `${currentRoot}/`;
  const current = tools.filter((t) => t.path.startsWith(prefix));
  const others = tools.filter((t) => !t.path.startsWith(prefix));
  const rowProps = { selectedName, onSelect };
  return (
    <aside className={cn("flex shrink-0 flex-col border-r", PANE_W)}>
      <div className={cn("flex shrink-0 items-center border-b pl-4 pr-2", ROW_H)}>
        <span className="text-[11px] font-medium uppercase tracking-widest text-muted-foreground">
          Tools
        </span>
      </div>
      <ScrollArea className="min-h-0 flex-1">
        {/* Radix's viewport is a table layout sizing to the widest child;
            pin the groups to the pane budget so the clamped path column
            truncates instead of stretching the rows. */}
        <div className={PANE_W}>
          <Accordion title="Current working dir" defaultOpen>
            {current.length > 0 ? (
              <ToolList tools={current} {...rowProps} />
            ) : (
              <p className="px-4 pb-3 text-xs text-muted-foreground">No Tools in this root yet.</p>
            )}
          </Accordion>
          {others.length > 0 && (
            <Accordion title="Other directories" defaultOpen={false}>
              <ToolList tools={others} {...rowProps} />
            </Accordion>
          )}
        </div>
      </ScrollArea>
    </aside>
  );
}
