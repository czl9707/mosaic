import { useCallback, useRef, type ReactNode } from "react";
import Color from "color";
import { Dices } from "lucide-react";
import {
  ColorPicker,
  ColorPickerHue,
  ColorPickerOutput,
  ColorPickerSelection,
} from "@/components/ui/color-picker";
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
import { CURATED_FONTS } from "blocks/tool-registry";
import type { ControlMeta, Fill } from "blocks/tool";
import { controlSections, type ResolvedControl } from "blocks/tool-loading";
import type { ControlValues } from "blocks/tool-loading";

// Segmented choices render as Tabs: the list reads as one outline button, the
// active tab inverts.
const SEGMENT_LIST = "w-full rounded-md border bg-background p-[2px]";
const SEGMENT_TRIGGER =
  "font-mono text-xs data-active:bg-foreground data-active:text-background data-active:hover:text-background dark:data-active:bg-foreground dark:data-active:text-background dark:data-active:hover:text-background";

type ControlProps<K extends ResolvedControl["kind"]> = {
  control: Extract<ResolvedControl, { kind: K }>;
  values: ControlValues;
  onChange: (id: string, value: unknown) => void;
};

function toHex(rgba: Parameters<typeof Color.rgb>[0]): string {
  const c = Color.rgb(rgba);
  const [r, g, b] = c.rgb().round().array();
  const byte = (n: number) => Math.round(n).toString(16).padStart(2, "0");
  const alphaByte = byte(c.alpha() * 255);
  return alphaByte === "ff"
    ? `#${byte(r)}${byte(g)}${byte(b)}`
    : `#${byte(r)}${byte(g)}${byte(b)}${alphaByte}`;
}

function Field({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex flex-col gap-2">
      <Label className="text-xs">{label}</Label>
      {children}
    </div>
  );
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
  // Stable identity: the vendored ColorPicker's emit effect keys on onChange.
  const onPick = useCallback(
    (rgba: Parameters<typeof Color.rgb>[0]) => onChange(toHex(rgba)),
    [onChange],
  );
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
        <ColorPicker value={value} onChange={onPick}>
          <ColorPickerSelection className="h-40" />
          <ColorPickerHue />
          <ColorPickerOutput />
        </ColorPicker>
      </PopoverContent>
    </Popover>
  );
}

// contract.md §4: an image value is a data URL, so a tab switch to Image
// needs one before any upload — a 1×1 transparent GIF keeps the value
// schema-valid (and renders as nothing) until a real image lands.
const EMPTY_IMAGE =
  "data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7";

function ImagePicker({
  hasImage,
  onPick,
}: {
  hasImage: boolean;
  onPick: (dataUrl: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="h-8"
        onClick={() => fileRef.current?.click()}
      >
        {hasImage ? "Replace image" : "Upload image"}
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
          reader.onload = () => onPick(String(reader.result));
          reader.readAsDataURL(file);
        }}
      />
    </>
  );
}

function SliderControl({ control, values, onChange }: ControlProps<"slider">) {
  const { id, label, min, max, step } = control;
  const value = Number(values[id]);
  return (
    <div className="grid grid-cols-[7rem_1fr_3.5rem] items-center gap-2">
      <Label className="text-xs">{label}</Label>
      <Slider
        min={min}
        max={max}
        step={step}
        value={[value]}
        onValueChange={(v) => onChange(id, v[0])}
      />
      <Input
        className="h-7 px-1.5 text-center font-mono text-xs"
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (Number.isFinite(n)) onChange(id, Math.min(max, Math.max(min, n)));
        }}
      />
    </div>
  );
}

function ToggleControl({ control, values, onChange }: ControlProps<"toggle">) {
  const { id, label } = control;
  return (
    <div className="grid grid-cols-[7rem_1fr] items-center gap-2">
      <Label className="text-xs">{label}</Label>
      <Switch
        checked={Boolean(values[id])}
        onCheckedChange={(v) => onChange(id, v)}
        className="justify-self-end"
      />
    </div>
  );
}

function ColorControl({ control, values, onChange }: ControlProps<"color">) {
  return (
    <Field label={control.label}>
      <ColorSwatch
        value={String(values[control.id])}
        onChange={(v) => onChange(control.id, v)}
      />
    </Field>
  );
}

function TextControl({ control, values, onChange }: ControlProps<"text">) {
  const { id, label } = control;
  if (control.multiline) {
    return (
      <Field label={label}>
        <Textarea
          className="min-h-16 text-xs"
          value={String(values[id])}
          onChange={(e) => onChange(id, e.target.value)}
        />
      </Field>
    );
  }
  return (
    <div className="grid grid-cols-[7rem_1fr] items-center gap-2">
      <Label className="text-xs">{label}</Label>
      <Input
        className="h-8 text-xs"
        value={String(values[id])}
        onChange={(e) => onChange(id, e.target.value)}
      />
    </div>
  );
}

