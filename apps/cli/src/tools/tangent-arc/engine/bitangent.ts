/** One grid circle placed in pixel space. */
export interface Circle {
  x: number;
  y: number;
  r: number;
}

/** Wrap direction around a circle. Screen space is y-down, so CW is the
 * increasing-angle direction. */
export type Dir = "CW" | "CCW";

/** Exact straight bitangent between two circles under wrap directions.
 * Valid exactly when |r2·dir2 − r1·dir1| < d: otherwise no tangent line
 * exists for that wrap pair. */
export type Bitangent =
  | {
      valid: true;
      p1: { x: number; y: number };
      p2: { x: number; y: number };
      angle1: number;
      angle2: number;
      phi: number;
    }
  | { valid: false };

export function computeBitangent(c1: Circle, dir1: Dir, c2: Circle, dir2: Dir): Bitangent {
  const dx = c2.x - c1.x;
  const dy = c2.y - c1.y;
  const d = Math.hypot(dx, dy);
  if (d < 1e-6) return { valid: false };

  const s1 = dir1 === "CW" ? 1 : -1;
  const s2 = dir2 === "CW" ? 1 : -1;

  const H = c2.r * s2 - c1.r * s1;
  if (Math.abs(H) > d - 1e-4) return { valid: false };

  const theta = Math.atan2(dy, dx);
  const phi = theta - Math.asin(Math.max(-1, Math.min(1, H / d)));

  // Unit tangent u(φ); its +90° perpendicular is u_perp(φ) = (−sin φ, cos φ).
  // Outward normals: n_i = −dir_i · u_perp.
  const px = -Math.sin(phi);
  const py = Math.cos(phi);

  const p1 = { x: c1.x + c1.r * -s1 * px, y: c1.y + c1.r * -s1 * py };
  const p2 = { x: c2.x + c2.r * -s2 * px, y: c2.y + c2.r * -s2 * py };

  return {
    valid: true,
    p1,
    p2,
    angle1: Math.atan2(-s1 * py, -s1 * px),
    angle2: Math.atan2(-s2 * py, -s2 * px),
    phi,
  };
}
