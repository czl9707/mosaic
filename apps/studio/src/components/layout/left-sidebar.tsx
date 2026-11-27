import { Accordion } from "@/components/ui/accordion";
import { ScrollArea } from "@/components/ui/scroll-area";
import { cn } from "@/lib/utils";
import type { ToolEntry } from "../../tools/registry";
import { PANE_W } from "./vars";

function ToolRow({ tool, selectedName, onSelect }: {
  tool: ToolEntry;
  selectedName: string | undefined;
  onSelect: (name: string) => void;
}) {
  return (
    <li>
      <button
        type="button"
        onClick={() => onSelect(tool.name)}
        className={cn(
          "flex w-full items-center overflow-hidden px-4 py-2 text-left font-mono text-xs hover:bg-accent",
          tool.name === selectedName && "bg-accent",
        )}
      >
        <span className="truncate">{tool.title}</span>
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
