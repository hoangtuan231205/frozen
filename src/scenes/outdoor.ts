import type { PointerPoint, Scene, Viewport } from "../engine/scene.ts";
import {
  duckToScreen,
  type AccessoryHostKind,
  type AccessoryKind,
  type SnowDuck,
} from "./accessories.ts";
import {
  computeSnowfieldBounds,
  radiusNormToPx,
  SnowballWorld,
  snowballToScreen,
  type Snowball,
  type SnowfieldBounds,
} from "./snowBall.ts";
import { snowmanTiersToScreen, type Snowman } from "./snowman.ts";
import { ParallaxSnowfall } from "./snowfall.ts";
import { INITIAL_SNOW_DEPTH, MAX_SNOW_DEPTH } from "./snowSurface.ts";

/**
 * Outdoor snowfield scene (TASK-003..006):
 * - Layered parallax snowfall with gentle wind, winter pine ridge, and subtle snow sparkles
 * - Weighted snowball rolling, tracks, drag/drop, 2-3 tier snowman stacking & collapse
 * - Snow duck mold, 6 snowman accessories, erase, and snapshot Undo
 */
export class OutdoorScene implements Scene {
  elapsed = 0;
  readonly world: SnowballWorld;
  readonly snow: ParallaxSnowfall;

  constructor() {
    this.world = new SnowballWorld();
    this.snow = new ParallaxSnowfall(102, 20261230);
  }

  update(dt: number): void {
    this.elapsed += dt;
    this.snow.update(dt);
    this.world.update(dt);
  }

  onViewportResize(): void {
    this.world.onViewportResize();
  }

  onPointerDown(point: PointerPoint, viewport: Viewport): void {
    this.world.onPointerDown(point, viewport);
  }

  onPointerMove(point: PointerPoint, viewport: Viewport): void {
    this.world.onPointerMove(point, viewport);
  }

  onPointerUp(point: PointerPoint, viewport: Viewport): void {
    this.world.onPointerUp(point, viewport);
  }

  onPointerCancel(pointerId: number): void {
    this.world.onPointerCancel(pointerId);
  }

  // A single fill per band keeps overlapping caps from darkening at every sample.
  private readonly grooves = [1.14, 1, 0.84, 0.64].map(scale => ({
    scale, path: null as Path2D | null,
  }));
  private lastTrack?: (typeof this.world.tracks)[number];
  private lastTrackCount = 0;
  private trackWidth = 0;
  private trackHeight = 0;

  private surfaceCanvas: HTMLCanvasElement | null = null;
  private surfaceCtx: CanvasRenderingContext2D | null = null;
  private surfaceImageData: ImageData | null = null;

  private ensureSurfaceCanvas(): CanvasRenderingContext2D | null {
    if (this.surfaceCtx) return this.surfaceCtx;
    if (typeof document === "undefined") return null;
    const { cols, rows } = this.world.surface;
    const canvas = document.createElement("canvas");
    canvas.width = cols;
    canvas.height = rows;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    this.surfaceCanvas = canvas;
    this.surfaceCtx = ctx;
    this.surfaceImageData = ctx.createImageData(cols, rows);
    return ctx;
  }

  private renderSnowSurface(ctx: CanvasRenderingContext2D, bounds: SnowfieldBounds): void {
    const sCtx = this.ensureSurfaceCanvas();
    if (!sCtx || !this.surfaceCanvas || !this.surfaceImageData) return;

    const surface = this.world.surface;
    if (surface.isDirty) {
      const data = this.surfaceImageData.data;
      const depth = surface.depth;
      const ambient = surface.ambientDepth;

      for (let i = 0; i < depth.length; i += 1) {
        const d = depth[i] ?? ambient;
        const offset = i * 4;
        const delta = d - ambient;
        if (delta < -0.015) {
          // Thinned/carved snow groove: cool packed-ice recessed shadow
          const strength = Math.min(1, (-delta) / 0.42);
          data[offset] = 148;
          data[offset + 1] = 180;
          data[offset + 2] = 214;
          data[offset + 3] = Math.round(strength * 125);
        } else if (d > INITIAL_SNOW_DEPTH + 0.02) {
          // Accumulated fresh powdery snow mound/drift
          const strength = Math.min(1, (d - INITIAL_SNOW_DEPTH) / (MAX_SNOW_DEPTH - INITIAL_SNOW_DEPTH));
          data[offset] = 250;
          data[offset + 1] = 253;
          data[offset + 2] = 255;
          data[offset + 3] = Math.round(strength * 92);
        } else {
          data[offset] = 0;
          data[offset + 1] = 0;
          data[offset + 2] = 0;
          data[offset + 3] = 0;
        }
      }
      sCtx.putImageData(this.surfaceImageData, 0, 0);
      surface.clearDirty();
    }

    ctx.save();
    const prevSmoothing = ctx.imageSmoothingEnabled;
    ctx.imageSmoothingEnabled = true;
    ctx.drawImage(this.surfaceCanvas, 0, bounds.topY, bounds.width, bounds.height);
    ctx.imageSmoothingEnabled = prevSmoothing;
    ctx.restore();
  }

