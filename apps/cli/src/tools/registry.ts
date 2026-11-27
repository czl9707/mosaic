import { lazy, type ComponentType, type LazyExoticComponent } from "react";

/**
 * A bundled Tool: its own folder under src/tools, one default-exported page
 * component, code-split on this lazy entry. Tools live entirely inside the
 * app — no runtime discovery, no external Tools root.
 */
export type ToolEntry = {
  name: string;
  title: string;
  path: string;
  Component: LazyExoticComponent<ComponentType>;
};

const entry = (name: string, title: string, loader: () => Promise<{ default: ComponentType }>): ToolEntry => ({
  name,
  title,
  path: `tools/${name}`,
  Component: lazy(loader),
});

export const TOOLS: ToolEntry[] = [
  entry("tangent-arc", "Tangent Arc", () => import("./tangent-arc")),
];
