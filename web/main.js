import init, { SnowyApp } from "./pkg/snowy_little_world.js";

const canvas = document.getElementById("world-canvas");
const sceneButtons = Array.from(document.querySelectorAll(".scene-btn"));
const bootErrorEl = document.getElementById("boot-error");

let app = null;
let rafId = null;
let dprMediaQuery = null;

function showBootError(message) {
  if (!bootErrorEl) return;
  bootErrorEl.textContent = message;
  bootErrorEl.hidden = false;
}

function getViewportMetrics() {
  const width = Math.max(1, window.innerWidth || canvas.clientWidth || 1);
  const height = Math.max(1, window.innerHeight || canvas.clientHeight || 1);
  const dpr = Math.max(1, window.devicePixelRatio || 1);
  return { width, height, dpr };
}

function syncHud(activeScene) {
  for (const btn of sceneButtons) {
    const isActive = btn.dataset.scene === activeScene;
    btn.classList.toggle("is-active", isActive);
    btn.setAttribute("aria-pressed", String(isActive));
  }
}

function syncResize() {
  if (!app) return;
  const { width, height, dpr } = getViewportMetrics();
  app.resize(width, height, dpr);
}

function watchDprChanges() {
  if (dprMediaQuery) {
    dprMediaQuery.removeEventListener("change", handleDprChange);
  }
  dprMediaQuery = window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`);
  dprMediaQuery.addEventListener("change", handleDprChange, { once: true });
}

function handleDprChange() {
  syncResize();
  watchDprChanges();
}

function switchScene(sceneName) {
  if (!app) return;
  app.set_scene(sceneName);
  syncHud(app.active_scene());
}

function frameLoop(timestampMs) {
  if (!app) return;
  app.frame(timestampMs);
  rafId = window.requestAnimationFrame(frameLoop);
}

function startLoop() {
  if (rafId !== null) return;
  rafId = window.requestAnimationFrame(frameLoop);
}

function stopLoop() {
  if (rafId !== null) {
    window.cancelAnimationFrame(rafId);
    rafId = null;
  }
}

function bindEvents() {
  for (const btn of sceneButtons) {
    btn.addEventListener("click", () => {
      const target = btn.dataset.scene;
      if (target) {
        switchScene(target);
      }
    });
  }

  window.addEventListener("resize", syncResize);
  window.addEventListener("orientationchange", syncResize);
  window.addEventListener("keydown", (event) => {
    if (event.metaKey || event.ctrlKey || event.altKey) return;
    if (event.key === "1") {
      switchScene("indoor");
    } else if (event.key === "2") {
      switchScene("outdoor");
    }
  });
  window.addEventListener("pagehide", stopLoop);
  window.addEventListener("pageshow", () => {
    if (app) startLoop();
  });

  watchDprChanges();
}

async function bootstrap() {
  try {
    await init();
    const { width, height, dpr } = getViewportMetrics();
    app = new SnowyApp(canvas, width, height, dpr);
    syncHud(app.active_scene());
    bindEvents();
    startLoop();
  } catch (err) {
    console.error("Failed to initialize Snowy Little World Wasm:", err);
    showBootError("Không thể khởi tạo WebAssembly. Hãy kiểm tra bản build web/pkg.");
  }
}

bootstrap();
