import test from "node:test";
import assert from "node:assert/strict";
import { Engine } from "../engine/app.ts";
import { createViewport, type PointerPoint, type Viewport } from "../engine/scene.ts";
import {
  DUCK_MOLD_DURATION_SEC,
  duckToScreen,
  type AccessoryKind,
} from "./accessories.ts";
import {
  computeSnowfieldBounds,
  MAX_SNOWBALLS,
  SnowballWorld,
  type Snowball,
} from "./snowBall.ts";
import { snowmanTiersToScreen } from "./snowman.ts";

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

test("duck mold stamps snow duck with compress-lift animation and never rolls snow", () => {
  const vp = createViewport(1280, 720, 1);
  const world = new SnowballWorld();
  world.setTool("duck");

  // Tapping sky creates nothing
  world.onPointerDown(pt(400, 120, 1, "touch"), vp);
  world.onPointerUp(pt(400, 120, 1, "touch"), vp);
  assert.equal(world.ducks.length, 0);

  // Tapping and dragging on snowfield stamps 1 duck, creates 0 snowballs
  world.onPointerDown(pt(400, 560, 2, "touch"), vp);
  world.onPointerMove(pt(560, 560, 2, "touch"), vp);
  world.onPointerUp(pt(560, 560, 2, "touch"), vp);

  assert.equal(world.ducks.length, 1);
  assert.equal(world.totalSnowballCount, 0);
  assert.equal(world.tracks.length, 0);
  assert.equal(world.ducks[0]!.moldProgress, 0);

  // Advance animation through compress & lift -> settles at 1
  for (let i = 0; i < 15; i += 1) {
    world.update(DUCK_MOLD_DURATION_SEC / 10);
  }
  assert.equal(world.ducks[0]!.moldProgress, 1);
});

test("decorating snowman with all 5 accessories works, never rolls snow, and survives resize", () => {
  const engine = new Engine(1280, 720, 1);
  engine.setScene("outdoor");
  const vp = engine.viewport;
  const world = engine.outdoor.world;

  addBall(world, vp, 1, 500, 620, 40);
  addBall(world, vp, 2, 300, 620, 25);
  world.onPointerDown(pt(300, 620, 1), vp);
  world.onPointerMove(pt(500, 560, 1), vp);
  world.onPointerUp(pt(500, 560, 1), vp);
  assert.equal(world.snowmen.length, 1);

  engine.setOutdoorTool("accessory");
  const tiers = snowmanTiersToScreen(world.snowmen[0]!, computeSnowfieldBounds(vp));
  const head = tiers[1]!;

  // Dragging empty snow in accessory mode does NOT roll a snowball
  world.onPointerDown(pt(900, 620, 2), vp);
  world.onPointerMove(pt(1080, 620, 2), vp);
  world.onPointerUp(pt(1080, 620, 2), vp);
  assert.equal(world.balls.length, 0);

  // Attach all 6 accessories (including twig arms)
  const kinds: AccessoryKind[] = ["eyes", "carrot", "buttons", "scarf", "hat", "arms"];
  for (let i = 0; i < kinds.length; i += 1) {
    engine.setOutdoorAccessory(kinds[i]!);
    world.onPointerDown(pt(head.x, head.y, 10 + i, "touch"), vp);
    world.onPointerUp(pt(head.x, head.y, 10 + i, "touch"), vp);
    assert.equal(world.snowmen[0]!.accessories[kinds[i]!], true);
  }

  // Rotate to portrait & switch scenes -> snowman + all 6 accessories stay intact
  engine.resize(390, 844, 2);
  engine.setScene("indoor");
  engine.update(0.05);
  engine.setScene("outdoor");

  assert.equal(world.snowmen.length, 1);
  assert.deepEqual(world.snowmen[0]!.accessories, {
    eyes: true,
    carrot: true,
    buttons: true,
    scarf: true,
    hat: true,
    arms: true,
  });
});

