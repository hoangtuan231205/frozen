import test from "node:test";
import assert from "node:assert/strict";
import { Engine } from "../engine/app.ts";
import { createViewport, type PointerPoint, type Viewport } from "../engine/scene.ts";
import {
  computeSnowfieldBounds,
  MAX_SNOWBALLS,
  SnowballWorld,
  snowballToScreen,
  type Snowball,
} from "./snowBall.ts";
import { canStackOn, snowmanTiersToScreen } from "./snowman.ts";

function pt(
  x: number,
  y: number,
  pointerId = 1,
  pointerType: PointerPoint["pointerType"] = "mouse",
): PointerPoint {
  return { pointerId, x, y, pressure: 0.5, pointerType, isPrimary: true };
}

function addBall(
  world: SnowballWorld,
  vp: Viewport,
  id: number,
  x: number,
  y: number,
  radiusPx: number,
): Snowball {
  const bounds = computeSnowfieldBounds(vp);
  const ball: Snowball = {
    id,
    nx: x / bounds.width,
    ny: (y - bounds.topY) / bounds.height,
    radiusNorm: radiusPx / bounds.minSide,
    rollAngle: 0,
  };
  world.balls.push(ball);
  return ball;
}

function dragAndDrop(
  world: SnowballWorld,
  vp: Viewport,
  fromX: number,
  fromY: number,
  toX: number,
  toY: number,
  pointerId: number,
  pointerType: PointerPoint["pointerType"] = "mouse",
): void {
  world.onPointerDown(pt(fromX, fromY, pointerId, pointerType), vp);
  world.onPointerMove(pt(toX, toY, pointerId, pointerType), vp);
  world.onPointerUp(pt(toX, toY, pointerId, pointerType), vp);
}

test("size rule: 40->25->20 and 40->25->25 stand firm; 40->25->30 collapses", () => {
  const vp = createViewport(1280, 720, 1);
  const bounds = computeSnowfieldBounds(vp);

  assert.equal(canStackOn(25 / 720, 40 / 720), true);
  assert.equal(canStackOn(20 / 720, 25 / 720), true);
  assert.equal(canStackOn(25 / 720, 25 / 720), true);
  assert.equal(canStackOn(30 / 720, 25 / 720), false);

  // Case A: 40 -> 25 -> 20 stands firm and auto-centers
  const worldA = new SnowballWorld();
  addBall(worldA, vp, 1, 500, 620, 40);
  addBall(worldA, vp, 2, 300, 620, 25);
  addBall(worldA, vp, 3, 700, 620, 20);

  // Drop 25 slightly off-center (+12px) above 40 -> auto-centers into 2-tier snowman
  dragAndDrop(worldA, vp, 300, 620, 512, 560, 1);
  assert.equal(worldA.snowmen.length, 1);
  assert.equal(worldA.snowmen[0]!.tiers.length, 2);

  // Drop 20 above tier 2 -> 3-tier snowman
  const tiersA2 = snowmanTiersToScreen(worldA.snowmen[0]!, bounds);
  dragAndDrop(worldA, vp, 700, 620, tiersA2[1]!.x - 8, tiersA2[1]!.y - 36, 2);
  assert.equal(worldA.snowmen.length, 1);
  assert.equal(worldA.snowmen[0]!.tiers.length, 3);
  assert.equal(worldA.totalSnowballCount, 3);

  const tiersA3 = snowmanTiersToScreen(worldA.snowmen[0]!, bounds);
  assert.equal(tiersA3[0]!.x, tiersA3[1]!.x);
  assert.equal(tiersA3[1]!.x, tiersA3[2]!.x);

  // Case B: 40 -> 25 -> 25 (equal size allowed) stands firm
  const worldB = new SnowballWorld();
  addBall(worldB, vp, 1, 500, 620, 40);
  addBall(worldB, vp, 2, 300, 620, 25);
  addBall(worldB, vp, 3, 700, 620, 25);
  dragAndDrop(worldB, vp, 300, 620, 500, 560, 1);
  const tiersB2 = snowmanTiersToScreen(worldB.snowmen[0]!, bounds);
  dragAndDrop(worldB, vp, 700, 620, tiersB2[1]!.x, tiersB2[1]!.y - 40, 2);
  assert.equal(worldB.snowmen.length, 1);
  assert.equal(worldB.snowmen[0]!.tiers.length, 3);
  assert.equal(worldB.totalSnowballCount, 3);

  // Case C: 40 -> 25 -> 30 collapses with falling balls + dust and preserves all 3 balls
  const worldC = new SnowballWorld();
  addBall(worldC, vp, 1, 500, 620, 40);
  addBall(worldC, vp, 2, 300, 620, 25);
  addBall(worldC, vp, 3, 700, 620, 30);
  dragAndDrop(worldC, vp, 300, 620, 500, 560, 1);
  const tiersC2 = snowmanTiersToScreen(worldC.snowmen[0]!, bounds);
  dragAndDrop(worldC, vp, 700, 620, tiersC2[1]!.x, tiersC2[1]!.y - 45, 2);

  assert.equal(worldC.snowmen.length, 0);
  assert.equal(worldC.fallingBalls.length, 2);
  assert.ok(worldC.dust.length >= 16);
  assert.equal(worldC.totalSnowballCount, 3);

  // Advance simulation until all falling balls settle -> 3 loose balls, 0 lost
  for (let i = 0; i < 120; i += 1) {
    worldC.update(0.05);
  }
  assert.equal(worldC.fallingBalls.length, 0);
  assert.equal(worldC.balls.length, 3);
  assert.equal(worldC.totalSnowballCount, 3);
});

