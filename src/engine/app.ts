import {
  createIdlePointerState,
  createViewport,
  toggleSceneId,
  type PointerPoint,
  type PointerState,
  type Scene,
  type SceneId,
  type Viewport,
} from "./scene.ts";
import type { AccessoryKind, OutdoorTool, SnowMoldKind } from "../scenes/accessories.ts";
import { IndoorScene } from "../scenes/indoor.ts";
import { OutdoorScene } from "../scenes/outdoor.ts";

/** Maximum simulation delta time per frame (seconds) to avoid tab-switch spikes. */
export const MAX_DT_SEC = 0.05;

/** Duration of the cross-fade veil when switching scenes (seconds). */
export const TRANSITION_DURATION_SEC = 0.25;

/**
 * Pure TypeScript simulation & scene manager (unit-testable without a browser).
 */
export class Engine {
  private _viewport: Viewport;
  private _activeScene: SceneId = "indoor";
  readonly indoor: IndoorScene;
  readonly outdoor: OutdoorScene;
  private lastTimestampMs: number | null = null;
  private _elapsedSec = 0;
  private _frameCount = 0;
  private _transitionProgress = 1;
  private readonly _pointer: PointerState = createIdlePointerState();

  constructor(cssWidth: number, cssHeight: number, dpr: number) {
    this._viewport = createViewport(cssWidth, cssHeight, dpr);
    this.indoor = new IndoorScene();
    this.outdoor = new OutdoorScene();
  }

  get viewport(): Viewport {
    return this._viewport;
  }

  get activeScene(): SceneId {
    return this._activeScene;
  }

  get frameCount(): number {
    return this._frameCount;
  }

  get elapsedSec(): number {
    return this._elapsedSec;
  }

  get transitionProgress(): number {
    return this._transitionProgress;
  }

  get pointer(): Readonly<PointerState> {
    return this._pointer;
  }

  private currentScene(): Scene {
    return this._activeScene === "indoor" ? this.indoor : this.outdoor;
  }

  resize(cssWidth: number, cssHeight: number, dpr: number): Viewport {
    const prev = this._viewport;
    this._viewport = createViewport(cssWidth, cssHeight, dpr);
    if (prev.cssWidth !== this._viewport.cssWidth || prev.cssHeight !== this._viewport.cssHeight) {
      this.indoor.resetStrokeSegment();
      this.outdoor.onViewportResize();
    }
    return this._viewport;
  }

  setScene(scene: SceneId): boolean {
    if (this._activeScene === scene) {
      return false;
    }
    if (this._pointer.active && this._pointer.pointerId !== null) {
      this.handlePointerCancel(this._pointer.pointerId);
    }
    this.outdoor.world.clearAccessoryPreview();
    this._activeScene = scene;
    this._transitionProgress = 0;
    return true;
  }

  toggleScene(): SceneId {
    const next = toggleSceneId(this._activeScene);
    this.setScene(next);
    return next;
  }

  triggerIndoorBreath(): boolean {
    if (this._activeScene !== "indoor") {
      return false;
    }
    this.indoor.triggerBreath();
    return true;
  }

  get outdoorTool(): OutdoorTool {
    return this.outdoor.world.tool;
  }

  get outdoorMold(): SnowMoldKind {
    return this.outdoor.world.selectedMold;
  }

  get outdoorAccessory(): AccessoryKind {
    return this.outdoor.world.selectedAccessory;
  }

  get canUndoOutdoor(): boolean {
    return this.outdoor.world.canUndo;
  }

  setOutdoorTool(tool: OutdoorTool): void {
    this.outdoor.world.setTool(tool);
  }

  setOutdoorMold(kind: SnowMoldKind): void {
    this.outdoor.world.setSelectedMold(kind);
  }

  setOutdoorAccessory(kind: AccessoryKind): void {
    this.outdoor.world.setSelectedAccessory(kind);
  }

