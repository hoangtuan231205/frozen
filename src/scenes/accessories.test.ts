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

  // Attach all 5 accessories
  const kinds: AccessoryKind[] = ["eyes", "carrot", "buttons", "scarf", "hat"];
  for (let i = 0; i < kinds.length; i += 1) {
    engine.setOutdoorAccessory(kinds[i]!);
    world.onPointerDown(pt(head.x, head.y, 10 + i, "touch"), vp);
    world.onPointerUp(pt(head.x, head.y, 10 + i, "touch"), vp);
    assert.equal(world.snowmen[0]!.accessories[kinds[i]!], true);
  }

  // Rotate to portrait & switch scenes -> snowman + all 5 accessories stay intact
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
