import type { PointerPoint, Scene, Viewport } from "../engine/scene.ts";
import {
  computeWindowGlassRect,
  IndoorFogGrid,
  isPointInGlass,
  type WindowGlassRect,
} from "./indoorFog.ts";
import { ParallaxSnowfall } from "./snowfall.ts";

/**
 * Indoor window scene (TASK-002 + TASK-006 visual polish):
 * - 88% close-up wooden window pane with warm golden indoor lighting
 * - Cold twilight-blue winter exterior with distant pines, cabin lights, and 3-layer wind snowfall
 * - Breath condensation fog layer with smooth fingertip wiping strictly inside glass
 */
export class IndoorScene implements Scene {
  elapsed = 0;
  readonly fog: IndoorFogGrid;
  readonly snow: ParallaxSnowfall;

  private activePointerId: number | null = null;
  private lastDrawX: number | null = null;
  private lastDrawY: number | null = null;

  private fogCanvas: HTMLCanvasElement | null = null;
  private fogCtx: CanvasRenderingContext2D | null = null;
  private fogImageData: ImageData | null = null;

  constructor() {
    this.fog = new IndoorFogGrid();
    this.snow = new ParallaxSnowfall(108, 20261229);
  }

  triggerBreath(): void {
    this.fog.triggerBreath();
  }

  /** Breaks the current stroke segment on viewport resize/orientation change without dropping the active pointer or prior strokes. */
  resetStrokeSegment(): void {
    this.lastDrawX = null;
    this.lastDrawY = null;
  }

  update(dt: number): void {
    this.elapsed += dt;
    this.snow.update(dt);
    this.fog.update(dt);
  }

  private brushRadiusFor(point: PointerPoint, glass: WindowGlassRect): number {
    const minSide = Math.min(glass.width, glass.height);
    const base = point.pointerType === "touch" ? 20 : 15;
    return Math.max(
      10,
      Math.min(28, Math.round(base * Math.min(1.15, Math.max(0.75, minSide / 520)))),
    );
  }

  onPointerDown(point: PointerPoint, viewport: Viewport): void {
    this.activePointerId = point.pointerId;
    const glass = computeWindowGlassRect(viewport);

    if (isPointInGlass(point.x, point.y, glass)) {
      this.fog.wipeSegment(
        point.x,
        point.y,
        point.x,
        point.y,
        glass,
        this.brushRadiusFor(point, glass),
      );
      this.lastDrawX = point.x;
      this.lastDrawY = point.y;
    } else {
      this.lastDrawX = null;
      this.lastDrawY = null;
    }
  }

  onPointerMove(point: PointerPoint, viewport: Viewport): void {
    if (this.activePointerId !== point.pointerId) return;
    const glass = computeWindowGlassRect(viewport);

    if (!isPointInGlass(point.x, point.y, glass)) {
      // Leaving the glass ends the current stroke segment so re-entering won't connect outside.
      this.lastDrawX = null;
      this.lastDrawY = null;
      return;
    }

    const fromX = this.lastDrawX ?? point.x;
    const fromY = this.lastDrawY ?? point.y;
    this.fog.wipeSegment(
      fromX,
      fromY,
      point.x,
      point.y,
      glass,
      this.brushRadiusFor(point, glass),
    );
    this.lastDrawX = point.x;
    this.lastDrawY = point.y;
  }

  onPointerUp(point: PointerPoint, _viewport: Viewport): void {
    if (this.activePointerId === point.pointerId) {
      this.activePointerId = null;
      this.lastDrawX = null;
      this.lastDrawY = null;
    }
  }

  onPointerCancel(pointerId: number): void {
    if (this.activePointerId === pointerId) {
      this.activePointerId = null;
      this.lastDrawX = null;
      this.lastDrawY = null;
    }
  }

  private ensureFogCanvas(): CanvasRenderingContext2D | null {
    if (this.fogCtx) return this.fogCtx;
    if (typeof document === "undefined") return null;

    const canvas = document.createElement("canvas");
    canvas.width = this.fog.cols;
    canvas.height = this.fog.rows;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;

    this.fogCanvas = canvas;
    this.fogCtx = ctx;
    this.fogImageData = ctx.createImageData(this.fog.cols, this.fog.rows);
    return ctx;
  }