test("mobile landscape allows dragging above horizon to stack tier 3 while tapping empty sky creates nothing", () => {
  const vp = createViewport(844, 390, 2);
  const bounds = computeSnowfieldBounds(vp);
  const world = new SnowballWorld();

  // Tapping/dragging empty sky still creates 0 snowballs
  world.onPointerDown(pt(400, 80, 1, "touch"), vp);
  world.onPointerMove(pt(520, 80, 1, "touch"), vp);
  world.onPointerUp(pt(520, 80, 1, "touch"), vp);
  assert.equal(world.totalSnowballCount, 0);

  // Place 3 balls on mobile landscape snowfield (topY = 226.2)
  addBall(world, vp, 1, 420, 310, 34);
  addBall(world, vp, 2, 220, 320, 26);
  addBall(world, vp, 3, 620, 320, 20);

  // Assemble tier 2
  dragAndDrop(world, vp, 220, 320, 420, 260, 2, "touch");
  assert.equal(world.snowmen.length, 1);
  assert.equal(world.snowmen[0]!.tiers.length, 2);

  // Tier 3 drop target is ABOVE the horizon (y < bounds.topY = 226.2)
  const tiers2 = snowmanTiersToScreen(world.snowmen[0]!, bounds);
  const targetY = tiers2[1]!.y - (tiers2[1]!.radius + 20) * 0.84;
  assert.ok(targetY < bounds.topY, `Expected tier 3 targetY (${targetY}) < topY (${bounds.topY})`);

  dragAndDrop(world, vp, 620, 320, tiers2[1]!.x, targetY, 3, "touch");
  assert.equal(world.snowmen.length, 1);
  assert.equal(world.snowmen[0]!.tiers.length, 3);
  assert.equal(world.totalSnowballCount, 3);
});

test("rotation and scene switching preserve assembled snowmen without breaking them", () => {
  const engine = new Engine(390, 844, 2);
  engine.setScene("outdoor");
  const vpPortrait = engine.viewport;
  const world = engine.outdoor.world;

  addBall(world, vpPortrait, 1, 200, 720, 34);
  addBall(world, vpPortrait, 2, 100, 720, 24);
  addBall(world, vpPortrait, 3, 300, 720, 18);

  dragAndDrop(world, vpPortrait, 100, 720, 200, 670, 1, "touch");
  const t2 = snowmanTiersToScreen(world.snowmen[0]!, computeSnowfieldBounds(vpPortrait));
  dragAndDrop(world, vpPortrait, 300, 720, t2[1]!.x, t2[1]!.y - 35, 2, "touch");
  assert.equal(world.snowmen.length, 1);
  assert.equal(world.snowmen[0]!.tiers.length, 3);

  // Rotate portrait -> landscape -> portrait and switch Outdoor -> Indoor -> Outdoor
  engine.resize(844, 390, 2);
  const tLandscape = snowmanTiersToScreen(world.snowmen[0]!, computeSnowfieldBounds(engine.viewport));
  assert.equal(tLandscape.length, 3);
  assert.equal(tLandscape[0]!.x, tLandscape[1]!.x);
  assert.equal(tLandscape[1]!.x, tLandscape[2]!.x);

  engine.setScene("indoor");
  engine.update(0.05);
  engine.setScene("outdoor");
  engine.resize(390, 844, 2);

  assert.equal(world.snowmen.length, 1);
  assert.equal(world.snowmen[0]!.tiers.length, 3);
  assert.equal(world.totalSnowballCount, 3);
});

