import Color from "color";
import { cleanup, fireEvent, render } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import {
  ColorPicker,
  ColorPickerFormat,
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

describe("ColorPickerFormat hex field", () => {
  // color.hex() emits uppercase, so the canonical display is "#33CCFF".
  const display = (container: HTMLElement): HTMLInputElement => {
    const input = container.querySelector<HTMLInputElement>("input:not([readonly])");
    if (!input) throw new Error("hex field not rendered");
    return input;
  };

  it("accepts a pasted hex and emits the parsed color", () => {
    const emissions: string[] = [];
    const { container } = render(
      <ColorPicker
        value="#33ccff"
        onChange={(rgba) => {
          emissions.push(Color(rgba).hexa());
        }}
      >
        <ColorPickerFormat />
      </ColorPicker>,
    );
    const input = display(container);
    expect(input.value).toBe("#33CCFF");

    fireEvent.change(input, { target: { value: "#ff8800" } });
    // hexa() is uppercase in this `color` version; alpha preserved as ff.
    expect(emissions.at(-1)).toBe("#FF8800FF");
  });

  it("an 8-digit paste sets alpha as well as color", () => {
    const emissions: string[] = [];
    const { container } = render(
      <ColorPicker
        value="#33ccff"
        onChange={(rgba) => {
          emissions.push(Color(rgba).hexa());
        }}
      >
        <ColorPickerFormat />
      </ColorPicker>,
    );
    const input = display(container);

    fireEvent.change(input, { target: { value: "#ff000080" } });
    expect(emissions.at(-1)).toBe("#FF000080");
  });

  it("invalid text changes nothing and the field follows the picker again on blur", () => {
    const emissions: string[] = [];
    const { container } = render(
      <ColorPicker
        value="#33ccff"
        onChange={(rgba) => {
          emissions.push(Color(rgba).hexa());
        }}
      >
        <ColorPickerFormat />
      </ColorPicker>,
    );
    const input = display(container);

    // The picker emits its initial color once on mount.
    fireEvent.focus(input);
    fireEvent.change(input, { target: { value: "not-a-color" } });
    expect(emissions.filter((hex) => hex !== "#33CCFFFF")).toHaveLength(0);

    fireEvent.blur(input);
    expect(input.value).toBe("#33CCFF");
  });

  it("follows picker-driven color changes while unfocused", () => {
    const { container, rerender } = render(
      <ColorPicker value="#33ccff">
        <ColorPickerFormat />
      </ColorPicker>,
    );
    expect(display(container).value).toBe("#33CCFF");

    rerender(<ColorPicker value="#ff0000"><ColorPickerFormat /></ColorPicker>);
    expect(display(container).value).toBe("#FF0000");
  });
});
