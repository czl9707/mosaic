import "@testing-library/jest-dom/vitest";

// The rest only matters under jsdom; node tests skip it.
if (typeof window !== "undefined") {
  // Minimal browser APIs jsdom lacks; SizedCanvas observes its own box.
  class ResizeObserverStub {
    observe() {}
    unobserve() {}
    disconnect() {}
  }
  globalThis.ResizeObserver = ResizeObserverStub as unknown as typeof ResizeObserver;

  // jsdom has no matchMedia; ThemeProvider's "system" theme only reads
  // prefers-color-scheme through it.
  globalThis.window.matchMedia = (() => ({
    matches: false,
    addEventListener: () => {},
    removeEventListener: () => {},
  })) as unknown as typeof window.matchMedia;
}
