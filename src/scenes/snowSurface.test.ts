import test from "node:test";
import assert from "node:assert/strict";
import {
  INITIAL_SNOW_DEPTH,
  MAX_SNOW_DEPTH,
  MIN_SNOW_DEPTH,
  SnowSurface,
} from "./snowSurface.ts";

test("carving thins snow depth and passive snowfall smoothly fills grooves and accumulates higher", () => {
  const surface = new SnowSurface();
  assert.ok(Math.abs(surface.sampleDepth(0.5, 0.5) - INITIAL_SNOW_DEPTH) < 1e-6);

  // Carve a groove across the center of the snowfield
  const carved = surface.carveSegment(0.2, 0.5, 0.8, 0.5, 0.06, 0.08);
  assert.ok(carved > 0, "carving should scoop non-zero snow");
  const grooveDepthAfterCarve = surface.sampleDepth(0.5, 0.5);
  assert.ok(grooveDepthAfterCarve < INITIAL_SNOW_DEPTH - 0.12);
  assert.ok(grooveDepthAfterCarve >= MIN_SNOW_DEPTH);

  // Idle snowfall recovers the carved groove AND raises ambient snow depth smoothly
  const ambientBefore = surface.ambientDepth;
  for (let i = 0; i < 120; i += 1) {
    surface.update(0.05); // 6 seconds idle
  }
  const grooveAfter6s = surface.sampleDepth(0.5, 0.5);
  assert.ok(
    grooveAfter6s > grooveDepthAfterCarve + 0.12,
    `groove should recover (${grooveDepthAfterCarve} -> ${grooveAfter6s})`,
  );
  assert.ok(
    surface.ambientDepth > ambientBefore + 0.05,
    `ambient snow should accumulate (${ambientBefore} -> ${surface.ambientDepth})`,
  );
  assert.ok(surface.ambientDepth <= MAX_SNOW_DEPTH);

  // Long idle period must clamp cleanly at MAX_SNOW_DEPTH without overshoot
  for (let i = 0; i < 600; i += 1) {
    surface.update(0.05);
  }
  assert.ok(surface.ambientDepth <= MAX_SNOW_DEPTH + 1e-6);
  assert.ok(surface.sampleDepth(0.5, 0.5) <= MAX_SNOW_DEPTH + 1e-6);
  assert.ok(surface.sampleDepth(0.5, 0.5) > INITIAL_SNOW_DEPTH + 0.3);
});

test("snowfall builds gentle drift around snowman/duck feet and clone/restore works for Undo", () => {
  const surface = new SnowSurface();
  const snapBefore = surface.cloneState();

  surface.carveSegment(0.25, 0.6, 0.55, 0.6, 0.05, 0.07);
  const depthCarved = surface.sampleDepth(0.4, 0.6);
  assert.ok(depthCarved < INITIAL_SNOW_DEPTH - 0.1);

  // Simulate snowfall with an anchor at (0.7, 0.7)
  for (let i = 0; i < 100; i += 1) {
    surface.update(0.05, [{ nx: 0.7, ny: 0.7, radiusNorm: 0.05 }]);
  }
  const depthNearFoot = surface.sampleDepth(0.7, 0.72);
  const depthFarAway = surface.sampleDepth(0.1, 0.2);
  assert.ok(
    depthNearFoot >= depthFarAway,
    `snow near object foot (${depthNearFoot}) should accumulate at least as much as open ground (${depthFarAway})`,
  );

  // Restore snapshot -> exact pre-carve state
  surface.restoreState(snapBefore);
  assert.ok(Math.abs(surface.sampleDepth(0.4, 0.6) - INITIAL_SNOW_DEPTH) < 1e-6);
  assert.ok(Math.abs(surface.ambientDepth - INITIAL_SNOW_DEPTH) < 1e-6);
});