  undoOutdoor(): boolean {
    if (this._activeScene !== "outdoor") {
      return false;
    }
    return this.outdoor.world.undo();
  }

  /** Resets the previous frame timestamp (used when resuming from a hidden tab). */
  resetTimestamp(): void {
    this.lastTimestampMs = null;
  }

  /** Computes clamped delta time in seconds from a requestAnimationFrame timestamp. */
  advanceTimestamp(timestampMs: number): number {
    if (!Number.isFinite(timestampMs)) {
      return 0;
    }

    const dt =
      this.lastTimestampMs !== null && timestampMs > this.lastTimestampMs
        ? Math.min((timestampMs - this.lastTimestampMs) / 1000, MAX_DT_SEC)
        : 0;

    this.lastTimestampMs = timestampMs;
    return dt;
  }

  update(dt: number): void {
    const safeDt = Number.isFinite(dt) && dt > 0 ? Math.min(dt, MAX_DT_SEC) : 0;

    this._elapsedSec += safeDt;
    this._frameCount += 1;

    if (this._transitionProgress < 1) {
      this._transitionProgress = Math.min(
        1,
        this._transitionProgress + safeDt / TRANSITION_DURATION_SEC,
      );
    }

    this.currentScene().update(safeDt);
  }

  handlePointerDown(point: PointerPoint): boolean {
    if (!point.isPrimary || this._pointer.active) {
      return false;
    }
    this._pointer.active = true;
    this._pointer.pointerId = point.pointerId;
    this._pointer.pointerType = point.pointerType;
    this._pointer.x = point.x;
    this._pointer.y = point.y;
    this._pointer.startX = point.x;
    this._pointer.startY = point.y;
    this._pointer.lastX = point.x;
    this._pointer.lastY = point.y;

    this.currentScene().onPointerDown(point, this._viewport);
    return true;
  }

  handlePointerHover(point: PointerPoint): void {
    if (this._activeScene === "outdoor" && !this._pointer.active) {
      this.outdoor.world.updateAccessoryPreview(point, this._viewport);
    }
  }

  clearPointerHover(): void {
    this.outdoor.world.clearAccessoryPreview();
  }

  handlePointerMove(point: PointerPoint): boolean {
    if (!this._pointer.active || this._pointer.pointerId !== point.pointerId) {
      return false;
    }
    this._pointer.lastX = this._pointer.x;
    this._pointer.lastY = this._pointer.y;
    this._pointer.x = point.x;
    this._pointer.y = point.y;

    this.currentScene().onPointerMove(point, this._viewport);
    return true;
  }

  handlePointerUp(point: PointerPoint): boolean {
    if (!this._pointer.active || this._pointer.pointerId !== point.pointerId) {
      return false;
    }
    this._pointer.lastX = this._pointer.x;
    this._pointer.lastY = this._pointer.y;
    this._pointer.x = point.x;
    this._pointer.y = point.y;

    this.currentScene().onPointerUp(point, this._viewport);
    this.resetPointer();
    return true;
  }

  handlePointerCancel(pointerId: number): boolean {
    if (!this._pointer.active || this._pointer.pointerId !== pointerId) {
      return false;
    }
    this.currentScene().onPointerCancel(pointerId);
    this.resetPointer();
    return true;
  }

  private resetPointer(): void {
    this._pointer.active = false;
    this._pointer.pointerId = null;
    this._pointer.pointerType = null;
  }

  render(ctx: CanvasRenderingContext2D): void {
    const vp = this._viewport;
    ctx.setTransform(vp.dpr, 0, 0, vp.dpr, 0, 0);

    this.currentScene().render(ctx, vp);

    if (this._transitionProgress < 1) {
      const alpha = Math.max(0, Math.min(1, 1 - this._transitionProgress)) * 0.45;
      ctx.fillStyle = `rgba(12, 20, 36, ${alpha.toFixed(3)})`;
      ctx.fillRect(0, 0, vp.cssWidth, vp.cssHeight);
    }
  }
}
