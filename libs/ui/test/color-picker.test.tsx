import Color from "color";
import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  ColorPicker,
  ColorPickerSelection,
} from "@/components/ui/color-picker";

afterEach(cleanup);

// The cursor dot is the one absolutely-positioned 16px circle in the
// selection square.
const dotOf = (container: HTMLElement): HTMLElement => {
  const dot = container.querySelector<HTMLElement>("div.absolute.h-4.w-4");
  if (!dot) throw new Error("cursor dot not rendered");
  return dot;
};

describe("ColorPickerSelection initial-color dot", () => {
  it("starts on the initial color: #33ccff (HSV s 0.8, v 1) at 80% / 0%", () => {
    const { container } = render(
      <ColorPicker value="#33ccff">
        <ColorPickerSelection className="h-40" />
      </ColorPicker>,
    );
    const dot = dotOf(container);
    expect(dot.style.left).toBe("80%");
    expect(dot.style.top).toBe("0%");
  });

  it("a dark saturated color maps below the top edge: #0044cc (HSV s 1, v 0.8) at 100% / 20%", () => {
    const { container } = render(
      <ColorPicker value="#0044cc">
        <ColorPickerSelection className="h-40" />
      </ColorPicker>,
    );
    const dot = dotOf(container);
    expect(dot.style.left).toBe("100%");
    expect(dot.style.top).toBe("20%");
  });

  it("follows a controlled value change while open", () => {
    const { container, rerender } = render(
      <ColorPicker value="#33ccff">
        <ColorPickerSelection className="h-40" />
      </ColorPicker>,
    );
    expect(dotOf(container).style.left).toBe("80%");

    rerender(
      <ColorPicker value="#ff0000">
        <ColorPickerSelection className="h-40" />
      </ColorPicker>,
    );
    // #ff0000: HSV s 1, v 1 → top-right corner.
    expect(dotOf(container).style.left).toBe("100%");
    expect(dotOf(container).style.top).toBe("0%");
  });
});

describe("ColorPicker onChange emission", () => {
  it("a fresh onChange identity per render does not re-emit the same color", () => {
    // Consumers hand the picker inline arrows, so onChange gets a new
    // identity on every parent render. The emission effect must key on the
    // color state, never on that identity — otherwise each echo re-emits
    // and the loop ends in "Maximum update depth exceeded".
    const emissions: string[] = [];
    function Harness({ value }: { value: string }) {
      return (
        <ColorPicker
          value={value}
          onChange={(rgba) => {
            emissions.push(Color(rgba).hexa());
          }}
        >
          <ColorPickerSelection className="h-40" />
        </ColorPicker>
      );
    }
    const { rerender } = render(<Harness value="#33ccff" />);
    rerender(<Harness value="#33ccff" />);
    rerender(<Harness value="#33ccff" />);
    expect(emissions.length).toBeGreaterThanOrEqual(1);
    expect(new Set(emissions).size).toBe(1);
  });
});