function SelectControl({ control, values, onChange }: ControlProps<"select">) {
  const { id, label, options, widget } = control;
  return (
    <Field label={label}>
      {widget === "segmented" ? (
        <Tabs value={String(values[id])} onValueChange={(v) => onChange(id, v)}>
          <TabsList className={SEGMENT_LIST}>
            {options.map((c) => (
              <TabsTrigger key={c} value={c} className={SEGMENT_TRIGGER}>
                {c}
              </TabsTrigger>
            ))}
          </TabsList>
        </Tabs>
      ) : (
        <Select value={String(values[id])} onValueChange={(v) => onChange(id, v)}>
          <SelectTrigger size="sm" className="w-full">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            {options.map((c) => (
              <SelectItem key={c} value={c}>
                {c}
              </SelectItem>
            ))}
          </SelectContent>
        </Select>
      )}
    </Field>
  );
}

function FillControl({ control, values, onChange }: ControlProps<"fill">) {
  const id = control.id;
  const value = values[id] as Fill;
  // An uploaded image survives a round-trip through the Color tab.
  const lastImageRef = useRef<string | undefined>(undefined);
  return (
    <Field label={control.label}>
      <div className="flex flex-col gap-2">
        <Tabs
          value={value.kind}
          onValueChange={(v) => {
            if (v === "color") onChange(id, { kind: "color", value: "#111111" });
            if (v === "image") {
              onChange(id, { kind: "image", value: lastImageRef.current ?? EMPTY_IMAGE });
            }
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
            onChange={(hex) => onChange(id, { kind: "color", value: hex })}
          />
        )}
        {value.kind === "image" && (
          <ImagePicker
            hasImage={value.value !== EMPTY_IMAGE}
            onPick={(dataUrl) => {
              lastImageRef.current = dataUrl;
              onChange(id, { kind: "image", value: dataUrl });
            }}
          />
        )}
      </div>
    </Field>
  );
}

function ImageControl({ control, values, onChange }: ControlProps<"image">) {
  const value = values[control.id];
  return (
    <Field label={control.label}>
      <ImagePicker
        hasImage={typeof value === "string"}
        onPick={(dataUrl) => onChange(control.id, dataUrl)}
      />
    </Field>
  );
}

function FontControl({ control, values, onChange }: ControlProps<"font">) {
  return (
    <Field label={control.label}>
      <Select
        value={String(values[control.id])}
        onValueChange={(v) => onChange(control.id, v)}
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
    </Field>
  );
}

function SeedControl({ control, values, onChange }: ControlProps<"seed">) {
  const { id, label } = control;
  return (
    <div className="grid grid-cols-[7rem_1fr_auto] items-center gap-2">
      <Label className="text-xs">{label}</Label>
      <Input
        className="h-8 font-mono text-xs"
        type="number"
        min={0}
        step={1}
        value={String(values[id])}
        onChange={(e) => {
          const n = Math.floor(Number(e.target.value));
          if (Number.isFinite(n) && n >= 0) onChange(id, n);
        }}
      />
      <Button
        variant="outline"
        size="icon"
        className="size-8"
        title="Random seed"
        onClick={() => onChange(id, Math.floor(Math.random() * 1000000))}
      >
        <Dices className="size-3.5" />
      </Button>
    </div>
  );
}

/** Router: one component per control kind. */
function ControlRow({
  control,
  values,
  onChange,
}: {
  control: ResolvedControl;
  values: ControlValues;
  onChange: (id: string, value: unknown) => void;
}) {
  switch (control.kind) {
    case "slider":
      return <SliderControl control={control} values={values} onChange={onChange} />;
    case "toggle":
      return <ToggleControl control={control} values={values} onChange={onChange} />;
    case "color":
      return <ColorControl control={control} values={values} onChange={onChange} />;
    case "text":
      return <TextControl control={control} values={values} onChange={onChange} />;
    case "select":
      return <SelectControl control={control} values={values} onChange={onChange} />;
    case "fill":
      return <FillControl control={control} values={values} onChange={onChange} />;
    case "image":
      return <ImageControl control={control} values={values} onChange={onChange} />;
    case "font":
      return <FontControl control={control} values={values} onChange={onChange} />;
    case "seed":
      return <SeedControl control={control} values={values} onChange={onChange} />;
  }
}

export function ControlPanel({
  controls,
  values,
  onChange,
  className,
}: {
  controls: Record<string, ControlMeta>;
  values: ControlValues;
  onChange: (id: string, value: unknown) => void;
  className?: string;
}) {
  // Panel structure comes from the Manifest seam: sections in first-appearance
  // order; grouping is panel metadata only — `values` stays flat.
  const sections = controlSections(controls);

  const renderRow = (control: ResolvedControl) => (
    <ControlRow key={control.id} control={control} values={values} onChange={onChange} />
  );

  return (
    <ScrollArea className={className}>
      {/* The viewport's table layout sizes to the widest child; pin each
          content block to the pane budget so rows cannot stretch past it. */}
      <div className="flex flex-col">
        {sections.length <= 1 ? (
          <div className="box-border flex w-[var(--panel-w)] flex-col gap-4 p-4">
            {sections[0]?.controls.map(renderRow)}
          </div>
        ) : (
          sections.map((section, i) => (
            <Accordion key={section.name} title={section.name} defaultOpen={i < 2}>
              <div className="box-border flex w-[var(--panel-w)] flex-col gap-4 px-4 pb-4 pt-2">
                {section.controls.map(renderRow)}
              </div>
            </Accordion>
          ))
        )}
      </div>
    </ScrollArea>
  );
}
