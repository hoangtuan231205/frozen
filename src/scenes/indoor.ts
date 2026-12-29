import type { PointerPoint, Scene, Viewport } from "../engine/scene.ts";

/**
 * Indoor window scene state (expanded in TASK-002 with snow, breath fog, and glass drawing).
 */
export class IndoorScene implements Scene {
  elapsed = 0;
  private activePointerId: number | null = null;

  update(dt: number): void {
    this.elapsed += dt;
  }

  onPointerDown(point: PointerPoint, _viewport: Viewport): void {
    this.activePointerId = point.pointerId;
  }

  onPointerMove(_point: PointerPoint, _viewport: Viewport): void {
    // Glass drawing interaction is implemented in TASK-002.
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

    // Warm minimal interior wall border
    ctx.fillStyle = "#25232b";
    ctx.fillRect(0, 0, w, h);

    // Window occupies ~88% of viewport width and height
    const winW = w * 0.88;
    const winH = h * 0.88;
    const winX = (w - winW) * 0.5;
    const winY = (h - winH) * 0.5;

    // Subtle outer frame highlight
    ctx.fillStyle = "#3a3542";
    ctx.fillRect(winX - 8, winY - 8, winW + 16, winH + 16);

    // Winter twilight sky seen through the glass
    const grad = ctx.createLinearGradient(0, winY, 0, winY + winH);
    grad.addColorStop(0.0, "#101b33");
    grad.addColorStop(0.55, "#1f355c");
    grad.addColorStop(1.0, "#4c6a91");
    ctx.fillStyle = grad;
    ctx.fillRect(winX, winY, winW, winH);

    // Soft distant snow horizon inside the window pane
    const horizonY = winY + winH * 0.78;
    ctx.fillStyle = "#c9d9eb";
    ctx.beginPath();
    ctx.moveTo(winX, winY + winH);
    ctx.lineTo(winX, horizonY);
    ctx.quadraticCurveTo(
      winX + winW * 0.35,
      horizonY - winH * 0.06,
      winX + winW * 0.65,
      horizonY + winH * 0.02,
    );
    ctx.quadraticCurveTo(
      winX + winW * 0.85,
      horizonY + winH * 0.05,
      winX + winW,
      horizonY - winH * 0.01,
    );
    ctx.lineTo(winX + winW, winY + winH);
    ctx.closePath();
    ctx.fill();

    // Subtle animated glass sheen to prove live game loop
    const pulse = 0.04 + 0.02 * Math.sin(this.elapsed * 0.8);
    ctx.fillStyle = `rgba(255, 255, 255, ${pulse.toFixed(3)})`;
    ctx.fillRect(winX, winY, winW, winH);

    // Crisp inner window frame border
    ctx.strokeStyle = "#4d4657";
    ctx.lineWidth = 3;
    ctx.strokeRect(winX, winY, winW, winH);
  }
}
