//! Where on the drawn wood a leaf twig starts (`foliage/grow.rs`): points along the middle line of a log's limbs, as
//! `logs::draw` lays them, so a twig leaves the bark whatever curve the limb takes.
//! Invariant: a log's points depend on the grid relative to it, so both chunks at a border find the same ones.

use rustc_hash::FxHashMap;

use super::node::{joins, Node, Nodes};
use super::{dot, limbs, natural, segs, sub};
use crate::mesher::tree_grid::TreeGrid;

type V = [f32; 3];

/// How far towards its bark, as a share of the wood's radius, a twig's foot stands off the middle line: still inside.
const DEPTH: f32 = 0.4;

/// The wood in and round one chunk: its nodes, what each joins and where twigs start on it, each worked out once.
/// `mesh_logs` draws from it and hands it on to the leaves.
#[derive(Default)]
pub struct Wood {
    nodes: Nodes,
    /// The nodes that each node (by its corner) joins, as a stretch of `joined`.
    joins: FxHashMap<[i32; 3], (usize, usize)>,
    joined: Vec<Node>,
    near: Vec<Node>,
    spots: FxHashMap<[i32; 3], Vec<V>>,
}

impl Wood {
    /// The node the log at `c` belongs to, and the nodes it joins.
    pub(super) fn node(&mut self, g: &TreeGrid, c: [i32; 3]) -> (Node, &[Node]) {
        let Self { nodes, joins: known, joined, near, .. } = self;
        let n = nodes.of(g, c);
        let (from, to) = *known.entry(n.corner).or_insert_with(|| {
            joins(g, &n, nodes, near);
            joined.extend_from_slice(near);
            (joined.len() - near.len(), joined.len())
        });
        (n, &self.joined[from..to])
    }

    /// The point in the wood of the log at `c` nearest to `to` (both chunk-local), a little towards it.
    pub fn foot(&mut self, g: &TreeGrid, c: [i32; 3], to: V) -> V {
        let n = self.nodes.of(g, c);
        if !self.spots.contains_key(&n.corner) {
            let (n, near) = self.node(g, c);
            let all = points(g, &n, near);
            self.spots.insert(n.corner, all);
        }
        let all = &self.spots[&n.corner];
        let away = |p: &V| dot(sub(*p, to), sub(*p, to));
        let p = all.iter().fold(all[0], |best, p| if away(p) < away(&best) { *p } else { best });
        let d = away(&p).sqrt().max(1e-3);
        let by = (n.radius * DEPTH).min(d * 0.5) / d;
        std::array::from_fn(|k| p[k] + (to[k] - p[k]) * by)
    }
}
fn points(g: &TreeGrid, n: &Node, near: &[Node]) -> Vec<V> {
    let (segs, up, down) = segs(n, near);
    if near.is_empty() {
        return vec![n.centre];
    }
    if let Some(hb) = natural(g, n) {
        let (curves, _) = limbs::curves(&hb, n, &segs, near, near.len() == 1 || (down && !up));
        if !curves.is_empty() {
            return curves.iter().flat_map(limbs::Curve::spots).collect();
        }
    }
    let mut out = vec![n.centre];
    out.extend(segs.iter().map(|s| std::array::from_fn(|k| (n.centre[k] + s.to[k]) * 0.5)));
    out
}