test("erase frees 24-ball cap and Undo restores exact state without duplicating or losing balls", () => {
  const vp = createViewport(1280, 720, 1);
  const bounds = computeSnowfieldBounds(vp);
  const world = new SnowballWorld();

  // Fill to 24 balls
  for (let i = 1; i <= MAX_SNOWBALLS; i += 1) {
    const col = (i - 1) % 6;
    const row = Math.floor((i - 1) / 6);
    addBall(world, vp, i, 120 + col * 180, 460 + row * 60, 18);
  }
  assert.equal(world.totalSnowballCount, MAX_SNOWBALLS);
  assert.equal(world.isAtBallLimit, true);

  // Erase the last ball -> frees 1 slot (23 balls)
  world.setTool("erase");
  world.onPointerDown(pt(1020, 640, 1), vp);
  world.onPointerUp(pt(1020, 640, 1), vp);
  assert.equal(world.totalSnowballCount, MAX_SNOWBALLS - 1);
  assert.equal(world.isAtBallLimit, false);

  // Now rolling a new ball succeeds (back to 24)
  world.setTool("snow");
  world.onPointerDown(pt(1020, 640, 2), vp);
  world.onPointerMove(pt(1120, 640, 2), vp);
  world.onPointerUp(pt(1120, 640, 2), vp);
  assert.equal(world.totalSnowballCount, MAX_SNOWBALLS);

  // Undo roll -> back to 23
  assert.equal(world.undo(), true);
  assert.equal(world.totalSnowballCount, MAX_SNOWBALLS - 1);

  // Undo erase -> back to exact 24 original balls (no duplicates, no missing)
  assert.equal(world.undo(), true);
  assert.equal(world.totalSnowballCount, MAX_SNOWBALLS);
  const uniqueIds = new Set(world.balls.map((b) => b.id));
  assert.equal(uniqueIds.size, MAX_SNOWBALLS);

  // Stamp a duck, erase it, undo erase -> duck restored at valid screen coordinates
  world.setTool("duck");
  world.onPointerDown(pt(500, 680, 3), vp);
  world.onPointerUp(pt(500, 680, 3), vp);
  assert.equal(world.ducks.length, 1);

  const duckScreen = duckToScreen(world.ducks[0]!, bounds);
  world.setTool("erase");
  world.onPointerDown(pt(duckScreen.x, duckScreen.y, 4), vp);
  world.onPointerUp(pt(duckScreen.x, duckScreen.y, 4), vp);
  assert.equal(world.ducks.length, 0);

  assert.equal(world.undo(), true);
  assert.equal(world.ducks.length, 1);
});

test("Undo during an active collapse restores intact snowman without duplicating balls", () => {
  const vp = createViewport(1280, 720, 1);
  const bounds = computeSnowfieldBounds(vp);
  const world = new SnowballWorld();

  addBall(world, vp, 1, 500, 620, 40);
  addBall(world, vp, 2, 300, 620, 25);
  addBall(world, vp, 3, 700, 620, 30);

  // Assemble 40 -> 25
  world.onPointerDown(pt(300, 620, 1), vp);
  world.onPointerMove(pt(500, 560, 1), vp);
  world.onPointerUp(pt(500, 560, 1), vp);
  assert.equal(world.snowmen.length, 1);

  // Trigger collapse with 30 on top of 25
  const t2 = snowmanTiersToScreen(world.snowmen[0]!, bounds);
  world.onPointerDown(pt(700, 620, 2), vp);
  world.onPointerMove(pt(t2[1]!.x, t2[1]!.y - 40, 2), vp);
  world.onPointerUp(pt(t2[1]!.x, t2[1]!.y - 40, 2), vp);
  assert.equal(world.snowmen.length, 0);
  assert.equal(world.fallingBalls.length, 2);

  // Undo immediately mid-collapse -> restores 40->25 snowman + loose 30, 0 falling, total 3
  assert.equal(world.undo(), true);
  assert.equal(world.fallingBalls.length, 0);
  assert.equal(world.snowmen.length, 1);
  assert.equal(world.snowmen[0]!.tiers.length, 2);
  assert.equal(world.balls.length, 1);
  assert.equal(world.totalSnowballCount, 3);
});

