export const SURFACE_COLS = 96;
export const SURFACE_ROWS = 36;

export const MIN_SNOW_DEPTH = 0.08;
export const INITIAL_SNOW_DEPTH = 0.48;
export const MAX_SNOW_DEPTH = 0.96;

/** Rate at which carved grooves fill back toward ambient snow depth (units/sec). */
export const GROOVE_RECOVERY_RATE = 0.048;

/** Rate at which ambient snowfall passively thickens the snowfield (units/sec). */
export const PASSIVE_ACCUMULATION_RATE = 0.012;

/**
 * Pure TypeScript 2D snow-depth field over normalized snowfield coordinates [0, 1] x [0, 1].
 * - Rolling snowballs thins cells along the path (carving grooves) with soft side displacement.
 * - Continuous snowfall fills carved grooves and smoothly raises ambient snow up to MAX_SNOW_DEPTH.
 * - Supports deep-copy snapshots for Undo and pointercancel rollback.
 */
export class SnowSurface {
  readonly cols: number;
  readonly rows: number;
  readonly depth: Float32Array;
  private _ambientDepth: number;
  private _dirty = true;
  private textureSyncAccum = 0;

  constructor(cols = SURFACE_COLS, rows = SURFACE_ROWS) {
    this.cols = cols;
    this.rows = rows;
    this.depth = new Float32Array(cols * rows);
    this.depth.fill(INITIAL_SNOW_DEPTH);
    this._ambientDepth = INITIAL_SNOW_DEPTH;
  }

  get ambientDepth(): number {
    return this._ambientDepth;
  }

  get isDirty(): boolean {
    return this._dirty;
  }

  clearDirty(): void {
    this._dirty = false;
  }

  cloneState(): { depth: Float32Array; ambientDepth: number } {
    return {
      depth: new Float32Array(this.depth),
      ambientDepth: this._ambientDepth,
    };
  }

  restoreState(state: { readonly depth: Float32Array; readonly ambientDepth: number }): void {
    this.depth.set(state.depth);
    this._ambientDepth = state.ambientDepth;
    this._dirty = true;
  }

  sampleDepth(nx: number, ny: number): number {
    const cx = Math.min(this.cols - 1, Math.max(0, Math.floor(nx * this.cols)));
    const cy = Math.min(this.rows - 1, Math.max(0, Math.floor(ny * this.rows)));
    return this.depth[cy * this.cols + cx] ?? this._ambientDepth;
  }

  averageDepth(): number {
    let sum = 0;
    for (let i = 0; i < this.depth.length; i += 1) {
      sum += this.depth[i] ?? 0;
    }
    return this.depth.length > 0 ? sum / this.depth.length : this._ambientDepth;
  }

  /**
   * Carves a rolled snowball groove in normalized snowfield coordinates [0, 1] x [0, 1].
   * Thins the core groove and gently pushes a tiny displaced snow rim along the edges.
   */
  carveSegment(
    nx0: number,
    ny0: number,
    nx1: number,
    ny1: number,
    radiusNx: number,
    radiusNy: number,
  ): boolean {
    const dx = nx1 - nx0;
    const dy = ny1 - ny0;
    const distCols = Math.hypot(dx * this.cols, dy * this.rows);
    const steps = Math.max(1, Math.ceil(distCols * 1.1));
    const rx = Math.max(1.2, radiusNx * this.cols);
    const ry = Math.max(1.0, radiusNy * this.rows);
    const outerRx = rx * 1.35;
    const outerRy = ry * 1.35;

    let changed = false;
    for (let s = 0; s <= steps; s += 1) {
      const t = s / steps;
      const cx = (nx0 + dx * t) * this.cols;
      const cy = (ny0 + dy * t) * this.rows;

      const minX = Math.max(0, Math.floor(cx - outerRx));
      const maxX = Math.min(this.cols - 1, Math.ceil(cx + outerRx));
      const minY = Math.max(0, Math.floor(cy - outerRy));
      const maxY = Math.min(this.rows - 1, Math.ceil(cy + outerRy));

      for (let gy = minY; gy <= maxY; gy += 1) {
        const ndy = (gy + 0.5 - cy) / ry;
        const ndy2 = ndy * ndy;
        const rowOffset = gy * this.cols;
        for (let gx = minX; gx <= maxX; gx += 1) {
          const ndx = (gx + 0.5 - cx) / rx;
          const d2 = ndx * ndx + ndy2;
          const idx = rowOffset + gx;
          const prev = this.depth[idx] ?? this._ambientDepth;

          if (d2 < 1) {
            const d = Math.sqrt(d2);
            const falloff = 1 - d * d;
            const target = Math.max(MIN_SNOW_DEPTH, prev - falloff * 0.34);
            if (target < prev - 1e-4) {
              this.depth[idx] = target;
              changed = true;
            }
          } else if (d2 < 1.8) {
            // Subtle displaced snow ridge along the outer rim of the track
            const rim = 1 - (d2 - 1) / 0.8;
            const target = Math.min(MAX_SNOW_DEPTH, prev + rim * 0.025);
            if (target > prev + 1e-4) {
              this.depth[idx] = target;
              changed = true;
            }
          }
        }
      }
    }

    if (changed) {
      this._dirty = true;
    }
    return changed;
  }

