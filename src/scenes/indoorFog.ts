import type { Viewport } from "../engine/scene.ts";

export interface WindowGlassRect {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

/** Window pane occupies 88% of viewport width & height (within 85–90% spec). */
export const WINDOW_VIEWPORT_RATIO = 0.88;

export const FOG_GRID_COLS = 192;
export const FOG_GRID_ROWS = 120;
export const MAX_FOG_DENSITY = 0.92;
export const BREATH_DURATION_SEC = 0.85;
export const STROKE_REFOG_RATE = 0.08;
export const AMBIENT_FOG_DECAY_RATE = 0.003;

export function computeWindowGlassRect(viewport: Viewport): WindowGlassRect {
  const width = viewport.cssWidth * WINDOW_VIEWPORT_RATIO;
  const height = viewport.cssHeight * WINDOW_VIEWPORT_RATIO;
  return {
    x: (viewport.cssWidth - width) * 0.5,
    y: (viewport.cssHeight - height) * 0.5,
    width,
    height,
  };
}

export function isPointInGlass(x: number, y: number, glass: WindowGlassRect): boolean {
  return (
    x >= glass.x &&
    x <= glass.x + glass.width &&
    y >= glass.y &&
    y <= glass.y + glass.height
  );
}

/**
 * Pure TypeScript condensation/fog grid in normalized glass coordinates [0, 1] x [0, 1].
 * Survives viewport resize & portrait/landscape rotation and is 100% unit-testable.
 */
export class IndoorFogGrid {
  readonly cols: number;
  readonly rows: number;
  readonly density: Float32Array;
  readonly baseFog: Float32Array;
  private breathElapsed = 0;
  private breathActive = false;
  private dirty = true;

  constructor(cols = FOG_GRID_COLS, rows = FOG_GRID_ROWS) {
    this.cols = cols;
    this.rows = rows;
    const size = cols * rows;
    this.density = new Float32Array(size);
    this.baseFog = new Float32Array(size);
  }

  get isDirty(): boolean {
    return this.dirty;
  }

  get isBreathing(): boolean {
    return this.breathActive;
  }

  clearDirty(): void {
    this.dirty = false;
  }

  triggerBreath(): void {
    this.breathActive = true;
    this.breathElapsed = 0;
    this.dirty = true;
  }

  sampleDensity(nx: number, ny: number): number {
    const cx = Math.min(this.cols - 1, Math.max(0, Math.floor(nx * this.cols)));
    const cy = Math.min(this.rows - 1, Math.max(0, Math.floor(ny * this.rows)));
    return this.density[cy * this.cols + cx] ?? 0;
  }

  averageDensity(): number {
    let sum = 0;
    for (let i = 0; i < this.density.length; i += 1) {
      sum += this.density[i] ?? 0;
    }
    return this.density.length > 0 ? sum / this.density.length : 0;
  }

  hasVisibleFog(): boolean {
    for (let i = 0; i < this.density.length; i += 1) {
      if ((this.density[i] ?? 0) > 0.005) {
        return true;
      }
    }
    return false;
  }

  /**
   * Wipes condensation along a line segment in CSS coordinates.
   * Strictly ignores points outside the glass rect so drawing never leaks onto the frame.
   */
  wipeSegment(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    glass: WindowGlassRect,
    brushRadiusCss: number,
  ): boolean {
    if (glass.width <= 0 || glass.height <= 0 || brushRadiusCss <= 0) {
      return false;
    }

    const in0 = isPointInGlass(x0, y0, glass);
    const in1 = isPointInGlass(x1, y1, glass);
    if (!in0 && !in1) {
      return false;
    }

    const dx = x1 - x0;
    const dy = y1 - y0;
    const dist = Math.hypot(dx, dy);
    const stepPx = Math.max(2, brushRadiusCss * 0.35);
    const steps = Math.max(1, Math.ceil(dist / stepPx));

    let changed = false;
    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps;
      const px = x0 + dx * t;
      const py = y0 + dy * t;
      if (!isPointInGlass(px, py, glass)) {
        continue;
      }
      if (this.wipeDab(px, py, glass, brushRadiusCss)) {
        changed = true;
      }
    }

    if (changed) {
      this.dirty = true;
    }
    return changed;
  }

  private wipeDab(
    cssX: number,
    cssY: number,
    glass: WindowGlassRect,
    brushRadiusCss: number,
  ): boolean {
    const nx = (cssX - glass.x) / glass.width;
    const ny = (cssY - glass.y) / glass.height;

    const rx = (brushRadiusCss / glass.width) * this.cols;
    const ry = (brushRadiusCss / glass.height) * this.rows;
    if (rx <= 0 || ry <= 0) return false;

    const cx = nx * this.cols;
    const cy = ny * this.rows;

    const minX = Math.max(0, Math.floor(cx - rx));
    const maxX = Math.min(this.cols - 1, Math.ceil(cx + rx));
    const minY = Math.max(0, Math.floor(cy - ry));
    const maxY = Math.min(this.rows - 1, Math.ceil(cy + ry));

    let changed = false;
    for (let gy = minY; gy <= maxY; gy += 1) {
      const dy = (gy + 0.5 - cy) / ry;
      const dy2 = dy * dy;
      if (dy2 >= 1) continue;

      const rowOffset = gy * this.cols;
      for (let gx = minX; gx <= maxX; gx += 1) {
        const dx = (gx + 0.5 - cx) / rx;
        const d2 = dx * dx + dy2;
        if (d2 >= 1) continue;

        const d = Math.sqrt(d2);
        // Smooth organic fingertip falloff: full clear in core, soft feather at edge
        const falloff = d <= 0.35 ? 1 : 1 - (d - 0.35) / 0.65;
        const clearAmount = falloff * falloff * 0.92;
        const idx = rowOffset + gx;
        const prev = this.density[idx] ?? 0;
        const next = Math.max(0, prev * (1 - clearAmount));
        if (next < prev - 1e-4) {
          this.density[idx] = next;
          changed = true;
        }
      }
    }

    return changed;
  }

