//! Frames for the meshes a processor's view poses itself (`sculta::Mesh::push`): a machine's own axes by its heading,
//! and those axes turned about the vertical or about x. All right-handed (a mirrored mesh shows its inside).
//! Presentation helper only.

use crate::math::Vec3;

use super::model::DIR_SC;

/// The x (right), y (up) and z (front) of a machine facing `dir`.
pub(super) fn axes(dir: u8) -> [Vec3; 3] {
    let (s, c) = DIR_SC[dir as usize & 3];
    [Vec3::new(c, 0.0, s), Vec3::new(0.0, 1.0, 0.0), Vec3::new(-s, 0.0, c)]
}

/// `frame` turned about its y, its z going towards its x by `angle`.
pub(super) fn about_y([x, y, z]: [Vec3; 3], angle: f64) -> [Vec3; 3] {
    let (s, c) = angle.sin_cos();
    [x * c - z * s, y, z * c + x * s]
}

/// `frame` turned about its x, its y going towards its z by `angle`.
pub(super) fn about_x([x, y, z]: [Vec3; 3], angle: f64) -> [Vec3; 3] {
    let (s, c) = angle.sin_cos();
    [x, y * c + z * s, z * c - y * s]
}

/// The point `at` of `frame`, from its origin.
pub(super) fn point([x, y, z]: [Vec3; 3], at: [f64; 3]) -> Vec3 {
    x * at[0] + y * at[1] + z * at[2]
}

/// From 0 to 1 as `t` does, slow at both ends.
pub(super) fn smooth(t: f64) -> f64 {
    let t = t.clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}

#[cfg(test)]
mod tests;
