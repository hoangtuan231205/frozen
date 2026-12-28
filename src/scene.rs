#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum SceneId {
    Indoor = 0,
    Outdoor = 1,
}

impl SceneId {
    pub fn from_u8(value: u8) -> Option<Self> {
        match value {
            0 => Some(Self::Indoor),
            1 => Some(Self::Outdoor),
            _ => None,
        }
    }

    pub fn from_name(name: &str) -> Option<Self> {
        match name {
            "indoor" => Some(Self::Indoor),
            "outdoor" => Some(Self::Outdoor),
            _ => None,
        }
    }

    pub fn as_str(self) -> &'static str {
        match self {
            Self::Indoor => "indoor",
            Self::Outdoor => "outdoor",
        }
    }

    pub fn toggled(self) -> Self {
        match self {
            Self::Indoor => Self::Outdoor,
            Self::Outdoor => Self::Indoor,
        }
    }
}

#[derive(Debug, Clone, Copy, PartialEq)]
pub struct Viewport {
    pub css_width: f64,
    pub css_height: f64,
    pub dpr: f64,
    pub backing_width: u32,
    pub backing_height: u32,
}

impl Viewport {
    pub const MIN_DPR: f64 = 1.0;
    pub const MAX_DPR: f64 = 3.0;

    pub fn new(css_width: f64, css_height: f64, dpr: f64) -> Self {
        let safe_w = if css_width.is_finite() && css_width >= 1.0 {
            css_width
        } else {
            1.0
        };
        let safe_h = if css_height.is_finite() && css_height >= 1.0 {
            css_height
        } else {
            1.0
        };
        let safe_dpr = if dpr.is_finite() {
            dpr.clamp(Self::MIN_DPR, Self::MAX_DPR)
        } else {
            1.0
        };

        let backing_width = (safe_w * safe_dpr).round().max(1.0) as u32;
        let backing_height = (safe_h * safe_dpr).round().max(1.0) as u32;

        Self {
            css_width: safe_w,
            css_height: safe_h,
            dpr: safe_dpr,
            backing_width,
            backing_height,
        }
    }
}
