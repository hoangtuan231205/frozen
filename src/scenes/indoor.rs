use crate::scene::Viewport;
use web_sys::CanvasRenderingContext2d;

/// Indoor window scene state (expanded in TASK-002 with snow, breath fog, and glass drawing).
#[derive(Debug, Default)]
pub struct IndoorScene {
    pub elapsed: f64,
}

impl IndoorScene {
    pub fn new() -> Self {
        Self { elapsed: 0.0 }
    }

    pub fn update(&mut self, dt: f64) {
        self.elapsed += dt;
    }

    pub fn render(&self, ctx: &CanvasRenderingContext2d, viewport: Viewport) {
        let w = viewport.css_width;
        let h = viewport.css_height;

        // Warm minimal interior wall border
        ctx.set_fill_style_str("#25232b");
        ctx.fill_rect(0.0, 0.0, w, h);

        // Window occupies ~88% of viewport width and height
        let win_w = w * 0.88;
        let win_h = h * 0.88;
        let win_x = (w - win_w) * 0.5;
        let win_y = (h - win_h) * 0.5;

        // Subtle outer frame highlight
        ctx.set_fill_style_str("#3a3542");
        ctx.fill_rect(win_x - 8.0, win_y - 8.0, win_w + 16.0, win_h + 16.0);

        // Winter twilight sky seen through the glass
        let grad = ctx.create_linear_gradient(0.0, win_y, 0.0, win_y + win_h);
        let _ = grad.add_color_stop(0.0, "#101b33");
        let _ = grad.add_color_stop(0.55, "#1f355c");
        let _ = grad.add_color_stop(1.0, "#4c6a91");
        ctx.set_fill_style_canvas_gradient(&grad);
        ctx.fill_rect(win_x, win_y, win_w, win_h);

        // Soft distant snow horizon inside the window pane
        let horizon_y = win_y + win_h * 0.78;
        ctx.set_fill_style_str("#c9d9eb");
        ctx.begin_path();
        ctx.move_to(win_x, win_y + win_h);
        ctx.line_to(win_x, horizon_y);
        ctx.quadratic_curve_to(
            win_x + win_w * 0.35,
            horizon_y - win_h * 0.06,
            win_x + win_w * 0.65,
            horizon_y + win_h * 0.02,
        );
        ctx.quadratic_curve_to(
            win_x + win_w * 0.85,
            horizon_y + win_h * 0.05,
            win_x + win_w,
            horizon_y - win_h * 0.01,
        );
        ctx.line_to(win_x + win_w, win_y + win_h);
        ctx.close_path();
        ctx.fill();

        // Subtle animated glass sheen to prove live game loop
        let pulse = 0.04 + 0.02 * (self.elapsed * 0.8).sin();
        ctx.set_fill_style_str(&format!("rgba(255, 255, 255, {:.3})", pulse));
        ctx.fill_rect(win_x, win_y, win_w, win_h);

        // Crisp inner window frame border
        ctx.set_stroke_style_str("#4d4657");
        ctx.set_line_width(3.0);
        ctx.stroke_rect(win_x, win_y, win_w, win_h);
    }
}
