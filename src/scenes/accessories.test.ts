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

  // Attach all 6 accessories (including twig arms) onto snowman
  const kinds: AccessoryKind[] = ["eyes", "carrot", "buttons", "scarf", "hat", "arms"];
  for (let i = 0; i < kinds.length; i += 1) {
    engine.setOutdoorAccessory(kinds[i]!);
    world.onPointerDown(pt(head.x, head.y, 10 + i, "touch"), vp);
    assert.ok(world.accessoryPreview !== null, `expected preview for ${kinds[i]}`);
    world.onPointerUp(pt(head.x, head.y, 10 + i, "touch"), vp);
  }
  assert.equal(world.placedAccessories.length, 6);

  // Rotate to portrait & switch scenes -> snowman + all 6 accessories stay intact
  engine.resize(390, 844, 2);
  engine.setScene("indoor");
  engine.update(0.05);
  engine.setScene("outdoor");

  assert.equal(world.snowmen.length, 1);
  assert.equal(world.placedAccessories.length, 6);
  assert.deepEqual(
    world.placedAccessories.map((a) => a.kind),
    kinds,
  );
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

  // 3. Cancelled accessory attach -> 0 placedAccessories, preview cleared, undoDepth unchanged
  world.setTool("accessory");
  world.setSelectedAccessory("hat");
  world.onPointerDown(pt(head.x, head.y, 4, "touch"), vp);
  assert.ok(world.accessoryPreview !== null);
  world.onPointerCancel(4);
  assert.equal(world.placedAccessories.length, 0);
  assert.equal(world.accessoryPreview, null);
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

