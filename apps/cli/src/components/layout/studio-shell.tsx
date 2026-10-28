import { useCallback } from "react";
import { useNavigate, useParams } from "react-router";
import type { LoadedTool } from "mosaic/tool-loading";
import type { StudioTool } from "../../studio";
import { StudioHeader } from "./header";
import { ToolSidebar } from "./left-sidebar";

/**
 * The chrome every page shares: header and Tools sidebar live here, above
 * the router, so they never remount when the route changes. The shell sits
 * on both routes (see App), so a toolName param only exists on tool pages —
 * the home breadcrumb stays a bare "tools". Pages receive the resolved Tool.
 */
export function StudioShell({ tools, toolsRoot, children }: {
  tools: StudioTool[];
  toolsRoot: string;
  children: (tool: LoadedTool | undefined) => React.ReactNode;
}) {
  const { toolName } = useParams();
  const navigate = useNavigate();
  const onSelect = useCallback(
    (name: string) => {
      navigate(`/tools/${encodeURIComponent(name)}`);
    },
    [navigate],
  );

  // Deep links resolve before discovery finishes, so an unmatched param
  // falls back to the first Tool.
  const tool = toolName ? (tools.find((t) => t.name === toolName) ?? tools[0]) : undefined;

  return (
    <div className="flex h-screen flex-col">
      <StudioHeader tool={tool} />
      <div className="flex min-h-0 flex-1">
        <ToolSidebar tools={tools} currentRoot={toolsRoot} selectedName={tool?.name} onSelect={onSelect} />
        {children(tool)}
      </div>
    </div>
  );
}
