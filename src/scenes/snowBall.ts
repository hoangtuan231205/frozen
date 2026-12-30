import type { PointerPoint, Viewport } from "../engine/scene.ts";
import {
  DUCK_MOLD_DURATION_SEC,
  DUCK_SCALE_NORM,
  duckToScreen,
  MAX_PLACED_ACCESSORIES,
  MAX_SNOW_DUCKS,
  type AccessoryHostKind,
  type AccessoryKind,
  type AccessoryPreview,
  type OutdoorTool,
  type PlacedAccessory,
  type SnowDuck,
  type SnowMoldKind,
} from "./accessories.ts";
import {
  canStackOn,
  createDustBurst,
  FALL_GRAVITY_RATIO,
  findStackTarget,
  hitTestSnowman,
  MAX_SNOWMAN_TIERS,
  STACK_OVERLAP_FACTOR,
  snowmanTiersToScreen,
  type FallingBall,
  type SnowDustParticle,
  type Snowman,
} from "./snowman.ts";
import { GROOVE_RECOVERY_RATE, SnowSurface } from "./snowSurface.ts";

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
  rollX?: number;
  rollY?: number;
  shapeSeed?: number;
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
  alpha?: number;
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
  readonly placedAccessories: PlacedAccessory[];
  readonly fallingBalls: FallingBall[];
  readonly tracks: SnowTrackSegment[];
  readonly surfaceState: { readonly depth: Float32Array; readonly ambientDepth: number };
}

export interface StackPreview {
  readonly x: number;
  readonly y: number;
  readonly radius: number;
  readonly valid: boolean;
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

type ExistingDragMode = "roll_existing" | "lift_stack";

interface ActiveDrag {
  readonly pointerId: number;
  readonly preSnapshot: WorldSnapshot;
  readonly ballId: number;
  offsetX: number;
  offsetY: number;
  readonly originNx: number;
  readonly originNy: number;
  readonly originRadiusNorm: number;
  readonly originRollAngle: number;
  readonly originRollX: number;
  readonly originRollY: number;
  lastPtrX: number | null;
  lastPtrY: number | null;
  lastTrackX: number | null;
  lastTrackY: number | null;
  puffAccumPx: number;
  mode: ExistingDragMode;
  moved: boolean;
}

/**
 * Pure TypeScript outdoor snowball gathering, snow surface accumulation, re-rolling,
 * 2D directional roll, drag/drop, snowman stacking/collapse, duck mold, accessories,
 * erase, and Undo state (TASK-003..007).
 */
export class SnowballWorld {
  readonly balls: Snowball[] = [];
  readonly snowmen: Snowman[] = [];
  readonly ducks: SnowDuck[] = [];
  readonly placedAccessories: PlacedAccessory[] = [];
  readonly fallingBalls: FallingBall[] = [];
  readonly tracks: SnowTrackSegment[] = [];
  readonly puffs: RollPuff[] = [];
  readonly dust: SnowDustParticle[] = [];
  readonly surface: SnowSurface = new SnowSurface();

  private _tool: OutdoorTool = "snow";
  private _selectedMold: SnowMoldKind = "duck";
  private _selectedAccessory: AccessoryKind = "hat";
  private readonly undoStack: WorldSnapshot[] = [];

  private nextBallId = 1;
  private nextSnowmanId = 1;
  private nextDuckId = 1;
  private nextAccessoryId = 1;
  private dustSeed = 1;
  private activeRoll: ActiveRoll | null = null;
  private activeDrag: ActiveDrag | null = null;
  private activeToolAction: ActiveToolAction | null = null;
  private _stackPreview: StackPreview | null = null;
  private _accessoryPreview: AccessoryPreview | null = null;

  get stackPreview(): StackPreview | null {
    return this._stackPreview;
  }

  get accessoryPreview(): AccessoryPreview | null {
    return this._accessoryPreview;
  }

  get tool(): OutdoorTool {
    return this._tool;
  }

  get selectedMold(): SnowMoldKind {
    return this._selectedMold;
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
    this._accessoryPreview = null;
    this._tool = tool;
  }

  setSelectedMold(kind: SnowMoldKind): void {
    this._selectedMold = kind;
  }

  setSelectedAccessory(kind: AccessoryKind): void {
    this._selectedAccessory = kind;
    if (this._accessoryPreview) {
      this._accessoryPreview = { ...this._accessoryPreview, kind };
    }
  }

  private captureSnapshot(): WorldSnapshot {
    return {
      balls: this.balls.map((b) => ({ ...b })),
      snowmen: this.snowmen.map((m) => ({
        id: m.id,
        baseNx: m.baseNx,
        baseNy: m.baseNy,
        tiers: m.tiers.map((t) => ({ ...t })),
        settleProgress: 1,
      })),
      ducks: this.ducks.map((d) => ({ ...d, moldProgress: 1 })),
      placedAccessories: this.placedAccessories.map((a) => ({ ...a })),
      fallingBalls: this.fallingBalls.map((f) => ({
        ...f,
        ball: { ...f.ball },
      })),
      tracks: this.tracks.map((t) => ({ ...t })),
      surfaceState: this.surface.cloneState(),
    };
  }

