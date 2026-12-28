pub mod app;
pub mod scene;
pub mod scenes;

use app::Engine;
use scene::SceneId;
use wasm_bindgen::prelude::*;
use wasm_bindgen::JsCast;
use web_sys::{CanvasRenderingContext2d, HtmlCanvasElement};

/// WebAssembly entry point exposed to the minimal JS bootstrapper.
#[wasm_bindgen]
pub struct SnowyApp {
    canvas: HtmlCanvasElement,
    ctx: CanvasRenderingContext2d,
    engine: Engine,
}

#[wasm_bindgen]
impl SnowyApp {
    #[wasm_bindgen(constructor)]
    pub fn new(
        canvas: HtmlCanvasElement,
        css_width: f64,
        css_height: f64,
        dpr: f64,
    ) -> Result<SnowyApp, JsValue> {
        let context = canvas
            .get_context("2d")?
            .ok_or_else(|| JsValue::from_str("Canvas 2D context is unavailable"))?
            .dyn_into::<CanvasRenderingContext2d>()?;

        let app = Self {
            canvas,
            ctx: context,
            engine: Engine::new(css_width, css_height, dpr),
        };
        app.apply_canvas_size();
        Ok(app)
    }

    pub fn resize(&mut self, css_width: f64, css_height: f64, dpr: f64) {
        self.engine.resize(css_width, css_height, dpr);
        self.apply_canvas_size();
    }

    pub fn set_scene(&mut self, name: &str) -> bool {
        match SceneId::from_name(name) {
            Some(scene) => self.engine.set_scene(scene),
            None => false,
        }
    }

    pub fn toggle_scene(&mut self) -> String {
        self.engine.toggle_scene().as_str().to_string()
    }

    pub fn active_scene(&self) -> String {
        self.engine.active_scene().as_str().to_string()
    }

    pub fn frame(&mut self, timestamp_ms: f64) {
        let dt = self.engine.advance_timestamp(timestamp_ms);
        self.engine.update(dt);
        self.engine.render(&self.ctx);
    }

    pub fn frame_count(&self) -> u64 {
        self.engine.frame_count()
    }

    fn apply_canvas_size(&self) {
        let vp = self.engine.viewport();
        if self.canvas.width() != vp.backing_width {
            self.canvas.set_width(vp.backing_width);
        }
        if self.canvas.height() != vp.backing_height {
            self.canvas.set_height(vp.backing_height);
        }
    }
}
