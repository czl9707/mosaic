import {
  useCallback,
  useEffect,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type ReactNode,
} from "react";
import Color from "color";
import { ArrowDown, ArrowUp, Dices, Eye, EyeOff, GripVertical, Pin, X } from "lucide-react";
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
import { CURATED_FONTS } from "mosaic/manifest-schema";
import type { Fill } from "mosaic/tool";
import type { ControlSection, ControlValues, ResolvedControl } from "mosaic/tool-loading";

/** The panel's edit affordances, wired to the Manifest edit operations by
 * the sidebar; absent in normal mode, where the panel is plain usage.
 * onDirty tracks an uncommitted rename (a half-typed label) so the shell can
 * block navigation away from it. */
export interface PanelEditOps {
  onRename: (id: string, label: string) => void;
  onHide: (id: string, hidden: boolean) => void;
  onMove: (id: string, toIndex: number) => void;
  onSetDefault: (id: string) => void;
  onDirty?: (dirty: boolean) => void;
}

// Segmented choices render as Tabs: the list reads as one outline button, the
// active tab inverts.
const SEGMENT_LIST = "w-full rounded-md border bg-background p-[2px]";
const SEGMENT_TRIGGER =
  "font-mono text-xs data-active:bg-foreground data-active:text-background data-active:hover:text-background dark:data-active:bg-foreground dark:data-active:text-background dark:data-active:hover:text-background";

