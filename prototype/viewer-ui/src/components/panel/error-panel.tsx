import { Badge } from "@/components/ui/badge";
import { Separator } from "@/components/ui/separator";
import type { MockTool } from "@/lib/mock";

// A broken Tool is data: findings render in place, the Viewer stays alive.
export function ErrorPanel({ tool, className }: { tool: MockTool; className?: string }) {
  return (
    <div className={className}>
      <div className="flex items-center gap-2 px-4 py-3">
        <span className="text-sm font-medium text-destructive">Validation failed</span>
        <Badge variant="destructive" className="font-mono">{tool.errors.length}</Badge>
      </div>
      <Separator />
      <ul className="flex flex-col gap-3 px-4 py-3">
        {tool.errors.map((err, i) => (
          <li key={i} className="flex flex-col gap-1">
            <div className="flex items-center gap-2">
              <Badge variant="outline" className="font-mono text-[10px] text-destructive border-destructive/40">{err.rule}</Badge>
              {err.control && <span className="font-mono text-xs text-muted-foreground">{err.control}</span>}
            </div>
            <p className="text-xs leading-relaxed text-muted-foreground">{err.message}</p>
          </li>
        ))}
      </ul>
      <Separator />
      <p className="px-4 py-3 text-xs text-muted-foreground">
        Fix these in <span className="font-mono">tool.ts</span>, then re-run <span className="font-mono">blocks validate {tool.name}</span>.
      </p>
    </div>
  );
}
