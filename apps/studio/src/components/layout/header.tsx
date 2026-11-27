import { Link } from "react-router";
import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbLink,
  BreadcrumbList,
  BreadcrumbPage,
  BreadcrumbSeparator,
} from "@/components/ui/breadcrumb";
import { ModeToggle } from "../mode-toggle";
import { cn } from "@/lib/utils";
import type { ToolEntry } from "../../tools/registry";
import { HEADER_H, PANE_W } from "./vars";

// The favicon's 13 glyph-grid cells, drawn standalone in currentColor —
// no tile behind them (public/favicon.svg carries the boxed variant).
const CELLS: Array<[number, number]> = [
  [23, 23], [61, 23], [99, 23], [137, 23],
  [23, 61], [61, 61], [99, 61],
  [23, 99], [61, 99], [137, 99],
  [23, 137], [99, 137], [137, 137],
];

function Logo() {
  return (
    <Link to="/" aria-label="Mosaic — Tools home" className="block">
      <svg className="size-6" viewBox="0 0 192 192" fill="currentColor" aria-hidden>
        {CELLS.map(([x, y]) => (
          <rect key={`${x}.${y}`} x={x} y={y} width={32} height={32} rx={2} />
        ))}
      </svg>
    </Link>
  );
}

export function StudioHeader({ tool }: { tool?: ToolEntry | undefined }) {
  return (
    <header className={cn("flex shrink-0 border-b", HEADER_H)}>
      <div className={cn("flex shrink-0 items-center gap-2.5 border-r px-4", PANE_W)}>
        <Logo />
        <h1 className="text-sm font-semibold leading-none tracking-tight">Mosaic</h1>
      </div>
      <div className="flex min-w-0 flex-1 items-center px-4">
        <Breadcrumb>
          <BreadcrumbList className="font-mono text-xs">
            <BreadcrumbItem>
              {tool ? (
                <BreadcrumbLink asChild>
                  <Link to="/">Tools</Link>
                </BreadcrumbLink>
              ) : (
                <BreadcrumbPage>Tools</BreadcrumbPage>
              )}
            </BreadcrumbItem>
            {tool && (
              <>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>{tool.title}</BreadcrumbPage>
                </BreadcrumbItem>
              </>
            )}
          </BreadcrumbList>
        </Breadcrumb>
        <div className="ml-auto">
          <ModeToggle />
        </div>
      </div>
    </header>
  );
}
