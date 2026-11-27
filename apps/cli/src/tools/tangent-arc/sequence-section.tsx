import { Button } from "@/components/ui/button";
import type { LoopNode } from "./engine/loop.ts";

export function sequenceText(nodes: LoopNode[]): string {
  return nodes.map((n) => `(${n.col},${n.row}):${n.dir}`).join(" -> ");
}

export function SequenceSectionBody({
  nodes,
  pathName,
}: {
  nodes: LoopNode[];
  pathName: string | null;
}) {
  const text = pathName && nodes.length > 0 ? sequenceText(nodes) : "(empty)";
  return (
    <div className="flex flex-col gap-2">
      <div className="flex items-center justify-between">
        <span className="rounded bg-secondary px-1.5 py-0.5 font-mono text-[10px] text-muted-foreground">
          {pathName ?? "None"}
        </span>
        <Button
          variant="ghost"
          size="sm"
          className="h-6 px-2 font-mono text-[11px]"
          onClick={() => navigator.clipboard.writeText(text)}
        >
          Copy
        </Button>
      </div>
      <div
        data-sequence-readout
        className="max-h-28 select-text overflow-y-auto break-all rounded-lg border border-border bg-secondary p-2.5 font-mono text-[11px] leading-relaxed"
      >
        {text}
      </div>
    </div>
  );
}