type ControlProps<K extends ResolvedControl["kind"]> = {
  control: Extract<ResolvedControl, { kind: K }>;
  values: ControlValues;
  onChange: (id: string, value: unknown) => void;
  edit?: PanelEditOps;
  /** The drag handle cell; present only in edit mode. */
  grip?: ReactNode;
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

function Field({
  control,
  edit,
  grip,
  children,
}: {
  control: ResolvedControl;
  edit?: PanelEditOps;
  grip?: ReactNode;
  children: ReactNode;
}) {
  // Fixed line height: the label line renders h-5 in both modes, so toggling
  // edit mode never shifts the row.
  return (
    <div className="flex flex-col gap-2">
      <div className="flex h-5 items-center gap-1">
        {edit && grip}
        <LabelSlot control={control} edit={edit} className="flex-1 min-w-0" />
      </div>
      {children}
    </div>
  );
}

// The row's label, shared by every control layout: plain text in normal
// mode; in edit mode the rename affordance — a bare input with a dotted
// border (deliberately not the value-slot Input), with the hide and pin
// buttons beside it. The input matches the Label's text line so the swap
// changes no height.
function LabelSlot({
  control,
  edit,
  className,
}: {
  control: ResolvedControl;
  edit?: PanelEditOps;
  className?: string;
}) {
  if (!edit) {
    return <Label className={cn("text-xs leading-5", className)}>{control.label}</Label>;
  }
  // A rename input is uncontrolled (defaultValue), so typed-but-uncommitted
  // text lives only here — the dirty flag lets the shell block navigation
  // away from it. Unmounting while dirty clears the flag: edit mode turning
  // off must not leave a phantom blocker behind.
  const dirtyRef = useRef(false);
  const setDirty = (dirty: boolean) => {
    if (dirtyRef.current === dirty) return;
    dirtyRef.current = dirty;
    edit.onDirty?.(dirty);
  };
  // Unmount-only cleanup: this effect re-runs whenever the sidebar hands a
  // fresh edit-ops object, and a mid-edit rerender must not clear the flag.
  // eslint-disable-next-line react-hooks/exhaustive-deps
  useEffect(() => () => setDirty(false), []);
  return (
    <span className={cn("flex min-w-0 items-center gap-0.5", className)}>
      <input
        className="h-5 min-w-0 flex-1 rounded-sm border border-dotted bg-transparent px-1 text-xs leading-5 outline-none focus:border-solid focus:bg-background"
        aria-label={`Label for ${control.label}`}
        defaultValue={control.label}
        onChange={() => setDirty(true)}
        onBlur={(e) => {
          setDirty(false);
          const label = e.target.value.trim();
          if (label.length > 0 && label !== control.label) {
            edit.onRename(control.id, label);
          }
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter") e.currentTarget.blur();
          if (e.key === "Escape") {
            e.currentTarget.value = control.label;
            e.currentTarget.blur();
          }
        }}
      />
      <Button
        variant="ghost" size="icon" className="size-6 shrink-0"
        title={control.hidden ? "Show control" : "Hide control"}
        onClick={() => edit.onHide(control.id, !control.hidden)}
      >
        {control.hidden ? <Eye className="size-3" /> : <EyeOff className="size-3" />}
      </Button>
      <Button
        variant="ghost" size="icon" className="size-6 shrink-0"
        title="Set default from current value"
        onClick={() => edit.onSetDefault(control.id)}
      >
        <Pin className="size-3" />
      </Button>
    </span>
  );
}

// Six-dot handle at the row's right end; dragging it reorders the Manifest's
// array (= panel order). Pointer events over window listeners — the row
// follows the pointer wherever it goes, no drag-start capriciousness.
function GripHandle({ onPointerDown }: { onPointerDown: (e: React.PointerEvent) => void }) {
  return (
    <Button
      variant="ghost" size="icon"
      className="size-6 shrink-0 cursor-grab touch-none active:cursor-grabbing"
      title="Drag to reorder"
      aria-label="Drag to reorder"
      onPointerDown={onPointerDown}
    >
      <GripVertical className="size-3 text-muted-foreground" />
    </Button>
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

// One file-picker shape for every image slot: a trigger button over a hidden
// file input that hands the picked data URL to `onPick`.
function ImagePicker({
  label,
  disabled,
  onPick,
}: {
  label: string;
  disabled?: boolean;
  onPick: (dataUrl: string) => void;
}) {
  const fileRef = useRef<HTMLInputElement>(null);
  return (
    <>
      <Button
        variant="outline"
        size="sm"
        className="h-8"
        disabled={disabled}
        title={label}
        onClick={() => fileRef.current?.click()}
      >
        {label}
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

function SliderControl({ control, values, onChange, edit, grip }: ControlProps<"slider">) {
  const { id, min, max, step } = control;
  const value = Number(values[id]);
  return (
    <div className={cn("grid items-center gap-2", edit ? "grid-cols-[1.5rem_8.5rem_1fr_3.5rem]" : "grid-cols-[8.5rem_1fr_3.5rem]")}>
      {edit && grip}
      <LabelSlot control={control} edit={edit} />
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

function ToggleControl({ control, values, onChange, edit, grip }: ControlProps<"toggle">) {
  const { id } = control;
  return (
    <div className={cn("grid items-center gap-2", edit ? "grid-cols-[1.5rem_8.5rem_1fr]" : "grid-cols-[8.5rem_1fr]")}>
      {edit && grip}
      <LabelSlot control={control} edit={edit} />
      <Switch
        checked={Boolean(values[id])}
        onCheckedChange={(v) => onChange(id, v)}
        className="justify-self-end"
      />
    </div>
  );
}

function ColorControl({ control, values, onChange, edit, grip }: ControlProps<"color">) {
  return (
    <Field control={control} edit={edit} grip={grip}>
      <ColorSwatch
        value={String(values[control.id])}
        onChange={(v) => onChange(control.id, v)}
      />
    </Field>
  );
}

function TextControl({ control, values, onChange, edit, grip }: ControlProps<"text">) {
  const { id } = control;
  if (control.multiline) {
    return (
      <Field control={control} edit={edit} grip={grip}>
        <Textarea
          className="min-h-16 text-xs"
          value={String(values[id])}
          onChange={(e) => onChange(id, e.target.value)}
        />
      </Field>
    );
  }
  return (
    <div className={cn("grid items-center gap-2", edit ? "grid-cols-[1.5rem_8.5rem_1fr]" : "grid-cols-[8.5rem_1fr]")}>
      {edit && grip}
      <LabelSlot control={control} edit={edit} />
      <Input
        className="h-8 text-xs"
        value={String(values[id])}
        onChange={(e) => onChange(id, e.target.value)}
      />
    </div>
  );
}

function SelectOptions({
  control,
  values,
  onChange,
}: Pick<ControlProps<"select">, "control" | "values" | "onChange">) {
  const { id, options } = control;
  return (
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
  );
}

// Segmented falls back to the dropdown when an option row overflows the
// panel; measured after layout so the swap never paints.
function SegmentedControl(props: ControlProps<"select">) {
  const { control, values, onChange, edit, grip } = props;
  const { id, options } = control;
  const listRef = useRef<HTMLDivElement>(null);
  const [overflows, setOverflows] = useState(false);

  useLayoutEffect(() => {
    const list = listRef.current;
    if (list) setOverflows(list.scrollWidth > list.clientWidth);
  }, [options]);

  if (overflows) {
    // Same Field wrapper as the dropdown widget: the fallback keeps its label.
    return (
      <Field control={control} edit={edit} grip={grip}>
        <SelectOptions control={control} values={values} onChange={onChange} />
      </Field>
    );
  }
  return (
    <Field control={control} edit={edit} grip={grip}>
      <Tabs value={String(values[id])} onValueChange={(v) => onChange(id, v)}>
        <TabsList ref={listRef} className={SEGMENT_LIST}>
          {options.map((c) => (
            <TabsTrigger key={c} value={c} className={SEGMENT_TRIGGER}>
              {c}
            </TabsTrigger>
          ))}
        </TabsList>
      </Tabs>
    </Field>
  );
}

function SelectControl(props: ControlProps<"select">) {
  if (props.control.widget === "segmented") {
    return <SegmentedControl {...props} />;
  }
  const { control, values, onChange, edit, grip } = props;
  return (
    <Field control={control} edit={edit} grip={grip}>
      <SelectOptions control={control} values={values} onChange={onChange} />
    </Field>
  );
}

function FillControl({ control, values, onChange, edit, grip }: ControlProps<"fill">) {
  const id = control.id;
  const value = values[id] as Fill;
  // An uploaded image survives a round-trip through the Color tab.
  const lastImageRef = useRef<string | undefined>(undefined);
  return (
    <Field control={control} edit={edit} grip={grip}>
      <div className="flex flex-col gap-2">
        <Tabs
          value={value.kind}
          onValueChange={(v) => {
            if (v === "color")
              onChange(id, { kind: "color", value: "#111111" });
            if (v === "image") {
              onChange(id, {
                kind: "image",
                value: lastImageRef.current ?? EMPTY_IMAGE,
              });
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
            label={value.value !== EMPTY_IMAGE ? "Replace image" : "Upload image"}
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

function ImageControl({ control, values, onChange, edit, grip }: ControlProps<"image">) {
  const value = values[control.id];
  return (
    <Field control={control} edit={edit} grip={grip}>
      <ImagePicker
        label={typeof value === "string" ? "Replace image" : "Upload image"}
        onPick={(dataUrl) => onChange(control.id, dataUrl)}
      />
    </Field>
  );
}

function FontControl({ control, values, onChange, edit, grip }: ControlProps<"font">) {
  return (
    <Field control={control} edit={edit} grip={grip}>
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

// contract.md §4: an action's state is its press count — the button is
// stateless and only increments; the count itself stays in values, off-screen.
// Edit mode swaps the press button for the label line: editing a label and
// pressing the Control are different intents, never one row.
function ActionControl({ control, values, onChange, edit, grip }: ControlProps<"action">) {
  const { id, label } = control;
  const count = Number(values[id]);
  if (edit) {
    return (
      <div className="flex h-5 items-center gap-1">
        {grip}
        <LabelSlot control={control} edit={edit} className="flex-1 min-w-0" />
      </div>
    );
  }
  return (
    <Button
      variant="outline"
      size="sm"
      className="h-8 w-full font-mono text-xs"
      onClick={() => onChange(id, count + 1)}
    >
      {label}
    </Button>
  );
}

function SeedControl({ control, values, onChange, edit, grip }: ControlProps<"seed">) {
  const { id } = control;
  return (
    <div className={cn("grid items-center gap-2", edit ? "grid-cols-[1.5rem_8.5rem_1fr_auto]" : "grid-cols-[8.5rem_1fr_auto]")}>
      {edit && grip}
      <LabelSlot control={control} edit={edit} />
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

// contract.md §4: array of data URLs, at most `max` entries — upload
// appends, rows remove and reorder.
function MultiImageControl({
  control,
  values,
  onChange,
  edit,
  grip,
}: ControlProps<"multiImage">) {
  const images = values[control.id] as string[];
  const atMax = control.max !== null && images.length >= control.max;
  const move = (from: number, to: number) => {
    const next = [...images];
    const [taken] = next.splice(from, 1);
    next.splice(to, 0, taken);
    onChange(control.id, next);
  };
  return (
    <Field control={control} edit={edit} grip={grip}>
      <div className="flex flex-col gap-2">
        {images.map((src, i) => (
          <div key={i} className="flex items-center gap-1">
            <img
              src={src}
              alt=""
              className="size-8 shrink-0 rounded-sm border object-cover"
            />
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              title="Move up"
              disabled={i === 0}
              onClick={() => move(i, i - 1)}
            >
              <ArrowUp className="size-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              title="Move down"
              disabled={i === images.length - 1}
              onClick={() => move(i, i + 1)}
            >
              <ArrowDown className="size-3.5" />
            </Button>
            <Button
              variant="ghost"
              size="icon"
              className="size-7"
              title="Remove image"
              onClick={() =>
                onChange(
                  control.id,
                  images.filter((_, j) => j !== i),
                )
              }
            >
              <X className="size-3.5" />
            </Button>
          </div>
        ))}
        <ImagePicker
          label={atMax ? `Max ${control.max} images` : "Add image"}
          disabled={atMax}
          onPick={(dataUrl) => onChange(control.id, [...images, dataUrl])}
        />
      </div>
    </Field>
  );
}

/** Router: one component per control kind. */
function ControlRow({
  control,
  values,
  onChange,
  edit,
  grip,
}: {
  control: ResolvedControl;
  values: ControlValues;
  onChange: (id: string, value: unknown) => void;
  edit?: PanelEditOps;
  grip?: ReactNode;
}) {
  const common = { values, onChange, edit, grip };
  switch (control.kind) {
    case "slider":
      return <SliderControl control={control} {...common} />;
    case "toggle":
      return <ToggleControl control={control} {...common} />;
    case "color":
      return <ColorControl control={control} {...common} />;
    case "text":
      return <TextControl control={control} {...common} />;
    case "select":
      return <SelectControl control={control} {...common} />;
    case "fill":
      return <FillControl control={control} {...common} />;
    case "image":
      return <ImageControl control={control} {...common} />;
    case "font":
      return <FontControl control={control} {...common} />;
    case "seed":
      return <SeedControl control={control} {...common} />;
    case "action":
      return <ActionControl control={control} {...common} />;
    case "multiImage":
      return <MultiImageControl control={control} {...common} />;
  }
}

export function ControlPanel({
  sections,
  values,
  onChange,
  edit,
  className,
}: {
  /** Resolved panel structure — the sidebar's controlSections over the
   * Manifest, hidden Controls flagged. This panel is the display seam. */
  sections: ControlSection[];
  values: ControlValues;
  onChange: (id: string, value: unknown) => void;
  edit?: PanelEditOps;
  className?: string;
}) {
  // Drag-reorder preview: while a grip is held, the dragged row translates
  // with the pointer (grab-point preserved) while the other rows live-reorder
  // beneath it; the drop commits through edit.onMove. `orderRef` mirrors the
  // state for the window listeners, which close over drag start.
  const [orderIds, setOrderIds] = useState<string[] | null>(null);
  const orderRef = useRef<string[] | null>(null);
  const dragIdRef = useRef<string | null>(null);
  const [dragId, setDragId] = useState<string | null>(null);
  const grabRef = useRef<{ y: number; top: number } | null>(null);
  const [dragOffset, setDragOffset] = useState<number | null>(null);
  // The transform last applied to the dragged row: getBoundingClientRect
  // reads the transformed box, so the row's layout top must be recovered
  // through it.
  const appliedRef = useRef(0);
  const rowRefs = useRef(new Map<string, HTMLElement>());

  // The drag edits array order: during a drag the rows display in the
  // dragged order, regrouped by each row's owning section (first-appearance
  // order — the same grouping rule the sidebar's controlSections used).
  const orderedRows = useMemo(() => {
    const rows = sections.flatMap((section) =>
      section.controls.map((control) => ({ control, section: section.name })),
    );
    if (!orderIds) return rows;
    const byId = new Map(rows.map((row) => [row.control.id, row] as const));
    return orderIds.flatMap((id) => {
      const row = byId.get(id);
      return row ? [row] : [];
    });
  }, [sections, orderIds]);

  // Display filter over the dragged-and-regrouped sections: the normal panel
  // hides hidden Controls (and the sections left empty by that); edit mode
  // shows them in place at their Manifest position (dimmed).
  const visibleSections = useMemo(() => {
    const grouped: ControlSection[] = [];
    for (const { control, section: name } of orderedRows) {
      let section = grouped.find((s) => s.name === name);
      if (!section) {
        section = { name, controls: [] };
        grouped.push(section);
      }
      section.controls.push(control);
    }
    return edit
      ? grouped
      : grouped
          .map((s) => ({ ...s, controls: s.controls.filter((c) => !c.hidden) }))
          .filter((s) => s.controls.length > 0);
  }, [orderedRows, edit]);

  const beginDrag = (id: string) => (e: React.PointerEvent) => {
    if (!edit) return;
    e.preventDefault();
    const top = rowRefs.current.get(id)?.getBoundingClientRect().top ?? 0;
    dragIdRef.current = id;
    grabRef.current = { y: e.clientY, top };
    appliedRef.current = 0;
    setDragId(id);
    setDragOffset(0);
    const start = sections.flatMap((section) => section.controls.map((c) => c.id));
    orderRef.current = start;
    setOrderIds(start);

    const onMove = (ev: PointerEvent) => {
      const order = orderRef.current;
      const drag = dragIdRef.current;
      const grab = grabRef.current;
      if (!order || !drag || !grab) return;
      // The row must sit with its grab point under the pointer. Its layout
      // top moves as the reorder preview shifts it, so the transform is
      // recomputed from the current (un-transformed) layout position.
      const grabWithin = grab.y - grab.top;
      const rect = rowRefs.current.get(drag)?.getBoundingClientRect();
      const layoutTop = rect ? rect.top - appliedRef.current : grab.top;
      const offset = ev.clientY - grabWithin - layoutTop;
      appliedRef.current = offset;
      setDragOffset(offset);
      // Insertion point: how many other rows' midlines the pointer passed.
      const others = order.filter((c) => c !== drag);
      let target = 0;
      for (const other of others) {
        const otherRect = rowRefs.current.get(other)?.getBoundingClientRect();
        if (otherRect && otherRect.top + otherRect.height / 2 <= ev.clientY) {
          target += 1;
        }
      }
      const next = [...others.slice(0, target), drag, ...others.slice(target)];
      if (next.some((v, i) => v !== order[i])) {
        orderRef.current = next;
        setOrderIds(next);
      }
    };
    const onEnd = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onEnd);
      window.removeEventListener("pointercancel", onEnd);
      const order = orderRef.current;
      const drag = dragIdRef.current;
      if (order && drag) {
        const toIndex = order.indexOf(drag);
        const flat = sections.flatMap((section) => section.controls.map((c) => c.id));
        if (toIndex !== flat.indexOf(drag)) {
          edit.onMove(drag, toIndex);
        }
      }
      dragIdRef.current = null;
      grabRef.current = null;
      orderRef.current = null;
      setDragId(null);
      setDragOffset(null);
      setOrderIds(null);
    };
    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onEnd);
    window.addEventListener("pointercancel", onEnd);
  };

  const renderRow = (control: ResolvedControl) => {
    return (
      <div
        key={control.id}
        data-control-id={control.id}
        ref={(el) => {
          if (el) rowRefs.current.set(control.id, el);
          else rowRefs.current.delete(control.id);
        }}
        style={
          dragId === control.id && dragOffset !== null
            ? { transform: `translateY(${dragOffset}px)` }
            : undefined
        }
        className={cn(
          "flex flex-col gap-1",
          edit && control.hidden && "opacity-50",
          dragId === control.id &&
            "relative z-10 rounded-md bg-background opacity-95 shadow-lg",
        )}
      >
        <ControlRow
          control={control}
          values={values}
          onChange={onChange}
          edit={edit}
          grip={edit && <GripHandle onPointerDown={beginDrag(control.id)} />}
        />
      </div>
    );
  };

  return (
    <ScrollArea className={className}>
      {/* The viewport's table layout sizes to the widest child; pin each
          content block to the pane budget so rows cannot stretch past it. */}
      <div className={cn("flex flex-col", dragId && "select-none")}>
        {visibleSections.length <= 1 ? (
          <div className="box-border flex w-[var(--panel-w)] flex-col gap-4 p-4">
            {visibleSections[0]?.controls.map(renderRow)}
          </div>
        ) : (
          visibleSections.map((section, i) => (
            <Accordion
              key={section.name}
              title={section.name}
              defaultOpen={i < 2}
            >
              <div className="box-border flex w-[var(--panel-w)] flex-col gap-2 px-4 pb-4 pt-2">
                {section.controls.map(renderRow)}
              </div>
            </Accordion>
          ))
        )}
      </div>
    </ScrollArea>
  );
}