  private syncFogTexture(): HTMLCanvasElement | null {
    const fogCtx = this.ensureFogCanvas();
    if (!fogCtx || !this.fogCanvas || !this.fogImageData) {
      return null;
    }

    if (this.fog.isDirty) {
      const data = this.fogImageData.data;
      const density = this.fog.density;
      for (let i = 0; i < density.length; i += 1) {
        const d = density[i] ?? 0;
        const offset = i * 4;
        // Cool frosted-white condensation tint
        data[offset] = 226;
        data[offset + 1] = 238;
        data[offset + 2] = 250;
        data[offset + 3] = Math.round(Math.min(1, Math.max(0, d)) * 228);
      }
      fogCtx.putImageData(this.fogImageData, 0, 0);
      this.fog.clearDirty();
    }

    return this.fogCanvas;
  }

  private renderDistantPines(
    ctx: CanvasRenderingContext2D,
    glass: WindowGlassRect,
    horizonY: number,
  ): void {
    const pines: ReadonlyArray<[number, number, number]> = [
      [0.09, 0.09, 0.045],
      [0.14, 0.12, 0.055],
      [0.2, 0.08, 0.04],
      [0.74, 0.1, 0.048],
      [0.81, 0.13, 0.058],
      [0.88, 0.09, 0.042],
      [0.93, 0.11, 0.05],
    ];
    ctx.fillStyle = "#1a304f";
    for (const [nx, nh, nw] of pines) {
      const px = glass.x + glass.width * nx;
      const py = horizonY + glass.height * 0.01;
      const treeH = Math.min(72, glass.height * nh);
      const halfW = Math.min(24, glass.width * nw * 0.5);
      ctx.beginPath();
      ctx.moveTo(px, py - treeH);
      ctx.lineTo(px - halfW, py);
      ctx.lineTo(px + halfW, py);
      ctx.closePath();
      ctx.fill();
    }
  }

