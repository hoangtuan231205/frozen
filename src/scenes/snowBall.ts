import type { PointerPoint, Viewport } from "../engine/scene.ts";
import {
  cloneAccessories,
  createEmptyAccessories,
  DUCK_MOLD_DURATION_SEC,
  DUCK_SCALE_NORM,
  duckToScreen,
  MAX_SNOW_DUCKS,
  type AccessoryKind,
  type OutdoorTool,
  type SnowDuck,
} from "./accessories.ts";
import {
  canStackOn,
  createDustBurst,
  FALL_GRAVITY_RATIO,
  findStackTarget,
  hitTestSnowman,
  MAX_SNOWMAN_TIERS,
  snowmanTiersToScreen,
  type FallingBall,
  type SnowDustParticle,
  type Snowman,
} from "./snowman.ts";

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

/** Maximum undo history entries kept for completed outdoor actions. */
export const MAX_UNDO_HISTORY = 30;

/** Particle caps to maintain smooth 60fps on mobile devices. */
export const MAX_DUST_PARTICLES = 120;
export const MAX_ROLL_PUFFS = 48;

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

export function snowballToScreen(
  ball: Snowball,
  bounds: SnowfieldBounds,
  allowAboveHorizon = false,
): SnowballScreen {
  const radius = radiusNormToPx(ball.radiusNorm, bounds);
  const minX = Math.min(bounds.width * 0.5, radius);
  const maxX = Math.max(minX, bounds.width - radius);
  const minY = allowAboveHorizon
    ? Math.min(bounds.bottomY * 0.5, radius * 0.55)
    : bounds.topY + Math.min(bounds.height * 0.5, radius * 0.4);
  const maxY = Math.max(minY, bounds.bottomY - radius * 0.55);

  const rawX = ball.nx * bounds.width;
  const rawY = bounds.topY + ball.ny * bounds.height;

  return {
    x: Math.max(minX, Math.min(maxX, rawX)),
    y: Math.max(minY, Math.min(maxY, rawY)),
    radius,
  };
}

