//! Wood seen from afar (GFX-LEAF): what the host draws of a chunk's logs while it shows its far leaf cards. The same
//! skeleton as up close, of every species, but one straight stretch through each log instead of a curve or a miter, of
//! few sides, without twigs (a sharp bend still turns at the log's middle); the bark's smooth normals still round it.
//! Invariant: a stretch ends on the join's own ring (`limbs::End::of`), its sides taken from the thicker of the two logs,
//! so two far chunks meet as near ones do. To trade look for cost: `sides`.

use super::limbs::{tube, End};
use super::node::Node;
use super::ring::Ring;
use super::{dot, sub, unit, Seg, FLARE, TIP};
use crate::mesher::shaped::Shaped;

/// Sides of wood `r` blocks thick: past 48 blocks a trunk is a dozen pixels wide, a twig one or two.
pub fn sides(r: f32) -> usize {
    if r >= 0.6 {
        6
    } else if r >= 0.22 {
        4
    } else {
        3
    }
}

/// How much wider a ring of `sides` is drawn, so its wood looks as wide, on average, as the round wood it stands for.
fn plump(sides: usize) -> f32 {
    match sides {
        3 => 1.2,
        4 => 1.1,
        _ => 1.05,
    }
}

/// How the wood of a log ends where no other log takes it on.
pub struct Ends {
    /// It joins no other log.
    pub lone: bool,
    /// Its foot stands on the ground.
    pub foot: bool,
    /// It runs out here: to a point when alive, else to a cut.
    pub free: bool,
    /// Whether the block below and above it hides a cut there.
    pub hidden: [bool; 2],
}

/// The far wood of one log: `segs` as `logs::draw` found them.
#[inline(never)]
pub fn draw(f: &Ring, n: &Node, segs: &[Seg], ends: &Ends, out: &mut Shaped) {
    let (r, own) = (n.radius, sides(n.radius));
    let down = |by: f32| [n.centre[0], n.centre[1] + by, n.centre[2]];
    let cut = |p: [f32; 3], way: [f32; 3], out: &mut Shaped| {
        let hidden = (way[1] < -0.8 && ends.hidden[0]) || (way[1] > 0.8 && ends.hidden[1]);
        if !hidden {
            f.cap(p, way, r * plump(own.max(4)), own.max(4), out);
        }
        End { p, way, r, sides: own.max(4) }
    };
    let mut ways: Vec<End> =
        segs.iter().map(|s| End { p: s.to, way: unit(sub(s.to, n.centre)), r: s.r1, sides: s.far_sides }).collect();
    if ends.foot {
        // The flare as one gentle taper up the first log.
        ways.push(End { p: down(-0.5), way: [0.0, -1.0, 0.0], r: r * (1.0 + FLARE) * 0.5, sides: own });
    }
    match &ways[..] {
        // Only much thinner logs join it: each draws up to its middle.
        [] if !ends.lone => return,
        [] => {
            let (bottom, top) = (cut(down(-0.5), [0.0, -1.0, 0.0], out), cut(down(0.5), [0.0, 1.0, 0.0], out));
            return stretch(f, &bottom, &top, out);
        }
        [a] => {
            let way = a.way.map(|v| -v);
            let at = |by: f32| std::array::from_fn(|k| n.centre[k] + way[k] * by);
            let end = match (ends.free, n.leafy) {
                (true, true) => End { p: at(TIP + r * 0.5), way, r: 0.012, sides: own },
                (true, false) => cut(at(0.5), way, out),
                _ => End { p: n.centre, way, r, sides: own },
            };
            return stretch(f, a, &end, out);
        }
        _ => {}
    }
    // The straightest way through is one stretch; every other limb runs into the log's middle.
    let mut main = (0, 1, f32::MAX);
    for (i, a) in ways.iter().enumerate() {
        for (j, b) in ways.iter().enumerate().skip(i + 1) {
            // Thick wood first: a trunk, not the two limbs that cross it.
            let rank = dot(a.way, b.way) - a.r.min(b.r) * 4.0;
            if rank < main.2 {
                main = (i, j, rank);
            }
        }
    }
    let (a, b) = (&ways[main.0], &ways[main.1]);
    let through = dot(a.way, b.way) < 0.0;
    if through {
        // One stretch while it still covers the log's middle, where thinner limbs come in; else a bend there.
        let d = unit(sub(b.p, a.p));
        let off = sub(n.centre, a.p);
        if dot(off, off) - dot(off, d).powi(2) < (r * 0.8).powi(2) {
            stretch(f, a, b, out);
        } else {
            let bend = End { p: n.centre, way: unit(sub(b.way, a.way)), r, sides: own };
            stretch(f, a, &bend, out);
            stretch(f, &End { way: bend.way.map(|v| -v), ..bend }, b, out);
        }
    }
    for (i, a) in ways.iter().enumerate() {
        if !(through && (i == main.0 || i == main.1)) {
            let middle = End { p: n.centre, way: a.way.map(|v| -v), r: a.r.max(r.min(a.r * 1.5)), sides: a.sides };
            stretch(f, a, &middle, out);
        }
    }
}

/// Bark straight from one end to the other.
fn stretch(f: &Ring, a: &End, b: &End, out: &mut Shaped) {
    let [a, b] = [a, b].map(|e| End { r: e.r * plump(e.sides), ..*e });
    let from = a.hoop(a.way.map(|v| -v), None);
    let to = b.hoop(b.way, Some(from.radial(0)));
    tube(f, &from, &to, super::ring::detail(a.r.max(b.r)).1, out);
}
