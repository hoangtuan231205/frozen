import "./styles.css";
import { Engine } from "./engine/app.ts";
import { createHudButtonController } from "./hudButton.ts";
import {
  isSceneId,
  normalizePointerType,
  type PointerPoint,
  type SceneId,
} from "./engine/scene.ts";

const canvasEl = document.getElementById("world-canvas");
const sceneButtons = Array.from(document.querySelectorAll<HTMLButtonElement>(".scene-btn"));
const indoorHudEl = document.getElementById("indoor-hud");
const breathBtnEl = document.getElementById("breath-btn");
const bootErrorEl = document.getElementById("boot-error");

let engine: Engine | null = null;
let ctx: CanvasRenderingContext2D | null = null;
let rafId: number | null = null;
let dprMediaQuery: MediaQueryList | null = null;

function showBootError(message: string): void {
  if (!bootErrorEl) return;
  bootErrorEl.textContent = message;
  bootErrorEl.hidden = false;
}

function getViewportMetrics(canvas: HTMLCanvasElement): {
  width: number;
  height: number;
  dpr: number;
} {
  const vv = window.visualViewport;
  const width = Math.max(1, Math.round(vv?.width ?? window.innerWidth ?? canvas.clientWidth ?? 1));
  const height = Math.max(
    1,
    Math.round(vv?.height ?? window.innerHeight ?? canvas.clientHeight ?? 1),
  );
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  return { width, height, dpr };
}

function applyCanvasBackingSize(canvas: HTMLCanvasElement, targetEngine: Engine): void {
  const vp = targetEngine.viewport;
  if (canvas.width !== vp.backingWidth) {
    canvas.width = vp.backingWidth;
  }
  if (canvas.height !== vp.backingHeight) {
    canvas.height = vp.backingHeight;
  }
}

