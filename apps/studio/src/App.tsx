import { Suspense, createContext, useContext } from "react";
import { RouterProvider, createBrowserRouter } from "react-router";
import { ToolsIndex } from "./tools-index";
import { StudioShell } from "./components/layout/studio-shell";
import { TOOLS, type ToolEntry } from "./tools/registry";
import { TooltipProvider } from "@/components/ui/tooltip";
import { Toaster } from "@/components/ui/sonner";
import { ThemeProvider } from "@/components/theme-provider";

// The route elements read the registry through context: the router and its
// routes are created once at module scope.
export const StudioCtx = createContext<{ tools: ToolEntry[] }>({ tools: TOOLS });

function IndexPage() {
  const { tools } = useContext(StudioCtx);
  return (
    <StudioShell tools={tools}>
      {() => <ToolsIndex />}
    </StudioShell>
  );
}

function ToolPage() {
  const { tools } = useContext(StudioCtx);
  return (
    <StudioShell tools={tools}>
      {(tool) =>
        tool ? (
          <Suspense fallback={null}>
            <tool.Component />
          </Suspense>
        ) : null
      }
    </StudioShell>
  );
}

const router = createBrowserRouter([
  { path: "/", element: <IndexPage /> },
  { path: "/tools/:toolName", element: <ToolPage /> },
]);

/**
 * App-level orchestration: the chrome (header, Tools sidebar) sits above the
 * router and never remounts; each Tool is a code-split lazy route.
 */
export function App() {
  return (
    <StudioCtx.Provider value={{ tools: TOOLS }}>
      <ThemeProvider defaultTheme="system">
        <TooltipProvider delayDuration={200}>
          <RouterProvider router={router} />
          <Toaster position="bottom-center" />
        </TooltipProvider>
      </ThemeProvider>
    </StudioCtx.Provider>
  );
}
