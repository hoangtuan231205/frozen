use crate::scene::{SceneId, Viewport};
use crate::scenes::indoor::IndoorScene;
use crate::scenes::outdoor::OutdoorScene;
use web_sys::CanvasRenderingContext2d;

/// Maximum simulation delta time per frame (seconds) to avoid tab-switch spikes.
pub const MAX_DT_SEC: f64 = 0.05;

/// Duration of the cross-fade veil when switching scenes (seconds).
pub const TRANSITION_DURATION_SEC: f64 = 0.25;

/// Pure Rust simulation & scene manager (unit-testable without a browser).
#[derive(Debug)]
pub struct Engine {
    viewport: Viewport,
    active_scene: SceneId,
    indoor: IndoorScene,
    outdoor: OutdoorScene,
    last_timestamp_ms: Option<f64>,
    elapsed_sec: f64,
    frame_count: u64,
    transition_progress: f64,
}

impl Engine {
    pub fn new(css_width: f64, css_height: f64, dpr: f64) -> Self {
        Self {
            viewport: Viewport::new(css_width, css_height, dpr),
            active_scene: SceneId::Indoor,
            indoor: IndoorScene::new(),
            outdoor: OutdoorScene::new(),
            last_timestamp_ms: None,
            elapsed_sec: 0.0,
            frame_count: 0,
            transition_progress: 1.0,
        }
    }

    pub fn viewport(&self) -> Viewport {
        self.viewport
    }

    pub fn active_scene(&self) -> SceneId {
        self.active_scene
    }

    pub fn frame_count(&self) -> u64 {
        self.frame_count
    }

    pub fn elapsed_sec(&self) -> f64 {
        self.elapsed_sec
    }

    pub fn transition_progress(&self) -> f64 {
        self.transition_progress
    }

    pub fn resize(&mut self, css_width: f64, css_height: f64, dpr: f64) -> Viewport {
        self.viewport = Viewport::new(css_width, css_height, dpr);
        self.viewport
    }

    pub fn set_scene(&mut self, scene: SceneId) -> bool {
        if self.active_scene == scene {
            return false;
        }
        self.active_scene = scene;
        self.transition_progress = 0.0;
        true
    }

    pub fn toggle_scene(&mut self) -> SceneId {
        let next = self.active_scene.toggled();
        self.set_scene(next);
        next
    }

    /// Computes clamped delta time in seconds from a `requestAnimationFrame` timestamp.
    pub fn advance_timestamp(&mut self, timestamp_ms: f64) -> f64 {
        if !timestamp_ms.is_finite() {
            return 0.0;
        }

        let dt = match self.last_timestamp_ms {
            Some(prev) if timestamp_ms > prev => ((timestamp_ms - prev) / 1000.0).min(MAX_DT_SEC),
            _ => 0.0,
        };

        self.last_timestamp_ms = Some(timestamp_ms);
        dt
    }

    pub fn update(&mut self, dt: f64) {
        let safe_dt = if dt.is_finite() && dt > 0.0 {
            dt.min(MAX_DT_SEC)
        } else {
            0.0
        };

        self.elapsed_sec += safe_dt;
        self.frame_count = self.frame_count.saturating_add(1);

        if self.transition_progress < 1.0 {
            self.transition_progress =
                (self.transition_progress + safe_dt / TRANSITION_DURATION_SEC).min(1.0);
        }

        match self.active_scene {
            SceneId::Indoor => self.indoor.update(safe_dt),
            SceneId::Outdoor => self.outdoor.update(safe_dt),
        }
    }

    pub fn render(&self, ctx: &CanvasRenderingContext2d) {
        let vp = self.viewport;
        let _ = ctx.set_transform(vp.dpr, 0.0, 0.0, vp.dpr, 0.0, 0.0);

        match self.active_scene {
            SceneId::Indoor => self.indoor.render(ctx, vp),
            SceneId::Outdoor => self.outdoor.render(ctx, vp),
        }

        // Smooth fade-in veil on scene transition
        if self.transition_progress < 1.0 {
            let alpha = (1.0 - self.transition_progress).clamp(0.0, 1.0) * 0.45;
            ctx.set_fill_style_str(&format!("rgba(12, 20, 36, {:.3})", alpha));
            ctx.fill_rect(0.0, 0.0, vp.css_width, vp.css_height);
        }
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn defaults_to_indoor_and_clamps_viewport() {
        let engine = Engine::new(1280.0, 720.0, 2.0);
        assert_eq!(engine.active_scene(), SceneId::Indoor);
        assert_eq!(engine.viewport().backing_width, 2560);
        assert_eq!(engine.viewport().backing_height, 1440);
        assert_eq!(engine.viewport().dpr, 2.0);

        let clamped = Viewport::new(-10.0, f64::NAN, 8.0);
        assert_eq!(clamped.css_width, 1.0);
        assert_eq!(clamped.css_height, 1.0);
        assert_eq!(clamped.dpr, Viewport::MAX_DPR);
        assert_eq!(clamped.backing_width, 3);
    }

    #[test]
    fn switches_between_two_scenes_without_resetting_inactive_scene() {
        let mut engine = Engine::new(800.0, 600.0, 1.0);
        engine.update(0.016);
        let indoor_elapsed = engine.indoor.elapsed;
        assert!(indoor_elapsed > 0.0);

        assert!(engine.set_scene(SceneId::Outdoor));
        assert_eq!(engine.active_scene(), SceneId::Outdoor);
        assert_eq!(engine.transition_progress(), 0.0);
        assert!(!engine.set_scene(SceneId::Outdoor));

        engine.update(0.05);
        assert!(engine.outdoor.elapsed > 0.0);
        assert!(engine.transition_progress() > 0.0);
        // Indoor scene state is preserved while Outdoor is active
        assert_eq!(engine.indoor.elapsed, indoor_elapsed);

        assert_eq!(engine.toggle_scene(), SceneId::Indoor);
        assert_eq!(engine.active_scene(), SceneId::Indoor);
    }

    #[test]
    fn clamps_delta_time_and_handles_tab_switch_spike() {
        let mut engine = Engine::new(800.0, 600.0, 1.0);
        assert_eq!(engine.advance_timestamp(1000.0), 0.0);
        let dt_normal = engine.advance_timestamp(1016.0);
        assert!((dt_normal - 0.016).abs() < 1e-6);

        // Simulate 5-second tab pause -> must clamp to MAX_DT_SEC
        let dt_spike = engine.advance_timestamp(6016.0);
        assert_eq!(dt_spike, MAX_DT_SEC);

        // Non-monotonic timestamp -> 0.0
        assert_eq!(engine.advance_timestamp(5000.0), 0.0);
    }

    #[test]
    fn resize_updates_backing_dimensions() {
        let mut engine = Engine::new(800.0, 600.0, 1.0);
        let vp = engine.resize(1440.0, 900.0, 1.5);
        assert_eq!(vp.backing_width, 2160);
        assert_eq!(vp.backing_height, 1350);
        assert_eq!(engine.viewport(), vp);
    }
}
