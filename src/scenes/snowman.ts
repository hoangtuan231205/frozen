import type { PointerPoint } from "../engine/scene.ts";
import type { SnowmanAccessories } from "./accessories.ts";
import type { Snowball, SnowballScreen, SnowfieldBounds } from "./snowBall.ts";
import { radiusNormToPx, snowballToScreen } from "./snowBall.ts";

/** Vertical overlap ratio so stacked tiers nestle naturally into each other. */
export const STACK_OVERLAP_FACTOR = 0.84;

/** Maximum allowed tiers in a snowman (2 or 3 tiers). */
export const MAX_SNOWMAN_TIERS = 3;

/** Tolerance for comparing equal radii (allows top === below without float noise). */
export const STACK_SIZE_EPSILON = 1e-5;

/** Gravity in normalized viewport-height units per second^2 for falling snowballs. */
export const FALL_GRAVITY_RATIO = 2.6;

export interface Snowman {
  readonly id: number;
  baseNx: number;
  baseNy: number;
  readonly tiers: Snowball[];
  readonly accessories: SnowmanAccessories;
  settleProgress: number;
}

export interface SnowmanTierScreen {
  readonly ball: Snowball;
  readonly x: number;
  readonly y: number;
  readonly radius: number;
}

export interface FallingBall {
  readonly ball: Snowball;
  nx: number;
  /** Vertical position normalized to full viewport height (0 = top, 1 = bottom). */
  yRatio: number;
  vxNorm: number;
  vyRatio: number;
  /** Landing position inside snowfield [0..1]. */
  targetNy: number;
  bounced: boolean;
}

export interface SnowDustParticle {
  nx: number;
  yRatio: number;
  vxNorm: number;
  vyRatio: number;
  radiusPx: number;
  life: number;
  maxLife: number;
}

export type StackAlignment = "balanced" | "off_center";

export type StackTarget =
  | {
      readonly kind: "ball";
      readonly ball: Snowball;
      readonly topScreen: SnowballScreen;
      readonly alignment: StackAlignment;
    }
  | {
      readonly kind: "snowman";
      readonly snowman: Snowman;
      readonly topScreen: SnowballScreen;
      readonly alignment: StackAlignment;
    };

/**
 * Size rule: upper tier must NOT be larger than the tier directly below it; equal is allowed.
 * Examples: 40 -> 25 -> 20 (true), 40 -> 25 -> 25 (true), 40 -> 25 -> 30 (false).
 */
export function canStackOn(topRadiusNorm: number, belowRadiusNorm: number): boolean {
  return topRadiusNorm <= belowRadiusNorm + STACK_SIZE_EPSILON;
}

/**
 * Computes auto-centered screen positions for all tiers of an assembled snowman.
 * Anchored mathematically to the base so resize/rotation preserves the stack cleanly.
 */
export function snowmanTiersToScreen(
  snowman: Snowman,
  bounds: SnowfieldBounds,
): SnowmanTierScreen[] {
  const result: SnowmanTierScreen[] = [];
  const baseBall = snowman.tiers[0];
  if (!baseBall) return result;

  const baseAnchor: Snowball = {
    ...baseBall,
    nx: snowman.baseNx,
    ny: snowman.baseNy,
  };
  const baseScreen = snowballToScreen(baseAnchor, bounds);
  result.push({
    ball: baseBall,
    x: baseScreen.x,
    y: baseScreen.y,
    radius: baseScreen.radius,
  });

  for (let i = 1; i < snowman.tiers.length; i += 1) {
    const prev = result[i - 1]!;
    const tierBall = snowman.tiers[i]!;
    const radius = radiusNormToPx(tierBall.radiusNorm, bounds);
    const y = prev.y - (prev.radius + radius) * STACK_OVERLAP_FACTOR;
    result.push({
      ball: tierBall,
      x: prev.x,
      y,
      radius,
    });
  }

  return result;
}