test("reaching 24-ball cap blocks creating new snowballs instead of deleting the oldest ball", () => {
  const vp = createViewport(1280, 720, 1);
  const world = new SnowballWorld();

  for (let i = 1; i <= MAX_SNOWBALLS; i += 1) {
    const col = (i - 1) % 6;
    const row = Math.floor((i - 1) / 6);
    addBall(world, vp, i, 120 + col * 180, 460 + row * 60, 18);
  }
  assert.equal(world.totalSnowballCount, MAX_SNOWBALLS);
  assert.equal(world.isAtBallLimit, true);
  const firstId = world.balls[0]!.id;

  // Attempt to roll a 25th ball on empty snow -> blocked, oldest ball kept
  world.onPointerDown(pt(60, 690, 10, "mouse"), vp);
  world.onPointerMove(pt(240, 690, 10, "mouse"), vp);
  world.onPointerUp(pt(240, 690, 10, "mouse"), vp);

  assert.equal(world.totalSnowballCount, MAX_SNOWBALLS);
  assert.equal(world.balls[0]!.id, firstId);

  // Existing snowballs can still be selected, dragged, and stacked even at the cap
  const b0 = snowballToScreen(world.balls[0]!, computeSnowfieldBounds(vp));
  const b1 = snowballToScreen(world.balls[1]!, computeSnowfieldBounds(vp));
  dragAndDrop(world, vp, b1.x, b1.y, b0.x, b0.y - 30, 11, "mouse");
  assert.equal(world.snowmen.length, 1);
  assert.equal(world.totalSnowballCount, MAX_SNOWBALLS);
});

test("off-center contact (+34px, -25px) on 40->25 collapses stack with dust and preserves all 3 balls", () => {
  const viewports = [
    createViewport(1280, 720, 1),
    createViewport(915, 440, 3),
  ];

  for (const vp of viewports) {
    const bounds = computeSnowfieldBounds(vp);
    const world = new SnowballWorld();
    const baseY = Math.round(vp.cssHeight * 0.8);
    const baseX = Math.round(vp.cssWidth * 0.5);

    addBall(world, vp, 1, baseX, baseY, 40);
    addBall(world, vp, 2, baseX - 180, baseY, 25);
    addBall(world, vp, 3, baseX + 180, baseY, 20);

    // Assemble 40 -> 25
    dragAndDrop(world, vp, baseX - 180, baseY, baseX, baseY - 54, 1);
    assert.equal(world.snowmen.length, 1);
    assert.equal(world.snowmen[0]!.tiers.length, 2);

    // Drop ball 20 at (+34px, -25px) relative to tier 2 center (dist=42.2 < 45, dx=34 > 32.75)
    const tiers2 = snowmanTiersToScreen(world.snowmen[0]!, bounds);
    dragAndDrop(world, vp, baseX + 180, baseY, tiers2[1]!.x + 34, tiers2[1]!.y - 25, 2);

    assert.equal(world.snowmen.length, 0, `${vp.cssWidth}x${vp.cssHeight}: off-center hit must collapse stack`);
    assert.equal(world.fallingBalls.length, 2);
    assert.ok(world.dust.length >= 16);
    assert.equal(world.totalSnowballCount, 3);

    // Advance until settled -> all 3 balls preserved as loose balls
    for (let i = 0; i < 120; i += 1) {
      world.update(0.05);
    }
    assert.equal(world.fallingBalls.length, 0);
    assert.equal(world.balls.length, 3);
    assert.equal(world.totalSnowballCount, 3);
  }
});

