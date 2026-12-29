import type { PointerPoint, Scene, Viewport } from "../engine/scene.ts";
import {
  computeWindowGlassRect,
  IndoorFogGrid,
  IndoorSnowfield,
  isPointInGlass,
  type WindowGlassRect,
} from "./indoorFog.ts";

/**
 * Indoor window scene (TASK-002):
 * - 88% full-screen window pane with cozy interior frame
 * - Continuous snowfall outside the window (clipped to glass)
 * - Breath condensation fog layer
 * - Smooth finger/mouse/pen wiping strictly inside the glass, fading gently over time
 */
export class IndoorScene implements Scene {
  elapsed = 0;
  readonly fog: IndoorFogGrid;
  readonly snow: IndoorSnowfield;

  private activePointerId: number | null = null;
  private lastDrawX: number | null = null;
  private lastDrawY: number | null = null;

  private fogCanvas: HTMLCanvasElement | null = null;
  private fogCtx: CanvasRenderingContext2D | null = null;
  private fogImageData: ImageData | null = null;

  constructor() {
    this.fog = new IndoorFogGrid();
    this.snow = new IndoorSnowfield();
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

  render(ctx: CanvasRenderingContext2D, viewport: Viewport): void {
    const w = viewport.cssWidth;
    const h = viewport.cssHeight;
    const glass = computeWindowGlassRect(viewport);

    // 1. Warm minimal interior wall surround
    ctx.fillStyle = "#25232b";
    ctx.fillRect(0, 0, w, h);

    // Subtle outer wooden window frame
    ctx.fillStyle = "#3a343d";
    ctx.fillRect(glass.x - 10, glass.y - 10, glass.width + 20, glass.height + 20);

    // 2. Clipped window glass interior (sky + snow + fog + glass sheen)
    ctx.save();
    ctx.beginPath();
    ctx.rect(glass.x, glass.y, glass.width, glass.height);
    ctx.clip();

    // Winter twilight sky seen through the glass
    const grad = ctx.createLinearGradient(0, glass.y, 0, glass.y + glass.height);
    grad.addColorStop(0.0, "#101b33");
    grad.addColorStop(0.55, "#1f355c");
    grad.addColorStop(1.0, "#4c6a91");
    ctx.fillStyle = grad;
    ctx.fillRect(glass.x, glass.y, glass.width, glass.height);

    // Soft distant snow horizon outside the window
    const horizonY = glass.y + glass.height * 0.78;
    ctx.fillStyle = "#c9d9eb";
    ctx.beginPath();
    ctx.moveTo(glass.x, glass.y + glass.height);
    ctx.lineTo(glass.x, horizonY);
    ctx.quadraticCurveTo(
      glass.x + glass.width * 0.35,
      horizonY - glass.height * 0.06,
      glass.x + glass.width * 0.65,
      horizonY + glass.height * 0.02,
    );
    ctx.quadraticCurveTo(
      glass.x + glass.width * 0.85,
      horizonY + glass.height * 0.05,
      glass.x + glass.width,
      horizonY - glass.height * 0.01,
    );
    ctx.lineTo(glass.x + glass.width, glass.y + glass.height);
    ctx.closePath();
    ctx.fill();

    // Continuous snowfall outside the glass
    for (const flake of this.snow.flakes) {
      const fx = glass.x + flake.x * glass.width;
      const fy = glass.y + flake.y * glass.height;
      ctx.fillStyle = `rgba(244, 249, 255, ${flake.alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(fx, fy, flake.radius, 0, Math.PI * 2);
      ctx.fill();
    }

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

    // Subtle animated glass sheen
    const pulse = 0.035 + 0.015 * Math.sin(this.elapsed * 0.8);
    ctx.fillStyle = `rgba(255, 255, 255, ${pulse.toFixed(3)})`;
    ctx.fillRect(glass.x, glass.y, glass.width, glass.height);

    ctx.restore();

    // 3. Crisp inner window frame border & subtle bottom sill
    ctx.strokeStyle = "#4f4757";
    ctx.lineWidth = 3;
    ctx.strokeRect(glass.x, glass.y, glass.width, glass.height);

    ctx.fillStyle = "#48404f";
    ctx.fillRect(glass.x - 14, glass.y + glass.height + 4, glass.width + 28, 8);
  }
}