test("Undo interleaved duck stamp during collapse preserves fallingBalls both before and after landing", () => {
  const vp = createViewport(1280, 720, 1);
  const bounds = computeSnowfieldBounds(vp);

  const setupMidCollapseWithDuck = (): SnowballWorld => {
    const world = new SnowballWorld();
    addBall(world, vp, 1, 500, 620, 36);
    addBall(world, vp, 2, 300, 620, 25);
    addBall(world, vp, 3, 700, 620, 30);

    // Stack 36 -> 25
    world.onPointerDown(pt(300, 620, 1), vp);
    world.onPointerMove(pt(500, 560, 1), vp);
    world.onPointerUp(pt(500, 560, 1), vp);

    // Collapse with 30 on 25
    const t2 = snowmanTiersToScreen(world.snowmen[0]!, bounds);
    world.onPointerDown(pt(700, 620, 2), vp);
    world.onPointerMove(pt(t2[1]!.x, t2[1]!.y - 40, 2), vp);
    world.onPointerUp(pt(t2[1]!.x, t2[1]!.y - 40, 2), vp);
    world.update(0.05);
    assert.equal(world.fallingBalls.length, 2);

    // Interleaved action: switch to duck and stamp 1 duck while balls are still falling
    world.setTool("duck");
    world.onPointerDown(pt(240, 640, 3), vp);
    world.onPointerUp(pt(240, 640, 3), vp);
    assert.equal(world.ducks.length, 1);
    return world;
  };

  // Case A: Undo BEFORE falling balls land
  const worldBefore = setupMidCollapseWithDuck();
  assert.equal(worldBefore.undo(), true);
  assert.equal(worldBefore.ducks.length, 0);
  assert.equal(worldBefore.fallingBalls.length, 2);
  assert.equal(worldBefore.totalSnowballCount, 3);
  for (let i = 0; i < 120; i += 1) worldBefore.update(0.05);
  assert.equal(worldBefore.fallingBalls.length, 0);
  assert.equal(worldBefore.balls.length, 3);
  assert.equal(new Set(worldBefore.balls.map((b) => b.id)).size, 3);

  // Undo second time -> restores 36->25 snowman + loose 30
  assert.equal(worldBefore.undo(), true);
  assert.equal(worldBefore.snowmen.length, 1);
  assert.equal(worldBefore.balls.length, 1);
  assert.equal(worldBefore.totalSnowballCount, 3);

  // Case B: Undo AFTER falling balls have already landed
  const worldAfter = setupMidCollapseWithDuck();
  for (let i = 0; i < 120; i += 1) worldAfter.update(0.05);
  assert.equal(worldAfter.fallingBalls.length, 0);
  assert.equal(worldAfter.balls.length, 3);
  assert.equal(worldAfter.ducks.length, 1);

  assert.equal(worldAfter.undo(), true);
  assert.equal(worldAfter.ducks.length, 0);
  assert.equal(worldAfter.totalSnowballCount, 3);
  for (let i = 0; i < 120; i += 1) worldAfter.update(0.05);
  assert.equal(worldAfter.fallingBalls.length, 0);
  assert.equal(worldAfter.balls.length, 3);
  assert.equal(new Set(worldAfter.balls.map((b) => b.id)).size, 3);
});

test("pointercancel rolls back tracks on cancelled roll and leaves no mutations or Undo history for duck/accessory/erase", () => {
  const vp = createViewport(390, 844, 2);
  const bounds = computeSnowfieldBounds(vp);
  const world = new SnowballWorld();

  // 1. Cancelled roll on empty snow -> 0 balls, 0 tracks, 0 undoDepth
  world.onPointerDown(pt(80, 680, 1, "touch"), vp);
  world.onPointerMove(pt(240, 680, 1, "touch"), vp);
  assert.ok(world.tracks.length > 0);
  world.onPointerCancel(1);
  assert.equal(world.balls.length, 0);
  assert.equal(world.tracks.length, 0);
  assert.equal(world.undoDepth, 0);
  assert.equal(world.undo(), false);

  // Set up a snowman for accessory & erase cancel checks
  addBall(world, vp, 1, 200, 720, 32);
  addBall(world, vp, 2, 100, 720, 22);
  world.onPointerDown(pt(100, 720, 2, "touch"), vp);
  world.onPointerMove(pt(200, 675, 2, "touch"), vp);
  world.onPointerUp(pt(200, 675, 2, "touch"), vp);
  assert.equal(world.snowmen.length, 1);
  const depthBefore = world.undoDepth;
  const head = snowmanTiersToScreen(world.snowmen[0]!, bounds)[1]!;

  // 2. Cancelled duck stamp -> 0 ducks, undoDepth unchanged
  world.setTool("duck");
  world.onPointerDown(pt(120, 740, 3, "touch"), vp);
  world.onPointerCancel(3);
  assert.equal(world.ducks.length, 0);
  assert.equal(world.undoDepth, depthBefore);

  // 3. Cancelled accessory attach -> hat stays false, undoDepth unchanged
  world.setTool("accessory");
  world.setSelectedAccessory("hat");
  world.onPointerDown(pt(head.x, head.y, 4, "touch"), vp);
  world.onPointerCancel(4);
  assert.equal(world.snowmen[0]!.accessories.hat, false);
  assert.equal(world.undoDepth, depthBefore);

  // 4. Cancelled erase -> snowman still intact, undoDepth unchanged
  world.setTool("erase");
  world.onPointerDown(pt(head.x, head.y, 5, "touch"), vp);
  world.onPointerCancel(5);
  assert.equal(world.snowmen.length, 1);
  assert.equal(world.undoDepth, depthBefore);
});