  render(ctx: CanvasRenderingContext2D, viewport: Viewport): void {
    const w = viewport.cssWidth;
    const h = viewport.cssHeight;
    const glass = computeWindowGlassRect(viewport);

    // 1. Cozy warm interior wall surround with soft amber indoor lamp glow
    const wallGrad = ctx.createRadialGradient(
      w * 0.5,
      h * 0.96,
      Math.min(w, h) * 0.1,
      w * 0.5,
      h * 0.5,
      Math.max(w, h) * 0.85,
    );
    wallGrad.addColorStop(0.0, "#432e22");
    wallGrad.addColorStop(0.55, "#2b201c");
    wallGrad.addColorStop(1.0, "#1d1616");
    ctx.fillStyle = wallGrad;
    ctx.fillRect(0, 0, w, h);

    // Close-up timber window casing with warm golden rim light
    ctx.fillStyle = "#4b3528";
    ctx.fillRect(glass.x - 14, glass.y - 14, glass.width + 28, glass.height + 28);
    ctx.strokeStyle = "rgba(245, 198, 134, 0.28)";
    ctx.lineWidth = 2;
    ctx.strokeRect(glass.x - 13, glass.y - 13, glass.width + 26, glass.height + 26);

    // 2. Clipped window glass interior (cold twilight sky + distant pines + 3-layer wind snow + fog)
    ctx.save();
    ctx.beginPath();
    ctx.rect(glass.x, glass.y, glass.width, glass.height);
    ctx.clip();

    // Cold winter twilight sky outside
    const grad = ctx.createLinearGradient(0, glass.y, 0, glass.y + glass.height);
    grad.addColorStop(0.0, "#0b162e");
    grad.addColorStop(0.52, "#193058");
    grad.addColorStop(1.0, "#4a6e9c");
    ctx.fillStyle = grad;
    ctx.fillRect(glass.x, glass.y, glass.width, glass.height);

    // Subtle distant winter stars
    const stars: ReadonlyArray<[number, number, number]> = [
      [0.18, 0.14, 1.2],
      [0.32, 0.09, 1.5],
      [0.54, 0.16, 1.1],
      [0.68, 0.11, 1.4],
      [0.84, 0.19, 1.2],
    ];
    for (let i = 0; i < stars.length; i += 1) {
      const [sx, sy, sr] = stars[i]!;
      const twinkle = 0.4 + 0.25 * Math.sin(this.elapsed * 1.4 + i * 1.7);
      ctx.fillStyle = `rgba(235, 245, 255, ${twinkle.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(glass.x + glass.width * sx, glass.y + glass.height * sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Far snowfall behind distant ridge
    this.snow.renderLayer(ctx, 0, glass.x, glass.y, glass.width, glass.height);

    // Distant snowy hills & pine silhouettes
    const horizonY = glass.y + glass.height * 0.77;
    this.renderDistantPines(ctx, glass, horizonY);

    ctx.fillStyle = "#b5cde6";
    ctx.beginPath();
    ctx.moveTo(glass.x, glass.y + glass.height);
    ctx.lineTo(glass.x, horizonY);
    ctx.quadraticCurveTo(
      glass.x + glass.width * 0.34,
      horizonY - glass.height * 0.06,
      glass.x + glass.width * 0.66,
      horizonY + glass.height * 0.02,
    );
    ctx.quadraticCurveTo(
      glass.x + glass.width * 0.86,
      horizonY + glass.height * 0.05,
      glass.x + glass.width,
      horizonY - glass.height * 0.01,
    );
    ctx.lineTo(glass.x + glass.width, glass.y + glass.height);
    ctx.closePath();
    ctx.fill();

    // Foreground snowy bank + tiny warm distant cabin lights
    const bankY = glass.y + glass.height * 0.84;
    ctx.fillStyle = "#d5e5f5";
    ctx.beginPath();
    ctx.moveTo(glass.x, glass.y + glass.height);
    ctx.lineTo(glass.x, bankY + glass.height * 0.02);
    ctx.quadraticCurveTo(
      glass.x + glass.width * 0.45,
      bankY - glass.height * 0.03,
      glass.x + glass.width,
      bankY + glass.height * 0.01,
    );
    ctx.lineTo(glass.x + glass.width, glass.y + glass.height);
    ctx.closePath();
    ctx.fill();

    // Mid and near snowfall outside the window with gentle wind
    this.snow.renderLayer(ctx, 1, glass.x, glass.y, glass.width, glass.height);
    this.snow.renderLayer(ctx, 2, glass.x, glass.y, glass.width, glass.height);

    // Condensation fog layer (smoothly upscaled over glass)
    if (this.fog.hasVisibleFog()) {
      const fogTex = this.syncFogTexture();
      if (fogTex) {
        const prevSmoothing = ctx.imageSmoothingEnabled;
        ctx.imageSmoothingEnabled = true;
        ctx.drawImage(fogTex, glass.x, glass.y, glass.width, glass.height);
        ctx.imageSmoothingEnabled = prevSmoothing;
      }
    }

    // Subtle warm indoor reflection along bottom-left glass & cool glass sheen
    const pulse = 0.03 + 0.012 * Math.sin(this.elapsed * 0.8);
    ctx.fillStyle = `rgba(255, 255, 255, ${pulse.toFixed(3)})`;
    ctx.fillRect(glass.x, glass.y, glass.width, glass.height);

    const warmReflect = ctx.createLinearGradient(0, glass.y + glass.height * 0.72, 0, glass.y + glass.height);
    warmReflect.addColorStop(0.0, "rgba(255, 210, 148, 0)");
    warmReflect.addColorStop(1.0, "rgba(255, 206, 140, 0.09)");
    ctx.fillStyle = warmReflect;
    ctx.fillRect(glass.x, glass.y + glass.height * 0.72, glass.width, glass.height * 0.28);

    ctx.restore();

    // 3. Crisp inner wooden window frame & warm illuminated bottom windowsill
    ctx.strokeStyle = "#624737";
    ctx.lineWidth = 3.5;
    ctx.strokeRect(glass.x, glass.y, glass.width, glass.height);

    const sillGrad = ctx.createLinearGradient(0, glass.y + glass.height + 2, 0, glass.y + glass.height + 16);
    sillGrad.addColorStop(0.0, "#7c5a44");
    sillGrad.addColorStop(0.45, "#5c4132");
    sillGrad.addColorStop(1.0, "#3b2920");
    ctx.fillStyle = sillGrad;
    ctx.fillRect(glass.x - 18, glass.y + glass.height + 2, glass.width + 36, 14);
  }
}
