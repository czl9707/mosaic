// @vitest-environment jsdom
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { useCallback, useState } from "react";
import Color from "color";
import { ColorPicker, useColorPicker } from "@/components/ui/color-picker";

// Mirrors ColorSwatch: quantize the emitted RGBA the way the studio's
// toHex does, and feed the hex back in as the controlled value.
function toHex(rgba: number[]): string {
  const c = Color.rgb(rgba);
  const byte = (n: number) => Math.round(n).toString(16).padStart(2, "0");
  const alphaByte = byte(c.alpha() * 255);
  const rgb = c.rgb().round().array() as number[];
  return alphaByte === "ff"
    ? `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}`
    : `#${rgb.map((v) => v.toString(16).padStart(2, "0")).join("")}${alphaByte}`;
}

// A stand-in for the selection plane's drag: moves the internal HSL state
// the way a pointermove does, from outside the picker's own effects.
function DragProbe() {
  const { setHue, setSaturation, setLightness } = useColorPicker();
  return (
    <button
      type="button"
      onClick={() => {
        setHue(200);
        setSaturation(50.4);
        setLightness(60.7);
      }}
    >
      drag
    </button>
  );
}

afterEach(cleanup);

describe("ColorPicker", () => {
  // The studio echoes every emission back through the value prop. Mid-drag
  // that echo must not re-ingest: resetting the internal HSL to the previous
  // color re-emits it, and the picker ping-pongs between two colors. The
  // emit effect keys on onChange too, so the harness keeps one stable
  // callback — the same discipline ColorSwatch applies.
  it("does not re-ingest its own emitted value: one onChange per drag move", () => {
    const emitted: string[] = [];
    function Harness() {
      const [value, setValue] = useState("#33ccff");
      const stableOnChange = useCallback((rgba: Parameters<typeof Color.rgb>[0]) => {
        const hex = toHex(rgba as number[]);
        emitted.push(hex);
        setValue(hex);
      }, []);
      return (
        <ColorPicker value={value} onChange={stableOnChange}>
          <DragProbe />
        </ColorPicker>
      );
    }
    render(<Harness />);

    // Mount emits once; the echo of that emission must not re-emit.
    const afterEcho = emitted.length;

    // Drag: one move to a new color. The echo must not re-ingest, so this
    // stays the only emission for the move.
    act(() => {
      screen.getByText("drag").click();
    });

    expect(emitted).toHaveLength(afterEcho + 1);
    expect(emitted[emitted.length - 1]).toMatch(/^#[0-9a-f]{6,8}$/);
  });
});
