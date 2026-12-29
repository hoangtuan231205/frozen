import type { PointerPoint, Viewport } from "../engine/scene.ts";

export interface SnowfieldBounds {
  readonly width: number;
  readonly height: number;
  readonly topY: number;
  readonly bottomY: number;
  readonly minSide: number;
}

export interface Snowball {
  readonly id: number;
  nx: number;
  ny: number;
  radiusNorm: number;
  rollAngle: number;
}

export interface SnowballScreen {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

export interface SnowTrackSegment {
  readonly nx0: number;
  readonly ny0: number;
  readonly nx1: number;
  readonly ny1: number;
  readonly widthNorm: number;
}

export interface RollPuff {
  nx: number;
  ny: number;
  vx: number;
  vy: number;
  radius: number;
  life: number;
  maxLife: number;
}

/** Interactive snowfield starts at 58% of viewport height. */
export const SNOWFIELD_TOP_RATIO = 0.58;

/** Minimum traveled distance (CSS px) before a roll forms a visible snowball. */
export const MIN_ROLL_ACTIVATION_PX = 8;

/** Radius bounds normalized by viewport minSide, with CSS pixel floor/ceiling. */
export const MIN_RADIUS_NORM = 0.022;
export const MAX_RADIUS_NORM = 0.095;
export const MIN_RADIUS_PX = 10;
export const MAX_RADIUS_PX = 68;

/** Radius growth per unit of distance normalized by minSide. */
export const GROWTH_PER_NORM_DIST = 0.14;

/** Maximum stored track segments to bound memory and frame cost. */
export const MAX_TRACK_SEGMENTS = 600;

/** Maximum resting snowballs kept on the field. */
export const MAX_SNOWBALLS = 24;

export function computeSnowfieldBounds(viewport: Viewport): SnowfieldBounds {
  const topY = viewport.cssHeight * SNOWFIELD_TOP_RATIO;
  const bottomY = viewport.cssHeight;
  return {
    width: viewport.cssWidth,
    height: Math.max(1, bottomY - topY),
    topY,
    bottomY,
    minSide: Math.max(1, Math.min(viewport.cssWidth, viewport.cssHeight)),
  };
}

export function isPointInSnowfield(x: number, y: number, bounds: SnowfieldBounds): boolean {
  return x >= 0 && x <= bounds.width && y >= bounds.topY && y <= bounds.bottomY;
}

export function radiusNormToPx(radiusNorm: number, bounds: SnowfieldBounds): number {
  return Math.max(MIN_RADIUS_PX, Math.min(MAX_RADIUS_PX, radiusNorm * bounds.minSide));
}

export function snowballToScreen(ball: Snowball, bounds: SnowfieldBounds): SnowballScreen {
  const radius = radiusNormToPx(ball.radiusNorm, bounds);
  const minX = Math.min(bounds.width * 0.5, radius);
  const maxX = Math.max(minX, bounds.width - radius);
  const minY = bounds.topY + Math.min(bounds.height * 0.5, radius * 0.4);
  const maxY = Math.max(minY, bounds.bottomY - radius * 0.55);

  const rawX = ball.nx * bounds.width;
  const rawY = bounds.topY + ball.ny * bounds.height;

  return {
    x: Math.max(minX, Math.min(maxX, rawX)),
    y: Math.max(minY, Math.min(maxY, rawY)),
    radius,
  };
}

function clampToSnowfieldNorm(
  x: number,
  y: number,
  radiusPx: number,
  bounds: SnowfieldBounds,
): { nx: number; ny: number; clampedX: number; clampedY: number } {
  const minX = Math.min(bounds.width * 0.5, radiusPx);
  const maxX = Math.max(minX, bounds.width - radiusPx);
  const minY = bounds.topY + Math.min(bounds.height * 0.5, radiusPx * 0.4);
  const maxY = Math.max(minY, bounds.bottomY - radiusPx * 0.55);

  const clampedX = Math.max(minX, Math.min(maxX, x));
  const clampedY = Math.max(minY, Math.min(maxY, y));

  return {
    nx: clampedX / bounds.width,
    ny: (clampedY - bounds.topY) / bounds.height,
    clampedX,
    clampedY,
  };
}

interface ActiveRoll {
  readonly pointerId: number;
  lastX: number | null;
  lastY: number | null;
  traveledPx: number;
  ball: Snowball | null;
  lastTrackX: number | null;
  lastTrackY: number | null;
  puffAccumPx: number;
}

interface ActiveDrag {
  readonly pointerId: number;
  readonly ballId: number;
  offsetX: number;
  offsetY: number;
  readonly originNx: number;
  readonly originNy: number;
}

/**
 * Pure TypeScript outdoor snowball gathering, track, and drag/drop state (TASK-003).
 * No snowman stacking or collapse logic yet (reserved for TASK-004).
 */
export class SnowballWorld {
  readonly balls: Snowball[] = [];
  readonly tracks: SnowTrackSegment[] = [];
  readonly puffs: RollPuff[] = [];

