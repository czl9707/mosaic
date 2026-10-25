/** Served by the `blocks:tools-root` plugin (src/plugins/tools-root-plugin.ts). */
declare module "virtual:blocks-tools" {
  export type ToolGroup = { root: string; modules: Record<string, () => Promise<unknown>> };
  export const toolsRoot: string;
  export const groups: ToolGroup[];
}