test("dropping ball in empty space without contact does not break existing snowman", () => {
  const vp = createViewport(1280, 720, 1);
  const bounds = computeSnowfieldBounds(vp);
  const world = new SnowballWorld();

  addBall(world, vp, 1, 500, 620, 40);
  addBall(world, vp, 2, 300, 620, 25);
  addBall(world, vp, 3, 720, 620, 20);

  // Assemble 40 -> 25
  dragAndDrop(world, vp, 300, 620, 500, 560, 1);
  assert.equal(world.snowmen.length, 1);
  const tiers2 = snowmanTiersToScreen(world.snowmen[0]!, bounds);

  // Drop ball 20 at (+52px, -25px): dist=57.7 >= 45 (no contact!) -> free drop, snowman stays intact
  dragAndDrop(world, vp, 720, 620, tiers2[1]!.x + 52, tiers2[1]!.y - 25, 2);
  assert.equal(world.snowmen.length, 1);
  assert.equal(world.snowmen[0]!.tiers.length, 2);
  assert.equal(world.totalSnowballCount, 3);

  for (let i = 0; i < 120; i += 1) {
    world.update(0.05);
  }
  assert.equal(world.snowmen.length, 1);
  assert.equal(world.balls.length, 1);
  assert.equal(world.totalSnowballCount, 3);
});

test("TASK-007 regression: dropping an oversized ball onto a small 2-tier snowman collapses it instead of passing through", () => {
  const vp = createViewport(1280, 720, 1);
  const bounds = computeSnowfieldBounds(vp);
  const world = new SnowballWorld();

  // Build a small 2-tier snowman: base r=24, top r=18
  addBall(world, vp, 1, 560, 620, 24);
  addBall(world, vp, 2, 380, 620, 18);
  // Large loose ball r=48
  addBall(world, vp, 3, 820, 620, 48);

  // Assemble small 2-tier snowman
  dragAndDrop(world, vp, 380, 620, 560, 585, 1);
  assert.equal(world.snowmen.length, 1);
  assert.equal(world.snowmen[0]!.tiers.length, 2);

  // Drop the large ball (r=48) right onto the small snowman's upper/mid body
  // (previously this passed through when draggedScreen.y > topScreen.y)
  const tiers = snowmanTiersToScreen(world.snowmen[0]!, bounds);
  const dropY = (tiers[0]!.y + tiers[1]!.y) * 0.5;
  dragAndDrop(world, vp, 820, 620, tiers[0]!.x + 6, dropY, 2);

  assert.equal(world.snowmen.length, 0, "oversized ball must collapse small 2-tier snowman");
  assert.equal(world.fallingBalls.length, 2, "top tier + oversized ball must fall/bounce");
  assert.ok(world.dust.length >= 16, "collapse must emit snow dust");
  assert.equal(world.totalSnowballCount, 3, "all 3 balls must be conserved");

  // Advance until settled -> all 3 loose balls preserved, 0 snowmen
  for (let i = 0; i < 120; i += 1) {
    world.update(0.05);
  }
  assert.equal(world.fallingBalls.length, 0);
  assert.equal(world.balls.length, 3);
  assert.equal(world.totalSnowballCount, 3);
});

test("TASK-007-R2 regression: rolling horizontally near/against a snowman base keeps soft contact and NEVER collapses the snowman", () => {
  const vp = createViewport(1280, 720, 1);
  const bounds = computeSnowfieldBounds(vp);
  const world = new SnowballWorld();

  // Build 24 -> 18 snowman at (560, 620)
  addBall(world, vp, 1, 560, 620, 24);
  addBall(world, vp, 2, 380, 620, 18);
  addBall(world, vp, 3, 760, 620, 20);
  dragAndDrop(world, vp, 380, 620, 560, 585, 1);
  assert.equal(world.snowmen.length, 1);

  // Switch to "snow" (roll) mode and roll ball 3 horizontally from (760, 620) straight toward (560, 620)
  world.setTool("snow");
  world.onPointerDown(pt(760, 620, 2), vp);
  for (let x = 740; x >= 580; x -= 20) {
    world.onPointerMove(pt(x, 620, 2), vp);
  }
  world.onPointerUp(pt(580, 620, 2), vp);

  // Snowman MUST remain standing with 0 collapse dust
  assert.equal(world.snowmen.length, 1, "rolling into snowman base must NOT collapse snowman");
  assert.equal(world.fallingBalls.length, 0);
  assert.equal(world.totalSnowballCount, 3);

  // Soft contact: rolled ball must NOT penetrate the snowman's base
  const base = snowmanTiersToScreen(world.snowmen[0]!, bounds)[0]!;
  const rolled = snowballToScreen(world.balls[0]!, bounds);
  const dist = Math.hypot(rolled.x - base.x, rolled.y - base.y);
  assert.ok(
    dist >= base.radius + rolled.radius - 0.5,
    `rolled ball penetrated snowman base (dist=${dist}, min=${base.radius + rolled.radius})`,
  );
});

