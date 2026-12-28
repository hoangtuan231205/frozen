use crate::scene::Viewport;
use web_sys::CanvasRenderingContext2d;

/// Outdoor snowfield scene state (expanded in TASK-003+ with snowball rolling and snowman building).
#[derive(Debug, Default)]
pub struct OutdoorScene {
    pub elapsed: f64,
}

impl OutdoorScene {
    pub fn new() -> Self {
        Self { elapsed: 0.0 }
    }

    pub fn update(&mut self, dt: f64) {
        self.elapsed += dt;
    }

    pub fn render(&self, ctx: &CanvasRenderingContext2d, viewport: Viewport) {
        let w = viewport.css_width;
        let h = viewport.css_height;

        // Crisp winter sky gradient
        let grad = ctx.create_linear_gradient(0.0, 0.0, 0.0, h * 0.65);
        let _ = grad.add_color_stop(0.0, "#1c3152");
        let _ = grad.add_color_stop(0.55, "#476c99");
        let _ = grad.add_color_stop(1.0, "#9ab8d9");
        ctx.set_fill_style_canvas_gradient(&grad);
        ctx.fill_rect(0.0, 0.0, w, h);

        // Subtle winter moon/sun glow moving gently to verify live loop
        let glow_x = w * 0.78;
        let glow_y = h * 0.22 + (self.elapsed * 0.6).sin() * 2.5;
        let glow_r = (w.min(h) * 0.075).clamp(28.0, 68.0);
        ctx.set_fill_style_str("rgba(255, 248, 232, 0.16)");
        ctx.begin_path();
        let _ = ctx.arc(glow_x, glow_y, glow_r * 1.65, 0.0, std::f64::consts::TAU);
        ctx.fill();

        ctx.set_fill_style_str("rgba(255, 250, 240, 0.85)");
        ctx.begin_path();
        let _ = ctx.arc(glow_x, glow_y, glow_r * 0.55, 0.0, std::f64::consts::TAU);
        ctx.fill();

        // Distant snow hill
        let far_y = h * 0.54;
        ctx.set_fill_style_str("#c4d8ec");
        ctx.begin_path();
        ctx.move_to(0.0, h);
        ctx.line_to(0.0, far_y);
        ctx.quadratic_curve_to(w * 0.28, far_y - h * 0.09, w * 0.58, far_y + h * 0.01);
        ctx.quadratic_curve_to(w * 0.82, far_y + h * 0.07, w, far_y - h * 0.04);
        ctx.line_to(w, h);
        ctx.close_path();
        ctx.fill();

        // Main interactive snowfield expanse
        let ground_y = h * 0.62;
        let ground_grad = ctx.create_linear_gradient(0.0, ground_y, 0.0, h);
        let _ = ground_grad.add_color_stop(0.0, "#e6f0fa");
        let _ = ground_grad.add_color_stop(1.0, "#f5f9fe");
        ctx.set_fill_style_canvas_gradient(&ground_grad);
        ctx.begin_path();
        ctx.move_to(0.0, h);
        ctx.line_to(0.0, ground_y + h * 0.02);
        ctx.quadratic_curve_to(w * 0.42, ground_y - h * 0.05, w * 0.74, ground_y + h * 0.01);
        ctx.quadratic_curve_to(w * 0.90, ground_y + h * 0.04, w, ground_y);
        ctx.line_to(w, h);
        ctx.close_path();
        ctx.fill();
    }
}
