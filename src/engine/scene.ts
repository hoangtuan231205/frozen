export type SceneId = "indoor" | "outdoor";

export type Orientation = "portrait" | "landscape";

export type PointerType = "mouse" | "touch" | "pen";

export interface Viewport {
  readonly cssWidth: number;
  readonly cssHeight: number;
  readonly dpr: number;
  readonly backingWidth: number;
  readonly backingHeight: number;
  readonly orientation: Orientation;
}

export interface PointerPoint {
  readonly pointerId: number;
  readonly x: number;
  readonly y: number;
  readonly pressure: number;
  readonly pointerType: PointerType;
  readonly isPrimary: boolean;
}

export interface PointerState {
  active: boolean;
  pointerId: number | null;
  pointerType: PointerType | null;
  x: number;
  y: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
}

export interface Scene {
  elapsed: number;
  update(dt: number): void;
  render(ctx: CanvasRenderingContext2D, viewport: Viewport): void;
  onPointerDown(point: PointerPoint, viewport: Viewport): void;
  onPointerMove(point: PointerPoint, viewport: Viewport): void;
  onPointerUp(point: PointerPoint, viewport: Viewport): void;
  onPointerCancel(pointerId: number): void;
}

export const MIN_DPR = 1;
export const MAX_DPR = 2;
/** Pixel budget (~2560x1440) to prevent excessive Canvas 2D backing buffers on ultra-high-res displays. */
export const MAX_BACKING_PIXELS = 3_686_400;

export function isSceneId(value: string): value is SceneId {
  return value === "indoor" || value === "outdoor";
}

export function toggleSceneId(scene: SceneId): SceneId {
  return scene === "indoor" ? "outdoor" : "indoor";
}

export function normalizePointerType(raw: string): PointerType {
  if (raw === "touch" || raw === "pen") {
    return raw;
  }
  return "mouse";
}

export function createViewport(cssWidth: number, cssHeight: number, dpr: number): Viewport {
  const safeW = Number.isFinite(cssWidth) && cssWidth >= 1 ? cssWidth : 1;
  const safeH = Number.isFinite(cssHeight) && cssHeight >= 1 ? cssHeight : 1;
  let safeDpr = Number.isFinite(dpr) ? Math.min(MAX_DPR, Math.max(MIN_DPR, dpr)) : 1;

  const rawPixels = safeW * safeH * safeDpr * safeDpr;
  if (rawPixels > MAX_BACKING_PIXELS) {
    safeDpr = Math.max(MIN_DPR, Math.sqrt(MAX_BACKING_PIXELS / (safeW * safeH)));
  }

  return {
    cssWidth: safeW,
    cssHeight: safeH,
    dpr: safeDpr,
    backingWidth: Math.max(1, Math.round(safeW * safeDpr)),
    backingHeight: Math.max(1, Math.round(safeH * safeDpr)),
    orientation: safeH > safeW ? "portrait" : "landscape",
  };
}

export function createIdlePointerState(): PointerState {
  return {
    active: false,
    pointerId: null,
    pointerType: null,
    x: 0,
    y: 0,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
  };
}
