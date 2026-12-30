import type { SnowfieldBounds } from "./snowBall.ts";

export type OutdoorTool = "snow" | "duck" | "accessory" | "erase";

export type SnowMoldKind = "duck" | "poop";

export type AccessoryKind = "eyes" | "carrot" | "buttons" | "scarf" | "hat" | "arms";

export type AccessoryHostKind = "ball" | "mold";

export interface PlacedAccessory {
  readonly id: number;
  readonly kind: AccessoryKind;
  readonly hostKind: AccessoryHostKind;
  /** Snowball ID (loose, stacked tier, or falling) or SnowDuck/mold ID. */
  readonly hostId: number;
  /** Offset from host center normalized by host radius/size so resize/rotation stays exact. */
  readonly relX: number;
  readonly relY: number;
  /** Orientation sign (+1 right, -1 left) for directional accessories like twig arms & carrot. */
  readonly flipX: 1 | -1;
}

export interface AccessoryPreview {
  readonly kind: AccessoryKind;
  readonly hostKind: AccessoryHostKind;
  readonly hostId: number;
  readonly x: number;
  readonly y: number;
  readonly scale: number;
  readonly flipX: 1 | -1;
}

/** High safety ceiling solely to protect Canvas 2D frame rate/memory; no per-type or per-tier caps. */
export const MAX_PLACED_ACCESSORIES = 200;

export interface SnowDuck {
  readonly id: number;
  readonly kind?: SnowMoldKind;
  nx: number;
  ny: number;
  scaleNorm: number;
  /** 0..0.45 = mold compressing snow, 0.45..1 = mold lifting off leaving molded snow sculpture. */
  moldProgress: number;
}

export interface SnowDuckScreen {
  readonly x: number;
  readonly y: number;
  readonly size: number;
}

export const DUCK_MOLD_DURATION_SEC = 0.55;
export const DUCK_SCALE_NORM = 0.045;
export const DUCK_MIN_SIZE_PX = 18;
export const DUCK_MAX_SIZE_PX = 38;
export const MAX_SNOW_DUCKS = 16;

export function isOutdoorTool(value: string): value is OutdoorTool {
  return value === "snow" || value === "duck" || value === "accessory" || value === "erase";
}

export function isSnowMoldKind(value: string): value is SnowMoldKind {
  return value === "duck" || value === "poop";
}

export function isAccessoryKind(value: string): value is AccessoryKind {
  return (
    value === "eyes" ||
    value === "carrot" ||
    value === "buttons" ||
    value === "scarf" ||
    value === "hat" ||
    value === "arms"
  );
}

export function duckSizePx(scaleNorm: number, bounds: SnowfieldBounds): number {
  return Math.max(DUCK_MIN_SIZE_PX, Math.min(DUCK_MAX_SIZE_PX, scaleNorm * bounds.minSide));
}

export function duckToScreen(duck: SnowDuck, bounds: SnowfieldBounds): SnowDuckScreen {
  const size = duckSizePx(duck.scaleNorm, bounds);
  const minX = Math.min(bounds.width * 0.5, size);
  const maxX = Math.max(minX, bounds.width - size);
  const minY = bounds.topY + Math.min(bounds.height * 0.5, size * 0.65);
  const maxY = Math.max(minY, bounds.bottomY - size * 0.6);

  const rawX = duck.nx * bounds.width;
  const rawY = bounds.topY + duck.ny * bounds.height;

  return {
    x: Math.max(minX, Math.min(maxX, rawX)),
    y: Math.max(minY, Math.min(maxY, rawY)),
    size,
  };
}
