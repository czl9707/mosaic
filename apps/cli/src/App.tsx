import { createContext, useContext, useEffect, useRef, useState } from "react";
import { RouterProvider, createBrowserRouter } from "react-router";
import { Studio, type StudioTool } from "./studio";
import { ToolsIndex } from "./tools-index";
import { StudioShell } from "./components/layout/studio-shell";
import { createToolLoader } from "./helper/tool-loader.ts";
import { byName } from "./helper/tool-discovery.ts";
import { groups as initialGroups, toolsRoot, type ToolGroup } from "virtual:mosaic-tools";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/theme-provider";

function upsertByName(prev: StudioTool[], tool: StudioTool): StudioTool[] {
  const i = prev.findIndex((t) => t.name === tool.name);
  if (i === -1) return [...prev, tool].sort(byName);
  const next = [...prev];
  next[i] = tool;
  return next;
}

// Live discovery state for the route elements: the router and its routes are
// created once at module scope, so changing tools flows through context.
const StudioCtx = createContext<{ tools: StudioTool[]; toolsRoot: string }>({
  tools: [],
  toolsRoot,
});

function IndexPage() {
  const { tools, toolsRoot: root } = useContext(StudioCtx);
  return (
    <StudioShell tools={tools} toolsRoot={root}>
      {() => <ToolsIndex />}
    </StudioShell>
  );
}

function ToolPage() {
  const { tools, toolsRoot: root } = useContext(StudioCtx);
  return (
    <StudioShell tools={tools} toolsRoot={root}>
      {(tool) => <Studio tools={tools} tool={tool} />}
    </StudioShell>
  );
}

// A data router: the Control panel's edit blocker (react-router useBlocker)
// only runs under one.
const router = createBrowserRouter([
  { path: "/", element: <IndexPage /> },
  { path: "/tools/:toolName", element: <ToolPage /> },
]);

/**
 * App-level orchestration: all live reload goes through ?t= re-imports, so
 * the Studio page never remounts and Control values survive an edit to
 * tool.ts. Header and sidebar sit on both routes via StudioShell.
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
    hot.on("mosaic:tools-changed", onToolsChanged);
    hot.on("mosaic:tool-changed", onToolChanged);
    return () => {
      hot.off("mosaic:tools-changed", onToolsChanged);
      hot.off("mosaic:tool-changed", onToolChanged);
    };
  }, [loader]);

  return (
    <StudioCtx.Provider value={{ tools, toolsRoot }}>
      <ThemeProvider defaultTheme="system">
        <TooltipProvider delayDuration={200}>
          <RouterProvider router={router} />
          <Toaster position="bottom-center" />
        </TooltipProvider>
      </ThemeProvider>
    </StudioCtx.Provider>
  );
}