  private nextBallId = 1;
  private activeRoll: ActiveRoll | null = null;
  private activeDrag: ActiveDrag | null = null;

  get rollingBall(): Snowball | null {
    return this.activeRoll?.ball ?? null;
  }

  get draggingBallId(): number | null {
    return this.activeDrag?.ballId ?? null;
  }

  get isRolling(): boolean {
    return this.activeRoll !== null;
  }

  get isDragging(): boolean {
    return this.activeDrag !== null;
  }

  hitTestBall(
    x: number,
    y: number,
    bounds: SnowfieldBounds,
    pointerType: PointerPoint["pointerType"],
  ): Snowball | null {
    const padding = pointerType === "touch" ? 10 : 4;
    for (let i = this.balls.length - 1; i >= 0; i -= 1) {
      const ball = this.balls[i]!;
      const screen = snowballToScreen(ball, bounds);
      const dist = Math.hypot(x - screen.x, y - screen.y);
      if (dist <= screen.radius + padding) {
        return ball;
      }
    }
    return null;
  }

  onPointerDown(point: PointerPoint, viewport: Viewport): void {
    if (this.activeRoll !== null || this.activeDrag !== null) {
      return;
    }

    const bounds = computeSnowfieldBounds(viewport);

    // 1. Prioritize selecting an existing snowball to drag
    const hit = this.hitTestBall(point.x, point.y, bounds, point.pointerType);
    if (hit) {
      // Bring selected snowball to top of z-order
      const idx = this.balls.indexOf(hit);
      if (idx >= 0 && idx < this.balls.length - 1) {
        this.balls.splice(idx, 1);
        this.balls.push(hit);
      }
      const screen = snowballToScreen(hit, bounds);
      this.activeDrag = {
        pointerId: point.pointerId,
        ballId: hit.id,
        offsetX: screen.x - point.x,
        offsetY: screen.y - point.y,
        originNx: hit.nx,
        originNy: hit.ny,
      };
      return;
    }

    // 2. Otherwise start rolling only when pressing on the snowfield (not the sky)
    if (!isPointInSnowfield(point.x, point.y, bounds)) {
      return;
    }

    this.activeRoll = {
      pointerId: point.pointerId,
      lastX: point.x,
      lastY: point.y,
      traveledPx: 0,
      ball: null,
      lastTrackX: point.x,
      lastTrackY: point.y,
      puffAccumPx: 0,
    };
  }