test("TASK-009: free-form accessories on loose balls, 3-tier snowman (buttons on middle & bottom), duck & poop molds, unlimited duplicates, collapse tracking, individual/cascade erase & Undo", () => {
  const engine = new Engine(1280, 720, 1);
  engine.setScene("outdoor");
  const vp = engine.viewport;
  const bounds = computeSnowfieldBounds(vp);
  const world = engine.outdoor.world;

  // 1. Build a 3-tier snowman (40 -> 28 -> 20) + 1 loose ball (26) + 1 duck mold + 1 poop mold
  addBall(world, vp, 1, 500, 630, 40);
  addBall(world, vp, 2, 320, 630, 28);
  addBall(world, vp, 3, 680, 630, 20);
  addBall(world, vp, 4, 900, 620, 26);

  // Stack 40 -> 28 -> 20
  world.onPointerDown(pt(320, 630, 1), vp);
  world.onPointerMove(pt(500, 575, 1), vp);
  world.onPointerUp(pt(500, 575, 1), vp);
  const t2 = snowmanTiersToScreen(world.snowmen[0]!, bounds);
  world.onPointerDown(pt(680, 630, 2), vp);
  world.onPointerMove(pt(t2[1]!.x, t2[1]!.y - 36, 2), vp);
  world.onPointerUp(pt(t2[1]!.x, t2[1]!.y - 36, 2), vp);
  assert.equal(world.snowmen[0]!.tiers.length, 3);
  const tiers = snowmanTiersToScreen(world.snowmen[0]!, bounds);

  // Stamp duck mold at (240, 620) and poop mold at (1060, 620)
  engine.setOutdoorTool("duck");
  engine.setOutdoorMold("duck");
  engine.handlePointerDown(pt(240, 620, 3));
  engine.handlePointerUp(pt(240, 620, 3));
  engine.setOutdoorMold("poop");
  engine.handlePointerDown(pt(1060, 620, 4));
  engine.handlePointerUp(pt(1060, 620, 4));
  assert.equal(world.ducks.length, 2);

  // 2. Place MULTIPLE accessories of the same kind freely without overwriting
  engine.setOutdoorTool("accessory");

  // Mouse hover shows preview before click
  engine.setOutdoorAccessory("buttons");
  engine.handlePointerHover(pt(tiers[1]!.x, tiers[1]!.y, 99, "mouse"));
  assert.ok(world.accessoryPreview !== null);
  assert.equal(world.accessoryPreview!.hostId, tiers[1]!.ball.id);

  // Buttons on BOTH middle tier (tier 1) AND bottom tier (tier 0)
  engine.handlePointerDown(pt(tiers[1]!.x, tiers[1]!.y - 6, 10));
  engine.handlePointerUp(pt(tiers[1]!.x, tiers[1]!.y - 6, 10));
  engine.handlePointerDown(pt(tiers[1]!.x, tiers[1]!.y + 8, 11));
  engine.handlePointerUp(pt(tiers[1]!.x, tiers[1]!.y + 8, 11));
  engine.handlePointerDown(pt(tiers[0]!.x, tiers[0]!.y - 8, 12));
  engine.handlePointerUp(pt(tiers[0]!.x, tiers[0]!.y - 8, 12));
  engine.handlePointerDown(pt(tiers[0]!.x, tiers[0]!.y + 10, 13));
  engine.handlePointerUp(pt(tiers[0]!.x, tiers[0]!.y + 10, 13));

  // Multiple twig arms (3 arms!) & multiple carrots (2 carrots!)
  engine.setOutdoorAccessory("arms");
  engine.handlePointerDown(pt(tiers[1]!.x - 22, tiers[1]!.y, 14));
  engine.handlePointerUp(pt(tiers[1]!.x - 22, tiers[1]!.y, 14));
  engine.handlePointerDown(pt(tiers[1]!.x + 22, tiers[1]!.y, 15));
  engine.handlePointerUp(pt(tiers[1]!.x + 22, tiers[1]!.y, 15));
  engine.handlePointerDown(pt(tiers[0]!.x + 34, tiers[0]!.y, 16));
  engine.handlePointerUp(pt(tiers[0]!.x + 34, tiers[0]!.y, 16));

  engine.setOutdoorAccessory("carrot");
  engine.handlePointerDown(pt(tiers[2]!.x + 4, tiers[2]!.y, 17));
  engine.handlePointerUp(pt(tiers[2]!.x + 4, tiers[2]!.y, 17));
  engine.handlePointerDown(pt(900, 620, 18)); // carrot on loose ball!
  engine.handlePointerUp(pt(900, 620, 18));

  // Hats on BOTH duck mold AND poop mold!
  engine.setOutdoorAccessory("hat");
  const duckPos = duckToScreen(world.ducks[0]!, bounds);
  const poopPos = duckToScreen(world.ducks[1]!, bounds);
  engine.handlePointerDown(pt(duckPos.x, duckPos.y - 16, 19, "touch"));
  engine.handlePointerUp(pt(duckPos.x, duckPos.y - 16, 19, "touch"));
  engine.handlePointerDown(pt(poopPos.x, poopPos.y - 16, 20, "touch"));
  engine.handlePointerUp(pt(poopPos.x, poopPos.y - 16, 20, "touch"));

  assert.equal(world.placedAccessories.length, 11);
  assert.equal(world.placedAccessories.filter((a) => a.kind === "buttons" && a.hostId === tiers[1]!.ball.id).length, 2);
  assert.equal(world.placedAccessories.filter((a) => a.kind === "buttons" && a.hostId === tiers[0]!.ball.id).length, 2);
  assert.equal(world.placedAccessories.filter((a) => a.kind === "arms").length, 3);
  assert.equal(world.placedAccessories.filter((a) => a.kind === "hat" && a.hostKind === "mold").length, 2);

  // 3. Individual accessory erase + Undo restores exact accessory & relative coordinates
  const poopHat = world.placedAccessories[world.placedAccessories.length - 1]!;
  const poopHatScreen = world.resolveAccessoryScreen(poopHat, bounds)!;
  engine.setOutdoorTool("erase");
  engine.handlePointerDown(pt(poopHatScreen.x, poopHatScreen.y, 21));
  engine.handlePointerUp(pt(poopHatScreen.x, poopHatScreen.y, 21));
  assert.equal(world.placedAccessories.length, 10);
  assert.equal(world.ducks.length, 2, "erasing individual hat must NOT erase poop mold");

  assert.equal(engine.undoOutdoor(), true);
  assert.equal(world.placedAccessories.length, 11);
  assert.equal(world.placedAccessories[10]!.hostId, poopHat.hostId);
  assert.equal(world.placedAccessories[10]!.relX, poopHat.relX);
  assert.equal(world.placedAccessories[10]!.relY, poopHat.relY);

  // 4. Erasing host object (duck mold at body away from hat) cascades its hat, Undo restores both!
  engine.handlePointerDown(pt(duckPos.x, duckPos.y + 12, 22));
  engine.handlePointerUp(pt(duckPos.x, duckPos.y + 12, 22));
  assert.equal(world.ducks.length, 1);
  assert.equal(world.placedAccessories.filter((a) => a.hostKind === "mold" && a.hostId === world.ducks[0]!.id).length, 1);
  assert.equal(world.placedAccessories.length, 10);

  assert.equal(engine.undoOutdoor(), true);
  assert.equal(world.ducks.length, 2);
  assert.equal(world.placedAccessories.length, 11);

  // 5. Accessories stay attached to their exact ball during resize AND during snowman collapse!
  engine.resize(390, 844, 2);
  const mobileBounds = computeSnowfieldBounds(engine.viewport);
  for (const acc of world.placedAccessories) {
    assert.ok(world.resolveAccessoryScreen(acc, mobileBounds) !== null, `acc ${acc.id} lost host after resize`);
  }
  engine.resize(1280, 720, 1);

  // Collapse a 2-tier snowman that has an accessory on its top ball -> accessory follows falling & landed ball
  const wCollapse = new SnowballWorld();
  addBall(wCollapse, vp, 1, 560, 620, 24);
  addBall(wCollapse, vp, 2, 380, 620, 18);
  addBall(wCollapse, vp, 3, 820, 620, 48);
  wCollapse.onPointerDown(pt(380, 620, 1), vp);
  wCollapse.onPointerMove(pt(560, 585, 1), vp);
  wCollapse.onPointerUp(pt(560, 585, 1), vp);
  const smTiers = snowmanTiersToScreen(wCollapse.snowmen[0]!, bounds);

  wCollapse.setTool("accessory");
  wCollapse.setSelectedAccessory("hat");
  wCollapse.onPointerDown(pt(smTiers[1]!.x, smTiers[1]!.y - 12, 2), vp);
  wCollapse.onPointerUp(pt(smTiers[1]!.x, smTiers[1]!.y - 12, 2), vp);
  assert.equal(wCollapse.placedAccessories.length, 1);

  // Drop oversized ball 3 -> collapses snowman
  wCollapse.setTool("snow");
  wCollapse.onPointerDown(pt(820, 620, 3), vp);
  wCollapse.onPointerMove(pt(smTiers[0]!.x + 6, (smTiers[0]!.y + smTiers[1]!.y) * 0.5, 3), vp);
  wCollapse.onPointerUp(pt(smTiers[0]!.x + 6, (smTiers[0]!.y + smTiers[1]!.y) * 0.5, 3), vp);
  assert.equal(wCollapse.snowmen.length, 0);
  assert.equal(wCollapse.fallingBalls.length, 2);
  // Mid-fall: hat still resolves to its falling ball!
  assert.ok(wCollapse.resolveAccessoryScreen(wCollapse.placedAccessories[0]!, bounds) !== null);
  for (let i = 0; i < 120; i += 1) wCollapse.update(0.05);
  assert.equal(wCollapse.fallingBalls.length, 0);
  // After landing: hat still resolves to its landed loose ball!
  assert.ok(wCollapse.resolveAccessoryScreen(wCollapse.placedAccessories[0]!, bounds) !== null);
});