test("TASK-007-R3 unified drag: 40-step diagonal drag onto target top preserves radius, shows valid preview, and stacks cleanly", () => {
  const vp = createViewport(1280, 720, 1);
  const bounds = computeSnowfieldBounds(vp);
  const world = new SnowballWorld();

  addBall(world, vp, 1, 560, 620, 24);
  addBall(world, vp, 2, 380, 620, 18);
  const origRadiusNorm = world.balls[1]!.radiusNorm;

  world.onPointerDown(pt(380, 620, 1), vp);
  for (let i = 1; i <= 40; i += 1) {
    const t = i / 40;
    world.onPointerMove(pt(380 + (560 - 380) * t, 620 + (585 - 620) * t, 1), vp);
  }

  // While hovering in upper target zone: valid stack preview is shown, radius preserved, 0 tracks carved
  assert.ok(world.stackPreview !== null, "expected subtle stack preview hint");
  assert.equal(world.stackPreview!.valid, true);
  assert.equal(world.balls[1]!.radiusNorm, origRadiusNorm);
  assert.equal(world.tracks.length, 0);

  world.onPointerUp(pt(560, 585, 1), vp);
  assert.equal(world.stackPreview, null);
  assert.equal(world.snowmen.length, 1);
  assert.equal(world.snowmen[0]!.tiers.length, 2);
  assert.equal(world.snowmen[0]!.tiers[1]!.radiusNorm, origRadiusNorm);

  // Hovering an oversized ball over the 2-tier snowman shows invalid preview and collapses on release
  addBall(world, vp, 3, 820, 620, 48);
  const tiers = snowmanTiersToScreen(world.snowmen[0]!, bounds);
  const dropY = (tiers[0]!.y + tiers[1]!.y) * 0.5;
  world.onPointerDown(pt(820, 620, 2), vp);
  for (let i = 1; i <= 20; i += 1) {
    const t = i / 20;
    world.onPointerMove(pt(820 + (tiers[0]!.x + 6 - 820) * t, 620 + (dropY - 620) * t, 2), vp);
  }
  assert.ok(world.stackPreview !== null);
  assert.equal(world.stackPreview!.valid, false);
  world.onPointerUp(pt(tiers[0]!.x + 6, dropY, 2), vp);
  assert.equal(world.snowmen.length, 0);
  assert.equal(world.fallingBalls.length, 2);
  assert.equal(world.totalSnowballCount, 3);
});

test("TASK-007-R4 regression #1: swept collision blocks fast 1-step tunneling across loose ball and snowman base (fast vs slow match)", () => {
  const vp = createViewport(1280, 720, 1);
  const bounds = computeSnowfieldBounds(vp);

  // 1a. Loose ball r=24 at (560, 600), drag r=18 from (800, 600) to (420, 600) in 1 step vs 40 steps
  const runLooseSweep = (steps: number): { x: number; radius: number; dist: number } => {
    const world = new SnowballWorld();
    addBall(world, vp, 1, 560, 600, 24);
    addBall(world, vp, 2, 800, 600, 18);
    world.onPointerDown(pt(800, 600, 1), vp);
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      world.onPointerMove(pt(800 + (420 - 800) * t, 600, 1), vp);
    }
    world.onPointerUp(pt(420, 600, 1), vp);
    const b1 = snowballToScreen(world.balls.find((b) => b.id === 1)!, bounds);
    const b2 = snowballToScreen(world.balls.find((b) => b.id === 2)!, bounds);
    return { x: b2.x, radius: b2.radius, dist: Math.hypot(b2.x - b1.x, b2.y - b1.y) };
  };

  const fast = runLooseSweep(1);
  const slow = runLooseSweep(40);
  assert.ok(fast.x > 560 + 24, `fast 1-step tunneled past obstacle (x=${fast.x})`);
  assert.ok(fast.dist >= 24 + fast.radius + 0.5, `fast overlap (dist=${fast.dist}, r=${fast.radius})`);
  assert.ok(slow.x > 560 + 24, `slow 40-step tunneled past obstacle (x=${slow.x})`);
  assert.ok(slow.dist >= 24 + slow.radius + 0.5, `slow overlap (dist=${slow.dist}, r=${slow.radius})`);
  assert.ok(
    Math.abs(fast.radius - slow.radius) < 1.0,
    `fast (${fast.radius}) vs slow (${slow.radius}) should match along same blocked path`,
  );

  // 1b. Snowman 24->18 at (560, 600), fast 1-step drag of r=48 from (920, 600) to (400, 600)
  const worldSm = new SnowballWorld();
  addBall(worldSm, vp, 1, 560, 600, 24);
  addBall(worldSm, vp, 2, 380, 600, 18);
  addBall(worldSm, vp, 3, 920, 600, 48);
  dragAndDrop(worldSm, vp, 380, 600, 560, 565, 1);
  assert.equal(worldSm.snowmen.length, 1);

  worldSm.onPointerDown(pt(920, 600, 2), vp);
  worldSm.onPointerMove(pt(400, 600, 2), vp);
  worldSm.onPointerUp(pt(400, 600, 2), vp);

  assert.equal(worldSm.snowmen.length, 1, "fast horizontal drag must not collapse snowman");
  const base = snowmanTiersToScreen(worldSm.snowmen[0]!, bounds)[0]!;
  const big = snowballToScreen(worldSm.balls[0]!, bounds);
  assert.ok(big.x > base.x + base.radius, `big ball tunneled past snowman base (x=${big.x})`);
  assert.ok(Math.hypot(big.x - base.x, big.y - base.y) >= base.radius + big.radius + 0.5);
});