  /**
   * Advances passive snowfall accumulation and groove recovery smoothly over time.
   * Works even when the player is idle, gently building snow around feet of objects too.
   */
  update(dt: number, anchorPoints?: ReadonlyArray<{ readonly nx: number; readonly ny: number }>): void {
    if (dt <= 0) return;

    const prevAmbient = this._ambientDepth;
    this._ambientDepth = Math.min(MAX_SNOW_DEPTH, this._ambientDepth + PASSIVE_ACCUMULATION_RATE * dt);

    const grooveStep = GROOVE_RECOVERY_RATE * dt;
    const ambientStep = PASSIVE_ACCUMULATION_RATE * dt;
    let changed = Math.abs(this._ambientDepth - prevAmbient) > 1e-6;

    for (let i = 0; i < this.depth.length; i += 1) {
      const cur = this.depth[i] ?? this._ambientDepth;
      if (cur < this._ambientDepth) {
        // Carved grooves recover faster via fresh windblown snow settling into depressions
        const next = Math.min(this._ambientDepth, cur + grooveStep);
        if (next > cur + 1e-6) {
          this.depth[i] = next;
          changed = true;
        }
      } else if (cur < MAX_SNOW_DEPTH) {
        const next = Math.min(MAX_SNOW_DEPTH, cur + ambientStep * 0.55);
        if (next > cur + 1e-6) {
          this.depth[i] = next;
          changed = true;
        }
      }
    }

    // Gentle snow drift accumulation hugging the bases of resting snowmen and snow ducks
    if (anchorPoints && anchorPoints.length > 0) {
      const driftStep = PASSIVE_ACCUMULATION_RATE * 1.45 * dt;
      for (const pt of anchorPoints) {
        const cx = Math.min(this.cols - 1, Math.max(0, Math.floor(pt.nx * this.cols)));
        const cy = Math.min(this.rows - 1, Math.max(0, Math.floor(pt.ny * this.rows)));
        for (let oy = -1; oy <= 1; oy += 1) {
          const gy = cy + oy;
          if (gy < 0 || gy >= this.rows) continue;
          for (let ox = -2; ox <= 2; ox += 1) {
            const gx = cx + ox;
            if (gx < 0 || gx >= this.cols) continue;
            const idx = gy * this.cols + gx;
            const cur = this.depth[idx] ?? this._ambientDepth;
            const next = Math.min(MAX_SNOW_DEPTH, cur + driftStep);
            if (next > cur + 1e-6) {
              this.depth[idx] = next;
              changed = true;
            }
          }
        }
      }
    }

    if (changed) {
      this.textureSyncAccum += dt;
      if (this.textureSyncAccum >= 0.08) {
        this.textureSyncAccum = 0;
        this._dirty = true;
      }
    }
  }
}
