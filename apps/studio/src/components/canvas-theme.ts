import { useSyncExternalStore } from "react";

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

// The theme flips the root's `dark` class (explicit picks) and follows
// `prefers-color-scheme` (system); both must trigger a re-render, or the
// canvas keeps the previous palette.
const paletteListeners = new Set<() => void>();
let observing = false;

function ensureObservers() {
  if (observing) return;
  observing = true;
  const notify = () => paletteListeners.forEach((listener) => listener());
  new MutationObserver(notify).observe(document.documentElement, {
    attributeFilter: ["class"],
  });
  window.matchMedia("(prefers-color-scheme: dark)").addEventListener("change", notify);
}

function subscribePalette(notify: () => void): () => void {
  paletteListeners.add(notify);
  ensureObservers();
  return () => {
    paletteListeners.delete(notify);
  };
}

/** `canvasPalette()` re-read on every render the theme changes. */
export function useCanvasPalette(): CanvasPalette {
  useSyncExternalStore(
    subscribePalette,
    () => document.documentElement.className,
  );
  return canvasPalette();
}

/** Sentinel stored in path styles meaning "the theme's current ink",
 * resolved to a concrete color at draw and export time so theme switches
 * repaint paths that never had a color picked. */
export const THEME_INK = "theme-ink";

/** Sentinel for the theme's current canvas background, resolved like
 * THEME_INK at draw and export time. */
export const THEME_BACKGROUND = "theme-background";

export function resolveInk(color: string): string {
  return color === THEME_INK ? canvasPalette().ink : color;
}

export function resolveBackground(color: string): string {
  return color === THEME_BACKGROUND ? canvasPalette().background : color;
}
