import test from "node:test";
import assert from "node:assert/strict";
import { Engine } from "../engine/app.ts";
import { createViewport, type PointerPoint } from "../engine/scene.ts";
import {
  computeSnowfieldBounds,
  MAX_DUST_PARTICLES,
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

test("re-rolling an existing snowball on snowfield grows it and carves tracks, while lifting upward moves without growth", () => {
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

  const ballId = world.balls[0]!.id;
  const radiusAfterFirstRoll = world.balls[0]!.radiusNorm;
  const tracksAfterFirstRoll = world.tracks.length;

  // 1. Grab same snowball and roll horizontally across open snowfield -> continues growing & carving, no new ball
  world.onPointerDown(pt(420, 560, 2, "touch"), vp);
  assert.equal(world.isDragging, true);
  for (let x = 460; x <= 760; x += 30) {
    world.onPointerMove(pt(x, 580, 2, "touch"), vp);
  }
  world.onPointerUp(pt(760, 580, 2, "touch"), vp);

  assert.equal(world.isDragging, false);
  assert.equal(world.balls.length, 1);
  assert.equal(world.balls[0]!.id, ballId);
  assert.ok(
    world.balls[0]!.radiusNorm > radiusAfterFirstRoll + 0.02,
    `Expected re-roll growth (${radiusAfterFirstRoll} -> ${world.balls[0]!.radiusNorm})`,
  );
  assert.ok(
    world.tracks.length > tracksAfterFirstRoll,
    `Expected additional tracks when re-rolling (${tracksAfterFirstRoll} -> ${world.tracks.length})`,
  );
  const moved = snowballToScreen(world.balls[0]!, bounds);
  assert.ok(Math.abs(moved.x - 760) < 2);
  assert.ok(Math.abs(moved.y - 580) < 2);

  // 2. Lift the snowball upward (to stack/reposition) -> must NOT grow or carve tracks
  const radiusBeforeLift = world.balls[0]!.radiusNorm;
  const tracksBeforeLift = world.tracks.length;
  world.onPointerDown(pt(760, 580, 3, "touch"), vp);
  world.onPointerMove(pt(760, 480, 3, "touch"), vp);
  world.onPointerMove(pt(640, 470, 3, "touch"), vp);
  world.onPointerUp(pt(640, 470, 3, "touch"), vp);

  assert.equal(world.balls.length, 1);
  assert.equal(world.balls[0]!.radiusNorm, radiusBeforeLift);
  assert.equal(world.tracks.length, tracksBeforeLift);
});

test("directional rolling follows 2D vector, reverses cleanly, stops when still, and does not jump on re-touch or resize", () => {
  const engine = new Engine(1280, 720, 1);
  engine.setScene("outdoor");
  const world = engine.outdoor.world;

  // Roll right (+dx)
  engine.handlePointerDown(pt(300, 560, 1));
  for (let x = 330; x <= 480; x += 30) {
    engine.handlePointerMove(pt(x, 560, 1));
  }
  const angleAfterRight = world.rollingBall!.rollAngle;
  const rollXAfterRight = world.rollingBall!.rollX ?? 0;
  assert.ok(angleAfterRight > 0.5, `rolling right should increase rollAngle (${angleAfterRight})`);
  assert.ok(rollXAfterRight > 0.5, `rolling right should increase rollX (${rollXAfterRight})`);

  // Reverse direction left (-dx) -> rollAngle and rollX must decrease
  for (let x = 450; x >= 330; x -= 30) {
    engine.handlePointerMove(pt(x, 560, 1));
  }
  assert.ok(
    world.rollingBall!.rollAngle < angleAfterRight - 0.5,
    `reversing left should reverse rollAngle (${angleAfterRight} -> ${world.rollingBall!.rollAngle})`,
  );
  assert.ok(
    (world.rollingBall!.rollX ?? 0) < rollXAfterRight - 0.5,
    `reversing left should reverse rollX (${rollXAfterRight} -> ${world.rollingBall!.rollX})`,
  );

  // Diagonal move (+dx, +dy) updates both rollX and rollY
  const rollYBeforeDiag = world.rollingBall!.rollY ?? 0;
  engine.handlePointerMove(pt(390, 620, 1));
  assert.ok((world.rollingBall!.rollY ?? 0) > rollYBeforeDiag + 0.3);

  // Holding still freezes rollAngle, rollX, rollY
  const frozenAngle = world.rollingBall!.rollAngle;
  const frozenRollX = world.rollingBall!.rollX;
  const frozenRollY = world.rollingBall!.rollY;
  engine.handlePointerMove(pt(390, 620, 1));
  world.update(0.05);
  assert.equal(world.rollingBall!.rollAngle, frozenAngle);
  assert.equal(world.rollingBall!.rollX, frozenRollX);
  assert.equal(world.rollingBall!.rollY, frozenRollY);

  engine.handlePointerUp(pt(390, 620, 1));
  const savedAngle = world.balls[0]!.rollAngle;

  // Re-touch without moving and resize must NOT jump rollAngle
  engine.handlePointerDown(pt(390, 620, 2));
  engine.resize(844, 390, 2);
  assert.equal(world.balls[0]!.rollAngle, savedAngle);
  engine.handlePointerCancel(2);
  assert.equal(world.balls[0]!.rollAngle, savedAngle);
});

test("Undo restores snow surface depth and pointercancel reverts re-roll changes", () => {
  const vp = createViewport(1280, 720, 1);
  const world = new SnowballWorld();
  const initialDepth = world.surface.sampleDepth(0.35, 0.5);

  // Roll a ball across nx ~ 0.35
  world.onPointerDown(pt(300, 560, 1), vp);
  for (let x = 330; x <= 560; x += 30) {
    world.onPointerMove(pt(x, 560, 1), vp);
  }
  world.onPointerUp(pt(560, 560, 1), vp);
  const carvedDepth = world.surface.sampleDepth(0.35, 0.5);
  assert.ok(carvedDepth < initialDepth - 0.05);

  // Start re-rolling then pointercancel -> radius, tracks, and surface revert cleanly
  const radiusBefore = world.balls[0]!.radiusNorm;
  const tracksBefore = world.tracks.length;
  const depthRightBefore = world.surface.sampleDepth(0.55, 0.5);
  world.onPointerDown(pt(560, 560, 2), vp);
  for (let x = 600; x <= 780; x += 30) {
    world.onPointerMove(pt(x, 560, 2), vp);
  }
  assert.ok(world.balls[0]!.radiusNorm > radiusBefore);
  world.onPointerCancel(2);
  assert.equal(world.balls[0]!.radiusNorm, radiusBefore);
  assert.equal(world.tracks.length, tracksBefore);
  assert.ok(Math.abs(world.surface.sampleDepth(0.55, 0.5) - depthRightBefore) < 1e-6);

  // Undo the completed first roll -> ball removed AND snow surface depth restored
  assert.equal(world.undo(), true);
  assert.equal(world.balls.length, 0);
  assert.ok(Math.abs(world.surface.sampleDepth(0.35, 0.5) - initialDepth) < 1e-6);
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

test("edge regression: 1px move at x=1 does not spawn ball and holding still at x=0 does not grow ball", () => {
  const viewports = [
    createViewport(1280, 720, 1),
    createViewport(390, 844, 2),
    createViewport(844, 390, 2),
  ];

  for (const vp of viewports) {
    const world = new SnowballWorld();
    const y = Math.round(vp.cssHeight * 0.76);

    // 1. Press at x=1, move down 1px (< 8px threshold) -> must NOT spawn snowball
    world.onPointerDown(pt(1, y, 1, "touch"), vp);
    world.onPointerMove(pt(1, y + 1, 1, "touch"), vp);
    assert.equal(world.rollingBall, null, `${vp.cssWidth}x${vp.cssHeight}: 1px move at edge must not spawn ball`);
    world.onPointerUp(pt(1, y + 1, 1, "touch"), vp);
    assert.equal(world.balls.length, 0);

    // 2. Roll from x=100 to x=0, then send 5 repeated moves at x=0 -> radius must stay constant
    world.onPointerDown(pt(100, y, 2, "mouse"), vp);
    world.onPointerMove(pt(50, y, 2, "mouse"), vp);
    world.onPointerMove(pt(0, y, 2, "mouse"), vp);
    assert.ok(world.rollingBall !== null);
    const radiusAtEdge = world.rollingBall!.radiusNorm;

    for (let i = 0; i < 5; i += 1) {
      world.onPointerMove(pt(0, y, 2, "mouse"), vp);
      world.onPointerMove(pt(-10, y, 2, "mouse"), vp);
    }
    assert.equal(
      world.rollingBall!.radiusNorm,
      radiusAtEdge,
      `${vp.cssWidth}x${vp.cssHeight}: holding still at edge must not grow ball`,
    );
    world.onPointerUp(pt(0, y, 2, "mouse"), vp);
  }
});

test("path-length invariance: 1x100px equals 20x5px in middle, near edge, and after resize", () => {
  const viewports = [
    createViewport(1280, 720, 1),
    createViewport(390, 844, 2),
    createViewport(844, 390, 2),
  ];

  const runRoll = (
    vp: ReturnType<typeof createViewport>,
    startX: number,
    startY: number,
    dxTotal: number,
    steps: number,
  ): number => {
    const world = new SnowballWorld();
    world.onPointerDown(pt(startX, startY), vp);
    for (let i = 1; i <= steps; i += 1) {
      world.onPointerMove(pt(startX + (dxTotal * i) / steps, startY), vp);
    }
    world.onPointerUp(pt(startX + dxTotal, startY), vp);
    assert.equal(world.balls.length, 1);
    return world.balls[0]!.radiusNorm;
  };

  for (const vp of viewports) {
    const yMid = Math.round(vp.cssHeight * 0.75);
    const yEdge = vp.cssHeight - 2;

    // Middle of snowfield: 1x100px vs 20x5px
    const mid1 = runRoll(vp, 100, yMid, 100, 1);
    const mid20 = runRoll(vp, 100, yMid, 100, 20);
    assert.ok(
      Math.abs(mid1 - mid20) < 1e-12,
      `${vp.cssWidth}x${vp.cssHeight} middle: 1x100 (${mid1}) !== 20x5 (${mid20})`,
    );

    // Near bottom/left edge: x=1 -> x=101 at y=height-2
    const edge1 = runRoll(vp, 1, yEdge, 100, 1);
    const edge20 = runRoll(vp, 1, yEdge, 100, 20);
    assert.ok(
      Math.abs(edge1 - edge20) < 1e-12,
      `${vp.cssWidth}x${vp.cssHeight} edge: 1x100 (${edge1}) !== 20x5 (${edge20})`,
    );
  }

  // After resize mid-roll: continuing 1x100px vs 20x5px on resized viewport yields identical radius
  const runAfterResize = (steps: number): number => {
    const engine = new Engine(390, 844, 2);
    engine.setScene("outdoor");
    engine.handlePointerDown(pt(100, 680, 1, "touch"));
    engine.handlePointerMove(pt(160, 680, 1, "touch"));
    engine.resize(844, 390, 2);
    // Re-anchor move on new viewport (zero phantom growth)
    engine.handlePointerMove(pt(200, 300, 1, "touch"));
    for (let i = 1; i <= steps; i += 1) {
      engine.handlePointerMove(pt(200 + (100 * i) / steps, 300, 1, "touch"));
    }
    engine.handlePointerUp(pt(300, 300, 1, "touch"));
    return engine.outdoor.world.balls[0]!.radiusNorm;
  };

  const afterResize1 = runAfterResize(1);
  const afterResize20 = runAfterResize(20);
  assert.ok(
    Math.abs(afterResize1 - afterResize20) < 1e-12,
    `after resize: 1x100 (${afterResize1}) !== 20x5 (${afterResize20})`,
  );
});

test("dust cap MAX_DUST_PARTICLES=120 holds during ball bounce combined with consecutive duck stamps", () => {
  const vp = createViewport(1280, 720, 1);
  const world = new SnowballWorld();

  // Roll (500, 510) -> (650, 510), then drag up to (650, 280) and release so it falls and bounces
  world.onPointerDown(pt(500, 510, 1), vp);
  world.onPointerMove(pt(650, 510, 1), vp);
  world.onPointerUp(pt(650, 510, 1), vp);

  world.onPointerDown(pt(650, 510, 2), vp);
  world.onPointerMove(pt(650, 280, 2), vp);
  world.onPointerUp(pt(650, 280, 2), vp);
  assert.equal(world.fallingBalls.length, 1);

  world.setTool("duck");
  let sawBounce = false;
  let peakDust = 0;

  for (let step = 0; step < 60; step += 1) {
    if (step >= 10 && step <= 22) {
      const x = 100 + 40 * (step - 10);
      const id = 10 + step;
      world.onPointerDown(pt(x, 600, id), vp);
      world.onPointerUp(pt(x, 600, id), vp);
    }
    world.update(1 / 60);
    if (world.fallingBalls[0]?.bounced) {
      sawBounce = true;
    }
    peakDust = Math.max(peakDust, world.dust.length);
    assert.ok(
      world.dust.length <= MAX_DUST_PARTICLES,
      `step ${step}: dust length ${world.dust.length} exceeded MAX_DUST_PARTICLES=${MAX_DUST_PARTICLES}`,
    );
  }

  assert.equal(sawBounce, true);
  assert.equal(peakDust, MAX_DUST_PARTICLES);
});