test("TASK-007-R4 regression #2: blocked ball has zero growth, zero rotation, zero tracks, no jump through center, and slides tangentially", () => {
  const vp = createViewport(1280, 720, 1);
  const bounds = computeSnowfieldBounds(vp);

  // 2a. Exact review sequence: r=24 at (560,600), drag r=18 from 660 -> 610 -> 580 -> 570 -> 561 -> 559
  const world = new SnowballWorld();
  addBall(world, vp, 1, 560, 600, 24);
  addBall(world, vp, 2, 660, 600, 18);

  world.onPointerDown(pt(660, 600, 1), vp);
  world.onPointerMove(pt(610, 600, 1), vp);
  const ball = world.balls.find((b) => b.id === 2)!;
  const screenAtContact = snowballToScreen(ball, bounds);
  const radiusAtContact = ball.radiusNorm;
  const rollAngleAtContact = ball.rollAngle;
  const tracksAtContact = world.tracks.length;

  // Pushing further into obstacle center (580, 570, 561, 559) must NOT move, grow, rotate, carve, or teleport!
  for (const x of [580, 570, 561, 559]) {
    world.onPointerMove(pt(x, 600, 1), vp);
    const cur = snowballToScreen(ball, bounds);
    assert.ok(cur.x > 560 + 24, `ball jumped across center at x=${x} (cur.x=${cur.x})`);
    assert.equal(ball.radiusNorm, radiusAtContact, `blocked ball grew at x=${x}`);
    assert.equal(ball.rollAngle, rollAngleAtContact, `blocked ball rotated at x=${x}`);
    assert.equal(world.tracks.length, tracksAtContact, `blocked ball carved tracks at x=${x}`);
    assert.ok(Math.hypot(cur.x - 560, cur.y - 600) >= 24 + cur.radius + 0.5);
  }
  assert.ok(Math.abs(snowballToScreen(ball, bounds).x - screenAtContact.x) < 1e-6);

  // Now drag diagonally down-left -> tangential slide around obstacle without overlap
  world.onPointerMove(pt(540, 670, 1), vp);
  const slid = snowballToScreen(ball, bounds);
  assert.ok(slid.y > 625, `expected tangential slide downward (y=${slid.y})`);
  assert.ok(Math.hypot(slid.x - 560, slid.y - 600) >= 24 + slid.radius + 0.5);
  world.onPointerUp(pt(540, 670, 1), vp);

  // 2b. New ball (activeRoll) rolled head-on into obstacle stops without growing when pushed further
  const worldNew = new SnowballWorld();
  addBall(worldNew, vp, 1, 560, 600, 24);
  worldNew.onPointerDown(pt(720, 600, 2), vp);
  worldNew.onPointerMove(pt(580, 600, 2), vp);
  assert.ok(worldNew.rollingBall !== null);
  const newRadiusBlocked = worldNew.rollingBall!.radiusNorm;
  const newTracksBlocked = worldNew.tracks.length;
  worldNew.onPointerMove(pt(520, 600, 2), vp);
  assert.equal(worldNew.rollingBall!.radiusNorm, newRadiusBlocked, "blocked new ball must not grow");
  assert.equal(worldNew.tracks.length, newTracksBlocked, "blocked new ball must not carve tracks");
  const newScreen = snowballToScreen(worldNew.rollingBall!, bounds);
  assert.ok(newScreen.x > 560 + 24, "new ball must not tunnel past obstacle");
  assert.ok(Math.hypot(newScreen.x - 560, newScreen.y - 600) >= 24 + newScreen.radius + 0.5);
  worldNew.onPointerUp(pt(520, 600, 2), vp);
});

