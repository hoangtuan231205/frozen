import type { PointerPoint, Scene, Viewport } from "../engine/scene.ts";
import {
  computeSnowfieldBounds,
  radiusNormToPx,
  SnowballWorld,
  snowballToScreen,
  type Snowball,
  type SnowfieldBounds,
} from "./snowBall.ts";
import { snowmanTiersToScreen, type Snowman } from "./snowman.ts";

/**
 * Outdoor snowfield scene (TASK-003):
 * - Hold and drag on snowfield to roll and grow a snowball by actual traveled distance
 * - Leaves compacted snow tracks behind rolling snowballs
 * - Select and drag existing snowballs without growing them
 * - Preserves snowballs & tracks when switching scenes
 * (Snowman stacking & collapse rules are reserved for TASK-004.)
 */
export class OutdoorScene implements Scene {
  elapsed = 0;
  readonly world: SnowballWorld;

  constructor() {
    this.world = new SnowballWorld();
  }

  update(dt: number): void {
    this.elapsed += dt;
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

  private renderTracks(ctx: CanvasRenderingContext2D, bounds: SnowfieldBounds): void {
    if (this.world.tracks.length === 0) return;

    ctx.save();
    ctx.lineCap = "round";
    ctx.lineJoin = "round";

    for (const seg of this.world.tracks) {
      const x0 = seg.nx0 * bounds.width;
      const y0 = bounds.topY + seg.ny0 * bounds.height;
      const x1 = seg.nx1 * bounds.width;
      const y1 = bounds.topY + seg.ny1 * bounds.height;
      const trackWidth = Math.max(8, radiusNormToPx(seg.widthNorm, bounds) * 0.95);

      // Soft recessed shadow groove in snow
      ctx.strokeStyle = "rgba(166, 192, 220, 0.42)";
      ctx.lineWidth = trackWidth;
      ctx.beginPath();
      ctx.moveTo(x0, y0);
      ctx.lineTo(x1, y1);
      ctx.stroke();

      // Inner lighter compressed snow sheen
      ctx.strokeStyle = "rgba(205, 224, 242, 0.48)";
      ctx.lineWidth = Math.max(4, trackWidth * 0.55);
      ctx.beginPath();
      ctx.moveTo(x0, y0 + 1.5);
      ctx.lineTo(x1, y1 + 1.5);
      ctx.stroke();
    }

    ctx.restore();
  }

  private renderSnowballAt(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    radius: number,
    rollAngle: number,
    isActive: boolean,
    drawGroundShadow: boolean,
  ): void {
    const liftY = isActive ? -3 : 0;

    ctx.save();
    if (drawGroundShadow) {
      ctx.fillStyle = isActive ? "rgba(74, 102, 138, 0.22)" : "rgba(74, 102, 138, 0.28)";
      ctx.beginPath();
      ctx.ellipse(
        x,
        y + radius * 0.84,
        radius * (isActive ? 0.94 : 0.88),
        radius * 0.28,
        0,
        0,
        Math.PI * 2,
      );
      ctx.fill();
    }

    const bodyY = y + liftY;
    const grad = ctx.createRadialGradient(
      x - radius * 0.32,
      bodyY - radius * 0.34,
      radius * 0.12,
      x,
      bodyY,
      radius,
    );
    grad.addColorStop(0.0, "#ffffff");
    grad.addColorStop(0.68, "#eef5fc");
    grad.addColorStop(1.0, "#c8dcf0");

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(x, bodyY, radius, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(176, 200, 224, 0.45)";
    for (let i = 0; i < 3; i += 1) {
      const a = rollAngle + i * 2.1;
      const sx = x + Math.cos(a) * radius * 0.48;
      const sy = bodyY + Math.sin(a) * radius * 0.36;
      ctx.beginPath();
      ctx.arc(sx, sy, Math.max(1.4, radius * 0.075), 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = isActive ? "rgba(255, 255, 255, 0.92)" : "rgba(192, 212, 232, 0.65)";
    ctx.lineWidth = isActive ? 2 : 1.25;
    ctx.beginPath();
    ctx.arc(x, bodyY, radius, 0, Math.PI * 2);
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
    this.renderSnowballAt(ctx, x, y, radius, ball.rollAngle, isActive, onGround);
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
        false,
        i === 0,
      );
    }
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
    grad.addColorStop(0.0, "#1c3152");
    grad.addColorStop(0.55, "#476c99");
    grad.addColorStop(1.0, "#9ab8d9");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    // Subtle winter moon/sun glow moving gently to verify live loop
    const glowX = w * 0.78;
    const glowY = h * 0.22 + Math.sin(this.elapsed * 0.6) * 2.5;
    const glowR = Math.min(68, Math.max(28, Math.min(w, h) * 0.075));

    ctx.fillStyle = "rgba(255, 248, 232, 0.16)";
    ctx.beginPath();
    ctx.arc(glowX, glowY, glowR * 1.65, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "rgba(255, 250, 240, 0.85)";
    ctx.beginPath();
    ctx.arc(glowX, glowY, glowR * 0.55, 0, Math.PI * 2);
    ctx.fill();

    // Distant snow hill
    const farY = h * 0.54;
    ctx.fillStyle = "#c4d8ec";
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, farY);
    ctx.quadraticCurveTo(w * 0.28, farY - h * 0.09, w * 0.58, farY + h * 0.01);
    ctx.quadraticCurveTo(w * 0.82, farY + h * 0.07, w, farY - h * 0.04);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Main interactive snowfield expanse
    const groundY = bounds.topY;
    const groundGrad = ctx.createLinearGradient(0, groundY, 0, h);
    groundGrad.addColorStop(0.0, "#e6f0fa");
    groundGrad.addColorStop(1.0, "#f5f9fe");
    ctx.fillStyle = groundGrad;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, groundY + h * 0.02);
    ctx.quadraticCurveTo(w * 0.42, groundY - h * 0.04, w * 0.74, groundY + h * 0.01);
    ctx.quadraticCurveTo(w * 0.9, groundY + h * 0.03, w, groundY);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();

    // Compacted snow tracks
    this.renderTracks(ctx, bounds);

    // Assembled 2-tier and 3-tier snowmen
    for (const snowman of this.world.snowmen) {
      this.renderSnowman(ctx, snowman, bounds);
    }

    // Falling snowballs (collapse / sky drop)
    for (const falling of this.world.fallingBalls) {
      const fx = falling.nx * bounds.width;
      const fy = falling.yRatio * bounds.bottomY;
      const fr = radiusNormToPx(falling.ball.radiusNorm, bounds);
      this.renderSnowballAt(ctx, fx, fy, fr, falling.ball.rollAngle, false, false);
    }

    // Resting loose snowballs (dragged ball rendered on top)
    const draggingId = this.world.draggingBallId;
    for (const ball of this.world.balls) {
      if (ball.id === draggingId) continue;
      this.renderSnowball(ctx, ball, bounds, false);
    }
    if (draggingId !== null) {
      const dragged = this.world.balls.find((b) => b.id === draggingId);
      if (dragged) {
        this.renderSnowball(ctx, dragged, bounds, true);
      }
    }

    // Active rolling snowball + kicked-up snow puffs + collapse/settle dust
    if (this.world.rollingBall) {
      this.renderSnowball(ctx, this.world.rollingBall, bounds, true);
    }
    this.renderPuffs(ctx, bounds);
    this.renderDust(ctx, bounds);
  }
}