  private renderTracks(ctx: CanvasRenderingContext2D, bounds: SnowfieldBounds): void {
    const tracks = this.world.tracks;
    const tail = tracks[tracks.length - 1];
    if (!tail) return;

    // Undo, cancellation, or fading removes/replaces segments. Rebuild only on edits or resize.
    if (
      this.lastTrack !== tail ||
      this.lastTrackCount !== tracks.length ||
      this.trackWidth !== bounds.width ||
      this.trackHeight !== bounds.height
    ) {
      this.lastTrack = tail;
      this.lastTrackCount = tracks.length;
      this.trackWidth = bounds.width;
      this.trackHeight = bounds.height;
      for (const band of this.grooves) {
        const path = new Path2D();
        let lastX = -1, lastY = -1, lastR = 0;
        for (const seg of tracks) {
          const x = seg.nx0 * bounds.width;
          const y = bounds.topY + seg.ny0 * bounds.height;
          const x1 = seg.nx1 * bounds.width;
          const y1 = bounds.topY + seg.ny1 * bounds.height;
          const length = Math.hypot(x1 - x, y1 - y);
          if (!length) continue;
          const nx = (y - y1) / length;
          const ny = (x1 - x) / length;
          const r = radiusNormToPx(seg.widthNorm, bounds) * 0.47 * band.scale;
          const joined = x === lastX && y === lastY;
          const r0 = joined ? lastR : Math.min(r, 6 * band.scale);
          if (!joined) {
            path.moveTo(x + r0, y);
            path.arc(x, y, r0, 0, 2 * Math.PI);
          }
          // Clockwise tapered ribbon and round joint share the same winding.
          path.moveTo(x - nx * r0, y - ny * r0);
          path.lineTo(x1 - nx * r, y1 - ny * r);
          path.lineTo(x1 + nx * r, y1 + ny * r);
          path.lineTo(x + nx * r0, y + ny * r0);
          path.closePath();
          path.moveTo(x1 + r, y1);
          path.arc(x1, y1, r, 0, 2 * Math.PI);
          lastX = x1;
          lastY = y1;
          lastR = r;
        }
        band.path = path;
      }
    }

    // Average track visibility smoothly fades as snowfall recovers the grooves
    let avgAlpha = 0;
    for (const seg of tracks) {
      avgAlpha += seg.alpha ?? 1;
    }
    avgAlpha = Math.max(0, Math.min(1, avgAlpha / tracks.length));

    ctx.save();
    ctx.globalAlpha = avgAlpha;
    ctx.fillStyle = "rgba(100, 143, 185, 0.065)";
    for (const band of this.grooves) {
      if (band.path) ctx.fill(band.path);
    }
    ctx.translate(0, 2);
    ctx.fillStyle = "rgba(245, 252, 255, 0.36)";
    const inner = this.grooves[3]?.path;
    if (inner) ctx.fill(inner);
    ctx.restore();
  }

  /** Traces a stable, gently lumpy organic packed-snow contour around logical radius. */
  private traceOrganicSnowballPath(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    rollAngle: number,
    seed: number,
  ): void {
    const p1 = (seed * 1.73) % (Math.PI * 2);
    const p2 = (seed * 2.91 + 1.1) % (Math.PI * 2);
    const p3 = (seed * 4.17 + 2.3) % (Math.PI * 2);
    const segments = 24;

    ctx.beginPath();
    for (let i = 0; i <= segments; i += 1) {
      const theta = (i / segments) * Math.PI * 2;
      const local = theta - rollAngle;
      const lump =
        1 +
        0.042 * Math.sin(local * 2 + p1) +
        0.028 * Math.cos(local * 3 + p2) +
        0.016 * Math.sin(local * 5 + p3);
      const r = radius * lump;
      const px = x + Math.cos(theta) * r;
      const py = y + Math.sin(theta) * r;
      if (i === 0) {
        ctx.moveTo(px, py);
      } else {
        ctx.lineTo(px, py);
      }
    }
    ctx.closePath();
  }

