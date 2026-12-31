"""Leafy twigs, one whole twig a tile (docs/ART_STYLE.md section 12): what a crown's sprig cards show
(`crates/engine/src/mesher/foliage/sprig.rs`). Unlike the canopy tiles in `foliage.py` these don't wrap: the
twig enters at the middle of the bottom edge and its leaves stay clear of the other three, so the card has the twig's
own outline.

A twig is a fractal: a shoot that bends as it goes, sets leaves by turns to both sides and throws smaller copies of
itself off its sides (`grow`). It is laid out in tile units, drawn `SS` times too large, nearer leaves over farther ones,
and averaged down. A leaf may be made of smaller ones (`palmate`, `pinnate`) or be a flower (`Tree.bloom`); a palm's
frond is laid out by `frond` instead. Colour comes from leaf photos as in `foliage.py`, moved toward the species'
(`Tree.tint`). Add a tree: its leaf outline (such as `lobed`) and a row in `TREES`, whose order is the engine's species
(`mesher/foliage/season.rs`, `tex::SPRIG_FIRST`).
"""
from dataclasses import dataclass
from typing import Callable

import numpy as np

from lib import N, blur, rgba
from real import colour
from style import oklab_to_srgb, srgb_to_oklab
from trees import shift

SS = 4
M = N * SS
LIGHT = np.array([-0.7071, -0.7071])


def lobed(u, lobes=4.0, depth=0.24):
    """An oak leaf's half width along it (`u` 0 at the stalk, 1 at the tip), as a share of its widest: narrow at the
    stalk, widest past the middle, cut into round lobes."""
    body = np.clip(np.sin(np.pi * np.clip(u, 0, 1) ** 1.25), 0, 1) ** 0.75
    return body * (1 - depth * (0.5 + 0.5 * np.cos(2 * np.pi * lobes * u)))


def toothed(u):
    """A birch leaf's: broad and rounded near the stalk, drawn out to a point, its edge in fine teeth."""
    body = np.clip(np.sin(np.pi * np.clip(u, 0, 1) ** 0.62), 0, 1) ** 0.85
    return body * (1 - 0.13 * ((u * 8) % 1))


def lance(u):
    """A long narrow leaf, widest before its middle, drawn out to a fine point (eucalyptus, bamboo, a palm's leaflet)."""
    return np.clip(np.sin(np.pi * np.clip(u, 0, 1) ** 0.7), 0, 1) ** 0.8


def oval(u):
    return np.clip(np.sin(np.pi * np.clip(u, 0, 1)), 0, 1) ** 0.7


def needle(u):
    return np.clip(np.minimum(np.clip(u, 0, 1) * 12, (1 - np.clip(u, 0, 1)) * 5), 0, 1)


def palmate(p, a, size, rng):
    """A hand of five leaflets from the end of one stalk (baobab)."""
    q = p + np.array([np.sin(a), -np.cos(a)]) * size * 0.45
    return [(q, a + k * 0.62 + rng.normal(0, 0.07), size * (0.72 - 0.1 * abs(k))) for k in (-2, 2, -1, 1, 0)]


def pinnate(p, a, size, rng):
    """A feather of tiny paired leaflets (acacia)."""
    f = np.array([np.sin(a), -np.cos(a)])
    return [(p + f * size * (i + 1) / 9, a + side * 1.1, size * (0.27 - 0.012 * i)) for i in range(9) for side in (-1, 1)]


@dataclass
class Tree:
    outline: Callable  # half width along the leaf, as a share of `wide`
    wide: float        # a leaf's half width over its length
    leaf: float        # a leaf's length, in tiles
    step: float        # the stretch of shoot between two leaves
    tuft: tuple        # the angles of the leaves a shoot ends in
    stalk: float       # a leaf's own bare stalk, as a share of its length
    bark: tuple
    lift: float        # lighter (or darker) than the leaf photos
    seeds: tuple
    mat: str = "leaves"           # the photos its colour comes from
    tint: tuple = None            # and how far it is moved from them: `trees.shift`'s (L, a, b, chroma)
    splay: tuple = (0.7, 1.15)    # the angle of a leaf to its shoot
    pairs: bool = False           # leaves to both sides at once, not by turns
    every: int = 1                # leaves between two side shoots
    fork: tuple = (0.6, 0.95)     # a side shoot's angle, and its length as a share of the shoot's
    share: tuple = (0.42, 0.58)
    curl: float = 0.1             # how far a blade bends sideways
    parts: Callable = None        # a leaf made of smaller ones
    bloom: float = 0.0            # the share of leaves that are flowers
    frond: bool = False           # one stem with leaflets, tip to foot (palm)


