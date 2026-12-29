import type { PointerPoint, Scene, Viewport } from "../engine/scene.ts";

/**
 * Outdoor snowfield scene state (expanded in TASK-003+ with snowball rolling and snowman building).
 */
export class OutdoorScene implements Scene {
  elapsed = 0;
  private activePointerId: number | null = null;

  update(dt: number): void {
    this.elapsed += dt;
  }

  onPointerDown(point: PointerPoint, _viewport: Viewport): void {
    this.activePointerId = point.pointerId;
  }

  onPointerMove(_point: PointerPoint, _viewport: Viewport): void {
    // Snowball rolling & drag interaction is implemented in TASK-003.
  }

  onPointerUp(point: PointerPoint, _viewport: Viewport): void {
    if (this.activePointerId === point.pointerId) {
      this.activePointerId = null;
    }
  }

  onPointerCancel(pointerId: number): void {
    if (this.activePointerId === pointerId) {
      this.activePointerId = null;
    }
  }

  render(ctx: CanvasRenderingContext2D, viewport: Viewport): void {
    const w = viewport.cssWidth;
    const h = viewport.cssHeight;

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
    const groundY = h * 0.62;
    const groundGrad = ctx.createLinearGradient(0, groundY, 0, h);
    groundGrad.addColorStop(0.0, "#e6f0fa");
    groundGrad.addColorStop(1.0, "#f5f9fe");
    ctx.fillStyle = groundGrad;
    ctx.beginPath();
    ctx.moveTo(0, h);
    ctx.lineTo(0, groundY + h * 0.02);
    ctx.quadraticCurveTo(w * 0.42, groundY - h * 0.05, w * 0.74, groundY + h * 0.01);
    ctx.quadraticCurveTo(w * 0.9, groundY + h * 0.04, w, groundY);
    ctx.lineTo(w, h);
    ctx.closePath();
    ctx.fill();
  }
}
