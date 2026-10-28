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
import type { LoadedTool } from "mosaic/tool-loading";
import { HEADER_H, PANE_W } from "./vars";

// The wordmark is set in mosaic particles: every letter is a 5x5 grid of
// small squares — the favicon's cells, arranged into glyphs. One shared
// SVG colored by currentColor keeps it theme-agnostic.
const GLYPHS: Record<string, string[]> = {
  M: ["X...X", "XX.XX", "X.X.X", "X...X", "X...X"],
  O: [".XXX.", "X...X", "X...X", "X...X", ".XXX."],
  S: [".XXXX", "X....", ".XXX.", "....X", "XXXX."],
  A: [".XXX.", "X...X", "XXXXX", "X...X", "X...X"],
  I: ["XXXXX", "..X..", "..X..", "..X..", "XXXXX"],
  C: [".XXXX", "X....", "X....", "X....", ".XXXX"],
};
const CELL = 3;
const GAP = 1;
const LETTER_GAP = 4;

function Wordmark() {
  const letters = [..."MOSAIC"];
  const letterW = 5 * CELL + 4 * GAP;
  const width = letters.length * letterW + (letters.length - 1) * LETTER_GAP;
  const height = 5 * CELL + 4 * GAP;
  return (
    <Link to="/" aria-label="Mosaic — Tools home" className="block">
      <svg width={width} height={height} viewBox={`0 0 ${width} ${height}`} fill="currentColor" aria-hidden>
        {letters.flatMap((letter, li) => {
          const originX = li * (letterW + LETTER_GAP);
          return GLYPHS[letter].flatMap((row, y) =>
            [...row].map((cell, x) =>
              cell === "X" ? (
                <rect
                  key={`${li}.${x}.${y}`}
                  x={originX + x * (CELL + GAP)}
                  y={y * (CELL + GAP)}
                  width={CELL}
                  height={CELL}
                  rx={0.5}
                />
              ) : null,
            ),
          );
        })}
      </svg>
    </Link>
  );
}

export function StudioHeader({ tool }: { tool?: LoadedTool | undefined }) {
  return (
    <header className={cn("flex shrink-0 border-b", HEADER_H)}>
      <div className={cn("flex shrink-0 items-center border-r px-4", PANE_W)}>
        <Wordmark />
      </div>
      <div className="flex min-w-0 flex-1 items-center px-4">
        <Breadcrumb>
          <BreadcrumbList className="font-mono text-xs">
            <BreadcrumbItem>
              {tool ? (
                <BreadcrumbLink asChild>
                  <Link to="/">tools</Link>
                </BreadcrumbLink>
              ) : (
                <BreadcrumbPage>tools</BreadcrumbPage>
              )}
            </BreadcrumbItem>
            {tool && (
              <>
                <BreadcrumbSeparator />
                <BreadcrumbItem>
                  <BreadcrumbPage>{tool.displayName}</BreadcrumbPage>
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