test("TASK-008: snow poop mold shares mold tool with duck, emits dust, supports erase, Undo, cancel, and scene/resize persistence", () => {
  const engine = new Engine(1280, 720, 1);
  engine.setScene("outdoor");
  const vp = engine.viewport;
  const bounds = computeSnowfieldBounds(vp);
  const world = engine.outdoor.world;

  // Select mold tool ("duck") and stamp 1 duck + 1 snow poop
  engine.setOutdoorTool("duck");
  assert.equal(engine.outdoorMold, "duck");

  engine.handlePointerDown(pt(360, 580, 1, "mouse"));
  engine.handlePointerUp(pt(360, 580, 1, "mouse"));
  assert.equal(world.ducks.length, 1);
  assert.equal(world.ducks[0]!.kind, "duck");

  // Switch mold shape to "poop" inside the same mold tool
  engine.setOutdoorMold("poop");
  assert.equal(engine.outdoorMold, "poop");

  // Tapping sky stamps nothing
  engine.handlePointerDown(pt(520, 120, 2, "touch"));
  engine.handlePointerUp(pt(520, 120, 2, "touch"));
  assert.equal(world.ducks.length, 1);

  // Cancelled tap on snowfield stamps nothing and does not push Undo
  const depthBeforeCancel = world.undoDepth;
  engine.handlePointerDown(pt(520, 580, 3, "touch"));
  engine.handlePointerCancel(3);
  assert.equal(world.ducks.length, 1);
  assert.equal(world.undoDepth, depthBeforeCancel);

  // Valid touch tap on snowfield stamps snow poop with compress-lift animation & dust
  const dustBefore = world.dust.length;
  engine.handlePointerDown(pt(520, 580, 4, "touch"));
  engine.handlePointerUp(pt(520, 580, 4, "touch"));
  assert.equal(world.ducks.length, 2);
  assert.equal(world.ducks[1]!.kind, "poop");
  assert.equal(world.ducks[1]!.moldProgress, 0);
  assert.ok(world.dust.length > dustBefore, "stamping poop mold must emit light snow dust");
  assert.equal(world.totalSnowballCount, 0, "stamping mold must not roll snowballs");

  // Advance animation -> settles at 1
  for (let i = 0; i < 15; i += 1) {
    engine.update(DUCK_MOLD_DURATION_SEC / 10);
  }
  assert.equal(world.ducks[1]!.moldProgress, 1);

  // Resize & scene switch preserve both duck and snow poop
  engine.resize(390, 844, 2);
  engine.setScene("indoor");
  engine.update(0.05);
  engine.setScene("outdoor");
  engine.resize(1280, 720, 1);
  assert.equal(world.ducks.length, 2);
  assert.equal(world.ducks[0]!.kind, "duck");
  assert.equal(world.ducks[1]!.kind, "poop");

  // Erase snow poop, then Undo -> restores snow poop with kind === "poop"
  const poopScreen = duckToScreen(world.ducks[1]!, bounds);
  engine.setOutdoorTool("erase");
  engine.handlePointerDown(pt(poopScreen.x, poopScreen.y, 5, "mouse"));
  engine.handlePointerUp(pt(poopScreen.x, poopScreen.y, 5, "mouse"));
  assert.equal(world.ducks.length, 1);
  assert.equal(world.ducks[0]!.kind, "duck");

  assert.equal(engine.undoOutdoor(), true);
  assert.equal(world.ducks.length, 2);
  assert.equal(world.ducks[1]!.kind, "poop");

  // Undo again -> removes snow poop, leaving only duck
  assert.equal(engine.undoOutdoor(), true);
  assert.equal(world.ducks.length, 1);
  assert.equal(world.ducks[0]!.kind, "duck");
});