function syncHud(activeScene: SceneId): void {
  for (const btn of sceneButtons) {
    const isActive = btn.dataset.scene === activeScene;
    btn.classList.toggle("is-active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  }
  if (indoorHudEl) {
    indoorHudEl.hidden = activeScene !== "indoor";
  }
}

function syncResize(canvas: HTMLCanvasElement): void {
  if (!engine) return;
  const { width, height, dpr } = getViewportMetrics(canvas);
  engine.resize(width, height, dpr);
  applyCanvasBackingSize(canvas, engine);
}

function watchDprChanges(canvas: HTMLCanvasElement): void {
  if (dprMediaQuery) {
    dprMediaQuery.removeEventListener("change", onDprChange);
  }
  dprMediaQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
  dprMediaQuery.addEventListener("change", onDprChange, { once: true });

  function onDprChange(): void {
    syncResize(canvas);
    watchDprChanges(canvas);
  }
}

function switchScene(sceneName: SceneId): void {
  if (!engine) return;
  engine.setScene(sceneName);
  syncHud(engine.activeScene);
}

function toPointerPoint(event: PointerEvent, canvas: HTMLCanvasElement): PointerPoint {
  const rect = canvas.getBoundingClientRect();
  return {
    pointerId: event.pointerId,
    x: event.clientX - rect.left,
    y: event.clientY - rect.top,
    pressure: event.pressure,
    pointerType: normalizePointerType(event.pointerType),
    isPrimary: event.isPrimary,
  };
}

function frameLoop(timestampMs: number): void {
  if (!engine || !ctx) return;
  const dt = engine.advanceTimestamp(timestampMs);
  engine.update(dt);
  engine.render(ctx);
  rafId = window.requestAnimationFrame(frameLoop);
}

function startLoop(): void {
  if (rafId !== null) return;
  rafId = window.requestAnimationFrame(frameLoop);
}

function stopLoop(): void {
  if (rafId !== null) {
    window.cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function bindEvents(canvas: HTMLCanvasElement): void {
  for (const btn of sceneButtons) {
    const controller = createHudButtonController(() => {
      const target = btn.dataset.scene;
      if (target && isSceneId(target)) {
        switchScene(target);
      }
    });

    btn.addEventListener("pointerdown", (event: PointerEvent) => {
      controller.onPointerDown(event);
    });

    btn.addEventListener("pointercancel", (event: PointerEvent) => {
      controller.onPointerCancel(event);
    });

    btn.addEventListener("pointerup", (event: PointerEvent) => {
      controller.onPointerUp(event, btn.getBoundingClientRect());
    });

    btn.addEventListener("click", (event: MouseEvent) => {
      const pointerEvt = event as MouseEvent & { pointerId?: number; pointerType?: string };
      controller.onClick({
        pointerId: pointerEvt.pointerId,
        pointerType: pointerEvt.pointerType,
        detail: event.detail,
      });
    });
  }

  if (breathBtnEl instanceof HTMLButtonElement) {
    const breathController = createHudButtonController(() => {
      engine?.triggerIndoorBreath();
    });

    breathBtnEl.addEventListener("pointerdown", (event: PointerEvent) => {
      breathController.onPointerDown(event);
    });
    breathBtnEl.addEventListener("pointercancel", (event: PointerEvent) => {
      breathController.onPointerCancel(event);
    });
    breathBtnEl.addEventListener("pointerup", (event: PointerEvent) => {
      breathController.onPointerUp(event, breathBtnEl.getBoundingClientRect());
    });
    breathBtnEl.addEventListener("click", (event: MouseEvent) => {
      const pointerEvt = event as MouseEvent & { pointerId?: number; pointerType?: string };
      breathController.onClick({
        pointerId: pointerEvt.pointerId,
        pointerType: pointerEvt.pointerType,
        detail: event.detail,
      });
    });
  }

  canvas.addEventListener("pointerdown", (event: PointerEvent) => {
    if (!engine) return;
    const accepted = engine.handlePointerDown(toPointerPoint(event, canvas));
    if (accepted) {
      try {
        canvas.setPointerCapture(event.pointerId);
      } catch {
        // Synthetic or detached pointer events may not support capture.
      }
    }
  });

  canvas.addEventListener("pointermove", (event: PointerEvent) => {
    if (!engine) return;
    engine.handlePointerMove(toPointerPoint(event, canvas));
  });

  canvas.addEventListener("pointerup", (event: PointerEvent) => {
    if (!engine) return;
    engine.handlePointerUp(toPointerPoint(event, canvas));
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
  });

  canvas.addEventListener("pointercancel", (event: PointerEvent) => {
    if (!engine) return;
    engine.handlePointerCancel(event.pointerId);
  });

  canvas.addEventListener("lostpointercapture", (event: PointerEvent) => {
    if (!engine) return;
    engine.handlePointerCancel(event.pointerId);
  });

  canvas.addEventListener("contextmenu", (event) => {
    event.preventDefault();
  });

  const handleResize = (): void => syncResize(canvas);
  window.addEventListener("resize", handleResize);
  window.addEventListener("orientationchange", handleResize);
  window.visualViewport?.addEventListener("resize", handleResize);

  window.addEventListener("keydown", (event: KeyboardEvent) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "1") {
      switchScene("indoor");
    } else if (event.key === "2") {
      switchScene("outdoor");
    }
  });

  window.addEventListener("pagehide", stopLoop);
  window.addEventListener("pageshow", () => {
    if (engine) startLoop();
  });

  watchDprChanges(canvas);
}

function bootstrap(): void {
  if (!(canvasEl instanceof HTMLCanvasElement)) {
    showBootError("Không tìm thấy phần tử canvas #world-canvas.");
    return;
  }

  const context = canvasEl.getContext("2d", { alpha: false });
  if (!context) {
    showBootError("Trình duyệt không hỗ trợ Canvas 2D.");
    return;
  }

  ctx = context;
  const { width, height, dpr } = getViewportMetrics(canvasEl);
  engine = new Engine(width, height, dpr);
  applyCanvasBackingSize(canvasEl, engine);
  syncHud(engine.activeScene);
  bindEvents(canvasEl);
  startLoop();
}

bootstrap();
