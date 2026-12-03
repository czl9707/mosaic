import { useCallback, useEffect, useState } from "react";
import Color from "color";
import {
  ColorPicker,
  ColorPickerAlpha,
  ColorPickerFormat,
  ColorPickerHue,
  ColorPickerOutput,
  ColorPickerSelection,
} from "@/components/ui/color-picker";
import { Accordion } from "@/components/ui/accordion";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { ScrollArea } from "@/components/ui/scroll-area";
import { Slider } from "@/components/ui/slider";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";

/** Right-side scroller: everything inside is an Accordion section. */
export function Sidebar({
  className,
  children,
}: {
  className?: string;
  children: React.ReactNode;
}) {
  return (
    <ScrollArea className={className}>
      <aside data-control-panel className="flex flex-col">
        {children}
      </aside>
    </ScrollArea>
  );
}

export function PanelSection({
  title,
  defaultOpen,
  children,
}: {
  title: string;
  defaultOpen?: boolean;
  children: React.ReactNode;
}) {
  return (
    <Accordion title={title} defaultOpen={defaultOpen}>
      <div className="box-border flex w-[var(--panel-w)] flex-col gap-2 px-4 pb-4 pt-2">
        {children}
      </div>
    </Accordion>
  );
}

export function SliderRow({
  id,
  label,
  min,
  max,
  step,
  value,
  onChange,
}: {
  id: string;
  label: string;
  min: number;
  max: number;
  step: number;
  value: number;
  onChange: (v: number) => void;
}) {
  return (
    <div
      data-control-id={id}
      className="grid grid-cols-[8.5rem_1fr_3.5rem] items-center gap-2"
    >
      <Label className="text-xs">{label}</Label>
      <Slider min={min} max={max} step={step} value={[value]} onValueChange={(v) => onChange(v[0])} />
      <Input
        className="h-7 px-1.5 text-center font-mono text-xs"
        type="number"
        min={min}
        max={max}
        step={step}
        value={value}
        onChange={(e) => {
          const n = Number(e.target.value);
          if (Number.isFinite(n)) onChange(Math.min(max, Math.max(min, n)));
        }}
      />
    </div>
  );
}

export function ToggleRow({
  id,
  label,
  checked,
  onChange,
}: {
  id: string;
  label: string;
  checked: boolean;
  onChange: (v: boolean) => void;
}) {
  return (
    <div data-control-id={id} className="grid grid-cols-[8.5rem_1fr] items-center gap-2">
      <Label className="text-xs">{label}</Label>
      <Switch checked={checked} onCheckedChange={onChange} className="justify-self-end" />
    </div>
  );
}

function toHex(rgba: Parameters<typeof Color.rgb>[0]): string {
  const c = Color.rgb(rgba);
  const [r, g, b] = c.rgb().round().array();
  const byte = (n: number) => Math.round(n).toString(16).padStart(2, "0");
  const alphaByte = byte(c.alpha() * 255);
  return alphaByte === "ff"
    ? `#${byte(r)}${byte(g)}${byte(b)}`
    : `#${byte(r)}${byte(g)}${byte(b)}${alphaByte}`;
}

const HEX_PATTERN = /^#(?:[0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/i;

function HexInput({ value, onChange }: { value: string; onChange: (v: string) => void }) {
  const [text, setText] = useState(value);
  useEffect(() => setText(value), [value]);
  const commit = () => {
    if (!HEX_PATTERN.test(text.trim())) {
      setText(value);
      return;
    }
    onChange(toHex(Color(text.trim())));
  };
  return (
    <Input
      className="h-7 font-mono text-xs"
      placeholder="#rrggbb"
      value={text}
      onChange={(e) => setText(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") commit();
      }}
    />
  );
}

export function ColorSwatch({
  value,
  onChange,
  className,
}: {
  value: string;
  onChange: (v: string) => void;
  className?: string;
}) {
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
          <span className="size-4 rounded-sm border" style={{ background: value }} />
          {value}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-64" align="start">
        <ColorPicker value={value} onChange={onPick}>
          <ColorPickerSelection className="h-40" />
          <ColorPickerHue />
          <ColorPickerAlpha />
          <div className="flex items-center gap-2">
            <ColorPickerFormat className="flex-1" />
            <ColorPickerOutput />
          </div>
          <HexInput value={value} onChange={onChange} />
        </ColorPicker>
      </PopoverContent>
    </Popover>
  );
}

/** Labeled color swatch: label line on top, full swatch control below. */
export function SwatchRow({
  id,
  label,
  value,
  onChange,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <div data-control-id={id} className="flex flex-col gap-2">
      <Label className="text-xs">{label}</Label>
      <ColorSwatch value={value} onChange={onChange} />
    </div>
  );
}