  private renderSnowballAt(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    rollAngle: number,
    rollX: number,
    rollY: number,
    shapeSeed: number,
    isActive: boolean,
    drawGroundShadow: boolean,
  ): void {
    const liftY = isActive ? -3 : 0;

    ctx.save();
    if (drawGroundShadow) {
      ctx.fillStyle = isActive ? "rgba(124, 126, 130, 0.16)" : "rgba(124, 126, 130, 0.22)";
      ctx.beginPath();
      ctx.ellipse(
        x,
        y + radius * 0.84,
        radius * (isActive ? 0.96 : 0.92),
        radius * 0.28,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    const bodyY = y + liftY;
    const shiftX = Math.sin(rollX) * radius * 0.08;
    const shiftY = Math.sin(rollY) * radius * 0.08;

    // Pure matte opaque white packed snow with very soft neutral-gray depth only
    // (no decorative dots, no plastic glare highlight, no blue tint on body)
    const grad = ctx.createRadialGradient(
      x - radius * 0.18 + shiftX,
      bodyY - radius * 0.24 + shiftY,
      radius * 0.25,
      x + radius * 0.08,
      bodyY + radius * 0.14,
      radius * 1.12,
    );
    grad.addColorStop(0.0, "#ffffff");
    grad.addColorStop(0.64, "#fafafa");
    grad.addColorStop(1.0, "#e8e8e8");

    this.traceOrganicSnowballPath(ctx, x, bodyY, radius, rollAngle, shapeSeed);
    ctx.fillStyle = grad;
    ctx.fill();

    // Very subtle neutral-gray underside ambient occlusion inside organic silhouette
    ctx.save();
    ctx.clip();
    ctx.fillStyle = "rgba(150, 150, 152, 0.12)";
    ctx.beginPath();
    ctx.ellipse(x + radius * 0.04, bodyY + radius * 0.8, radius * 0.92, radius * 0.34, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    // Soft neutral-gray edge definition
    this.traceOrganicSnowballPath(ctx, x, bodyY, radius, rollAngle, shapeSeed);
    ctx.strokeStyle = isActive ? "rgba(180, 180, 182, 0.52)" : "rgba(186, 186, 188, 0.44)";
    ctx.lineWidth = isActive ? 1.4 : 1.05;
    ctx.stroke();

    ctx.restore();
  }

  private renderSnowball(
    ctx: CanvasRenderingContext2D,
    ball: Snowball,
    bounds: SnowfieldBounds,
    isActive: boolean,
  ): void {
    const { x, y, radius } = snowballToScreen(ball, bounds, isActive);
    const onGround = y >= bounds.topY;
    this.renderSnowballAt(
      ctx,
      x,
      y,
      radius,
      ball.rollAngle,
      ball.rollX ?? 0,
      ball.rollY ?? 0,
      ball.shapeSeed ?? ball.id,
      isActive,
      onGround,
    );
  }

  private renderSnowman(
    ctx: CanvasRenderingContext2D,
    snowman: Snowman,
    bounds: SnowfieldBounds,
  ): void {
    const tiers = snowmanTiersToScreen(snowman, bounds);
    if (tiers.length === 0) return;

    const settleBounce = Math.sin(snowman.settleProgress * Math.PI) * 2.5 * (1 - snowman.settleProgress);

    for (let i = 0; i < tiers.length; i += 1) {
      const tier = tiers[i]!;
      const yOffset = i === tiers.length - 1 ? -settleBounce : 0;

      // Subtle snow-seam shadow between stacked tiers
      if (i > 0) {
        ctx.save();
        ctx.fillStyle = "rgba(104, 134, 170, 0.22)";
        ctx.beginPath();
        ctx.ellipse(
          tier.x,
          tier.y + yOffset + tier.radius * 0.78,
          tier.radius * 0.72,
          tier.radius * 0.2,
          0,
          0,
          Math.PI * 2,
        );
        ctx.fill();
        ctx.restore();
      }

      this.renderSnowballAt(
        ctx,
        tier.x,
        tier.y + yOffset,
        tier.radius,
        tier.ball.rollAngle,
        tier.ball.rollX ?? 0,
        tier.ball.rollY ?? 0,
        tier.ball.shapeSeed ?? tier.ball.id,
        false,
        i === 0,
      );
    }

    // Gentle accumulated snow drift hugging the snowman's base (grows softly with ambient snow)
    const base = tiers[0]!;
    const accumFrac = Math.max(
      0,
      Math.min(1, (this.world.surface.ambientDepth - INITIAL_SNOW_DEPTH) / (MAX_SNOW_DEPTH - INITIAL_SNOW_DEPTH)),
    );
    if (accumFrac > 0.04) {
      ctx.save();
      ctx.fillStyle = `rgba(244, 250, 255, ${(0.35 + accumFrac * 0.45).toFixed(2)})`;
      ctx.beginPath();
      ctx.ellipse(
        base.x,
        base.y + base.radius * 0.86,
        base.radius * (0.9 + accumFrac * 0.22),
        base.radius * (0.18 + accumFrac * 0.14),
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
      ctx.restore();
    }

    for (let i = 0; i < tiers.length; i += 1) {
      const tier = tiers[i]!;
      const yOffset = i > 0 ? -settleBounce : 0;
      this.renderAccessoriesForHost(ctx, "ball", tier.ball.id, tier.x, tier.y + yOffset, tier.radius);
    }
  }

  private renderAccessoriesForHost(
    ctx: CanvasRenderingContext2D,
    hostKind: AccessoryHostKind,
    hostId: number,
    hostX: number,
    hostY: number,
    hostScale: number,
  ): void {
    for (const acc of this.world.placedAccessories) {
      if (acc.hostKind !== hostKind || acc.hostId !== hostId) continue;
      this.renderPlacedAccessory(
        ctx,
        acc.kind,
        hostX + acc.relX * hostScale,
        hostY + acc.relY * hostScale,
        hostScale,
        acc.flipX,
        hostKind,
        false,
      );
    }
  }

  private renderPlacedAccessory(
    ctx: CanvasRenderingContext2D,
    kind: AccessoryKind,
    x: number,
    y: number,
    scale: number,
    flipX: 1 | -1,
    hostKind: AccessoryHostKind,
    isPreview: boolean,
  ): void {
    const s = Math.max(10, scale);
    ctx.save();
    if (isPreview) {
      ctx.globalAlpha = 0.62;
    }

    if (kind === "arms") {
      ctx.strokeStyle = "#5c3d28";
      ctx.lineWidth = Math.max(2.2, s * 0.1);
      ctx.lineCap = "round";
      ctx.lineJoin = "round";

      const ex = x + flipX * s * 0.88;
      const ey = y - s * 0.36;
      const midX = x + (ex - x) * 0.72;
      const midY = y + (ey - y) * 0.72;
      ctx.beginPath();
      ctx.moveTo(x, y);
      ctx.lineTo(ex, ey);
      ctx.moveTo(midX, midY);
      ctx.lineTo(midX + flipX * s * 0.22, midY - s * 0.26);
      ctx.moveTo(midX, midY);
      ctx.lineTo(midX + flipX * s * 0.28, midY + s * 0.08);
      ctx.stroke();
    } else if (kind === "scarf") {
      const scarfScale = hostKind === "mold" ? s * 0.75 : s;
      const scarfW = scarfScale * 1.45;
      const scarfH = Math.max(4.5, scarfScale * 0.32);

      ctx.fillStyle = "#c93b3b";
      ctx.beginPath();
      ctx.roundRect(x - scarfW * 0.5, y - scarfH * 0.45, scarfW, scarfH, scarfH * 0.45);
      ctx.fill();

      const tailW = Math.max(4, scarfScale * 0.3);
      const tailH = Math.max(9, scarfScale * 0.68);
      const tailX = x + flipX * scarfScale * 0.2 - (flipX < 0 ? tailW : 0);
      ctx.beginPath();
      ctx.roundRect(tailX, y, tailW, tailH, tailW * 0.35);
      ctx.fill();

      ctx.fillStyle = "#f2d27a";
      ctx.fillRect(tailX, y + tailH * 0.64, tailW, Math.max(2, tailH * 0.14));
    } else if (kind === "buttons") {
      const btnR = Math.max(2.4, s * 0.11);
      ctx.fillStyle = "#232833";
      ctx.beginPath();
      ctx.arc(x, y, btnR, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === "eyes") {
      const eyeScale = hostKind === "mold" ? s * 0.78 : s;
      const eyeR = Math.max(2, eyeScale * 0.11);
      const eyeDx = eyeScale * 0.24;
      ctx.fillStyle = "#1e2430";
      ctx.beginPath();
      ctx.arc(x - eyeDx, y, eyeR, 0, Math.PI * 2);
      ctx.arc(x + eyeDx, y, eyeR, 0, Math.PI * 2);
      ctx.fill();
    } else if (kind === "carrot") {
      const carrotScale = hostKind === "mold" ? s * 0.72 : s;
      const noseLen = Math.max(7, carrotScale * 0.62);
      const noseHalfH = Math.max(2.2, carrotScale * 0.14);
      ctx.fillStyle = "#ea7824";
      ctx.beginPath();
      ctx.moveTo(x, y - noseHalfH);
      ctx.lineTo(x + flipX * noseLen, y + noseHalfH * 0.2);
      ctx.lineTo(x, y + noseHalfH);
      ctx.closePath();
      ctx.fill();
    } else if (kind === "hat") {
      // Scale hat proportionally smaller on molds (duck & poop) than on large snowballs
      const hs = hostKind === "mold" ? s * 0.62 : s * 0.86;
      const brimW = hs * 1.62;
      const brimH = Math.max(3.5, hs * 0.22);
      const crownW = hs * 1.04;
      const crownH = Math.max(8, hs * 0.84);

      ctx.fillStyle = "#262c3a";
      ctx.beginPath();
      ctx.roundRect(x - brimW * 0.5, y - brimH * 0.5, brimW, brimH, brimH * 0.5);
      ctx.fill();

      ctx.beginPath();
      ctx.roundRect(x - crownW * 0.5, y - crownH, crownW, crownH, 3);
      ctx.fill();

      ctx.fillStyle = "#c93b3b";
      ctx.fillRect(
        x - crownW * 0.5,
        y - brimH * 0.5 - Math.max(2.5, crownH * 0.22),
        crownW,
        Math.max(2.5, crownH * 0.22),
      );
    }

    if (isPreview) {
      ctx.setLineDash([3, 3]);
      ctx.strokeStyle = "rgba(255, 255, 255, 0.85)";
      ctx.lineWidth = 1.25;
      ctx.beginPath();
      ctx.arc(x, y, Math.max(8, s * 0.28), 0, Math.PI * 2);
      ctx.stroke();
    }

    ctx.restore();
  }

  private renderSnowPoopSculpture(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    size: number,
    seed: number,
  ): void {
    // Ground contact shadow (soft neutral gray)
    ctx.fillStyle = "rgba(124, 126, 130, 0.22)";
    ctx.beginPath();
    ctx.ellipse(x, y + size * 0.44, size * 0.72, size * 0.2, 0, 0, Math.PI * 2);
    ctx.fill();

    // Pure matte opaque white snow with very soft neutral-gray shading (no brown emoji)
    const bodyGrad = ctx.createRadialGradient(
      x - size * 0.16,
      y - size * 0.24,
      size * 0.12,
      x + size * 0.08,
      y + size * 0.14,
      size * 0.96,
    );
    bodyGrad.addColorStop(0.0, "#ffffff");
    bodyGrad.addColorStop(0.66, "#f8f8f8");
    bodyGrad.addColorStop(1.0, "#e5e5e5");

    const drawOrganicTier = (
      cx: number,
      cy: number,
      rx: number,
      ry: number,
      tierSeed: number,
    ): void => {
      const p1 = (tierSeed * 1.9 + 0.4) % (Math.PI * 2);
      const p2 = (tierSeed * 3.1 + 1.2) % (Math.PI * 2);
      const segs = 22;
      ctx.beginPath();
      for (let i = 0; i <= segs; i += 1) {
        const theta = (i / segs) * Math.PI * 2;
        const wobble = 1 + 0.032 * Math.sin(theta * 2 + p1) + 0.02 * Math.cos(theta * 3 + p2);
        const px = cx + Math.cos(theta) * rx * wobble;
        const py = cy + Math.sin(theta) * ry * wobble;
        if (i === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.fillStyle = bodyGrad;
      ctx.fill();
      ctx.strokeStyle = "rgba(176, 178, 182, 0.5)";
      ctx.lineWidth = 1.05;
      ctx.stroke();
    };

    // Tier 1 (bottom widest swirl)
    drawOrganicTier(x, y + size * 0.22, size * 0.62, size * 0.24, seed + 1);

    // Soft crease shadow under Tier 2
    ctx.fillStyle = "rgba(148, 150, 154, 0.18)";
    ctx.beginPath();
    ctx.ellipse(x, y + size * 0.08, size * 0.46, size * 0.11, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tier 2 (middle tapering swirl)
    drawOrganicTier(x, y - size * 0.02, size * 0.48, size * 0.21, seed + 2);

    // Soft crease shadow under Tier 3
    ctx.fillStyle = "rgba(148, 150, 154, 0.16)";
    ctx.beginPath();
    ctx.ellipse(x, y - size * 0.16, size * 0.31, size * 0.09, 0, 0, Math.PI * 2);
    ctx.fill();

    // Tier 3 (upper swirl) + curved soft-serve tip
    ctx.beginPath();
    ctx.moveTo(x - size * 0.31, y - size * 0.22);
    ctx.bezierCurveTo(
      x - size * 0.34,
      y - size * 0.44,
      x - size * 0.08,
      y - size * 0.48,
      x + size * 0.02,
      y - size * 0.62,
    );
    ctx.bezierCurveTo(
      x + size * 0.12,
      y - size * 0.72,
      x + size * 0.22,
      y - size * 0.54,
      x + size * 0.18,
      y - size * 0.42,
    );
    ctx.bezierCurveTo(
      x + size * 0.33,
      y - size * 0.36,
      x + size * 0.34,
      y - size * 0.16,
      x + size * 0.22,
      y - size * 0.14,
    );
    ctx.bezierCurveTo(
      x + size * 0.06,
      y - size * 0.1,
      x - size * 0.24,
      y - size * 0.1,
      x - size * 0.31,
      y - size * 0.22,
    );
    ctx.closePath();
    ctx.fillStyle = bodyGrad;
    ctx.fill();
    ctx.strokeStyle = "rgba(176, 178, 182, 0.5)";
    ctx.lineWidth = 1.05;
    ctx.stroke();

    // Sculpted snow-relief eyes (round dimples with subtle neutral-gray shadow & white lower rim)
    const eyeR = Math.max(1.8, size * 0.068);
    const eyeY = y - size * 0.02;
    const eyeOffsetX = size * 0.15;
    for (const sign of [-1, 1]) {
      const ex = x + sign * eyeOffsetX;
      ctx.fillStyle = "rgba(138, 140, 144, 0.54)";
      ctx.beginPath();
      ctx.arc(ex, eyeY, eyeR, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.82)";
      ctx.lineWidth = 0.9;
      ctx.beginPath();
      ctx.arc(ex, eyeY + 0.5, eyeR * 0.85, 0.15 * Math.PI, 0.85 * Math.PI);
      ctx.stroke();
    }

    // Sculpted snow-relief smile arc
    const mouthY = y + size * 0.1;
    const mouthR = size * 0.13;
    ctx.lineCap = "round";
    ctx.strokeStyle = "rgba(255, 255, 255, 0.82)";
    ctx.lineWidth = Math.max(1.3, size * 0.052);
    ctx.beginPath();
    ctx.arc(x, mouthY - mouthR * 0.25 + 0.8, mouthR, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();

    ctx.strokeStyle = "rgba(138, 140, 144, 0.56)";
    ctx.lineWidth = Math.max(1.2, size * 0.048);
    ctx.beginPath();
    ctx.arc(x, mouthY - mouthR * 0.25, mouthR, 0.18 * Math.PI, 0.82 * Math.PI);
    ctx.stroke();
  }

  private renderSnowDuck(
    ctx: CanvasRenderingContext2D,
    duck: SnowDuck,
    bounds: SnowfieldBounds,
  ): void {
    const { x, y, size } = duckToScreen(duck, bounds);
    const p = duck.moldProgress;
    const isPoop = duck.kind === "poop";

    ctx.save();

    // Molded snow sculpture emerges during compression (0.2 -> 0.55) and remains after mold lifts
    const duckAlpha = p < 0.2 ? 0 : Math.min(1, (p - 0.2) / 0.35);
    if (duckAlpha > 0) {
      ctx.globalAlpha = duckAlpha;

      if (isPoop) {
        this.renderSnowPoopSculpture(ctx, x, y, size, duck.id);
      } else {
        // Ground contact shadow
        ctx.fillStyle = "rgba(74, 102, 138, 0.26)";
        ctx.beginPath();
        ctx.ellipse(x, y + size * 0.42, size * 0.72, size * 0.2, 0, 0, Math.PI * 2);
        ctx.fill();

        // Snow duck body
        const bodyGrad = ctx.createRadialGradient(
          x - size * 0.15,
          y - size * 0.1,
          size * 0.1,
          x,
          y,
          size * 0.85,
        );
        bodyGrad.addColorStop(0.0, "#ffffff");
        bodyGrad.addColorStop(0.7, "#eef5fc");
        bodyGrad.addColorStop(1.0, "#c8dcf0");
        ctx.fillStyle = bodyGrad;

        // Tail
        ctx.beginPath();
        ctx.moveTo(x - size * 0.48, y + size * 0.08);
        ctx.lineTo(x - size * 0.82, y - size * 0.24);
        ctx.lineTo(x - size * 0.28, y - size * 0.14);
        ctx.closePath();
        ctx.fill();

        // Plump body oval
        ctx.beginPath();
        ctx.ellipse(x - size * 0.06, y + size * 0.08, size * 0.58, size * 0.38, 0, 0, Math.PI * 2);
        ctx.fill();

        // Round head
        const headX = x + size * 0.32;
        const headY = y - size * 0.3;
        const headR = size * 0.32;
        ctx.beginPath();
        ctx.arc(headX, headY, headR, 0, Math.PI * 2);
        ctx.fill();

        // Sculpted snow beak
        ctx.fillStyle = "#d5e5f5";
        ctx.beginPath();
        ctx.moveTo(headX + headR * 0.78, headY - headR * 0.22);
        ctx.lineTo(headX + headR * 1.5, headY + headR * 0.05);
        ctx.lineTo(headX + headR * 0.78, headY + headR * 0.28);
        ctx.closePath();
        ctx.fill();

        // Subtle sculpted eye dimple
        ctx.fillStyle = "rgba(116, 144, 174, 0.75)";
        ctx.beginPath();
        ctx.arc(headX + headR * 0.26, headY - headR * 0.15, Math.max(1.5, size * 0.06), 0, Math.PI * 2);
        ctx.fill();

        // Soft rim outline
        ctx.strokeStyle = "rgba(186, 208, 232, 0.72)";
        ctx.lineWidth = 1.2;
        ctx.beginPath();
        ctx.arc(headX, headY, headR, 0, Math.PI * 2);
        ctx.stroke();
      }

      this.renderAccessoriesForHost(ctx, "mold", duck.id, x, y, size);
    }

    // Translucent duck mold press & lift animation (0 -> 1)
    if (p < 1) {
      let offsetY = 0;
      let moldAlpha = 0.82;
      let scaleY = 1;
      if (p < 0.45) {
        const t = p / 0.45;
        offsetY = -(1 - t) * size * 0.95;
        scaleY = 1 - Math.sin(t * Math.PI) * 0.1;
      } else {
        const t = (p - 0.45) / 0.55;
        offsetY = -t * size * 1.45;
        moldAlpha = (1 - t) * 0.82;
      }

      ctx.globalAlpha = Math.max(0, moldAlpha);
      ctx.translate(x, y + offsetY);
      ctx.scale(1, scaleY);

      ctx.fillStyle = "rgba(246, 206, 86, 0.58)";
      ctx.strokeStyle = "rgba(214, 158, 36, 0.92)";
      ctx.lineWidth = 2;

      ctx.beginPath();
      ctx.roundRect(-size * 0.86, -size * 0.68, size * 1.72, size * 1.18, size * 0.35);
      ctx.fill();
      ctx.stroke();

      // Mold handle stem on top
      ctx.fillStyle = "rgba(224, 174, 48, 0.85)";
      ctx.beginPath();
      ctx.roundRect(-size * 0.16, -size * 1.05, size * 0.32, size * 0.42, 4);
      ctx.fill();
    }

    ctx.restore();
  }

  private renderDust(ctx: CanvasRenderingContext2D, bounds: SnowfieldBounds): void {
    if (this.world.dust.length === 0) return;

    ctx.save();
    for (const p of this.world.dust) {
      const progress = Math.min(1, p.life / p.maxLife);
      const px = p.nx * bounds.width;
      const py = p.yRatio * bounds.bottomY;
      const alpha = (1 - progress) * 0.8;
      ctx.fillStyle = `rgba(245, 250, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(px, py, p.radiusPx * (1 + progress * 0.45), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  private renderPuffs(ctx: CanvasRenderingContext2D, bounds: SnowfieldBounds): void {
    if (this.world.puffs.length === 0) return;

    ctx.save();
    for (const puff of this.world.puffs) {
      const progress = Math.min(1, puff.life / puff.maxLife);
      const px = puff.nx * bounds.width + puff.vx * puff.life;
      const py = bounds.topY + puff.ny * bounds.height + puff.vy * puff.life;
      const alpha = (1 - progress) * 0.65;
      ctx.fillStyle = `rgba(248, 252, 255, ${alpha.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(px, py, puff.radius * (1 + progress * 0.5), 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  render(ctx: CanvasRenderingContext2D, viewport: Viewport): void {
    const w = viewport.cssWidth;
    const h = viewport.cssHeight;
    const bounds = computeSnowfieldBounds(viewport);

    // Crisp winter sky gradient
    const grad = ctx.createLinearGradient(0, 0, 0, h * 0.65);
    grad.addColorStop(0.0, "#142645");
    grad.addColorStop(0.55, "#3b618f");
    grad.addColorStop(1.0, "#94b5d9");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle twinkling winter stars in upper sky
    const stars: ReadonlyArray<[number, number, number]> = [
      [0.12, 0.14, 1.3],
      [0.26, 0.09, 1.1],
      [0.44, 0.16, 1.4],
      [0.61, 0.1, 1.2],
      [0.89, 0.15, 1.3],
    ];
    for (let i = 0; i < stars.length; i += 1) {
      const [sx, sy, sr] = stars[i]!;
      const twinkle = 0.38 + 0.24 * Math.sin(this.elapsed * 1.25 + i * 1.9);
      ctx.fillStyle = `rgba(240, 248, 255, ${twinkle.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(w * sx, h * sy, sr, 0, Math.PI * 2);
      ctx.fill();
    }

    // Warm lunar bloom fading into the blue sky.
    const mx = w * 0.78;
    const my = h * 0.22 + Math.sin(this.elapsed * 0.6) * 2.5;
    const moon = Math.min(38, Math.max(16, Math.min(w, h) * 0.042));
    const halo = moon * 5.4;
    const light = ctx.createRadialGradient(mx, my, 0, mx, my, halo);
    light.addColorStop(0, "#fff5ce");
    light.addColorStop(0.18, "rgba(255, 236, 190, 0.64)");
    light.addColorStop(0.25, "rgba(255, 231, 185, 0.32)");
    light.addColorStop(0.46, "rgba(255, 235, 210, 0.14)");
    light.addColorStop(0.72, "rgba(235, 227, 224, 0.06)");
    light.addColorStop(1, "rgba(205, 226, 255, 0)");
    ctx.fillStyle = light;
    ctx.fillRect(mx - halo, my - halo, 2 * halo, 2 * halo);
    const disc = ctx.createRadialGradient(mx - moon * 0.3, my - moon * 0.35, 0, mx, my, moon);
    disc.addColorStop(0, "#fffef6");
    disc.addColorStop(0.85, "#fff5da");
    disc.addColorStop(1, "#ffebc3");
    ctx.fillStyle = disc;
    ctx.beginPath();
    ctx.arc(mx, my, moon, 0, Math.PI * 2);
    ctx.fill();

    // Layer 0 (far) snowfall behind distant hills
    this.snow.renderLayer(ctx, 0, 0, 0, w, h * 0.68);

    // Distant pine tree silhouettes along the snow ridge
    const farY = h * 0.54;
    const pines: ReadonlyArray<[number, number, number]> = [
      [0.06, 0.09, 0.032],
      [0.11, 0.12, 0.04],
      [0.16, 0.08, 0.028],
      [0.84, 0.085, 0.03],
      [0.89, 0.115, 0.038],
      [0.94, 0.09, 0.032],
    ];
    ctx.fillStyle = "#314e73";
    for (const [nx, nh, nw] of pines) {
      const px = w * nx;
      const py = farY + h * 0.01;
      const treeH = Math.min(68, h * nh);
      const halfW = Math.min(22, w * nw * 0.5);
      ctx.beginPath();
      ctx.moveTo(px, py - treeH);
      ctx.lineTo(px - halfW, py);
      ctx.lineTo(px + halfW, py);
      ctx.closePath();
      ctx.fill();
    }

    // Distant snow hill
    ctx.fillStyle = "#bfd5ec";
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, farY);
    ctx.quadraticCurveTo(w * 0.28, farY - h * 0.09, w * 0.58, farY + h * 0.01);
    ctx.quadraticCurveTo(w * 0.82, farY + h * 0.07, w, farY - h * 0.04);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Layer 1 (mid) snowfall
    this.snow.renderLayer(ctx, 1, 0, 0, w, h * 0.82);

    // Main interactive snowfield expanse (rises gently by a few px as ambient snow accumulates)
    const accumFrac = Math.max(
      0,
      Math.min(1, (this.world.surface.ambientDepth - INITIAL_SNOW_DEPTH) / (MAX_SNOW_DEPTH - INITIAL_SNOW_DEPTH)),
    );
    const groundY = bounds.topY - accumFrac * 6;
    const groundGrad = ctx.createLinearGradient(0, groundY, 0, h);
    groundGrad.addColorStop(0.0, "#e4effa");
    groundGrad.addColorStop(0.45, "#eef5fc");
    groundGrad.addColorStop(1.0, "#f6faff");
    ctx.fillStyle = groundGrad;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, groundY + h * 0.02);
    ctx.quadraticCurveTo(w * 0.42, groundY - h * 0.04, w * 0.74, groundY + h * 0.01);
    ctx.quadraticCurveTo(w * 0.9, groundY + h * 0.03, w, groundY);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Dynamic 2D snow-depth field (carved grooves & passive snow accumulation)
    this.renderSnowSurface(ctx, bounds);

    // Subtle snow-crust sparkle glints across the snowfield (zero allocation)
    const sparkles: ReadonlyArray<[number, number]> = [
      [0.14, 0.22],
      [0.29, 0.64],
      [0.48, 0.36],
      [0.67, 0.72],
      [0.83, 0.3],
      [0.91, 0.62],
    ];
    for (let i = 0; i < sparkles.length; i += 1) {
      const [sx, sy] = sparkles[i]!;
      const glint = 0.25 + 0.35 * Math.max(0, Math.sin(this.elapsed * 1.8 + i * 2.1));
      ctx.fillStyle = `rgba(255, 255, 255, ${glint.toFixed(2)})`;
      ctx.beginPath();
      ctx.arc(w * sx, groundY + bounds.height * sy, 1.8, 0, Math.PI * 2);
      ctx.fill();
    }

    // Compacted snow tracks
    this.renderTracks(ctx, bounds);

    // Molded snow ducks
    for (const duck of this.world.ducks) {
      this.renderSnowDuck(ctx, duck, bounds);
    }

    // Assembled 2-tier and 3-tier snowmen (with accessories)
    for (const snowman of this.world.snowmen) {
      this.renderSnowman(ctx, snowman, bounds);
    }

    // Falling snowballs (collapse / sky drop) + any accessories attached to them
    for (const falling of this.world.fallingBalls) {
      const fx = falling.nx * bounds.width;
      const fy = falling.yRatio * bounds.bottomY;
      const fr = radiusNormToPx(falling.ball.radiusNorm, bounds);
      this.renderSnowballAt(
        ctx,
        fx,
        fy,
        fr,
        falling.ball.rollAngle,
        falling.ball.rollX ?? 0,
        falling.ball.rollY ?? 0,
        falling.ball.shapeSeed ?? falling.ball.id,
        false,
        false,
      );
      this.renderAccessoriesForHost(ctx, "ball", falling.ball.id, fx, fy, fr);
    }

    // Resting loose snowballs (dragged ball rendered on top) + their attached accessories
    const draggingId = this.world.draggingBallId;
    for (const ball of this.world.balls) {
      if (ball.id === draggingId) continue;
      this.renderSnowball(ctx, ball, bounds, false);
      const s = snowballToScreen(ball, bounds, false);
      this.renderAccessoriesForHost(ctx, "ball", ball.id, s.x, s.y, s.radius);
    }
    // Subtle stack preview hint when dragging a snowball into a target's upper stacking zone
    const preview = this.world.stackPreview;
    if (preview) {
      ctx.save();
      ctx.setLineDash([5, 4]);
      ctx.lineWidth = 1.6;
      ctx.strokeStyle = preview.valid
        ? "rgba(255, 255, 255, 0.72)"
        : "rgba(220, 148, 138, 0.58)";
      ctx.fillStyle = preview.valid
        ? "rgba(255, 255, 255, 0.14)"
        : "rgba(220, 148, 138, 0.08)";
      ctx.beginPath();
      ctx.arc(preview.x, preview.y, preview.radius * 0.96, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    if (draggingId !== null) {
      const dragged = this.world.balls.find((b) => b.id === draggingId);
      if (dragged) {
        this.renderSnowball(ctx, dragged, bounds, true);
        const s = snowballToScreen(dragged, bounds, true);
        this.renderAccessoriesForHost(ctx, "ball", dragged.id, s.x, s.y - 3, s.radius);
      }
    }

    // Active rolling snowball + kicked-up snow puffs + collapse/settle dust
    if (this.world.rollingBall) {
      this.renderSnowball(ctx, this.world.rollingBall, bounds, true);
    }

    // Live accessory placement preview (mouse hover or touch hold before release)
    const accPreview = this.world.accessoryPreview;
    if (accPreview) {
      this.renderPlacedAccessory(
        ctx,
        accPreview.kind,
        accPreview.x,
        accPreview.y,
        accPreview.scale,
        accPreview.flipX,
        accPreview.hostKind,
        true,
      );
    }
    this.renderPuffs(ctx, bounds);
    this.renderDust(ctx, bounds);

    // Layer 2 (near) soft foreground snowfall drifting in the breeze
    this.snow.renderLayer(ctx, 2, 0, 0, w, h);
  }
}
