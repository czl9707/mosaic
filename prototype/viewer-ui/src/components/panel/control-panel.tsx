import { useRef } from "react";
import Color from "color";
import { Dices } from "lucide-react";
import {
  ColorPicker,
  ColorPickerHue,
  ColorPickerOutput,
  ColorPickerSelection,
} from "@/components/kibo-ui/color-picker";
import { Accordion } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Textarea } from "@/components/ui/textarea";
import { cn } from "@/lib/utils";

import {
  CURATED_FONTS,
  type ControlMeta,
  type FillValue,
  type MockTool,
  type Values,
} from "@/lib/mock";

// Segmented choices render as Tabs: the list reads as one outline button, the
// active tab inverts.
const SEGMENT_LIST = "w-full rounded-md border bg-background p-[2px]";
const SEGMENT_TRIGGER =
  "font-mono text-xs data-active:bg-foreground data-active:text-background data-active:hover:text-background dark:data-active:bg-foreground dark:data-active:text-background dark:data-active:hover:text-background";

// Picker RGBA → #rrggbb when opaque, #rrggbbaa when alpha < 1.
function toHex(rgba: Parameters<typeof Color.rgb>[0]): string {
  const c = Color.rgb(rgba);
  const [r, g, b] = c.rgb().round().array();
  const byte = (n: number) => Math.round(n).toString(16).padStart(2, "0");
  const alphaByte = byte(c.alpha() * 255);
  return alphaByte === "ff"
    ? `#${byte(r)}${byte(g)}${byte(b)}`
    : `#${byte(r)}${byte(g)}${byte(b)}${alphaByte}`;
}

function ColorSwatch({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  className?: string;
}) {
  return (
    <Popover>
      <PopoverTrigger asChild>
        <Button
          variant="outline"
          size="sm"
          className={cn("h-8 gap-2 px-2 font-mono text-xs", className)}
        >
          <span
            className="size-4 rounded-sm border"
            style={{ background: value }}
          />
          {value}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64" align="start">
        <ColorPicker value={value} onChange={(rgba) => onChange(toHex(rgba))}>
          <ColorPickerSelection className="h-40" />
          <ColorPickerHue />
          <ColorPickerOutput />
        </ColorPicker>
      </PopoverContent>
    </Popover>
  );
}

function FillControl({
  value,
  onChange,
}: {
  value: FillValue;
  onChange: (v: FillValue) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <div className="flex flex-col gap-2">
      <Tabs
        value={value.kind}
        onValueChange={(v) => {
          if (v === "color") onChange({ kind: "color", value: "#111111" });
          if (v === "image") onChange({ kind: "image", value: "" });
        }}
      >
        <TabsList className={SEGMENT_LIST}>
          <TabsTrigger value="color" className={SEGMENT_TRIGGER}>
            Color
          </TabsTrigger>
          <TabsTrigger value="image" className={SEGMENT_TRIGGER}>
            Image
          </TabsTrigger>
        </TabsList>
      </Tabs>
      {value.kind === "color" && (
        <ColorSwatch
          value={value.value}
          onChange={(hex) => onChange({ kind: "color", value: hex })}
        />
      )}
      {value.kind === "image" && (
        <>
          <Button
            variant="outline"
            size="sm"
            className="h-8"
            onClick={() => fileRef.current?.click()}
          >
            Upload image
          </Button>
          <input
            ref={fileRef}
            type="file"
            accept="image/*"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (!file) return;
              const reader = new FileReader();
              reader.onload = () =>
                onChange({ kind: "image", value: String(reader.result) });
              reader.readAsDataURL(file);
            }}
          />
        </>
      )}
    </div>
  );
}