/**
 * Finds the best candidate loose ball or snowman top tier underneath a dropped snowball.
 * Distinguishes:
 * - "balanced": within snap/balance threshold from above (eligible to stack if size valid)
 * - "off_center": physically touching from above (dist < r_top + r_dragged, y < topY) but dx > maxBalancedDx (causes collapse)
 * - null: dropped in empty space (no contact from above -> free rest/fall)
 */
export function findStackTarget(
  dragged: Snowball,
  draggedScreen: SnowballScreen,
  looseBalls: readonly Snowball[],
  snowmen: readonly Snowman[],
  bounds: SnowfieldBounds,
): StackTarget | null {
  let bestBalanced: StackTarget | null = null;
  let bestBalancedScore = Number.POSITIVE_INFINITY;
  let bestOffCenter: StackTarget | null = null;
  let bestOffCenterScore = Number.POSITIVE_INFINITY;

  const evaluateCandidate = (
    topScreen: SnowballScreen,
    maxBalancedYOffsetRatio: number,
    maxOffCenterYOffsetRatio: number,
    makeCandidate: (alignment: StackAlignment) => StackTarget,
  ): void => {
    const maxBalancedDx = topScreen.radius * 0.95 + draggedScreen.radius * 0.45;
    const dx = Math.abs(draggedScreen.x - topScreen.x);

    const minY = topScreen.y - (topScreen.radius + draggedScreen.radius) * 1.45;
    const maxBalancedY = topScreen.y + topScreen.radius * maxBalancedYOffsetRatio;

    if (dx <= maxBalancedDx && draggedScreen.y >= minY && draggedScreen.y <= maxBalancedY) {
      const idealY = topScreen.y - (topScreen.radius + draggedScreen.radius) * STACK_OVERLAP_FACTOR;
      const score = Math.hypot(draggedScreen.x - topScreen.x, draggedScreen.y - idealY);
      if (score < bestBalancedScore) {
        bestBalancedScore = score;
        bestBalanced = makeCandidate("balanced");
      }
      return;
    }

    // Contact from above beyond balance threshold -> unstable off-center hit.
    // Uses consistent from-above threshold so side contact (e.g. 1px above center) never triggers preview/bounce.
    const maxOffCenterY = topScreen.y + topScreen.radius * maxOffCenterYOffsetRatio;
    const centerDist = Math.hypot(draggedScreen.x - topScreen.x, draggedScreen.y - topScreen.y);
    if (draggedScreen.y <= maxOffCenterY && centerDist < topScreen.radius + draggedScreen.radius) {
      if (centerDist < bestOffCenterScore) {
        bestOffCenterScore = centerDist;
        bestOffCenter = makeCandidate("off_center");
      }
    }
  };

  for (const ball of looseBalls) {
    if (ball.id === dragged.id) continue;
    const topScreen = snowballToScreen(ball, bounds);
    // Require center strictly above target ball center (-0.12*r) for BOTH balanced and off-center
    evaluateCandidate(topScreen, -0.12, -0.12, (alignment) => ({
      kind: "ball",
      ball,
      topScreen,
      alignment,
    }));

    // Oversized ball dropped directly overlapping a smaller loose ball from above -> collapse, never pass through
    if (
      !canStackOn(dragged.radiusNorm, ball.radiusNorm) &&
      draggedScreen.y <= topScreen.y - topScreen.radius * 0.12 &&
      draggedScreen.y - draggedScreen.radius * 0.55 < topScreen.y
    ) {
      const centerDist = Math.hypot(draggedScreen.x - topScreen.x, draggedScreen.y - topScreen.y);
      if (centerDist < topScreen.radius + draggedScreen.radius * 0.94 && centerDist < bestOffCenterScore) {
        bestOffCenterScore = centerDist;
        bestOffCenter = { kind: "ball", ball, topScreen, alignment: "off_center" };
      }
    }
  }

  for (const snowman of snowmen) {
    const tiers = snowmanTiersToScreen(snowman, bounds);
    const top = tiers[tiers.length - 1];
    const base = tiers[0];
    if (!top || !base) continue;
    const topScreen: SnowballScreen = { x: top.x, y: top.y, radius: top.radius };
    evaluateCandidate(topScreen, 0.25, -0.12, (alignment) => ({
      kind: "snowman",
      snowman,
      topScreen,
      alignment,
    }));

    // If a large or off-center ball is dropped from above onto/overlapping ANY tier of an existing snowman
    // (including when a large ball's center is lower than top.y because of its large radius), trigger real collapse
    // while ensuring horizontal ground-level contact at base.y never collapses the snowman.
    const fromAboveIntent =
      draggedScreen.y < base.y - base.radius * 0.25 &&
      draggedScreen.y - draggedScreen.radius * 0.85 < top.y;
    if (fromAboveIntent) {
      for (let i = tiers.length - 1; i >= 0; i -= 1) {
        const tier = tiers[i]!;
        const centerDist = Math.hypot(draggedScreen.x - tier.x, draggedScreen.y - tier.y);
        if (centerDist < tier.radius + draggedScreen.radius * 0.94) {
          const isOversized = !canStackOn(dragged.radiusNorm, top.ball.radiusNorm);
          const isOffCenter =
            Math.abs(draggedScreen.x - top.x) > top.radius * 0.95 + draggedScreen.radius * 0.45;
          if ((isOversized || isOffCenter) && centerDist < bestOffCenterScore) {
            bestOffCenterScore = centerDist;
            bestOffCenter = { kind: "snowman", snowman, topScreen, alignment: "off_center" };
          }
          break;
        }
      }
    }
  }

  return bestBalanced ?? bestOffCenter;
}