  private pushSnapshot(snapshot: WorldSnapshot): void {
    this.undoStack.push(snapshot);
    if (this.undoStack.length > MAX_UNDO_HISTORY) {
      this.undoStack.shift();
    }
  }

  /** Restores the last completed action (including fallingBalls, placedAccessories & snow surface) without duplicating or losing snowballs. */
  undo(): boolean {
    const prev = this.undoStack.pop();
    if (!prev) return false;

    this.activeRoll = null;
    this.activeDrag = null;
    this.activeToolAction = null;
    this._stackPreview = null;
    this._accessoryPreview = null;
    this.puffs.length = 0;

    this.balls.length = 0;
    this.balls.push(...prev.balls);

    this.snowmen.length = 0;
    this.snowmen.push(...prev.snowmen);

    this.ducks.length = 0;
    this.ducks.push(...prev.ducks);

    this.placedAccessories.length = 0;
    this.placedAccessories.push(...prev.placedAccessories);

    this.fallingBalls.length = 0;
    this.fallingBalls.push(...prev.fallingBalls);

    this.tracks.length = 0;
    this.tracks.push(...prev.tracks);

    this.surface.restoreState(prev.surfaceState);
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

  private findAccessoryHost(
    x: number,
    y: number,
    bounds: SnowfieldBounds,
    pointerType: PointerPoint["pointerType"],
    kind: AccessoryKind,
  ): {
    hostKind: AccessoryHostKind;
    hostId: number;
    hostX: number;
    hostY: number;
    scale: number;
    relX: number;
    relY: number;
    flipX: 1 | -1;
  } | null {
    const pad = pointerType === "touch" ? 14 : 8;
    const reachFactor = kind === "hat" || kind === "arms" ? 1.25 : 1.08;

    const buildHit = (
      hostKind: AccessoryHostKind,
      hostId: number,
      hostX: number,
      hostY: number,
      scale: number,
    ) => {
      const safeScale = Math.max(8, scale);
      const relX = Math.max(-1.35, Math.min(1.35, (x - hostX) / safeScale));
      const relY = Math.max(-1.35, Math.min(1.35, (y - hostY) / safeScale));
      const flipX: 1 | -1 = relX < -0.05 ? -1 : 1;
      return { hostKind, hostId, hostX, hostY, scale: safeScale, relX, relY, flipX };
    };

    // 1. Loose snowballs (topmost first)
    for (let i = this.balls.length - 1; i >= 0; i -= 1) {
      const ball = this.balls[i]!;
      const s = snowballToScreen(ball, bounds);
      if (Math.hypot(x - s.x, y - s.y) <= s.radius * reachFactor + pad) {
        return buildHit("ball", ball.id, s.x, s.y, s.radius);
      }
    }

    // 2. Assembled snowmen (topmost snowman first, closest tier within reach)
    for (let i = this.snowmen.length - 1; i >= 0; i -= 1) {
      const snowman = this.snowmen[i]!;
      const tiers = snowmanTiersToScreen(snowman, bounds);
      let bestTier: (typeof tiers)[number] | null = null;
      let bestDist = Number.POSITIVE_INFINITY;
      for (let t = tiers.length - 1; t >= 0; t -= 1) {
        const tier = tiers[t]!;
        const d = Math.hypot(x - tier.x, y - tier.y);
        if (d <= tier.radius * reachFactor + pad && d < bestDist) {
          bestDist = d;
          bestTier = tier;
        }
      }
      if (bestTier) {
        return buildHit("ball", bestTier.ball.id, bestTier.x, bestTier.y, bestTier.radius);
      }
    }

    // 3. Molded snow sculptures (duck & poop, topmost first)
    for (let i = this.ducks.length - 1; i >= 0; i -= 1) {
      const duck = this.ducks[i]!;
      const s = duckToScreen(duck, bounds);
      if (Math.hypot(x - s.x, y - s.y) <= s.size * (kind === "hat" ? 1.12 : 0.95) + pad) {
        return buildHit("mold", duck.id, s.x, s.y, s.size);
      }
    }

    return null;
  }

  resolveAccessoryScreen(
    acc: PlacedAccessory,
    bounds: SnowfieldBounds,
  ): { x: number; y: number; scale: number } | null {
    if (acc.hostKind === "mold") {
      const duck = this.ducks.find((d) => d.id === acc.hostId);
      if (!duck) return null;
      const s = duckToScreen(duck, bounds);
      return {
        x: s.x + acc.relX * s.size,
        y: s.y + acc.relY * s.size,
        scale: s.size,
      };
    }

    // Ball host: loose ball, stacked snowman tier, OR falling ball during collapse!
    const loose = this.balls.find((b) => b.id === acc.hostId);
    if (loose) {
      const s = snowballToScreen(loose, bounds, this.draggingBallId === loose.id);
      return {
        x: s.x + acc.relX * s.radius,
        y: s.y + acc.relY * s.radius,
        scale: s.radius,
      };
    }

    for (const snowman of this.snowmen) {
      const tiers = snowmanTiersToScreen(snowman, bounds);
      for (const tier of tiers) {
        if (tier.ball.id === acc.hostId) {
          return {
            x: tier.x + acc.relX * tier.radius,
            y: tier.y + acc.relY * tier.radius,
            scale: tier.radius,
          };
        }
      }
    }

    const falling = this.fallingBalls.find((f) => f.ball.id === acc.hostId);
    if (falling) {
      const fx = falling.nx * bounds.width;
      const fy = falling.yRatio * bounds.bottomY;
      const fr = radiusNormToPx(falling.ball.radiusNorm, bounds);
      return {
        x: fx + acc.relX * fr,
        y: fy + acc.relY * fr,
        scale: fr,
      };
    }

    return null;
  }

  private hitTestPlacedAccessory(
    x: number,
    y: number,
    bounds: SnowfieldBounds,
    pointerType: PointerPoint["pointerType"],
  ): PlacedAccessory | null {
    const pad = pointerType === "touch" ? 10 : 5;
    for (let i = this.placedAccessories.length - 1; i >= 0; i -= 1) {
      const acc = this.placedAccessories[i]!;
      const pos = this.resolveAccessoryScreen(acc, bounds);
      if (!pos) continue;
      const hitR = Math.max(10, pos.scale * 0.32) + pad;
      if (Math.hypot(x - pos.x, y - pos.y) <= hitR) {
        return acc;
      }
    }
    return null;
  }

  private removeAccessoriesForHosts(hostKind: AccessoryHostKind, hostIds: ReadonlySet<number>): void {
    for (let i = this.placedAccessories.length - 1; i >= 0; i -= 1) {
      const acc = this.placedAccessories[i]!;
      if (acc.hostKind === hostKind && hostIds.has(acc.hostId)) {
        this.placedAccessories.splice(i, 1);
      }
    }
  }

  updateAccessoryPreview(point: PointerPoint, viewport: Viewport): void {
    if (this._tool !== "accessory") {
      this._accessoryPreview = null;
      return;
    }
    const bounds = computeSnowfieldBounds(viewport);
    const host = this.findAccessoryHost(
      point.x,
      point.y,
      bounds,
      point.pointerType,
      this._selectedAccessory,
    );
    if (!host) {
      this._accessoryPreview = null;
      return;
    }
    this._accessoryPreview = {
      kind: this._selectedAccessory,
      hostKind: host.hostKind,
      hostId: host.hostId,
      x: host.hostX + host.relX * host.scale,
      y: host.hostY + host.relY * host.scale,
      scale: host.scale,
      flipX: host.flipX,
    };
  }

  clearAccessoryPreview(): void {
    this._accessoryPreview = null;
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
      if (this._tool === "accessory") {
        this.updateAccessoryPreview(point, viewport);
      }
      return;
    }

    // Unified "snow" tool:
    // 1. Grabbing an existing snowball starts ground rolling; lifting above snowfield or into
    //    a target's upper stacking zone automatically transitions into lift_stack with preview.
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
      const ptr = clampPointerToSnowfield(point.x, point.y, bounds);
      this._stackPreview = null;
      this.activeDrag = {
        pointerId: point.pointerId,
        preSnapshot,
        ballId: hit.id,
        offsetX: screen.x - point.x,
        offsetY: screen.y - point.y,
        originNx: hit.nx,
        originNy: hit.ny,
        originRadiusNorm: hit.radiusNorm,
        originRollAngle: hit.rollAngle,
        originRollX: hit.rollX ?? 0,
        originRollY: hit.rollY ?? 0,
        lastPtrX: ptr.x,
        lastPtrY: ptr.y,
        lastTrackX: screen.x,
        lastTrackY: screen.y,
        puffAccumPx: 0,
        mode: "roll_existing",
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

  private recordRollTrackAndSurface(
    x0: number,
    y0: number,
    x1: number,
    y1: number,
    radiusNorm: number,
    radiusPx: number,
    bounds: SnowfieldBounds,
  ): void {
    const nx0 = x0 / bounds.width;
    const ny0 = (y0 - bounds.topY) / bounds.height;
    const nx1 = x1 / bounds.width;
    const ny1 = (y1 - bounds.topY) / bounds.height;

    this.tracks.push({
      nx0,
      ny0,
      nx1,
      ny1,
      widthNorm: radiusNorm * 1.15,
      alpha: 1,
    });
    if (this.tracks.length > MAX_TRACK_SEGMENTS) {
      this.tracks.splice(0, this.tracks.length - MAX_TRACK_SEGMENTS);
    }

    this.surface.carveSegment(
      nx0,
      ny0,
      nx1,
      ny1,
      (radiusPx * 0.72) / bounds.width,
      (radiusPx * 0.72) / bounds.height,
    );
  }

  private advanceDirectionalRoll(
    ball: Snowball,
    dx: number,
    dy: number,
    radiusPx: number,
  ): void {
    const denom = Math.max(10, radiusPx);
    ball.rollX = (ball.rollX ?? 0) + dx / denom;
    ball.rollY = (ball.rollY ?? 0) + dy / denom;
    // Rotate clockwise when moving right (dx > 0), counter-clockwise when moving left (dx < 0)
    ball.rollAngle += (dx / denom) * 0.85;
  }

  private collectGroundObstacles(
    bounds: SnowfieldBounds,
    ignoreBallId: number | null,
  ): Array<{ x: number; y: number; radius: number }> {
    const obstacles: Array<{ x: number; y: number; radius: number }> = [];
    for (const snowman of this.snowmen) {
      const tiers = snowmanTiersToScreen(snowman, bounds);
      const base = tiers[0];
      if (base) {
        obstacles.push({ x: base.x, y: base.y, radius: base.radius });
      }
    }
    for (const other of this.balls) {
      if (other.id === ignoreBallId) continue;
      const os = snowballToScreen(other, bounds);
      obstacles.push({ x: os.x, y: os.y, radius: os.radius });
    }
    return obstacles;
  }

  /**
   * Swept/substepped ground roll with obstacle blocking & tangential sliding.
   * Growth, directional roll, snow tracks, and puffs are computed strictly from the
   * valid post-collision rolled displacement, and radius growth is capped by obstacle clearance.
   */
  private advanceSweptGroundRoll(
    ball: Snowball,
    goalX: number,
    goalY: number,
    bounds: SnowfieldBounds,
    obstacles: ReadonlyArray<{ x: number; y: number; radius: number }>,
    trackState: { lastTrackX: number | null; lastTrackY: number | null; puffAccumPx: number },
  ): { movedDist: number; clampedX: number; clampedY: number } {
    const OBSTACLE_MARGIN = 1;
    const MAX_STEP_PX = 3;

    const startScreen = snowballToScreen(ball, bounds);
    let curX = startScreen.x;
    let curY = startScreen.y;
    let curRadiusPx = startScreen.radius;

    if (trackState.lastTrackX === null || trackState.lastTrackY === null) {
      trackState.lastTrackX = curX;
      trackState.lastTrackY = curY;
    }

    const goalClamped = clampToSnowfieldNorm(goalX, goalY, curRadiusPx, bounds);
    const targetX = goalClamped.clampedX;
    const targetY = goalClamped.clampedY;
    const initialRem = Math.hypot(targetX - curX, targetY - curY);
    if (initialRem <= 1e-6) {
      return { movedDist: 0, clampedX: curX, clampedY: curY };
    }

    const maxSubsteps = Math.min(480, Math.max(1, Math.ceil(initialRem / MAX_STEP_PX) + 20));
    let totalMovedDist = 0;

    for (let step = 0; step < maxSubsteps; step += 1) {
      const remX = targetX - curX;
      const remY = targetY - curY;
      const remDist = Math.hypot(remX, remY);
      if (remDist <= 1e-4) break;

      const stepLen = Math.min(MAX_STEP_PX, remDist);
      let vx = (remX / remDist) * stepLen;
      let vy = (remY / remDist) * stepLen;

      // Snowfield boundary box for current radius (handled simultaneously with obstacles)
      const minX = Math.min(bounds.width * 0.5, curRadiusPx);
      const maxX = Math.max(minX, bounds.width - curRadiusPx);
      const minY = bounds.topY + Math.min(bounds.height * 0.5, curRadiusPx * 0.4);
      const maxY = Math.max(minY, bounds.bottomY - curRadiusPx * 0.55);

      // Project out inward normal against touching obstacles AND snowfield boundary walls -> tangential slide
      let blockedByCorner = false;
      for (let pass = 0; pass < 3; pass += 1) {
        for (const obs of obstacles) {
          const minDist = obs.radius + curRadiusPx + OBSTACLE_MARGIN;
          const dx = curX - obs.x;
          const dy = curY - obs.y;
          const dist = Math.hypot(dx, dy);
          if (dist <= minDist + 0.5) {
            const nx = dist > 1e-4 ? dx / dist : 1;
            const ny = dist > 1e-4 ? dy / dist : 0;
            const vn = vx * nx + vy * ny;
            if (vn < 0) {
              vx -= vn * nx;
              vy -= vn * ny;
            }
          }
        }
        if (curX <= minX + 0.5 && vx < 0) vx = 0;
        if (curX >= maxX - 0.5 && vx > 0) vx = 0;
        if (curY <= minY + 0.5 && vy < 0) vy = 0;
        if (curY >= maxY - 0.5 && vy > 0) vy = 0;
      }

      // Verify projected velocity does not point back into any touching obstacle or outside any boundary wall
      for (const obs of obstacles) {
        const minDist = obs.radius + curRadiusPx + OBSTACLE_MARGIN;
        const dx = curX - obs.x;
        const dy = curY - obs.y;
        const dist = Math.hypot(dx, dy);
        if (dist <= minDist + 0.5) {
          const nx = dist > 1e-4 ? dx / dist : 1;
          const ny = dist > 1e-4 ? dy / dist : 0;
          if (vx * nx + vy * ny < -1e-4) {
            blockedByCorner = true;
            break;
          }
        }
      }
      if (
        !blockedByCorner &&
        ((curX <= minX + 0.5 && vx < -1e-4) ||
          (curX >= maxX - 0.5 && vx > 1e-4) ||
          (curY <= minY + 0.5 && vy < -1e-4) ||
          (curY >= maxY - 0.5 && vy > 1e-4))
      ) {
        blockedByCorner = true;
      }
      if (blockedByCorner) break;

      const slideLen = Math.hypot(vx, vy);
      if (slideLen <= 1e-4) break;

      // Exact swept time of impact against BOTH obstacles and the 4 snowfield boundary walls
      let tHit = 1;
      const a = vx * vx + vy * vy;
      for (const obs of obstacles) {
        const minDist = obs.radius + curRadiusPx + OBSTACLE_MARGIN;
        const px = curX - obs.x;
        const py = curY - obs.y;
        const b = 2 * (px * vx + py * vy);
        const c = px * px + py * py - minDist * minDist;
        if (c <= 1e-4) {
          if (b < -1e-3 * Math.sqrt(a) * minDist) {
            tHit = 0;
            break;
          }
          continue;
        }
        if (b < 0) {
          const disc = b * b - 4 * a * c;
          if (disc >= 0) {
            const t = (-b - Math.sqrt(disc)) / (2 * a);
            if (t >= 0 && t < tHit) {
              tHit = t;
            }
          }
        }
      }

      if (tHit > 0) {
        if (vx < -1e-9 && curX + vx * tHit < minX) {
          tHit = Math.min(tHit, Math.max(0, (minX - curX) / vx));
        } else if (vx > 1e-9 && curX + vx * tHit > maxX) {
          tHit = Math.min(tHit, Math.max(0, (maxX - curX) / vx));
        }
        if (vy < -1e-9 && curY + vy * tHit < minY) {
          tHit = Math.min(tHit, Math.max(0, (minY - curY) / vy));
        } else if (vy > 1e-9 && curY + vy * tHit > maxY) {
          tHit = Math.min(tHit, Math.max(0, (maxY - curY) / vy));
        }
      }

      const nextX = curX + vx * tHit;
      const nextY = curY + vy * tHit;

      // Hard invariant guard: never accept a step that penetrates any obstacle
      let overlapsObstacle = false;
      for (const obs of obstacles) {
        const minDist = obs.radius + curRadiusPx + OBSTACLE_MARGIN - 1e-3;
        if (Math.hypot(nextX - obs.x, nextY - obs.y) < minDist) {
          overlapsObstacle = true;
          break;
        }
      }
      if (overlapsObstacle) break;

      const movedDx = nextX - curX;
      const movedDy = nextY - curY;
      const movedDist = Math.hypot(movedDx, movedDy);

      if (movedDist <= 1e-5) {
        // If we just touched an obstacle or wall on this substep, allow next substep to try tangential slide
        if (tHit < 1 && tHit > 0) continue;
        break;
      }

      // Compute growth strictly from valid post-collision movedDist, capped so neither growth
      // nor its boundary inset ever pushes the ball into overlapping an obstacle.
      const proposedRadiusNorm = Math.min(
        MAX_RADIUS_NORM,
        ball.radiusNorm + (movedDist / bounds.minSide) * GROWTH_PER_NORM_DIST,
      );
      const proposedRadiusPx = radiusNormToPx(proposedRadiusNorm, bounds);
      let maxAllowedRadiusPx = proposedRadiusPx;
      for (const obs of obstacles) {
        const clearance = Math.hypot(nextX - obs.x, nextY - obs.y) - obs.radius - OBSTACLE_MARGIN;
        if (clearance < maxAllowedRadiusPx) {
          maxAllowedRadiusPx = clearance;
        }
      }
      let candidateRadiusPx = Math.max(curRadiusPx, maxAllowedRadiusPx);
      let candidateRadiusNorm =
        candidateRadiusPx < proposedRadiusPx - 1e-6
          ? Math.max(ball.radiusNorm, candidateRadiusPx / bounds.minSide)
          : proposedRadiusNorm;
      candidateRadiusPx = radiusNormToPx(candidateRadiusNorm, bounds);

      // Verify boundary inset at candidateRadiusPx does not push into any obstacle
      const grownClamped = clampToSnowfieldNorm(nextX, nextY, candidateRadiusPx, bounds);
      let grownOverlaps = false;
      for (const obs of obstacles) {
        const minDist = obs.radius + candidateRadiusPx + OBSTACLE_MARGIN - 1e-3;
        if (Math.hypot(grownClamped.clampedX - obs.x, grownClamped.clampedY - obs.y) < minDist) {
          grownOverlaps = true;
          break;
        }
      }

      if (!grownOverlaps) {
        ball.radiusNorm = candidateRadiusNorm;
        curRadiusPx = candidateRadiusPx;
        curX = grownClamped.clampedX;
        curY = grownClamped.clampedY;
      } else {
        curX = nextX;
        curY = nextY;
      }
      totalMovedDist += movedDist;

      this.advanceDirectionalRoll(ball, movedDx, movedDy, curRadiusPx);

      const trackDist = Math.hypot(curX - trackState.lastTrackX, curY - trackState.lastTrackY);
      if (trackDist >= 4) {
        this.recordRollTrackAndSurface(
          trackState.lastTrackX,
          trackState.lastTrackY,
          curX,
          curY,
          ball.radiusNorm,
          curRadiusPx,
          bounds,
        );
        trackState.lastTrackX = curX;
        trackState.lastTrackY = curY;
      }

      trackState.puffAccumPx += movedDist;
      if (trackState.puffAccumPx >= 18) {
        trackState.puffAccumPx = 0;
        const dirX = movedDx / movedDist;
        const puffPos = clampToSnowfieldNorm(curX, curY, curRadiusPx, bounds);
        this.puffs.push({
          nx: puffPos.nx,
          ny: Math.min(1, puffPos.ny + (curRadiusPx * 0.65) / bounds.height),
          vx: -dirX * 18 + Math.sin(ball.rollAngle * 3.1) * 10,
          vy: -16 - Math.abs(Math.cos(ball.rollAngle * 2.3)) * 12,
          radius: Math.max(2, curRadiusPx * 0.14),
          life: 0,
          maxLife: 0.35,
        });
        if (this.puffs.length > MAX_ROLL_PUFFS) {
          this.puffs.splice(0, this.puffs.length - MAX_ROLL_PUFFS);
        }
      }
    }

    const finalPos = clampToSnowfieldNorm(curX, curY, curRadiusPx, bounds);
    ball.nx = finalPos.nx;
    ball.ny = finalPos.ny;
    return { movedDist: totalMovedDist, clampedX: finalPos.clampedX, clampedY: finalPos.clampedY };
  }

  onPointerMove(point: PointerPoint, viewport: Viewport): void {
    if (this.activeToolAction && this.activeToolAction.pointerId === point.pointerId) {
      if (this.activeToolAction.tool === "accessory") {
        this.updateAccessoryPreview(point, viewport);
      }
      return;
    }

    const bounds = computeSnowfieldBounds(viewport);

    if (this.activeDrag && this.activeDrag.pointerId === point.pointerId) {
      const drag = this.activeDrag;
      const ball = this.balls.find((b) => b.id === drag.ballId);
      if (!ball) return;

      const targetX = point.x + drag.offsetX;
      const targetY = point.y + drag.offsetY;
      const originRadiusPx = radiusNormToPx(drag.originRadiusNorm, bounds);
      const liftClamped = clampDragToViewportNorm(targetX, targetY, originRadiusPx, bounds);

      // Evaluate stack intent strictly from pointer/snowfield horizon and upper target contact
      // (NEVER from upward delta on open snowfield).
      const originProxy: Snowball = { ...ball, radiusNorm: drag.originRadiusNorm };
      const stackTarget = findStackTarget(
        originProxy,
        { x: liftClamped.clampedX, y: liftClamped.clampedY, radius: originRadiusPx },
        this.balls,
        this.snowmen,
        bounds,
      );
      const aboveSnowfield =
        point.y < bounds.topY || liftClamped.clampedY < bounds.topY + originRadiusPx * 0.35;

      if (drag.mode === "roll_existing" && (aboveSnowfield || stackTarget !== null)) {
        // Transition cleanly to lift_stack: preserve pre-drag radius & roll back accidental tracks/carving
        drag.mode = "lift_stack";
        ball.radiusNorm = drag.originRadiusNorm;
        ball.rollAngle = drag.originRollAngle;
        ball.rollX = drag.originRollX;
        ball.rollY = drag.originRollY;
        this.tracks.length = 0;
        this.tracks.push(...drag.preSnapshot.tracks);
        this.surface.restoreState(drag.preSnapshot.surfaceState);
        drag.lastPtrX = null;
        drag.lastPtrY = null;
        drag.lastTrackX = null;
        drag.lastTrackY = null;
      }

      if (drag.mode === "lift_stack") {
        if (Math.abs(liftClamped.nx - ball.nx) > 1e-4 || Math.abs(liftClamped.ny - ball.ny) > 1e-4) {
          drag.moved = true;
        }
        ball.nx = liftClamped.nx;
        ball.ny = liftClamped.ny;

        if (stackTarget !== null) {
          const isValid =
            stackTarget.alignment === "balanced" &&
            (stackTarget.kind === "ball"
              ? canStackOn(ball.radiusNorm, stackTarget.ball.radiusNorm)
              : stackTarget.snowman.tiers.length < MAX_SNOWMAN_TIERS &&
                canStackOn(
                  ball.radiusNorm,
                  stackTarget.snowman.tiers[stackTarget.snowman.tiers.length - 1]!.radiusNorm,
                ));
          this._stackPreview = {
            x: stackTarget.topScreen.x,
            y: isValid
              ? stackTarget.topScreen.y -
                (stackTarget.topScreen.radius + originRadiusPx) * STACK_OVERLAP_FACTOR
              : stackTarget.topScreen.y - stackTarget.topScreen.radius * 0.65,
            radius: originRadiusPx,
            valid: isValid,
          };
        } else {
          this._stackPreview = null;
        }
        return;
      }

      // Ground rolling mode: roll freely in any direction with swept collision & valid-only growth
      this._stackPreview = null;
      const ptr = clampPointerToSnowfield(point.x, point.y, bounds);
      if (drag.lastPtrX === null || drag.lastPtrY === null) {
        // Re-anchor cleanly after viewport resize/rotation without phantom growth
        drag.lastPtrX = ptr.x;
        drag.lastPtrY = ptr.y;
        const screen = snowballToScreen(ball, bounds);
        drag.offsetX = screen.x - point.x;
        drag.offsetY = screen.y - point.y;
        drag.lastTrackX = screen.x;
        drag.lastTrackY = screen.y;
        return;
      }

      const ptrDx = ptr.x - drag.lastPtrX;
      const ptrDy = ptr.y - drag.lastPtrY;
      drag.lastPtrX = ptr.x;
      drag.lastPtrY = ptr.y;

      if (Math.hypot(ptrDx, ptrDy) <= 1e-6) {
        return;
      }

      const obstacles = this.collectGroundObstacles(bounds, ball.id);
      const swept = this.advanceSweptGroundRoll(ball, targetX, targetY, bounds, obstacles, drag);
      if (swept.movedDist > 1e-5) {
        drag.moved = true;
      }
      return;
    }

    if (this.activeRoll && this.activeRoll.pointerId === point.pointerId) {
      const roll = this.activeRoll;
      // Measure pointer clamping to fixed snowfield bounds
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

      const obstacles = this.collectGroundObstacles(bounds, null);

      if (roll.ball === null && roll.traveledPx >= MIN_ROLL_ACTIVATION_PX) {
        const initRadiusPx = radiusNormToPx(MIN_RADIUS_NORM, bounds);
        // Spawn ball at the activation point along the segment (not jumping past obstacles)
        const preFrac =
          deltaDist > 1e-6 ? Math.max(0, MIN_ROLL_ACTIVATION_PX - prevTraveled) / deltaDist : 0;
        const spawnX = prevPtrX + dx * preFrac;
        const spawnY = prevPtrY + dy * preFrac;
        const startPos = clampToSnowfieldNorm(spawnX, spawnY, initRadiusPx, bounds);
        const ballId = this.nextBallId++;
        roll.ball = {
          id: ballId,
          nx: startPos.nx,
          ny: startPos.ny,
          radiusNorm: MIN_RADIUS_NORM,
          rollAngle: 0,
          rollX: 0,
          rollY: 0,
          shapeSeed: ballId,
        };
        roll.lastTrackX = startPos.clampedX;
        roll.lastTrackY = startPos.clampedY;
      }

      if (roll.ball) {
        if (obstacles.length === 0) {
          // Fast unobstructed path: exact path-length invariance even along screen borders
          if (effectiveDeltaPx > 0) {
            const growth = (effectiveDeltaPx / bounds.minSide) * GROWTH_PER_NORM_DIST;
            roll.ball.radiusNorm = Math.min(MAX_RADIUS_NORM, roll.ball.radiusNorm + growth);
          }
          const updatedRadiusPx = radiusNormToPx(roll.ball.radiusNorm, bounds);
          const updatedPos = clampToSnowfieldNorm(ptr.x, ptr.y, updatedRadiusPx, bounds);
          roll.ball.nx = updatedPos.nx;
          roll.ball.ny = updatedPos.ny;
          if (effectiveDeltaPx > 0) {
            const scale = effectiveDeltaPx / deltaDist;
            this.advanceDirectionalRoll(roll.ball, dx * scale, dy * scale, updatedRadiusPx);
          }
          if (roll.lastTrackX === null || roll.lastTrackY === null) {
            roll.lastTrackX = updatedPos.clampedX;
            roll.lastTrackY = updatedPos.clampedY;
          } else {
            const trackDist = Math.hypot(
              updatedPos.clampedX - roll.lastTrackX,
              updatedPos.clampedY - roll.lastTrackY,
            );
            if (trackDist >= 4) {
              this.recordRollTrackAndSurface(
                roll.lastTrackX,
                roll.lastTrackY,
                updatedPos.clampedX,
                updatedPos.clampedY,
                roll.ball.radiusNorm,
                updatedRadiusPx,
                bounds,
              );
              roll.lastTrackX = updatedPos.clampedX;
              roll.lastTrackY = updatedPos.clampedY;
            }
          }
          roll.puffAccumPx += effectiveDeltaPx;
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
        } else {
          // Obstacles present: swept collision + valid-only growth, rotation, tracks & puffs
          this.advanceSweptGroundRoll(roll.ball, ptr.x, ptr.y, bounds, obstacles, roll);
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
          kind: this._selectedMold,
          nx: ptr.x / bounds.width,
          ny: (ptr.y - bounds.topY) / bounds.height,
          scaleNorm: DUCK_SCALE_NORM,
          moldProgress: 0,
        });
        this.emitDust(ptr.x, ptr.y, bounds, 10);
        return;
      }

      if (action.tool === "accessory") {
        this._accessoryPreview = null;
        if (this.placedAccessories.length >= MAX_PLACED_ACCESSORIES) {
          return;
        }
        const host = this.findAccessoryHost(
          point.x,
          point.y,
          bounds,
          point.pointerType,
          this._selectedAccessory,
        );
        if (!host) {
          return;
        }
        this.pushSnapshot(this.captureSnapshot());
        this.placedAccessories.push({
          id: this.nextAccessoryId++,
          kind: this._selectedAccessory,
          hostKind: host.hostKind,
          hostId: host.hostId,
          relX: host.relX,
          relY: host.relY,
          flipX: host.flipX,
        });
        this.emitDust(
          host.hostX + host.relX * host.scale,
          host.hostY + host.relY * host.scale,
          bounds,
          5,
        );
        return;
      }

      if (action.tool === "erase") {
        // 1. Erase individual placed accessory first
        const acc = this.hitTestPlacedAccessory(point.x, point.y, bounds, point.pointerType);
        if (acc) {
          const pos = this.resolveAccessoryScreen(acc, bounds);
          this.pushSnapshot(this.captureSnapshot());
          const idx = this.placedAccessories.indexOf(acc);
          if (idx >= 0) this.placedAccessories.splice(idx, 1);
          if (pos) this.emitDust(pos.x, pos.y, bounds, 6);
          return;
        }

        // 2. Erase snowman and cascade-remove all accessories attached to its tiers
        const snowman = hitTestSnowman(point.x, point.y, this.snowmen, bounds, point.pointerType);
        if (snowman) {
          this.pushSnapshot(this.captureSnapshot());
          const tierIds = new Set(snowman.tiers.map((t) => t.id));
          this.removeAccessoriesForHosts("ball", tierIds);
          const idx = this.snowmen.indexOf(snowman);
          if (idx >= 0) this.snowmen.splice(idx, 1);
          const tiers = snowmanTiersToScreen(snowman, bounds);
          const base = tiers[0];
          if (base) this.emitDust(base.x, base.y, bounds, 14);
          return;
        }

        // 3. Erase mold (duck or poop) and cascade-remove its attached accessories
        const duck = this.hitTestDuck(point.x, point.y, bounds, point.pointerType);
        if (duck) {
          this.pushSnapshot(this.captureSnapshot());
          this.removeAccessoriesForHosts("mold", new Set([duck.id]));
          const idx = this.ducks.indexOf(duck);
          if (idx >= 0) this.ducks.splice(idx, 1);
          const screen = duckToScreen(duck, bounds);
          this.emitDust(screen.x, screen.y, bounds, 10);
          return;
        }

        // 4. Erase loose ball and cascade-remove its attached accessories
        const ball = this.hitTestBall(point.x, point.y, bounds, point.pointerType);
        if (ball) {
          this.pushSnapshot(this.captureSnapshot());
          this.removeAccessoriesForHosts("ball", new Set([ball.id]));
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
      this._stackPreview = null;

      const dragged = this.balls.find((b) => b.id === drag.ballId);
      if (!dragged) return;

      // Rolling an existing ball on the ground NEVER triggers stack/collapse on release
      if (drag.mode === "roll_existing") {
        if (drag.moved) {
          this.pushSnapshot(drag.preSnapshot);
        }
        const screen = snowballToScreen(dragged, bounds);
        const clamped = clampToSnowfieldNorm(screen.x, screen.y, screen.radius, bounds);
        dragged.nx = clamped.nx;
        dragged.ny = clamped.ny;
        return;
      }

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
      this._accessoryPreview = null;
      return;
    }

    if (this.activeDrag && this.activeDrag.pointerId === pointerId) {
      const drag = this.activeDrag;
      const ball = this.balls.find((b) => b.id === drag.ballId);
      if (ball) {
        ball.nx = drag.originNx;
        ball.ny = drag.originNy;
        ball.radiusNorm = drag.originRadiusNorm;
        ball.rollAngle = drag.originRollAngle;
        ball.rollX = drag.originRollX;
        ball.rollY = drag.originRollY;
      }
      this.tracks.length = 0;
      this.tracks.push(...drag.preSnapshot.tracks);
      this.surface.restoreState(drag.preSnapshot.surfaceState);
      this.activeDrag = null;
      this._stackPreview = null;
      return;
    }

    if (this.activeRoll && this.activeRoll.pointerId === pointerId) {
      // Roll back tracks & snow surface carved during the cancelled roll; do not push Undo history
      this.tracks.length = 0;
      this.tracks.push(...this.activeRoll.preSnapshot.tracks);
      this.surface.restoreState(this.activeRoll.preSnapshot.surfaceState);
      this.activeRoll = null;
    }
  }

  /** Prevents phantom roll distance or drag offset jumps when viewport resizes/rotates mid-gesture. */
  onViewportResize(): void {
    this._accessoryPreview = null;
    if (this.activeRoll) {
      this.activeRoll.lastPtrX = null;
      this.activeRoll.lastPtrY = null;
      this.activeRoll.lastTrackX = null;
      this.activeRoll.lastTrackY = null;
    }
    if (this.activeDrag) {
      this.activeDrag.offsetX = 0;
      this.activeDrag.offsetY = 0;
      this.activeDrag.lastPtrX = null;
      this.activeDrag.lastPtrY = null;
      this.activeDrag.lastTrackX = null;
      this.activeDrag.lastTrackY = null;
      this._stackPreview = null;
    }
  }

  update(dt: number): void {
    if (dt <= 0) return;

    // Passive snowfall fills carved grooves & accumulates smoothly (including around snowman/duck feet)
    const anchors: Array<{ nx: number; ny: number }> = [];
    for (const sm of this.snowmen) {
      anchors.push({ nx: sm.baseNx, ny: sm.baseNy });
    }
    for (const d of this.ducks) {
      anchors.push({ nx: d.nx, ny: d.ny });
    }
    this.surface.update(dt, anchors);

    // Smoothly fade carved snow tracks as falling snow fills the grooves
    const trackFade = GROOVE_RECOVERY_RATE * 1.45 * dt;
    for (let i = this.tracks.length - 1; i >= 0; i -= 1) {
      const seg = this.tracks[i]!;
      const nextAlpha = (seg.alpha ?? 1) - trackFade;
      if (nextAlpha <= 0.02) {
        this.tracks.splice(i, 1);
      } else {
        seg.alpha = nextAlpha;
      }
    }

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