  onPointerMove(point: PointerPoint, viewport: Viewport): void {
    const bounds = computeSnowfieldBounds(viewport);

    if (this.activeDrag && this.activeDrag.pointerId === point.pointerId) {
      const ball = this.balls.find((b) => b.id === this.activeDrag!.ballId);
      if (!ball) return;

      const radiusPx = radiusNormToPx(ball.radiusNorm, bounds);
      const targetX = point.x + this.activeDrag.offsetX;
      const targetY = point.y + this.activeDrag.offsetY;
      const clamped = clampToSnowfieldNorm(targetX, targetY, radiusPx, bounds);
      ball.nx = clamped.nx;
      ball.ny = clamped.ny;
      return;
    }

    if (this.activeRoll && this.activeRoll.pointerId === point.pointerId) {
      const roll = this.activeRoll;
      const currentRadiusNorm = roll.ball ? roll.ball.radiusNorm : MIN_RADIUS_NORM;
      const currentRadiusPx = radiusNormToPx(currentRadiusNorm, bounds);
      const clamped = clampToSnowfieldNorm(point.x, point.y, currentRadiusPx, bounds);

      if (roll.lastX === null || roll.lastY === null) {
        // Re-anchor cleanly after viewport resize without adding phantom distance
        roll.lastX = clamped.clampedX;
        roll.lastY = clamped.clampedY;
        roll.lastTrackX = clamped.clampedX;
        roll.lastTrackY = clamped.clampedY;
        return;
      }

      const dx = clamped.clampedX - roll.lastX;
      const dy = clamped.clampedY - roll.lastY;
      const deltaDist = Math.hypot(dx, dy);

      // Holding pointer still produces zero distance -> zero growth
      if (deltaDist < 0.5) {
        return;
      }

      roll.traveledPx += deltaDist;
      roll.lastX = clamped.clampedX;
      roll.lastY = clamped.clampedY;

      if (roll.ball === null && roll.traveledPx >= MIN_ROLL_ACTIVATION_PX) {
        roll.ball = {
          id: this.nextBallId++,
          nx: clamped.nx,
          ny: clamped.ny,
          radiusNorm: MIN_RADIUS_NORM,
          rollAngle: 0,
        };
      }

      if (roll.ball) {
        const growth = (deltaDist / bounds.minSide) * GROWTH_PER_NORM_DIST;
        roll.ball.radiusNorm = Math.min(MAX_RADIUS_NORM, roll.ball.radiusNorm + growth);
        const updatedRadiusPx = radiusNormToPx(roll.ball.radiusNorm, bounds);
        const updatedPos = clampToSnowfieldNorm(
          clamped.clampedX,
          clamped.clampedY,
          updatedRadiusPx,
          bounds,
        );
        roll.ball.nx = updatedPos.nx;
        roll.ball.ny = updatedPos.ny;
        roll.ball.rollAngle += deltaDist / Math.max(10, updatedRadiusPx);

        // Record compacted snow track segment behind the rolling ball
        if (roll.lastTrackX !== null && roll.lastTrackY !== null) {
          const trackDist = Math.hypot(
            updatedPos.clampedX - roll.lastTrackX,
            updatedPos.clampedY - roll.lastTrackY,
          );
          if (trackDist >= 4) {
            this.tracks.push({
              nx0: roll.lastTrackX / bounds.width,
              ny0: (roll.lastTrackY - bounds.topY) / bounds.height,
              nx1: updatedPos.nx,
              ny1: updatedPos.ny,
              widthNorm: roll.ball.radiusNorm * 1.15,
            });
            if (this.tracks.length > MAX_TRACK_SEGMENTS) {
              this.tracks.splice(0, this.tracks.length - MAX_TRACK_SEGMENTS);
            }
            roll.lastTrackX = updatedPos.clampedX;
            roll.lastTrackY = updatedPos.clampedY;
          }
        }

        // Emit subtle snow dust puffs during active rolling
        roll.puffAccumPx += deltaDist;
        if (roll.puffAccumPx >= 18) {
          roll.puffAccumPx = 0;
          const dirX = dx / deltaDist;
          this.puffs.push({
            nx: updatedPos.nx,
            ny: Math.min(1, updatedPos.ny + (updatedRadiusPx * 0.65) / bounds.height),
            vx: -dirX * 18 + (Math.sin(roll.ball.rollAngle * 3.1) * 10),
            vy: -16 - Math.abs(Math.cos(roll.ball.rollAngle * 2.3)) * 12,
            radius: Math.max(2, updatedRadiusPx * 0.14),
            life: 0,
            maxLife: 0.35,
          });
        }
      }
    }
  }

  onPointerUp(point: PointerPoint, _viewport: Viewport): void {
    if (this.activeDrag && this.activeDrag.pointerId === point.pointerId) {
      this.activeDrag = null;
      return;
    }

    if (this.activeRoll && this.activeRoll.pointerId === point.pointerId) {
      if (this.activeRoll.ball) {
        this.balls.push(this.activeRoll.ball);
        if (this.balls.length > MAX_SNOWBALLS) {
          this.balls.shift();
        }
      }
      this.activeRoll = null;
    }
  }

  onPointerCancel(pointerId: number): void {
    if (this.activeDrag && this.activeDrag.pointerId === pointerId) {
      const ball = this.balls.find((b) => b.id === this.activeDrag!.ballId);
      if (ball) {
        ball.nx = this.activeDrag.originNx;
        ball.ny = this.activeDrag.originNy;
      }
      this.activeDrag = null;
      return;
    }

    if (this.activeRoll && this.activeRoll.pointerId === pointerId) {
      this.activeRoll = null;
    }
  }

  /** Prevents phantom roll distance or drag offset jumps when viewport resizes/rotates mid-gesture. */
  onViewportResize(): void {
    if (this.activeRoll) {
      this.activeRoll.lastX = null;
      this.activeRoll.lastY = null;
      this.activeRoll.lastTrackX = null;
      this.activeRoll.lastTrackY = null;
    }
    if (this.activeDrag) {
      this.activeDrag.offsetX = 0;
      this.activeDrag.offsetY = 0;
    }
  }

  update(dt: number): void {
    if (dt <= 0) return;
    for (let i = this.puffs.length - 1; i >= 0; i -= 1) {
      const puff = this.puffs[i]!;
      puff.life += dt;
      if (puff.life >= puff.maxLife) {
        this.puffs.splice(i, 1);
      }
    }
  }
}
