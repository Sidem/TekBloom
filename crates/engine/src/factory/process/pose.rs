//! Frames for the meshes a view poses itself (`sculta::Mesh::push`): a machine's own axes by its heading or a free yaw,
//! and those axes turned about the vertical or about x. All right-handed (a mirrored mesh shows its inside).
//! Presentation helper only.

use crate::math::Vec3;

use super::model::DIR_SC;

/// The x (right), y (up) and z (front) of a machine facing `dir`.
pub(crate) fn axes(dir: u8) -> [Vec3; 3] {
    let (s, c) = DIR_SC[dir as usize & 3];
    [Vec3::new(c, 0.0, s), Vec3::new(0.0, 1.0, 0.0), Vec3::new(-s, 0.0, c)]
}

/// The same at any `yaw` (radians; a quarter turn is one `dir`), as a box of that yaw lies.
pub(crate) fn yawed(yaw: f64) -> [Vec3; 3] {
    let (s, c) = yaw.sin_cos();
    [Vec3::new(c, 0.0, s), Vec3::new(0.0, 1.0, 0.0), Vec3::new(-s, 0.0, c)]
}

/// `frame` turned about its y, its z going towards its x by `angle`.
pub(crate) fn about_y([x, y, z]: [Vec3; 3], angle: f64) -> [Vec3; 3] {
    let (s, c) = angle.sin_cos();
    [x * c - z * s, y, z * c + x * s]
}

/// `frame` turned about its x, its y going towards its z by `angle`.
pub(crate) fn about_x([x, y, z]: [Vec3; 3], angle: f64) -> [Vec3; 3] {
    let (s, c) = angle.sin_cos();
    [x, y * c + z * s, z * c - y * s]
}

/// `frame` turned by `angle` about the unit vector `k` of its own coordinates, right-handed.
pub(crate) fn about(frame: [Vec3; 3], k: [f64; 3], angle: f64) -> [Vec3; 3] {
    let (s, c) = angle.sin_cos();
    // Rodrigues' turn of each own axis, written in the frame it turns with.
    std::array::from_fn(|i| {
        let mut v = k.map(|n| n * k[i] * (1.0 - c));
        v[i] += c;
        v[(i + 1) % 3] += k[(i + 2) % 3] * s;
        v[(i + 2) % 3] -= k[(i + 1) % 3] * s;
        point(frame, v)
    })
}

/// The point `at` of `frame`, from its origin.
pub(crate) fn point([x, y, z]: [Vec3; 3], at: [f64; 3]) -> Vec3 {
    x * at[0] + y * at[1] + z * at[2]
}

/// From 0 to 1 as `t` does, slow at both ends.
pub(crate) fn smooth(t: f64) -> f64 {
    let t = t.clamp(0.0, 1.0);
    t * t * (3.0 - 2.0 * t)
}

#[cfg(test)]
mod tests;
