import { describe, expect, it } from "vitest";
import { computeBitangent, type Circle } from "./bitangent";

const c = (x: number, y: number, r: number): Circle => ({ x, y, r });

describe("computeBitangent — CW→CW equal radii, horizontal pair", () => {
  it("runs the belt over the top (y = -r) in screen space", () => {
    const bt = computeBitangent(c(0, 0, 20), "CW", c(100, 0, 20), "CW");
    expect(bt.valid).toBe(true);
    if (!bt.valid) return;
    expect(bt.p1.x).toBeCloseTo(0, 9);
    expect(bt.p1.y).toBeCloseTo(-20, 9);
    expect(bt.p2.x).toBeCloseTo(100, 9);
    expect(bt.p2.y).toBeCloseTo(-20, 9);
    expect(bt.phi).toBeCloseTo(0, 9);
    expect(bt.angle1).toBeCloseTo(-Math.PI / 2, 9);
    expect(bt.angle2).toBeCloseTo(-Math.PI / 2, 9);
  });
});

describe("computeBitangent — CCW→CCW equal radii, horizontal pair", () => {
  it("runs the belt along the bottom (y = +r)", () => {
    const bt = computeBitangent(c(0, 0, 20), "CCW", c(100, 0, 20), "CCW");
    expect(bt.valid).toBe(true);
    if (!bt.valid) return;
    expect(bt.p1.x).toBeCloseTo(0, 9);
    expect(bt.p1.y).toBeCloseTo(20, 9);
    expect(bt.p2.x).toBeCloseTo(100, 9);
    expect(bt.p2.y).toBeCloseTo(20, 9);
    expect(bt.phi).toBeCloseTo(0, 9);
    expect(bt.angle1).toBeCloseTo(Math.PI / 2, 9);
    expect(bt.angle2).toBeCloseTo(Math.PI / 2, 9);
  });
});

describe("computeBitangent — CW→CCW crossing tangent", () => {
  // H = 20·(−1) − 20·(+1) = −40, d = 100 ⇒ φ = asin(0.4):
  // sin φ = 0.4, cos φ = √0.84. n1 = (sin φ, −cos φ), n2 = (−sin φ, cos φ).
  const cosPhi = Math.sqrt(0.84);
  const sinPhi = 0.4;
  const r = 20;

  it("crosses from upper-left to lower-right (figure-eight)", () => {
    const bt = computeBitangent(c(0, 0, r), "CW", c(100, 0, r), "CCW");
    expect(bt.valid).toBe(true);
    if (!bt.valid) return;
    expect(bt.p1.x).toBeCloseTo(r * sinPhi, 9);
    expect(bt.p1.y).toBeCloseTo(-r * cosPhi, 9);
    expect(bt.p2.x).toBeCloseTo(100 - r * sinPhi, 9);
    expect(bt.p2.y).toBeCloseTo(r * cosPhi, 9);
    expect(bt.phi).toBeCloseTo(Math.asin(sinPhi), 9);
  });
});

describe("computeBitangent — CCW→CW crossing tangent", () => {
  // H = 20·(+1) − 20·(−1) = +40 ⇒ φ = −asin(0.4): the mirrored figure-eight.
  const cosPhi = Math.sqrt(0.84);
  const sinPhi = 0.4;
  const r = 20;

  it("crosses from lower-left to upper-right", () => {
    const bt = computeBitangent(c(0, 0, r), "CCW", c(100, 0, r), "CW");
    expect(bt.valid).toBe(true);
    if (!bt.valid) return;
    expect(bt.p1.x).toBeCloseTo(r * sinPhi, 9);
    expect(bt.p1.y).toBeCloseTo(r * cosPhi, 9);
    expect(bt.p2.x).toBeCloseTo(100 - r * sinPhi, 9);
    expect(bt.p2.y).toBeCloseTo(-r * cosPhi, 9);
    expect(bt.phi).toBeCloseTo(-Math.asin(sinPhi), 9);
  });
});

describe("computeBitangent — unequal radii CW→CW", () => {
  // H = 30 − 10 = 20, d = 80 ⇒ φ = −asin(0.25): sin φ = −0.25, cos φ = √0.9375.
  // The straight segment between tangent points must measure √(d² − H²) = √6000.
  const cosPhi = Math.sqrt(0.9375);
  const sinPhi = 0.25;

  it("places both points on the shared outward normal", () => {
    const bt = computeBitangent(c(0, 0, 10), "CW", c(80, 0, 30), "CW");
    expect(bt.valid).toBe(true);
    if (!bt.valid) return;
    expect(bt.p1.x).toBeCloseTo(-10 * sinPhi, 9);
    expect(bt.p1.y).toBeCloseTo(-10 * cosPhi, 9);
    expect(bt.p2.x).toBeCloseTo(80 - 30 * sinPhi, 9);
    expect(bt.p2.y).toBeCloseTo(-30 * cosPhi, 9);
  });

  it("spans the exact belt length √(d² − H²)", () => {
    const bt = computeBitangent(c(0, 0, 10), "CW", c(80, 0, 30), "CW");
    if (!bt.valid) throw new Error("expected a valid bitangent");
    const span = Math.hypot(bt.p2.x - bt.p1.x, bt.p2.y - bt.p1.y);
    expect(span).toBeCloseTo(Math.sqrt(6000), 9);
  });
});

describe("computeBitangent — degenerate geometry", () => {
  it("rejects when |H| > d (r1 dwarfs the gap)", () => {
    const bt = computeBitangent(c(0, 0, 150), "CW", c(100, 0, 10), "CW");
    expect(bt.valid).toBe(false);
  });

  it("rejects coincident centers", () => {
    const bt = computeBitangent(c(5, 5, 20), "CW", c(5, 5, 20), "CW");
    expect(bt.valid).toBe(false);
  });
});

describe("computeBitangent — vertical pair, non-axis-aligned θ", () => {
  it("matches the rotated equal-radii expectation", () => {
    // c2 directly below c1: θ = +π/2 (screen space, y down). CW→CW: φ = π/2.
    // Rotating the horizontal pair's top-belt normal (0,−1) by +90° gives
    // (1,0): belt on the right side (x = +r).
    const bt = computeBitangent(c(0, 0, 20), "CW", c(0, 100, 20), "CW");
    expect(bt.valid).toBe(true);
    if (!bt.valid) return;
    expect(bt.p1.x).toBeCloseTo(20, 9);
    expect(bt.p1.y).toBeCloseTo(0, 9);
    expect(bt.p2.x).toBeCloseTo(20, 9);
    expect(bt.p2.y).toBeCloseTo(100, 9);
    expect(bt.phi).toBeCloseTo(Math.PI / 2, 9);
  });
});
