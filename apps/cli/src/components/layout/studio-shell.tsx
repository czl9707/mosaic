import { useCallback } from "react";
import { useNavigate, useParams } from "react-router";
import type { ToolEntry } from "../../tools/registry";
import { StudioHeader } from "./header";
import { ToolSidebar } from "./left-sidebar";

/**
 * The chrome every page shares: header and Tools sidebar live here, above
 * the router, so they never remount when the route changes. Pages receive
 * the resolved Tool entry from the bundled registry.
 */
export function StudioShell({ tools, children }: {
  tools: ToolEntry[];
  children: (tool: ToolEntry | undefined) => React.ReactNode;
}) {
  const { toolName } = useParams();
  const navigate = useNavigate();
  const onSelect = useCallback(
    (name: string) => {
      navigate(`/tools/${encodeURIComponent(name)}`);
    },
    [navigate],
  );

  // Deep links resolve against the static registry; an unmatched param falls
  // back to the first Tool.
  const tool = toolName ? (tools.find((t) => t.name === toolName) ?? tools[0]) : undefined;

  return (
    <div className="flex h-screen flex-col">
      <StudioHeader tool={tool} />
      <div className="flex min-h-0 flex-1">
        <ToolSidebar tools={tools} selectedName={tool?.name} onSelect={onSelect} />
        {children(tool)}
      </div>
    </div>
  );
}
