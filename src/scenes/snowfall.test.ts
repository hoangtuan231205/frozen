import test from "node:test";
import assert from "node:assert/strict";
import { Engine } from "../engine/app.ts";
import { createViewport, MAX_BACKING_PIXELS } from "../engine/scene.ts";
import { computeWindVelocity, ParallaxSnowfall } from "./snowfall.ts";

test("ParallaxSnowfall spans 3 depth layers, responds to wind, and wraps seamlessly", () => {
  const snow = new ParallaxSnowfall(60, 42);
  const layerCounts = [0, 0, 0];
  for (const f of snow.flakes) {
    layerCounts[f.layer]! += 1;
  }
  assert.deepEqual(layerCounts, [20, 20, 20]);

  const initialX = snow.flakes.map((f) => f.x);
  const initialY = snow.flakes.map((f) => f.y);

  for (let i = 0; i < 60; i += 1) {
    snow.update(0.05); // 3 seconds
  }

  let movedX = 0;
  let movedY = 0;
  for (let i = 0; i < snow.flakes.length; i += 1) {
    const f = snow.flakes[i]!;
    assert.ok(f.x >= -0.05 && f.x <= 1.05);
    assert.ok(f.y >= -0.05 && f.y <= 1.05);
    if (Math.abs(f.x - initialX[i]!) > 1e-4) movedX += 1;
    if (Math.abs(f.y - initialY[i]!) > 1e-4) movedY += 1;
  }
  assert.equal(movedX, snow.flakes.length);
  assert.equal(movedY, snow.flakes.length);
  assert.ok(Math.abs(computeWindVelocity(1.5)) > 0.001);
});

test("adaptive DPR pixel budget caps ultra-high-res backing buffers without breaking standard viewports", () => {
  const standard = createViewport(1280, 720, 2);
  assert.equal(standard.dpr, 2);
  assert.equal(standard.backingWidth, 2560);
  assert.equal(standard.backingHeight, 1440);

  const highRes = createViewport(1920, 1080, 2);
  assert.ok(highRes.backingWidth * highRes.backingHeight <= MAX_BACKING_PIXELS * 1.01);
  assert.ok(highRes.dpr >= 1 && highRes.dpr < 2);
});

test("Engine.resetTimestamp prevents dt jump after resuming from hidden tab", () => {
  const engine = new Engine(1280, 720, 1);
  assert.equal(engine.advanceTimestamp(1000), 0);
  assert.ok(Math.abs(engine.advanceTimestamp(1016) - 0.016) < 1e-6);

  // Tab hidden for 30 seconds -> resetTimestamp on resume -> first resumed frame has dt=0
  engine.resetTimestamp();
  assert.equal(engine.advanceTimestamp(31016), 0);
  assert.ok(Math.abs(engine.advanceTimestamp(31032) - 0.016) < 1e-6);
});