function clampDragToViewportNorm(
  x: number,
  y: number,
  radiusPx: number,
  bounds: SnowfieldBounds,
): { nx: number; ny: number; clampedX: number; clampedY: number } {
  const minX = Math.min(bounds.width * 0.5, radiusPx);
  const maxX = Math.max(minX, bounds.width - radiusPx);
  const minY = Math.min(bounds.bottomY * 0.5, radiusPx * 0.55);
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

function clampPointerToSnowfield(
  x: number,
  y: number,
  bounds: SnowfieldBounds,
): { x: number; y: number } {
  return {
    x: Math.max(0, Math.min(bounds.width, x)),
    y: Math.max(bounds.topY, Math.min(bounds.bottomY, y)),
  };
}

interface WorldSnapshot {
  readonly balls: Snowball[];
  readonly snowmen: Snowman[];
  readonly ducks: SnowDuck[];
  readonly fallingBalls: FallingBall[];
  readonly tracks: SnowTrackSegment[];
}

interface ActiveToolAction {
  readonly pointerId: number;
  readonly tool: Exclude<OutdoorTool, "snow">;
}

interface ActiveRoll {
  readonly pointerId: number;
  readonly preSnapshot: WorldSnapshot;
  lastPtrX: number | null;
  lastPtrY: number | null;
  traveledPx: number;
  ball: Snowball | null;
  lastTrackX: number | null;
  lastTrackY: number | null;
  puffAccumPx: number;
}

interface ActiveDrag {
  readonly pointerId: number;
  readonly preSnapshot: WorldSnapshot;
  readonly ballId: number;
  offsetX: number;
  offsetY: number;
  readonly originNx: number;
  readonly originNy: number;
  moved: boolean;
}

/**
 * Pure TypeScript outdoor snowball gathering, track, drag/drop, snowman stacking,
 * duck mold, snowman accessories, erase, and Undo state (TASK-003 + TASK-004 + TASK-005).
 */
export class SnowballWorld {
  readonly balls: Snowball[] = [];
  readonly snowmen: Snowman[] = [];
  readonly ducks: SnowDuck[] = [];
  readonly fallingBalls: FallingBall[] = [];
  readonly tracks: SnowTrackSegment[] = [];
  readonly puffs: RollPuff[] = [];
  readonly dust: SnowDustParticle[] = [];

  private _tool: OutdoorTool = "snow";
  private _selectedAccessory: AccessoryKind = "hat";
  private readonly undoStack: WorldSnapshot[] = [];

  private nextBallId = 1;
  private nextSnowmanId = 1;
  private nextDuckId = 1;
  private dustSeed = 1;
  private activeRoll: ActiveRoll | null = null;
  private activeDrag: ActiveDrag | null = null;
  private activeToolAction: ActiveToolAction | null = null;

  get tool(): OutdoorTool {
    return this._tool;
  }

  get selectedAccessory(): AccessoryKind {
    return this._selectedAccessory;
  }

  get canUndo(): boolean {
    return this.undoStack.length > 0;
  }

  get undoDepth(): number {
    return this.undoStack.length;
  }

  setTool(tool: OutdoorTool): void {
    if (this._tool === tool) return;
    if (this.activeRoll) {
      this.onPointerCancel(this.activeRoll.pointerId);
    }
    if (this.activeDrag) {
      this.onPointerCancel(this.activeDrag.pointerId);
    }
    this.activeToolAction = null;
    this._tool = tool;
  }

  setSelectedAccessory(kind: AccessoryKind): void {
    this._selectedAccessory = kind;
  }

  private captureSnapshot(): WorldSnapshot {
    return {
      balls: this.balls.map((b) => ({ ...b })),
      snowmen: this.snowmen.map((m) => ({
        id: m.id,
        baseNx: m.baseNx,
        baseNy: m.baseNy,
        tiers: m.tiers.map((t) => ({ ...t })),
        accessories: cloneAccessories(m.accessories),
        settleProgress: 1,
      })),
      ducks: this.ducks.map((d) => ({ ...d, moldProgress: 1 })),
      fallingBalls: this.fallingBalls.map((f) => ({
        ...f,
        ball: { ...f.ball },
      })),
      tracks: this.tracks.map((t) => ({ ...t })),
    };
  }

  private pushSnapshot(snapshot: WorldSnapshot): void {
    this.undoStack.push(snapshot);
    if (this.undoStack.length > MAX_UNDO_HISTORY) {
      this.undoStack.shift();
    }
  }

  /** Restores the last completed action (including any in-flight fallingBalls) without duplicating or losing snowballs. */
  undo(): boolean {
    const prev = this.undoStack.pop();
    if (!prev) return false;

    this.activeRoll = null;
    this.activeDrag = null;
    this.activeToolAction = null;
    this.puffs.length = 0;

    this.balls.length = 0;
    this.balls.push(...prev.balls);

    this.snowmen.length = 0;
    this.snowmen.push(...prev.snowmen);

    this.ducks.length = 0;
    this.ducks.push(...prev.ducks);

    this.fallingBalls.length = 0;
    this.fallingBalls.push(...prev.fallingBalls);

    this.tracks.length = 0;
    this.tracks.push(...prev.tracks);
    return true;
  }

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

  get totalSnowballCount(): number {
    let stacked = 0;
    for (const m of this.snowmen) {
      stacked += m.tiers.length;
    }
    return this.balls.length + stacked + this.fallingBalls.length;
  }

  get isAtBallLimit(): boolean {
    return this.totalSnowballCount >= MAX_SNOWBALLS;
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

  hitTestDuck(
    x: number,
    y: number,
    bounds: SnowfieldBounds,
    pointerType: PointerPoint["pointerType"],
  ): SnowDuck | null {
    const padding = pointerType === "touch" ? 10 : 4;
    for (let i = this.ducks.length - 1; i >= 0; i -= 1) {
      const duck = this.ducks[i]!;
      const screen = duckToScreen(duck, bounds);
      if (Math.hypot(x - screen.x, y - screen.y) <= screen.size * 0.85 + padding) {
        return duck;
      }
    }
    return null;
  }

  onPointerDown(point: PointerPoint, viewport: Viewport): void {
    if (this.activeRoll !== null || this.activeDrag !== null || this.activeToolAction !== null) {
      return;
    }

    const bounds = computeSnowfieldBounds(viewport);

    // Non-snow tools defer committing until valid pointerup (pointercancel aborts cleanly)
    if (this._tool !== "snow") {
      this.activeToolAction = {
        pointerId: point.pointerId,
        tool: this._tool,
      };
      return;
    }

    // Default "snow" tool:
    // 1. Prioritize selecting an existing snowball to drag
    const hit = this.hitTestBall(point.x, point.y, bounds, point.pointerType);
    if (hit) {
      const preSnapshot = this.captureSnapshot();
      // Bring selected snowball to top of z-order
      const idx = this.balls.indexOf(hit);
      if (idx >= 0 && idx < this.balls.length - 1) {
        this.balls.splice(idx, 1);
        this.balls.push(hit);
      }
      const screen = snowballToScreen(hit, bounds);
      this.activeDrag = {
        pointerId: point.pointerId,
        preSnapshot,
        ballId: hit.id,
        offsetX: screen.x - point.x,
        offsetY: screen.y - point.y,
        originNx: hit.nx,
        originNy: hit.ny,
        moved: false,
      };
      return;
    }

    // 2. Otherwise start rolling only when pressing on the snowfield (not the sky) and below ball cap
    if (!isPointInSnowfield(point.x, point.y, bounds) || this.isAtBallLimit) {
      return;
    }

    const ptr = clampPointerToSnowfield(point.x, point.y, bounds);
    this.activeRoll = {
      pointerId: point.pointerId,
      preSnapshot: this.captureSnapshot(),
      lastPtrX: ptr.x,
      lastPtrY: ptr.y,
      traveledPx: 0,
      ball: null,
      lastTrackX: null,
      lastTrackY: null,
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
      // Allow lifting existing snowballs above the horizon to stack tier 3 (including mobile landscape)
      const clamped = clampDragToViewportNorm(targetX, targetY, radiusPx, bounds);
      if (Math.abs(clamped.nx - ball.nx) > 1e-4 || Math.abs(clamped.ny - ball.ny) > 1e-4) {
        this.activeDrag.moved = true;
      }
      ball.nx = clamped.nx;
      ball.ny = clamped.ny;
      return;
    }

    if (this.activeRoll && this.activeRoll.pointerId === point.pointerId) {
      const roll = this.activeRoll;
      // Measure distance strictly from the pointer position clamped to fixed snowfield bounds
      // (independent of ball radius), preventing phantom distance near edges.
      const ptr = clampPointerToSnowfield(point.x, point.y, bounds);

      if (roll.lastPtrX === null || roll.lastPtrY === null) {
        // Re-anchor cleanly after viewport resize without adding phantom distance
        roll.lastPtrX = ptr.x;
        roll.lastPtrY = ptr.y;
        const anchorRadiusPx = radiusNormToPx(
          roll.ball ? roll.ball.radiusNorm : MIN_RADIUS_NORM,
          bounds,
        );
        const anchorPos = clampToSnowfieldNorm(ptr.x, ptr.y, anchorRadiusPx, bounds);
        roll.lastTrackX = anchorPos.clampedX;
        roll.lastTrackY = anchorPos.clampedY;
        return;
      }

      const prevPtrX = roll.lastPtrX;
      const prevPtrY = roll.lastPtrY;
      const dx = ptr.x - prevPtrX;
      const dy = ptr.y - prevPtrY;
      const deltaDist = Math.hypot(dx, dy);

      // Holding pointer still produces zero distance -> zero growth
      if (deltaDist <= 1e-6) {
        return;
      }

      const prevTraveled = roll.traveledPx;
      roll.traveledPx += deltaDist;
      roll.lastPtrX = ptr.x;
      roll.lastPtrY = ptr.y;

      const effectiveDeltaPx =
        Math.max(0, roll.traveledPx - MIN_ROLL_ACTIVATION_PX) -
        Math.max(0, prevTraveled - MIN_ROLL_ACTIVATION_PX);

      if (roll.ball === null && roll.traveledPx >= MIN_ROLL_ACTIVATION_PX) {
        const initRadiusPx = radiusNormToPx(MIN_RADIUS_NORM, bounds);
        const startPos = clampToSnowfieldNorm(prevPtrX, prevPtrY, initRadiusPx, bounds);
        const initPos = clampToSnowfieldNorm(ptr.x, ptr.y, initRadiusPx, bounds);
        roll.ball = {
          id: this.nextBallId++,
          nx: initPos.nx,
          ny: initPos.ny,
          radiusNorm: MIN_RADIUS_NORM,
          rollAngle: 0,
        };
        roll.lastTrackX = startPos.clampedX;
        roll.lastTrackY = startPos.clampedY;
      }

      if (roll.ball) {
        if (effectiveDeltaPx > 0) {
          const growth = (effectiveDeltaPx / bounds.minSide) * GROWTH_PER_NORM_DIST;
          roll.ball.radiusNorm = Math.min(MAX_RADIUS_NORM, roll.ball.radiusNorm + growth);
        }

        const updatedRadiusPx = radiusNormToPx(roll.ball.radiusNorm, bounds);
        const updatedPos = clampToSnowfieldNorm(ptr.x, ptr.y, updatedRadiusPx, bounds);
        roll.ball.nx = updatedPos.nx;
        roll.ball.ny = updatedPos.ny;
        roll.ball.rollAngle += effectiveDeltaPx / Math.max(10, updatedRadiusPx);

        // Record compacted snow track segment behind the rolling ball
        if (roll.lastTrackX === null || roll.lastTrackY === null) {
          roll.lastTrackX = updatedPos.clampedX;
          roll.lastTrackY = updatedPos.clampedY;
        } else {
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
            vx: -dirX * 18 + Math.sin(roll.ball.rollAngle * 3.1) * 10,
            vy: -16 - Math.abs(Math.cos(roll.ball.rollAngle * 2.3)) * 12,
            radius: Math.max(2, updatedRadiusPx * 0.14),
            life: 0,
            maxLife: 0.35,
          });
          if (this.puffs.length > MAX_ROLL_PUFFS) {
            this.puffs.splice(0, this.puffs.length - MAX_ROLL_PUFFS);
          }
        }
      }
    }
  }

  private appendDust(particles: readonly SnowDustParticle[]): void {
    this.dust.push(...particles);
    if (this.dust.length > MAX_DUST_PARTICLES) {
      this.dust.splice(0, this.dust.length - MAX_DUST_PARTICLES);
    }
  }

  private emitDust(cssX: number, cssY: number, bounds: SnowfieldBounds, count: number): void {
    const burst = createDustBurst(
      cssX,
      cssY,
      bounds.width,
      bounds.bottomY,
      count,
      this.dustSeed++,
    );
    this.appendDust(burst);
  }

  private launchFallingBall(
    ball: Snowball,
    startX: number,
    startY: number,
    vxNorm: number,
    vyRatio: number,
    targetNy: number,
    bounds: SnowfieldBounds,
  ): void {
    this.fallingBalls.push({
      ball,
      nx: Math.max(0.04, Math.min(0.96, startX / Math.max(1, bounds.width))),
      yRatio: Math.max(0.02, Math.min(0.98, startY / Math.max(1, bounds.bottomY))),
      vxNorm,
      vyRatio,
      targetNy: Math.max(0.08, Math.min(0.88, targetNy)),
      bounced: false,
    });
  }

  private removeLooseBall(ballId: number): Snowball | null {
    const idx = this.balls.findIndex((b) => b.id === ballId);
    if (idx < 0) return null;
    const [removed] = this.balls.splice(idx, 1);
    return removed ?? null;
  }

  onPointerUp(point: PointerPoint, viewport: Viewport): void {
    const bounds = computeSnowfieldBounds(viewport);

    if (this.activeToolAction && this.activeToolAction.pointerId === point.pointerId) {
      const action = this.activeToolAction;
      this.activeToolAction = null;

      if (action.tool === "duck") {
        if (!isPointInSnowfield(point.x, point.y, bounds) || this.ducks.length >= MAX_SNOW_DUCKS) {
          return;
        }
        this.pushSnapshot(this.captureSnapshot());
        const ptr = clampPointerToSnowfield(point.x, point.y, bounds);
        this.ducks.push({
          id: this.nextDuckId++,
          nx: ptr.x / bounds.width,
          ny: (ptr.y - bounds.topY) / bounds.height,
          scaleNorm: DUCK_SCALE_NORM,
          moldProgress: 0,
        });
        this.emitDust(ptr.x, ptr.y, bounds, 10);
        return;
      }

      if (action.tool === "accessory") {
        const snowman = hitTestSnowman(point.x, point.y, this.snowmen, bounds, point.pointerType);
        if (!snowman || snowman.accessories[this._selectedAccessory]) {
          return;
        }
        this.pushSnapshot(this.captureSnapshot());
        snowman.accessories[this._selectedAccessory] = true;
        const tiers = snowmanTiersToScreen(snowman, bounds);
        const top = tiers[tiers.length - 1];
        if (top) {
          this.emitDust(top.x, top.y, bounds, 6);
        }
        return;
      }

      if (action.tool === "erase") {
        const snowman = hitTestSnowman(point.x, point.y, this.snowmen, bounds, point.pointerType);
        if (snowman) {
          this.pushSnapshot(this.captureSnapshot());
          const idx = this.snowmen.indexOf(snowman);
          if (idx >= 0) this.snowmen.splice(idx, 1);
          const tiers = snowmanTiersToScreen(snowman, bounds);
          const base = tiers[0];
          if (base) this.emitDust(base.x, base.y, bounds, 14);
          return;
        }

        const duck = this.hitTestDuck(point.x, point.y, bounds, point.pointerType);
        if (duck) {
          this.pushSnapshot(this.captureSnapshot());
          const idx = this.ducks.indexOf(duck);
          if (idx >= 0) this.ducks.splice(idx, 1);
          const screen = duckToScreen(duck, bounds);
          this.emitDust(screen.x, screen.y, bounds, 10);
          return;
        }

        const ball = this.hitTestBall(point.x, point.y, bounds, point.pointerType);
        if (ball) {
          this.pushSnapshot(this.captureSnapshot());
          this.removeLooseBall(ball.id);
          const screen = snowballToScreen(ball, bounds);
          this.emitDust(screen.x, screen.y, bounds, 10);
        }
      }
      return;
    }

    if (this.activeDrag && this.activeDrag.pointerId === point.pointerId) {
      const drag = this.activeDrag;
      this.activeDrag = null;

      const dragged = this.balls.find((b) => b.id === drag.ballId);
      if (!dragged) return;

      const draggedScreen = snowballToScreen(dragged, bounds, true);
      const target = findStackTarget(dragged, draggedScreen, this.balls, this.snowmen, bounds);

      if (target && target.kind === "ball") {
        this.pushSnapshot(drag.preSnapshot);
        const base = target.ball;
        if (target.alignment === "balanced" && canStackOn(dragged.radiusNorm, base.radiusNorm)) {
          this.removeLooseBall(dragged.id);
          this.removeLooseBall(base.id);
          this.snowmen.push({
            id: this.nextSnowmanId++,
            baseNx: base.nx,
            baseNy: base.ny,
            tiers: [base, dragged],
            accessories: createEmptyAccessories(),
            settleProgress: 0,
          });
          this.emitDust(
            target.topScreen.x,
            target.topScreen.y - target.topScreen.radius * 0.7,
            bounds,
            7,
          );
          return;
        }

        // Invalid size (top > bottom) or off-center contact from above -> tumble dragged ball off with dust
        this.removeLooseBall(dragged.id);
        const side = draggedScreen.x >= target.topScreen.x ? 1 : -1;
        this.launchFallingBall(
          dragged,
          draggedScreen.x,
          draggedScreen.y,
          side * 0.16,
          -0.18,
          Math.max(0.16, base.ny + 0.04),
          bounds,
        );
        this.emitDust(
          target.topScreen.x,
          target.topScreen.y - target.topScreen.radius * 0.6,
          bounds,
          16,
        );
        return;
      }

      if (target && target.kind === "snowman") {
        this.pushSnapshot(drag.preSnapshot);
        const snowman = target.snowman;
        const tiersScreen = snowmanTiersToScreen(snowman, bounds);

        if (snowman.tiers.length >= MAX_SNOWMAN_TIERS) {
          // Already 3 tiers: tumble extra ball off gently without breaking completed snowman
          this.removeLooseBall(dragged.id);
          const side = draggedScreen.x >= target.topScreen.x ? 1 : -1;
          this.launchFallingBall(
            dragged,
            draggedScreen.x,
            draggedScreen.y,
            side * 0.17,
            -0.15,
            Math.max(0.18, snowman.baseNy + 0.04),
            bounds,
          );
          this.emitDust(target.topScreen.x, target.topScreen.y, bounds, 12);
          return;
        }

        const below = snowman.tiers[snowman.tiers.length - 1]!;
        if (target.alignment === "balanced" && canStackOn(dragged.radiusNorm, below.radiusNorm)) {
          this.removeLooseBall(dragged.id);
          snowman.tiers.push(dragged);
          snowman.settleProgress = 0;
          this.emitDust(
            target.topScreen.x,
            target.topScreen.y - target.topScreen.radius * 0.7,
            bounds,
            8,
          );
          return;
        }

        // Invalid 3rd tier (top > tier 2) OR off-center contact from above -> collapse stack + dust
        this.removeLooseBall(dragged.id);
        const smIdx = this.snowmen.indexOf(snowman);
        if (smIdx >= 0) {
          this.snowmen.splice(smIdx, 1);
        }

        const baseBall = snowman.tiers[0]!;
        baseBall.nx = snowman.baseNx;
        baseBall.ny = snowman.baseNy;
        this.balls.push(baseBall);

        const side = draggedScreen.x >= target.topScreen.x ? 1 : -1;
        for (let i = 1; i < snowman.tiers.length; i += 1) {
          const tierBall = snowman.tiers[i]!;
          const tierScreen = tiersScreen[i] ?? target.topScreen;
          this.launchFallingBall(
            tierBall,
            tierScreen.x,
            tierScreen.y,
            -side * 0.14,
            -0.14,
            Math.max(0.18, snowman.baseNy + 0.03),
            bounds,
          );
        }
        this.launchFallingBall(
          dragged,
          draggedScreen.x,
          draggedScreen.y,
          side * 0.18,
          -0.2,
          Math.max(0.22, snowman.baseNy + 0.05),
          bounds,
        );
        this.emitDust(target.topScreen.x, target.topScreen.y, bounds, 22);
        return;
      }

      // No stack target: if released above snowfield horizon, let it drop onto snowfield cleanly
      if (draggedScreen.y < bounds.topY + draggedScreen.radius * 0.4) {
        this.pushSnapshot(drag.preSnapshot);
        this.removeLooseBall(dragged.id);
        this.launchFallingBall(
          dragged,
          draggedScreen.x,
          draggedScreen.y,
          0,
          0.02,
          0.16,
          bounds,
        );
        return;
      }

      // Otherwise rest cleanly inside snowfield bounds
      if (drag.moved) {
        this.pushSnapshot(drag.preSnapshot);
      }
      const clamped = clampToSnowfieldNorm(
        draggedScreen.x,
        draggedScreen.y,
        draggedScreen.radius,
        bounds,
      );
      dragged.nx = clamped.nx;
      dragged.ny = clamped.ny;
      return;
    }

    if (this.activeRoll && this.activeRoll.pointerId === point.pointerId) {
      if (this.activeRoll.ball && !this.isAtBallLimit) {
        this.pushSnapshot(this.activeRoll.preSnapshot);
        this.balls.push(this.activeRoll.ball);
      }
      this.activeRoll = null;
    }
  }

  onPointerCancel(pointerId: number): void {
    if (this.activeToolAction && this.activeToolAction.pointerId === pointerId) {
      this.activeToolAction = null;
      return;
    }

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
      // Roll back tracks carved during the cancelled roll; do not push Undo history
      this.tracks.length = 0;
      this.tracks.push(...this.activeRoll.preSnapshot.tracks);
      this.activeRoll = null;
    }
  }

  /** Prevents phantom roll distance or drag offset jumps when viewport resizes/rotates mid-gesture. */
  onViewportResize(): void {
    if (this.activeRoll) {
      this.activeRoll.lastPtrX = null;
      this.activeRoll.lastPtrY = null;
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

    for (const snowman of this.snowmen) {
      if (snowman.settleProgress < 1) {
        snowman.settleProgress = Math.min(1, snowman.settleProgress + dt / 0.18);
      }
    }

    for (const duck of this.ducks) {
      if (duck.moldProgress < 1) {
        duck.moldProgress = Math.min(1, duck.moldProgress + dt / DUCK_MOLD_DURATION_SEC);
      }
    }

    // Update falling snowballs from collapse or sky drops; settle back into loose balls
    for (let i = this.fallingBalls.length - 1; i >= 0; i -= 1) {
      const f = this.fallingBalls[i]!;
      f.vyRatio += FALL_GRAVITY_RATIO * dt;
      f.nx = Math.max(0.05, Math.min(0.95, f.nx + f.vxNorm * dt));
      f.yRatio += f.vyRatio * dt;
      f.ball.rollAngle += f.vxNorm * dt * 12;

      const targetYRatio = SNOWFIELD_TOP_RATIO + f.targetNy * (1 - SNOWFIELD_TOP_RATIO);
      if (f.yRatio >= targetYRatio) {
        f.yRatio = targetYRatio;
        if (!f.bounced && f.vyRatio > 0.25) {
          f.vyRatio = -f.vyRatio * 0.25;
          f.vxNorm *= 0.5;
          f.bounced = true;
          this.appendDust(
            createDustBurst(f.nx * 1000, f.yRatio * 1000, 1000, 1000, 6, this.dustSeed++),
          );
        } else {
          f.ball.nx = f.nx;
          f.ball.ny = f.targetNy;
          this.balls.push(f.ball);
          this.fallingBalls.splice(i, 1);
        }
      }
    }

    for (let i = this.puffs.length - 1; i >= 0; i -= 1) {
      const puff = this.puffs[i]!;
      puff.life += dt;
      if (puff.life >= puff.maxLife) {
        this.puffs.splice(i, 1);
      }
    }

    for (let i = this.dust.length - 1; i >= 0; i -= 1) {
      const p = this.dust[i]!;
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.dust.splice(i, 1);
        continue;
      }
      p.vyRatio += 0.45 * dt;
      p.nx += p.vxNorm * dt;
      p.yRatio += p.vyRatio * dt;
      p.vxNorm *= Math.max(0, 1 - 2.2 * dt);
    }
  }
}