function ControlRow({
  meta,
  values,
  onChange,
}: {
  meta: ControlMeta;
  values: Values;
  onChange: (id: string, value: unknown) => void;
}) {
  const value = values[meta.id];

  switch (meta.kind) {
    case "slider":
      return (
        <div className="grid grid-cols-[7rem_1fr_3.5rem] items-center gap-2">
          <Label className="text-xs">{meta.label}</Label>
          <Slider
            min={meta.min}
            max={meta.max}
            step={meta.step}
            value={[Number(value)]}
            onValueChange={(v) => onChange(meta.id, v[0])}
          />
          <Input
            className="h-7 px-1.5 text-center font-mono text-xs"
            type="number"
            min={meta.min}
            max={meta.max}
            step={meta.step}
            value={Number(value)}
            onChange={(e) => {
              const n = Number(e.target.value);
              if (Number.isFinite(n))
                onChange(meta.id, Math.min(meta.max, Math.max(meta.min, n)));
            }}
          />
        </div>
      );
    case "toggle":
      return (
        <div className="grid grid-cols-[7rem_1fr] items-center gap-2">
          <Label className="text-xs">{meta.label}</Label>
          <Switch
            checked={Boolean(value)}
            onCheckedChange={(v) => onChange(meta.id, v)}
            className="justify-self-end"
          />
        </div>
      );
    case "color":
      return (
        <div className="flex flex-col gap-2">
          <Label className="text-xs">{meta.label}</Label>
          <ColorSwatch
            value={String(value)}
            onChange={(v) => onChange(meta.id, v)}
          />
        </div>
      );
    case "text":
      if (meta.multiline) {
        return (
          <div className="flex flex-col gap-2">
            <Label className="text-xs">{meta.label}</Label>
            <Textarea
              className="min-h-16 text-xs"
              value={String(value)}
              onChange={(e) => onChange(meta.id, e.target.value)}
            />
          </div>
        );
      }
      return (
        <div className="grid grid-cols-[7rem_1fr] items-center gap-2">
          <Label className="text-xs">{meta.label}</Label>
          <Input
            className="h-8 text-xs"
            value={String(value)}
            onChange={(e) => onChange(meta.id, e.target.value)}
          />
        </div>
      );
    case "select": {
      const segmented = meta.widget
        ? meta.widget === "segmented"
        : meta.choices.length <= 4;
      return (
        <div className="flex flex-col gap-2">
          <Label className="text-xs">{meta.label}</Label>
          {segmented ? (
            <Tabs
              value={String(value)}
              onValueChange={(v) => onChange(meta.id, v)}
            >
              <TabsList className={SEGMENT_LIST}>
                {meta.choices.map((c) => (
                  <TabsTrigger key={c} value={c} className={SEGMENT_TRIGGER}>
                    {c}
                  </TabsTrigger>
                ))}
              </TabsList>
            </Tabs>
          ) : (
            <Select
              value={String(value)}
              onValueChange={(v) => onChange(meta.id, v)}
            >
              <SelectTrigger size="sm" className="w-full">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {meta.choices.map((c) => (
                  <SelectItem key={c} value={c}>
                    {c}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
          )}
        </div>
      );
    }
    case "fill":
      return (
        <div className="flex flex-col gap-2">
          <Label className="text-xs">{meta.label}</Label>
          <FillControl
            value={value as FillValue}
            onChange={(v) => onChange(meta.id, v)}
          />
        </div>
      );
    case "image":
      return (
        <div className="flex flex-col gap-2">
          <Label className="text-xs">{meta.label}</Label>
          <Button variant="outline" size="sm" className="h-8">
            {value ? "Replace image" : "Upload image"}
          </Button>
        </div>
      );
    case "font":
      return (
        <div className="flex flex-col gap-2">
          <Label className="text-xs">{meta.label}</Label>
          <Select
            value={String(value)}
            onValueChange={(v) => onChange(meta.id, v)}
          >
            <SelectTrigger size="sm" className="w-full">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              {CURATED_FONTS.map((f) => (
                <SelectItem key={f} value={f}>
                  {f}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
      );
    case "seed":
      return (
        <div className="grid grid-cols-[7rem_1fr_auto] items-center gap-2">
          <Label className="text-xs">{meta.label}</Label>
          <Input
            className="h-8 font-mono text-xs"
            value={String(value)}
            onChange={(e) => onChange(meta.id, e.target.value)}
          />
          <Button
            variant="outline"
            size="icon"
            className="size-8"
            title="Random seed"
            onClick={() =>
              onChange(meta.id, Math.random().toString(36).slice(2, 8))
            }
          >
            <Dices className="size-3.5" />
          </Button>
        </div>
      );
  }
}

// Sections in first-appearance order; grouping is panel metadata only —
// `values` stays flat.
function groupBySection(
  controls: ControlMeta[],
): { name: string; controls: ControlMeta[] }[] {
  const sections: { name: string; controls: ControlMeta[] }[] = [];
  for (const meta of controls) {
    let section = sections.find((s) => s.name === meta.section);
    if (!section) {
      section = { name: meta.section, controls: [] };
      sections.push(section);
    }
    section.controls.push(meta);
  }
  return sections;
}

export function ControlPanel({
  tool,
  values,
  onChange,
  className,
}: {
  tool: MockTool;
  values: Values;
  onChange: (id: string, value: unknown) => void;
  className?: string;
}) {
  const visible = tool.controls.filter((c) => !c.hidden);
  const sections = groupBySection(visible);

  const renderRow = (meta: ControlMeta) => (
    <ControlRow key={meta.id} meta={meta} values={values} onChange={onChange} />
  );

  return (
    <ScrollArea className={className}>
      <div className="flex flex-col">
        {sections.length <= 1 ? (
          <div className="flex flex-col gap-4 p-4">
            {visible.map(renderRow)}
          </div>
        ) : (
          sections.map((section, i) => (
            <Accordion key={section.name} title={section.name} defaultOpen={i < 2}>
              <div className="flex flex-col gap-4 px-4 pb-4 pt-2">
                {section.controls.map(renderRow)}
              </div>
            </Accordion>
          ))
        )}
      </div>
    </ScrollArea>
  );
}
