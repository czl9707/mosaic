import {
  Breadcrumb,
  BreadcrumbItem,
  BreadcrumbList,
  BreadcrumbPage,
} from "@/components/ui/breadcrumb";
import { ModeToggle } from "../mode-toggle";
import { cn } from "@/lib/utils";
import type { LoadedTool } from "blocks/tool-loading";
import { HEADER_H, PANE_W } from "./vars";

export function StudioHeader({ tool }: { tool: LoadedTool | undefined }) {
  return (
    <header className={cn("flex shrink-0 border-b", HEADER_H)}>
      <div className={cn("flex shrink-0 items-center border-r px-4", PANE_W)}>
        <span className="text-sm font-semibold uppercase tracking-widest">Blocks</span>
      </div>
      <div className="flex min-w-0 flex-1 items-center px-4">
        {tool && (
          <Breadcrumb>
            <BreadcrumbList className="font-mono text-xs">
              <BreadcrumbItem>
                <BreadcrumbPage>{tool.name}</BreadcrumbPage>
              </BreadcrumbItem>
            </BreadcrumbList>
          </Breadcrumb>
        )}
        <div className="ml-auto">
          <ModeToggle />
        </div>
      </div>
    </header>
  );
}
