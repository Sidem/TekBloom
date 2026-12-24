//! Building blocks for the few item models that are not Sculta meshes (`sculpted.rs`): `Build` puts parts together into
//! one const assembly, and round bodies are real ones (`cylinder` and `frustum` upright, `bar_x` and `cone_x` along x).
//! A band or hoop is a part between two others, drawn in order, never a wider body over a whole one: the icon has no
//! depth test and would show it as a board or a disc. All sizes are fractions of the item cube, y up.

use super::{turned, Axis, Form, Part};

/// An unused slot while an assembly is filled in.
pub(super) const EMPTY: Part = turned([0.0; 3], [0.0; 3], 0.0, 0);

/// A const assembly of exactly `N` parts, filled in drawing order (back to front for the icon):
/// `Build::new().with(part).with(part).done()`.
pub(super) struct Build<const N: usize> {
    parts: [Part; N],
    len: usize,
}

impl<const N: usize> Build<N> {
    pub(super) const fn new() -> Self {
        Build { parts: [EMPTY; N], len: 0 }
    }

    pub(super) const fn with(mut self, p: Part) -> Self {
        self.parts[self.len] = p;
        self.len += 1;
        self
    }

    /// The parts; fails to compile unless all `N` were filled.
    pub(super) const fn done(self) -> [Part; N] {
        assert!(self.len == N, "an item model's part count does not match its parts");
        self.parts
    }
}

/// A round upright body of diameter `d` and height `h` centred at `c` (a drum, a disc, a coin).
pub(super) const fn cylinder(c: [f32; 3], d: f32, h: f32, layer: u16) -> Part {
    frustum(c, d, h, 1.0, layer)
}

/// An upright cone's frustum `d` across its foot and `top` times that across its top (a nozzle, a nose cone).
pub(super) const fn frustum(c: [f32; 3], d: f32, h: f32, top: f32, layer: u16) -> Part {
    Part { center: c, size: [d, h, d], yaw: 0.0, tex: [layer; 3], form: Form::Round(Axis::Up, top) }
}

/// A round bar of diameter `d` and length `len` lying along x (motors, rods, a boule).
pub(super) const fn bar_x(c: [f32; 3], len: f32, d: f32, layer: u16) -> Part {
    cone_x(c, len, d, 1.0, layer)
}

/// A round body lying along x, `d` across its -x end and `end` times that across its +x end (a boule's shoulder).
pub(super) const fn cone_x(c: [f32; 3], len: f32, d: f32, end: f32, layer: u16) -> Part {
    Part { center: c, size: [len, d, d], yaw: 0.0, tex: [layer; 3], form: Form::Round(Axis::X, end) }
}
