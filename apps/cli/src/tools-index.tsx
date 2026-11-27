import { Link } from "react-router";
import { useContext } from "react";
import { StudioCtx } from "./App";

/** The Tools home: one card row per bundled Tool. */
export function ToolsIndex() {
  const { tools } = useContext(StudioCtx);
  return (
    <main className="flex min-h-0 flex-1 flex-col items-start gap-2 overflow-auto p-8">
      {tools.map((t) => (
        <Link
          key={t.name}
          to={`/tools/${t.name}`}
          className="rounded-xl border px-4 py-3 font-mono text-sm hover:bg-accent"
        >
          {t.title}
        </Link>
      ))}
    </main>
  );
}