test("TASK-007-R4 regression #3: side contact (660,600)->(590,599) next to r=24 at (560,600) shows no preview, no bounce, no dust", () => {
  const vp = createViewport(1280, 720, 1);
  const bounds = computeSnowfieldBounds(vp);
  const world = new SnowballWorld();

  addBall(world, vp, 1, 560, 600, 24);
  addBall(world, vp, 2, 660, 600, 18);

  world.onPointerDown(pt(660, 600, 1), vp);
  world.onPointerMove(pt(590, 599, 1), vp);

  assert.equal(world.stackPreview, null, "side contact 1px above center must NOT show stack preview");

  world.onPointerUp(pt(590, 599, 1), vp);
  assert.equal(world.fallingBalls.length, 0, "side contact must NOT bounce ball");
  assert.equal(world.dust.length, 0, "side contact must NOT emit collapse dust");
  assert.equal(world.snowmen.length, 0);
  assert.equal(world.balls.length, 2);

  const b1 = snowballToScreen(world.balls.find((b) => b.id === 1)!, bounds);
  const b2 = snowballToScreen(world.balls.find((b) => b.id === 2)!, bounds);
  assert.ok(b2.x > b1.x + b1.radius, "side-contact ball must remain on right side");
  assert.ok(Math.hypot(b2.x - b1.x, b2.y - b1.y) >= b1.radius + b2.radius + 0.5);
});

