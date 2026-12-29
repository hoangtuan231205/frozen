import test from "node:test";
import assert from "node:assert/strict";
import { Engine } from "../engine/app.ts";
import { createViewport, type PointerPoint } from "../engine/scene.ts";
import {
  computeSnowfieldBounds,
  MAX_RADIUS_NORM,
  MIN_RADIUS_NORM,
  SnowballWorld,
  snowballToScreen,
} from "./snowBall.ts";

function pt(
  x: number,
  y: number,
  pointerId = 1,
  pointerType: PointerPoint["pointerType"] = "mouse",
): PointerPoint {
  return { pointerId, x, y, pressure: 0.5, pointerType, isPrimary: true };
}

test("holding still on snowfield does not create or grow a snowball, and pressing in sky does nothing", () => {
  const vp = createViewport(1280, 720, 1);
  const world = new SnowballWorld();

  // Press in sky (y = 120 < 720 * 0.58)
  world.onPointerDown(pt(400, 120), vp);
  world.onPointerMove(pt(600, 120), vp);
  world.onPointerUp(pt(600, 120), vp);
  assert.equal(world.balls.length, 0);
  assert.equal(world.tracks.length, 0);

  // Hold still on snowfield (no movement)
  world.onPointerDown(pt(400, 560), vp);
  for (let i = 0; i < 10; i += 1) {
    world.onPointerMove(pt(400, 560), vp);
    world.update(0.05);
  }
  assert.equal(world.rollingBall, null);
  world.onPointerUp(pt(400, 560), vp);
  assert.equal(world.balls.length, 0);
  assert.equal(world.tracks.length, 0);
});

test("rolling across snowfield grows snowball by actual distance, leaves tracks, and rests on release", () => {
  const vp = createViewport(1280, 720, 1);
  const bounds = computeSnowfieldBounds(vp);
  const world = new SnowballWorld();

  world.onPointerDown(pt(240, 560), vp);
  // Short move -> forms snowball
  world.onPointerMove(pt(280, 560), vp);
  assert.ok(world.rollingBall !== null);
  const smallRadius = world.rollingBall!.radiusNorm;
  assert.ok(smallRadius > MIN_RADIUS_NORM);

  // Holding still after forming does NOT grow further
  for (let i = 0; i < 10; i += 1) {
    world.onPointerMove(pt(280, 560), vp);
    world.update(0.05);
  }
  assert.equal(world.rollingBall!.radiusNorm, smallRadius);

  // Long roll -> grows noticeably and leaves tracks
  for (let x = 310; x <= 640; x += 30) {
    world.onPointerMove(pt(x, 560), vp);
  }
  const bigRadius = world.rollingBall!.radiusNorm;
  assert.ok(bigRadius > smallRadius + 0.04, `Expected growth (${smallRadius} -> ${bigRadius})`);
  assert.ok(bigRadius <= MAX_RADIUS_NORM);
  assert.ok(world.tracks.length >= 6);

  world.onPointerUp(pt(640, 560), vp);
  assert.equal(world.rollingBall, null);
  assert.equal(world.balls.length, 1);
  const resting = snowballToScreen(world.balls[0]!, bounds);
  assert.ok(Math.abs(resting.x - 640) < 2);
  assert.ok(Math.abs(resting.y - 560) < 2);
});

test("selecting and dragging an existing snowball moves it without growing or carving tracks", () => {
  const vp = createViewport(1280, 720, 1);
  const bounds = computeSnowfieldBounds(vp);
  const world = new SnowballWorld();

  // Create one snowball at (420, 560)
  world.onPointerDown(pt(260, 560), vp);
  for (let x = 280; x <= 420; x += 20) {
    world.onPointerMove(pt(x, 560), vp);
  }
  world.onPointerUp(pt(420, 560), vp);
  assert.equal(world.balls.length, 1);

  const radiusBefore = world.balls[0]!.radiusNorm;
  const tracksBefore = world.tracks.length;

  // Select and drag snowball to (760, 610)
  world.onPointerDown(pt(420, 560, 2, "touch"), vp);
  assert.equal(world.isDragging, true);
  world.onPointerMove(pt(600, 590, 2, "touch"), vp);
  world.onPointerMove(pt(760, 610, 2, "touch"), vp);
  world.onPointerUp(pt(760, 610, 2, "touch"), vp);

  assert.equal(world.isDragging, false);
  assert.equal(world.balls.length, 1);
  assert.equal(world.balls[0]!.radiusNorm, radiusBefore);
  assert.equal(world.tracks.length, tracksBefore);

  const moved = snowballToScreen(world.balls[0]!, bounds);
  assert.ok(Math.abs(moved.x - 760) < 2);
  assert.ok(Math.abs(moved.y - 610) < 2);
});

test("pointercancel cleanly cancels rolling and restores dragged snowball position", () => {
  const vp = createViewport(390, 844, 2);
  const world = new SnowballWorld();

  // Cancel during rolling -> discards incomplete roll
  world.onPointerDown(pt(100, 650, 1, "touch"), vp);
  world.onPointerMove(pt(220, 650, 1, "touch"), vp);
  assert.ok(world.rollingBall !== null);
  world.onPointerCancel(1);
  assert.equal(world.rollingBall, null);
  assert.equal(world.balls.length, 0);

  // Create a real snowball
  world.onPointerDown(pt(100, 650, 2, "touch"), vp);
  world.onPointerMove(pt(180, 650, 2, "touch"), vp);
  world.onPointerUp(pt(180, 650, 2, "touch"), vp);
  assert.equal(world.balls.length, 1);
  const origNx = world.balls[0]!.nx;
  const origNy = world.balls[0]!.ny;

  // Start dragging then cancel -> restores original position
  world.onPointerDown(pt(180, 650, 3, "touch"), vp);
  world.onPointerMove(pt(300, 720, 3, "touch"), vp);
  world.onPointerCancel(3);
  assert.equal(world.isDragging, false);
  assert.equal(world.balls[0]!.nx, origNx);
  assert.equal(world.balls[0]!.ny, origNy);
});

test("viewport resize/rotation mid-roll prevents phantom growth and scene switch preserves state", () => {
  const engine = new Engine(390, 844, 2);
  engine.setScene("outdoor");

  // Roll snowball on portrait mobile
  engine.handlePointerDown(pt(100, 680, 1, "touch"));
  engine.handlePointerMove(pt(180, 680, 1, "touch"));
  const radiusBeforeRotate = engine.outdoor.world.rollingBall!.radiusNorm;

  // Rotate to landscape while still holding pointer
  engine.resize(844, 390, 2);
  // First move after rotation re-anchors cleanly without phantom growth
  engine.handlePointerMove(pt(500, 310, 1, "touch"));
  assert.equal(engine.outdoor.world.rollingBall!.radiusNorm, radiusBeforeRotate);

  // Finish roll
  engine.handlePointerMove(pt(560, 310, 1, "touch"));
  assert.ok(engine.outdoor.world.rollingBall!.radiusNorm > radiusBeforeRotate);
  engine.handlePointerUp(pt(560, 310, 1, "touch"));
  assert.equal(engine.outdoor.world.balls.length, 1);
  const trackCount = engine.outdoor.world.tracks.length;
  assert.ok(trackCount > 0);

  // Switch Outdoor -> Indoor -> Outdoor: state is preserved
  engine.setScene("indoor");
  engine.update(0.05);
  engine.setScene("outdoor");
  assert.equal(engine.outdoor.world.balls.length, 1);
  assert.equal(engine.outdoor.world.tracks.length, trackCount);
});
