import { useEffect, useRef, useState } from "react";
import { Studio, type StudioTool } from "./studio";
import { createToolLoader } from "./helper/tool-loader.ts";
import { byName } from "./helper/tool-discovery.ts";
import { groups as initialGroups, toolsRoot, type ToolGroup } from "virtual:blocks-tools";

function upsertByName(prev: StudioTool[], tool: StudioTool): StudioTool[] {
  const i = prev.findIndex((t) => t.name === tool.name);
  if (i === -1) return [...prev, tool].sort(byName);
  const next = [...prev];
  next[i] = tool;
  return next;
}

/**
 * App-level orchestration: all live reload goes through ?t= re-imports, so
 * the Studio page never remounts and Control values survive an edit to
 * tool.ts.
 */
export function App() {
  const [tools, setTools] = useState<StudioTool[]>([]);
  const [groups, setGroups] = useState<ToolGroup[]>(initialGroups);
  const loader = useRef(createToolLoader(toolsRoot)).current;

  useEffect(() => {
    let alive = true;
    void loader.loadAll(groups).then((loaded) => {
      if (alive) setTools(loaded);
    });
    return () => {
      alive = false;
    };
  }, [groups, loader]);

  useEffect(() => {
    const hot = import.meta.hot;
    if (!hot) return;
    const onToolsChanged = () => {
      void loader.rediscover().then(setGroups);
    };
    const onToolChanged = (data: { file: string }) => {
      void loader.reload(data.file).then((tool) => {
        if (tool) setTools((prev) => upsertByName(prev, tool));
      });
    };
    hot.on("blocks:tools-changed", onToolsChanged);
    hot.on("blocks:tool-changed", onToolChanged);
    return () => {
      hot.off("blocks:tools-changed", onToolsChanged);
      hot.off("blocks:tool-changed", onToolChanged);
    };
  }, [loader]);

  return <Studio tools={tools} toolsRoot={toolsRoot} />;
}
