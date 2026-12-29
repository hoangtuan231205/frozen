export interface ParallaxFlake {
  x: number;
  y: number;
  readonly layer: 0 | 1 | 2;
  readonly radius: number;
  readonly speedY: number;
  readonly driftAmp: number;
  readonly driftFreq: number;
  readonly windFactor: number;
  readonly phase: number;
  readonly alpha: number;
}

function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Computes gentle undulating winter breeze in normalized horizontal units/sec.
 */
export function computeWindVelocity(elapsedSec: number): number {
  return 0.026 * Math.sin(elapsedSec * 0.34) + 0.013 * Math.sin(elapsedSec * 0.83 + 1.1);
}

/**
 * Multi-layer parallax snowfall with gentle wind (reused by both Indoor & Outdoor scenes).
 * Pre-allocates flakes once with zero per-frame allocations.
 */
export class ParallaxSnowfall {
  readonly flakes: ParallaxFlake[];
  private elapsed = 0;

  constructor(count = 108, seed = 20261229) {
    const rand = mulberry32(seed);
    this.flakes = [];
    for (let i = 0; i < count; i += 1) {
      const layer = (i % 3) as 0 | 1 | 2;
      const radius =
        layer === 0
          ? 1.1 + rand() * 0.8
          : layer === 1
            ? 2.0 + rand() * 1.1
            : 3.1 + rand() * 1.6;
      const speedY =
        layer === 0
          ? 0.04 + rand() * 0.02
          : layer === 1
            ? 0.072 + rand() * 0.03
            : 0.115 + rand() * 0.045;
      const alpha =
        layer === 0
          ? 0.3 + rand() * 0.18
          : layer === 1
            ? 0.52 + rand() * 0.22
            : 0.72 + rand() * 0.22;
      const windFactor = layer === 0 ? 0.45 : layer === 1 ? 0.85 : 1.35;

      this.flakes.push({
        x: rand(),
        y: rand(),
        layer,
        radius,
        speedY,
        driftAmp: 0.009 + rand() * 0.015,
        driftFreq: 0.65 + rand() * 0.85,
        windFactor,
        phase: rand() * Math.PI * 2,
        alpha,
      });
    }
  }

  get currentWind(): number {
    return computeWindVelocity(this.elapsed);
  }

  update(dt: number): void {
    if (dt <= 0) return;
    this.elapsed += dt;
    const wind = computeWindVelocity(this.elapsed);

    for (const flake of this.flakes) {
      flake.y += flake.speedY * dt;
      const sway = Math.sin(this.elapsed * flake.driftFreq + flake.phase) * flake.driftAmp;
      flake.x += (sway + wind * flake.windFactor) * dt;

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

  renderLayer(
    ctx: CanvasRenderingContext2D,
    layer: 0 | 1 | 2,
    x: number,
    y: number,
    width: number,
    height: number,
  ): void {
    ctx.save();
    for (const flake of this.flakes) {
      if (flake.layer !== layer) continue;
      const fx = x + flake.x * width;
      const fy = y + flake.y * height;
      ctx.fillStyle = `rgba(244, 249, 255, ${flake.alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(fx, fy, flake.radius, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