  update(dt: number): void {
    if (dt <= 0) return;

    let changed = false;

    // 1. Expand warm breath condensation bloom across the glass
    if (this.breathActive) {
      this.breathElapsed += dt;
      const progress = Math.min(1, this.breathElapsed / BREATH_DURATION_SEC);
      // Radial bloom wave expanding from (0.5, 0.54) to cover the whole pane
      const waveRadius = 0.15 + progress * 0.92;
      const addScale = (dt / BREATH_DURATION_SEC) * 1.35;

      for (let gy = 0; gy < this.rows; gy += 1) {
        const ny = (gy + 0.5) / this.rows;
        const dy = (ny - 0.54) * 1.05;
        const rowOffset = gy * this.cols;
        for (let gx = 0; gx < this.cols; gx += 1) {
          const nx = (gx + 0.5) / this.cols;
          const dx = (nx - 0.5) * 0.95;
          const dist = Math.hypot(dx, dy);
          if (dist > waveRadius) continue;

          // Thicker near center, naturally softer toward corners
          const radialProfile = Math.max(0.42, 1 - dist * 0.58);
          const edgeSoftness = Math.min(1, (waveRadius - dist) / 0.22);
          const target = Math.min(MAX_FOG_DENSITY, radialProfile * MAX_FOG_DENSITY);
          const idx = rowOffset + gx;
          const step = addScale * edgeSoftness * radialProfile;

          const curBase = this.baseFog[idx] ?? 0;
          if (curBase < target) {
            this.baseFog[idx] = Math.min(target, curBase + step);
            changed = true;
          }

          const curDensity = this.density[idx] ?? 0;
          if (curDensity < target) {
            this.density[idx] = Math.min(target, curDensity + step * 1.15);
            changed = true;
          }
        }
      }

      if (progress >= 1) {
        this.breathActive = false;
      }
    }

    // 2. Gradually fade drawn strokes (wiped cells refog back toward surrounding baseFog)
    const refogStep = STROKE_REFOG_RATE * dt;
    const ambientDecay = AMBIENT_FOG_DECAY_RATE * dt;

    for (let i = 0; i < this.density.length; i += 1) {
      let base = this.baseFog[i] ?? 0;
      let cur = this.density[i] ?? 0;

      if (!this.breathActive && base > 0) {
        base = Math.max(0, base - ambientDecay);
        this.baseFog[i] = base;
      }

      if (cur < base) {
        const next = Math.min(base, cur + refogStep);
        if (Math.abs(next - cur) > 1e-5) {
          this.density[i] = next;
          changed = true;
        }
      } else if (cur > base) {
        const next = Math.max(base, cur - ambientDecay);
        if (Math.abs(next - cur) > 1e-5) {
          this.density[i] = next;
          changed = true;
        }
      }
    }

    if (changed) {
      this.dirty = true;
    }
  }
}

export interface Snowflake {
  x: number;
  y: number;
  radius: number;
  speedY: number;
  driftAmp: number;
  driftFreq: number;
  phase: number;
  alpha: number;
}

/** Deterministic PRNG so initial snowfall is reproducible and needs no external deps. */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export class IndoorSnowfield {
  readonly flakes: Snowflake[];
  private elapsed = 0;

  constructor(count = 96) {
    const rand = mulberry32(20261229);
    this.flakes = [];
    for (let i = 0; i < count; i += 1) {
      const layer = i % 3; // 0 = far, 1 = mid, 2 = near
      const radius = layer === 0 ? 1.2 + rand() * 0.9 : layer === 1 ? 2.0 + rand() * 1.2 : 3.0 + rand() * 1.6;
      const speedY = layer === 0 ? 0.045 + rand() * 0.025 : layer === 1 ? 0.075 + rand() * 0.035 : 0.115 + rand() * 0.045;
      const alpha = layer === 0 ? 0.35 + rand() * 0.2 : layer === 1 ? 0.55 + rand() * 0.22 : 0.75 + rand() * 0.2;
      this.flakes.push({
        x: rand(),
        y: rand(),
        radius,
        speedY,
        driftAmp: 0.008 + rand() * 0.014,
        driftFreq: 0.7 + rand() * 0.9,
        phase: rand() * Math.PI * 2,
        alpha,
      });
    }
  }

  update(dt: number): void {
    if (dt <= 0) return;
    this.elapsed += dt;

    for (const flake of this.flakes) {
      flake.y += flake.speedY * dt;
      flake.x += Math.sin(this.elapsed * flake.driftFreq + flake.phase) * flake.driftAmp * dt;

      if (flake.y > 1.04) {
        flake.y = -0.04;
      }
      if (flake.x < -0.04) {
        flake.x = 1.04;
      } else if (flake.x > 1.04) {
        flake.x = -0.04;
      }
    }
  }
}
