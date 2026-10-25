import { useCallback, useState } from "react";
import { TooltipProvider } from "@/components/ui/tooltip";
import { VariantPanes } from "@/components/variant-panes";
import { MOCK_TOOLS, type MockTool, type Values } from "@/lib/mock";
import { useDarkMode } from "@/lib/use-dark";

function initialValues(tool: MockTool): Values {
  return Object.fromEntries(tool.controls.map((c) => [c.id, c.default]));
}

const initialValuesById = Object.fromEntries(MOCK_TOOLS.map((t) => [t.id, initialValues(t)]));

// `?tool=<id>` picks the Tool on load; selecting one rewrites the URL so the
// view is linkable.
export default function App() {
  const [toolId, setToolId] = useState(() => {
    const param = new URLSearchParams(window.location.search).get("tool");
    return MOCK_TOOLS.find((t) => t.id === param)?.id ?? MOCK_TOOLS[0].id;
  });
  const [valuesById, setValuesById] = useState(initialValuesById);
  const { dark, toggle } = useDarkMode();

  const tool = MOCK_TOOLS.find((t) => t.id === toolId) ?? MOCK_TOOLS[0];
  const values = valuesById[tool.id];

  const onSelect = useCallback((id: string) => {
    setToolId(id);
    const url = new URL(window.location.href);
    url.searchParams.set("tool", id);
    window.history.replaceState(null, "", url);
  }, []);

  const onValueChange = useCallback((id: string, value: unknown) => {
    setValuesById((prev) => ({ ...prev, [toolId]: { ...prev[toolId], [id]: value } }));
  }, [toolId]);

  const onResetControls = useCallback(() => {
    setValuesById((prev) => ({ ...prev, [toolId]: { ...initialValuesById[toolId] } }));
  }, [toolId]);

  return (
    <TooltipProvider delayDuration={200}>
      <VariantPanes tools={MOCK_TOOLS} tool={tool} values={values} onSelect={onSelect}
        onValueChange={onValueChange} onResetControls={onResetControls} dark={dark} onToggleTheme={toggle} />
    </TooltipProvider>
  );
}