TREES = {
    "oak": Tree(lobed, 0.29, 0.122, 0.042, (-0.75, 0.75, 0.0), 0.0, (92, 70, 48), -0.16, (3, 20, 37, 71)),
    # Small leaves on stalks of their own along thin dark shoots.
    "birch": Tree(toothed, 0.36, 0.094, 0.036, (0.0,), 0.3, (74, 52, 46), -0.1, (5, 23, 41, 67)),
    # Shoots like bottle brushes, long needles all along them.
    "pine": Tree(needle, 0.042, 0.13, 0.0085, (-0.5, -0.25, 0.0, 0.25, 0.5), 0.0, (104, 66, 44), -0.13, (6, 25, 44, 69),
                 mat="needles", splay=(0.35, 0.85), pairs=True, every=7, fork=(0.6, 0.95), share=(0.42, 0.6), curl=0.03),
    # Flowers in bunches along the shoot, a young leaf between them.
    "cherry": Tree(oval, 0.26, 0.105, 0.046, (-0.8, 0.8, 0.0), 0.25, (78, 44, 42), -0.1, (7, 27, 46, 73), bloom=0.85),
    "palm": Tree(lance, 0.042, 0.46, 0.021, (), 0.0, (120, 132, 64), -0.18, (8, 28, 47, 74),
                 tint=(-0.02, -0.004, 0.02, 1.0), frond=True, curl=0.05),
    "baobab": Tree(oval, 0.21, 0.17, 0.068, (0.0,), 0.0, (112, 96, 78), -0.15, (9, 29, 48, 76), parts=palmate),
    # Feathers of tiny leaflets, light between them.
    "acacia": Tree(oval, 0.24, 0.15, 0.05, (-0.6, 0.6, 0.0), 0.0, (84, 66, 50), -0.15, (10, 30, 49, 77),
                   tint=(0.0, 0.004, 0.012, 0.85), splay=(0.75, 1.2), parts=pinnate),
    # Flat sprays: short needles in two ranks, like a comb.
    "redwood": Tree(needle, 0.09, 0.07, 0.0125, (-0.5, 0.0, 0.5), 0.0, (100, 60, 42), -0.18, (11, 31, 50, 78),
                    mat="needles", tint=(-0.03, -0.006, -0.012, 1.0), splay=(0.95, 1.2), pairs=True, every=5,
                    fork=(0.75, 1.0), share=(0.5, 0.68), curl=0.02),
    # Long sickles hanging along the shoot.
    "eucalyptus": Tree(lance, 0.078, 0.27, 0.05, (-0.3, 0.25), 0.1, (128, 92, 72), -0.07, (12, 32, 51, 79),
                       tint=(-0.05, -0.02, -0.035, 0.75), splay=(0.25, 0.75), curl=0.2),
    # Fans of long blades from the joints of a thin shoot.
    "bamboo": Tree(lance, 0.075, 0.25, 0.05, (-0.5, 0.0, 0.45), 0.0, (112, 126, 62), -0.18, (13, 33, 52, 81),
                   tint=(-0.02, 0.0, 0.01, 1.0), splay=(0.3, 0.85), curl=0.06),
}


def grow(rng, at, ang, length, depth, tree, stems, leaves, line=None):
    """One shoot from `at` along `ang` (0 is up the tile), into `stems` ((x, y), (x, y), half width) and `leaves`
    ((x, y), angle, length, nearness); its own points go to `line`."""
    steps, leaf = max(3, int(length / tree.step)), tree.leaf
    p, a = np.array(at, float), ang
    bend = rng.uniform(-0.5, 0.5) / steps
    side = rng.choice([-1, 1])
    for i in range(steps):
        a += bend + rng.normal(0, 0.05)
        q = p + np.array([np.sin(a), -np.cos(a)]) * length / steps
        t = (i + 1) / steps
        stems.append((p, q, (0.0065 if depth else 0.005) * (1 - 0.5 * t)))
        if depth and 0.15 < t < 0.85 and i % tree.every == 0:
            grow(rng, q, a + side * rng.uniform(*tree.fork), length * rng.uniform(*tree.share) * (1.2 - 0.6 * t),
                 depth - 1, tree, stems, leaves)
        elif t > 0.2:
            for s in (side, -side) if tree.pairs else (side,):
                leaves.append((q, a + s * rng.uniform(*tree.splay), leaf * rng.uniform(0.75, 1.05), rng.uniform(0, 1)))
        side = -side
        p = q
        if line is not None:
            line.append(p)
    for k in tree.tuft:
        leaves.append((p, a + k + rng.normal(0, 0.12), leaf * rng.uniform(0.9, 1.15), rng.uniform(0.4, 1)))


