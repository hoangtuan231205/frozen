import test from "node:test";
import assert from "node:assert/strict";
import { Engine } from "../engine/app.ts";
import { createViewport } from "../engine/scene.ts";
import {
  BREATH_DURATION_SEC,
  computeWindowGlassRect,
  IndoorFogGrid,
  IndoorSnowfield,
  isPointInGlass,
  WINDOW_VIEWPORT_RATIO,
} from "./indoorFog.ts";

test("window glass occupies 85-90% of viewport in landscape and portrait", () => {
  assert.ok(WINDOW_VIEWPORT_RATIO >= 0.85 && WINDOW_VIEWPORT_RATIO <= 0.9);

  const landscape = createViewport(1280, 720, 1);
  const lg = computeWindowGlassRect(landscape);
  assert.ok(Math.abs(lg.width / 1280 - WINDOW_VIEWPORT_RATIO) < 1e-6);
  assert.ok(Math.abs(lg.height / 720 - WINDOW_VIEWPORT_RATIO) < 1e-6);
  assert.equal(isPointInGlass(640, 360, lg), true);
  assert.equal(isPointInGlass(10, 10, lg), false);

  const portrait = createViewport(390, 844, 2);
  const pg = computeWindowGlassRect(portrait);
  assert.ok(Math.abs(pg.width / 390 - WINDOW_VIEWPORT_RATIO) < 1e-6);
  assert.ok(Math.abs(pg.height / 844 - WINDOW_VIEWPORT_RATIO) < 1e-6);
  assert.equal(isPointInGlass(195, 422, pg), true);
  assert.equal(isPointInGlass(5, 422, pg), false);
});

test("breath builds condensation fog, wiping inside glass clears stroke, and stroke fades back over time", () => {
  const viewport = createViewport(1000, 600, 1);
  const glass = computeWindowGlassRect(viewport);
  const fog = new IndoorFogGrid(96, 60);

  assert.equal(fog.averageDensity(), 0);
  assert.equal(fog.hasVisibleFog(), false);

  // Trigger breath and advance through full breath bloom
  fog.triggerBreath();
  for (let i = 0; i < 20; i += 1) {
    fog.update(BREATH_DURATION_SEC / 20);
  }
  const centerFogged = fog.sampleDensity(0.5, 0.5);
  assert.ok(centerFogged > 0.55, `Expected center fog > 0.55, got ${centerFogged}`);

  // Wipe across the center inside the glass
  const wiped = fog.wipeSegment(420, 300, 580, 300, glass, 20);
  assert.equal(wiped, true);
  const centerCleared = fog.sampleDensity(0.5, 0.5);
  assert.ok(centerCleared < centerFogged * 0.25, `Expected cleared fog < 25% of fogged, got ${centerCleared}`);

  // Advance time -> wiped stroke gradually fades back toward surrounding fog
  for (let i = 0; i < 60; i += 1) {
    fog.update(0.05); // 3 seconds
  }
  const centerAfter3s = fog.sampleDensity(0.5, 0.5);
  assert.ok(
    centerAfter3s > centerCleared + 0.15,
    `Expected stroke to fade back over time (${centerCleared} -> ${centerAfter3s})`,
  );
});

test("drawing outside glass frame never modifies fog cells", () => {
  const viewport = createViewport(1000, 600, 1);
  const glass = computeWindowGlassRect(viewport);
  const fog = new IndoorFogGrid(96, 60);

  fog.triggerBreath();
  for (let i = 0; i < 20; i += 1) {
    fog.update(BREATH_DURATION_SEC / 20);
  }
  const snapshotBefore = new Float32Array(fog.density);

  // Stroke completely outside top-left frame margin (glass starts at x=60, y=36)
  const changed = fog.wipeSegment(5, 5, 45, 25, glass, 20);
  assert.equal(changed, false);
  assert.deepEqual(fog.density, snapshotBefore);
});

test("snowflakes drift downward continuously and wrap seamlessly", () => {
  const snow = new IndoorSnowfield(30);
  const initialY = snow.flakes.map((f) => f.y);

  for (let i = 0; i < 40; i += 1) {
    snow.update(0.05); // 2 seconds
  }

  let moved = 0;
  for (let i = 0; i < snow.flakes.length; i += 1) {
    const flake = snow.flakes[i]!;
    assert.ok(flake.y >= -0.05 && flake.y <= 1.05);
    assert.ok(flake.x >= -0.05 && flake.x <= 1.05);
    if (Math.abs(flake.y - initialY[i]!) > 1e-4) {
      moved += 1;
    }
  }
  assert.equal(moved, snow.flakes.length);
});

test("Engine triggers breath only in indoor scene and forwards pointer drawing only inside glass", () => {
  const engine = new Engine(1000, 600, 1);
  assert.equal(engine.triggerIndoorBreath(), true);

  for (let i = 0; i < 20; i += 1) {
    engine.update(0.05);
  }
  const beforeDraw = engine.indoor.fog.sampleDensity(0.5, 0.5);
  assert.ok(beforeDraw > 0.5);

  // Pointer drag inside glass clears center fog
  engine.handlePointerDown({
    pointerId: 1,
    x: 460,
    y: 300,
    pressure: 0.5,
    pointerType: "mouse",
    isPrimary: true,
  });
  engine.handlePointerMove({
    pointerId: 1,
    x: 540,
    y: 300,
    pressure: 0.5,
    pointerType: "mouse",
    isPrimary: true,
  });
  engine.handlePointerUp({
    pointerId: 1,
    x: 540,
    y: 300,
    pressure: 0,
    pointerType: "mouse",
    isPrimary: true,
  });

  const afterDraw = engine.indoor.fog.sampleDensity(0.5, 0.5);
  assert.ok(afterDraw < beforeDraw * 0.3);

  // Switching to outdoor disables indoor breath trigger
  engine.setScene("outdoor");
  assert.equal(engine.triggerIndoorBreath(), false);
});