/**
 * Hit-tests assembled snowmen (any tier, topmost snowman first) for decorating or erasing.
 */
export function hitTestSnowman(
  x: number,
  y: number,
  snowmen: readonly Snowman[],
  bounds: SnowfieldBounds,
  pointerType: PointerPoint["pointerType"],
): Snowman | null {
  const padding = pointerType === "touch" ? 10 : 4;
  for (let i = snowmen.length - 1; i >= 0; i -= 1) {
    const snowman = snowmen[i]!;
    const tiers = snowmanTiersToScreen(snowman, bounds);
    for (let t = tiers.length - 1; t >= 0; t -= 1) {
      const tier = tiers[t]!;
      if (Math.hypot(x - tier.x, y - tier.y) <= tier.radius + padding) {
        return snowman;
      }
    }
  }
  return null;
}

/**
 * Emits a natural radial burst of snow dust particles (for collapse or landing feedback).
 */
export function createDustBurst(
  cssX: number,
  cssY: number,
  viewportWidth: number,
  viewportHeight: number,
  count: number,
  seed: number,
): SnowDustParticle[] {
  const particles: SnowDustParticle[] = [];
  const nx = Math.max(0, Math.min(1, cssX / Math.max(1, viewportWidth)));
  const yRatio = Math.max(0, Math.min(1, cssY / Math.max(1, viewportHeight)));

  for (let i = 0; i < count; i += 1) {
    const frac = (i + 0.5) / count;
    const angle = frac * Math.PI * 2 + (seed % 7) * 0.37;
    const speedScale = 0.06 + ((i * 29 + seed * 13) % 10) * 0.014;
    particles.push({
      nx,
      yRatio,
      vxNorm: Math.cos(angle) * speedScale,
      vyRatio: Math.sin(angle) * speedScale * 0.75 - 0.09,
      radiusPx: 2.2 + ((i * 7 + seed) % 4) * 1.1,
      life: 0,
      maxLife: 0.45 + ((i * 11 + seed) % 5) * 0.08,
    });
  }

  return particles;
}