def frond(rng, tree, stems, leaves):
    """A palm's: one stem up the whole tile, long leaflets to both sides that sweep forward toward its tip."""
    n = int(0.94 / tree.step)
    sway = rng.uniform(-0.03, 0.03)
    at = lambda t: np.array([0.5 + sway * np.sin(t * np.pi), 1 - 0.9 * t])
    for i in range(n):
        t = (i + 1) / n
        stems.append((at(i / n), at(t), 0.011 * (1 - 0.75 * t)))
        # Longest below the middle, hardly any at the tip, which so comes to a point.
        size = tree.leaf * (0.2 + 0.8 * np.sin(np.pi * (0.2 + t * 0.8)) ** 0.9)
        for side in (-1, 1):
            if t > 0.1 and rng.uniform() > 0.05:
                leaves.append((at(t), side * (1.2 - 0.75 * t + rng.normal(0, 0.06)), size * rng.uniform(0.88, 1.05), rng.uniform(0, 1)))


def flower(x, y, size, spin):
    """Where a five-petalled flower `size` across covers, and how far out from its heart."""
    dist = np.hypot(x, y) / (size / 2)
    return dist < 0.75 + 0.25 * np.cos(5 * (np.arctan2(y, x) - spin)), dist


def sprig(name, alt=0):
    tree = TREES[name]
    seed = tree.seeds[alt]
    rng = np.random.default_rng(seed + 900)
    stems, leaves = [], []
    if tree.frond:
        frond(rng, tree, stems, leaves)
    else:
        line = [np.array([0.5, 1.0])]
        grow(rng, (0.5, 1.0), rng.uniform(-0.12, 0.12), 0.8, 1, tree, stems, leaves, line)
        # Straightened: the engine starts other twigs on the card's middle line (`mesher/foliage/sprig.rs`).
        at_y, at_x = zip(*[(p[1], p[0]) for p in reversed(line)])
        straight = lambda p: np.array([p[0] - 0.92 * (np.interp(p[1], at_y, at_x) - 0.5), p[1]])
        stems = [(straight(p), straight(q), w) for (p, q, w) in stems]
        leaves = [(straight(p), *rest) for (p, *rest) in leaves]
    if tree.stalk:
        off = [np.array([np.sin(a), -np.cos(a)]) * size * tree.stalk for (_, a, size, _) in leaves]
        stems += [(p, p + d, 0.003) for (p, *_), d in zip(leaves, off)]
        leaves = [(p + d, *rest) for (p, *rest), d in zip(leaves, off)]
    if tree.parts:
        leaves = [(*part, near) for (p, a, size, near) in leaves for part in tree.parts(p, a, size, rng)]
    all_ys, all_xs = ys, xs = (np.mgrid[0:M, 0:M] + 0.5) / M
    pink = np.zeros((M, M), bool)
    field, depth, cover = np.zeros((M, M)), np.zeros((M, M)), np.zeros((M, M), bool)
    wood = np.zeros((M, M), bool)
    for (p, q, w) in stems:
        d = q - p
        t = np.clip(((xs - p[0]) * d[0] + (ys - p[1]) * d[1]) / max(d @ d, 1e-9), 0, 1)
        wood |= np.hypot(xs - p[0] - t * d[0], ys - p[1] - t * d[1]) < w
    cover |= wood
    for (p, a, size, near) in sorted(leaves, key=lambda v: v[3]):
        f = np.array([np.sin(a), -np.cos(a)])
        # Leaves near the tile's edge shrink to stay inside it: a cut leaf would show the card.
        for _ in range(8):
            tip = p + f * size * 1.06
            if tip.min() > 0.02 and tip.max() < 0.98:
                break
            size *= 0.85
        # Only the part of the tile the leaf can reach.
        mid, r = p + f * size / 2, size * (0.55 + tree.wide + tree.curl) + 2 / M
        (x0, y0), (x1, y1) = ((mid - r) * M).astype(int).clip(0, M), ((mid + r) * M).astype(int).clip(0, M) + 1
        win = np.s_[y0:y1, x0:x1]
        xs, ys = all_xs[win], all_ys[win]
        if tree.bloom and rng.uniform() < tree.bloom:
            for _ in range(2):  # a bunch
                c, wide = p + f * size * rng.uniform(0.3, 0.7) + rng.normal(0, 0.014, 2), rng.uniform(0.055, 0.08)
                inside, dist = flower(xs - c[0], ys - c[1], wide, rng.uniform(0, 6))
                inside &= (ys < 0.995) & (xs > 0.012) & (xs < 0.988) & (ys > 0.012)
                level = near + rng.uniform(-0.1, 0.1)
                v = 0.55 + level * 0.3 + 0.25 * dist - 0.25 * (dist < 0.25)
                field[win][inside], depth[win][inside] = v[inside], 0.3 + level * 0.7
                cover[win][inside], pink[win][inside], wood[win][inside] = True, True, False
            continue
        x, y = (xs - p[0]) / size, (ys - p[1]) / size
        u, w = x * f[0] + y * f[1], -x * f[1] + y * f[0]
        w = w + tree.curl * np.sin(u * 2.5 + near * 6) * u  # the blade curls a little
        half = tree.wide * tree.outline(u)
        inside = (u > 0) & (u < 1) & (np.abs(w) < half) & (ys < 0.995) & (xs > 0.012) & (xs < 0.988) & (ys > 0.012)
        if not inside.any():
            continue
        lit = (f[1] * w - f[0] * w) * LIGHT[0]  # one half of the blade tips toward the light
        rib = np.exp(-(w / 0.012) ** 2) * 0.16 + 0.05 * (np.abs(((u + np.abs(w) * 0.9) * 8) % 1 - 0.5) < 0.09)
        v = 0.2 + near * 0.5 + rng.uniform(-0.12, 0.12) + np.sign(lit) * 0.07 + rib + 0.1 * u
        field[win][inside], depth[win][inside] = v[inside], 0.3 + near * 0.7
        cover[win][inside], pink[win][inside], wood[win][inside] = True, False, False
    shade = np.clip(blur(np.roll(np.where(cover, depth, 0), (SS * 2, SS * 2), (0, 1)), SS * 1.2) - depth, 0, 1)
    field -= shade * 0.55

    small = lambda a: a.reshape(N, SS, N, SS).mean((1, 3))
    share, woody, rosy = (small(m.astype(float)) for m in (cover, wood, pink))
    seen = share >= 0.42
    tone = small(np.where(cover & ~wood, field, 0)) / np.maximum(small((cover & ~wood).astype(float)), 1e-6)
    leafy = seen & (woody < share * 0.5)
    rgb = colour(tree.mat, np.where(leafy, tone, 0.4), 2.0, hue_var=1.1, seed=seed, lift=tree.lift, mask=leafy)
    if tree.tint:
        rgb = shift(rgba(rgb), *tree.tint)[..., :3]
    lab = srgb_to_oklab(rgb.reshape(-1, 3).astype(float)).reshape(N, N, 3)
    dark = np.clip((0.6 - lab[..., 0]) / 0.35, 0, 1)  # shade is lit by the blue sky (foliage.py)
    lab[..., 2] -= 0.035 * dark
    petal = leafy & (rosy > share * 0.5)
    lab[petal] = np.stack([0.72 + (tone - 0.6) * 0.35, 0.075 - (tone - 0.6) * 0.06, tone * 0 + 0.005], -1)[petal]
    rgb = oklab_to_srgb(lab.reshape(-1, 3)).reshape(N, N, 3)
    bark = np.array(tree.bark) * (0.8 + 0.4 * (np.arange(N) % 3 == 0))[None, :, None]
    rgb = np.where((seen & ~leafy)[..., None], bark, rgb).astype(np.uint8)
    return rgba(rgb, alpha=np.where(seen, 255, 0).astype(np.uint8))
