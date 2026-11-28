/** Canvas palette shared by every tool. Colors come from the app theme's CSS
 * custom properties (index.css — Paper Studio light) so the theme stays the
 * single source of truth: paper ground, ink lines, marigold accent. */
export type CanvasPalette = {
  background: string;
  guide: string;
  accent: string;
  rope: string;
  ink: string;
};

export function canvasPalette(): CanvasPalette {
  const style = getComputedStyle(document.documentElement);
  const themeColor = (name: string) => {
    const value = style.getPropertyValue(name).trim();
    if (!value) throw new Error(`theme color ${name} is not defined`);
    return value;
  };
  return {
    background: themeColor("--background"),
    guide: themeColor("--border"),
    accent: themeColor("--primary"),
    rope: themeColor("--destructive"),
    ink: themeColor("--foreground"),
  };
}