test("TASK-007-R5 regression: boundary + obstacle wedge never overlaps or teleports (Codex 1px trace, x->400, reverse, opposite edge, mobile)", () => {
  // 1. Exact Codex repro: 1280x720, snowman 24->18 at (560,600), r=48 at (920,600)
  // Drag x from 919 down to 558 in 1px steps with y = 600 + 25*(920-x)/520, then continue to x=400, then pull back right
  const vp = createViewport(1280, 720, 1);
  const bounds = computeSnowfieldBounds(vp);
  const world = new SnowballWorld();

  addBall(world, vp, 1, 560, 600, 24);
  addBall(world, vp, 2, 380, 600, 18);
  addBall(world, vp, 3, 920, 600, 48);
  dragAndDrop(world, vp, 380, 600, 560, 565, 1);
  assert.equal(world.snowmen.length, 1);

  const base = snowmanTiersToScreen(world.snowmen[0]!, bounds)[0]!;
  const ball = world.balls.find((b) => b.id === 3)!;

  world.onPointerDown(pt(920, 600, 2), vp);
  let prevX = 920;
  let prevY = 600;
  let stalledAtStep = -1;
  let stalledRadius = 0;
  let stalledAngle = 0;
  let stalledTracks = 0;

  for (let x = 919; x >= 400; x -= 1) {
    const y = 600 + (25 * (920 - x)) / 520;
    world.onPointerMove(pt(x, y, 2), vp);
    assert.equal(world.stackPreview, null, `unexpected stackPreview at x=${x}`);
    assert.equal(world.snowmen.length, 1, `snowman collapsed at x=${x}`);

    const cur = snowballToScreen(ball, bounds);
    const dist = Math.hypot(cur.x - base.x, cur.y - base.y);
    assert.ok(
      dist >= base.radius + cur.radius - 1e-4,
      `overlap at x=${x}: dist=${dist} < sumR=${base.radius + cur.radius}`,
    );
    assert.ok(
      Math.hypot(cur.x - prevX, cur.y - prevY) < 12,
      `teleport jump at x=${x}: (${prevX},${prevY}) -> (${cur.x},${cur.y})`,
    );

    if (x <= 558) {
      if (stalledAtStep === -1 && Math.hypot(cur.x - prevX, cur.y - prevY) < 1e-5) {
        stalledAtStep = x;
        stalledRadius = ball.radiusNorm;
        stalledAngle = ball.rollAngle;
        stalledTracks = world.tracks.length;
      } else if (stalledAtStep !== -1 && Math.hypot(cur.x - prevX, cur.y - prevY) < 1e-5) {
        assert.equal(ball.radiusNorm, stalledRadius, `stalled ball grew at x=${x}`);
        assert.equal(ball.rollAngle, stalledAngle, `stalled ball rotated at x=${x}`);
        assert.equal(world.tracks.length, stalledTracks, `stalled ball carved tracks at x=${x}`);
      }
    }

    prevX = cur.x;
    prevY = cur.y;
  }

  // Pull back right to x=880 -> must cleanly roll away without snagging or overlapping
  world.onPointerMove(pt(880, 620, 2), vp);
  const pulledBack = snowballToScreen(ball, bounds);
  assert.ok(pulledBack.x > base.x + base.radius + pulledBack.radius);

  // Return to wedge at x=558 and release -> post-release invariant holds
  for (let x = 860; x >= 558; x -= 10) {
    const y = 600 + (25 * (920 - x)) / 520;
    world.onPointerMove(pt(x, y, 2), vp);
  }
  world.onPointerUp(pt(558, 600 + (25 * (920 - 558)) / 520, 2), vp);
  assert.equal(world.snowmen.length, 1);
  assert.equal(world.fallingBalls.length, 0);
  const afterUp = snowballToScreen(ball, bounds);
  assert.ok(
    Math.hypot(afterUp.x - base.x, afterUp.y - base.y) >= base.radius + afterUp.radius - 1e-4,
    `post-release overlap: dist=${Math.hypot(afterUp.x - base.x, afterUp.y - base.y)} < ${base.radius + afterUp.radius}`,
  );

  // 2. Opposite boundary (left-to-right against snowman near bottom-right) & mobile portrait/landscape
  const extraCases: Array<{ vp: Viewport; baseX: number; baseY: number; startX: number; endX: number }> = [
    { vp: createViewport(1280, 720, 1), baseX: 720, baseY: 600, startX: 360, endX: 880 },
    { vp: createViewport(390, 844, 2), baseX: 195, baseY: 740, startX: 330, endX: 80 },
    { vp: createViewport(844, 390, 2), baseX: 420, baseY: 325, startX: 680, endX: 220 },
  ];
  for (const c of extraCases) {
    const cb = computeSnowfieldBounds(c.vp);
    const w = new SnowballWorld();
    const rBase = Math.round(cb.minSide * 0.045);
    const rTop = Math.round(cb.minSide * 0.033);
    const rBig = Math.round(cb.minSide * 0.075);
    addBall(w, c.vp, 1, c.baseX, c.baseY, rBase);
    addBall(w, c.vp, 2, c.baseX - 90, c.baseY, rTop);
    addBall(w, c.vp, 3, c.startX, c.baseY, rBig);
    dragAndDrop(w, c.vp, c.baseX - 90, c.baseY, c.baseX, c.baseY - rBase - rTop * 0.7, 1, "touch");
    assert.equal(w.snowmen.length, 1);

    const smBase = snowmanTiersToScreen(w.snowmen[0]!, cb)[0]!;
    const bigBall = w.balls.find((b) => b.id === 3)!;
    w.onPointerDown(pt(c.startX, c.baseY, 2, "touch"), c.vp);
    const steps = 60;
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      const px = c.startX + (c.endX - c.startX) * t;
      const py = c.baseY + 24 * t;
      w.onPointerMove(pt(px, py, 2, "touch"), c.vp);
      const s = snowballToScreen(bigBall, cb);
      assert.ok(
        Math.hypot(s.x - smBase.x, s.y - smBase.y) >= smBase.radius + s.radius - 1e-4,
        `${c.vp.cssWidth}x${c.vp.cssHeight} step ${i}: overlap`,
      );
      assert.equal(w.snowmen.length, 1);
    }
    w.onPointerUp(pt(c.endX, c.baseY + 24, 2, "touch"), c.vp);
    const sEnd = snowballToScreen(bigBall, cb);
    assert.ok(Math.hypot(sEnd.x - smBase.x, sEnd.y - smBase.y) >= smBase.radius + sEnd.radius - 1e-4);
    assert.equal(w.snowmen.length, 1);
  }
});
