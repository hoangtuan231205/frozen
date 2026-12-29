import test from "node:test";
import assert from "node:assert/strict";
import { Engine, MAX_DT_SEC } from "./app.ts";
import { createViewport, MAX_DPR } from "./scene.ts";

test("defaults to indoor and clamps viewport and DPR", () => {
  const engine = new Engine(1280, 720, 2);
  assert.equal(engine.activeScene, "indoor");
  assert.equal(engine.viewport.backingWidth, 2560);
  assert.equal(engine.viewport.backingHeight, 1440);
  assert.equal(engine.viewport.dpr, 2);
  assert.equal(engine.viewport.orientation, "landscape");

  const clamped = createViewport(-10, Number.NaN, 8);
  assert.equal(clamped.cssWidth, 1);
  assert.equal(clamped.cssHeight, 1);
  assert.equal(clamped.dpr, MAX_DPR);
  assert.equal(clamped.backingWidth, MAX_DPR);

  const portrait = createViewport(390, 844, 3);
  assert.equal(portrait.orientation, "portrait");
  assert.equal(portrait.dpr, MAX_DPR);
  assert.equal(portrait.backingWidth, 780);
  assert.equal(portrait.backingHeight, 1688);
});

test("switches between two scenes without resetting inactive scene", () => {
  const engine = new Engine(800, 600, 1);
  engine.update(0.016);
  const indoorElapsed = engine.indoor.elapsed;
  assert.ok(indoorElapsed > 0);

  assert.equal(engine.setScene("outdoor"), true);
  assert.equal(engine.activeScene, "outdoor");
  assert.equal(engine.transitionProgress, 0);
  assert.equal(engine.setScene("outdoor"), false);

  engine.update(0.05);
  assert.ok(engine.outdoor.elapsed > 0);
  assert.ok(engine.transitionProgress > 0);
  // Indoor scene state is preserved while Outdoor is active
  assert.equal(engine.indoor.elapsed, indoorElapsed);

  assert.equal(engine.toggleScene(), "indoor");
  assert.equal(engine.activeScene, "indoor");
});

test("clamps delta time and handles tab-switch spike", () => {
  const engine = new Engine(800, 600, 1);
  assert.equal(engine.advanceTimestamp(1000), 0);

  const dtNormal = engine.advanceTimestamp(1016);
  assert.ok(Math.abs(dtNormal - 0.016) < 1e-6);

  // Simulate 5-second tab pause -> must clamp to MAX_DT_SEC
  const dtSpike = engine.advanceTimestamp(6016);
  assert.equal(dtSpike, MAX_DT_SEC);

  // Non-monotonic timestamp -> 0
  assert.equal(engine.advanceTimestamp(5000), 0);
});

test("resize updates backing dimensions and orientation", () => {
  const engine = new Engine(800, 600, 1);
  const vp = engine.resize(390, 844, 1.5);
  assert.equal(vp.backingWidth, 585);
  assert.equal(vp.backingHeight, 1266);
  assert.equal(vp.orientation, "portrait");
  assert.deepEqual(engine.viewport, vp);
});

test("handles unified Pointer Events (mouse/touch/pen) and cancels on scene switch", () => {
  const engine = new Engine(390, 844, 2);

  // Ignore non-primary pointer
  assert.equal(
    engine.handlePointerDown({
      pointerId: 2,
      x: 50,
      y: 50,
      pressure: 0.5,
      pointerType: "touch",
      isPrimary: false,
    }),
    false,
  );
  assert.equal(engine.pointer.active, false);

  // Accept primary touch pointer
  assert.equal(
    engine.handlePointerDown({
      pointerId: 1,
      x: 100,
      y: 200,
      pressure: 0.5,
      pointerType: "touch",
      isPrimary: true,
    }),
    true,
  );
  assert.equal(engine.pointer.active, true);
  assert.equal(engine.pointer.pointerType, "touch");

  // Track move
  assert.equal(
    engine.handlePointerMove({
      pointerId: 1,
      x: 140,
      y: 230,
      pressure: 0.5,
      pointerType: "touch",
      isPrimary: true,
    }),
    true,
  );
  assert.equal(engine.pointer.lastX, 100);
  assert.equal(engine.pointer.x, 140);

  // Switching scene cancels active pointer cleanly
  assert.equal(engine.setScene("outdoor"), true);
  assert.equal(engine.pointer.active, false);
  assert.equal(engine.pointer.pointerId, null);
});
