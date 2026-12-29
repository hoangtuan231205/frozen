import test from "node:test";
import assert from "node:assert/strict";
import { createHudButtonController, type HudRect } from "./hudButton.ts";

const BUTTON_RECT: HudRect = { left: 100, right: 200, top: 20, bottom: 60 };

test("touch after canvas drag without compatibility click activates once", () => {
  let count = 0;
  const ctrl = createHudButtonController(() => {
    count += 1;
  });

  ctrl.onPointerDown({ pointerId: 4, pointerType: "touch", isPrimary: true });
  const activated = ctrl.onPointerUp(
    { pointerId: 4, pointerType: "touch", isPrimary: true, clientX: 150, clientY: 40 },
    BUTTON_RECT,
  );

  assert.equal(activated, true);
  assert.equal(count, 1);
});

test("touch with compatibility click activates only once (no duplicate trigger)", () => {
  let count = 0;
  const ctrl = createHudButtonController(() => {
    count += 1;
  });

  ctrl.onPointerDown({ pointerId: 2, pointerType: "touch", isPrimary: true });
  assert.equal(
    ctrl.onPointerUp(
      { pointerId: 2, pointerType: "touch", isPrimary: true, clientX: 150, clientY: 40 },
      BUTTON_RECT,
    ),
    true,
  );
  assert.equal(ctrl.onClick({ pointerId: 2, pointerType: "touch", detail: 1 }), false);
  assert.equal(count, 1);
});

test("touch without click followed immediately by mouse, Enter, or Space click is NOT blocked", () => {
  let count = 0;
  const ctrl = createHudButtonController(() => {
    count += 1;
  });

  // Touch activates without compatibility click (e.g. right after canvas drag)
  ctrl.onPointerDown({ pointerId: 5, pointerType: "touch", isPrimary: true });
  ctrl.onPointerUp(
    { pointerId: 5, pointerType: "touch", isPrimary: true, clientX: 150, clientY: 40 },
    BUTTON_RECT,
  );
  assert.equal(count, 1);

  // Immediately followed by keyboard Enter/Space (pointerType: "", pointerId: -1, detail: 0)
  assert.equal(ctrl.onClick({ pointerId: -1, pointerType: "", detail: 0 }), true);
  assert.equal(count, 2);

  // Another touch without click, immediately followed by mouse click
  ctrl.onPointerDown({ pointerId: 6, pointerType: "touch", isPrimary: true });
  ctrl.onPointerUp(
    { pointerId: 6, pointerType: "touch", isPrimary: true, clientX: 150, clientY: 40 },
    BUTTON_RECT,
  );
  assert.equal(count, 3);

  ctrl.onPointerDown({ pointerId: 1, pointerType: "mouse", isPrimary: true });
  assert.equal(ctrl.onClick({ pointerId: 1, pointerType: "mouse", detail: 1 }), true);
  assert.equal(count, 4);
});

test("releasing touch outside button edge rejects activation even if browser synthesizes click", () => {
  let count = 0;
  const ctrl = createHudButtonController(() => {
    count += 1;
  });

  // Start 2px inside top edge, drag up 5px to y = top - 3 (17), release
  ctrl.onPointerDown({ pointerId: 7, pointerType: "touch", isPrimary: true });
  assert.equal(
    ctrl.onPointerUp(
      { pointerId: 7, pointerType: "touch", isPrimary: true, clientX: 150, clientY: 17 },
      BUTTON_RECT,
    ),
    false,
  );
  // Browser still synthesizes compatibility touch click for pointerId 7 -> must be ignored!
  assert.equal(ctrl.onClick({ pointerId: 7, pointerType: "touch", detail: 1 }), false);
  assert.equal(count, 0);

  // Subsequent independent mouse or touch click still works immediately
  assert.equal(ctrl.onClick({ pointerId: 1, pointerType: "mouse", detail: 1 }), true);
  assert.equal(count, 1);
});

test("pointercancel does not activate and ignores stray click, then allows next tap", () => {
  let count = 0;
  const ctrl = createHudButtonController(() => {
    count += 1;
  });

  ctrl.onPointerDown({ pointerId: 8, pointerType: "touch", isPrimary: true });
  ctrl.onPointerCancel({ pointerId: 8 });
  assert.equal(ctrl.onClick({ pointerId: 8, pointerType: "touch", detail: 1 }), false);
  assert.equal(count, 0);

  // Next independent touch tap succeeds
  ctrl.onPointerDown({ pointerId: 9, pointerType: "touch", isPrimary: true });
  assert.equal(
    ctrl.onPointerUp(
      { pointerId: 9, pointerType: "touch", isPrimary: true, clientX: 150, clientY: 40 },
      BUTTON_RECT,
    ),
    true,
  );
  assert.equal(count, 1);
});

test("rapid consecutive touch taps activate every time", () => {
  let count = 0;
  const ctrl = createHudButtonController(() => {
    count += 1;
  });

  for (let id = 10; id < 15; id += 1) {
    ctrl.onPointerDown({ pointerId: id, pointerType: "touch", isPrimary: true });
    assert.equal(
      ctrl.onPointerUp(
        { pointerId: id, pointerType: "touch", isPrimary: true, clientX: 150, clientY: 40 },
        BUTTON_RECT,
      ),
      true,
    );
  }
  assert.equal(count, 5);
});
