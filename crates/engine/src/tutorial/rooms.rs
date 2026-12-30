//! Where everything in the tutorial's yard lies (part of `tutorial.rs`): the rooms stand in a row along the way the yard
//! runs, each as wide and as deep as its lesson's map is drawn, with a wall behind every room and one before the first.
//!
//! Invariants: pure functions of `Tutorial` (origin, way, lessons done) and the maps; nothing of this is saved, so a map of
//! another size moves every room after it (see `lessons.rs` on older saves). A wall between two rooms is as wide as the
//! wider one. To give a lesson more room: draw a larger map, an odd number of cells wide.

use super::{mine, Lesson, Tutorial, GATE, GIVEN, UP, WALL};
use crate::factory::DIRS;
use crate::math::{IVec3, Vec3};

/// One room: where its floor begins along the yard, how deep it is and how far it goes to both sides of the middle.
#[derive(Clone, Copy, Debug)]
pub(super) struct Room {
    pub start: i32,
    pub deep: i32,
    pub side: i32,
}

/// The rooms of a course in their order.
pub(super) fn rooms(lessons: &'static [Lesson]) -> impl Iterator<Item = Room> {
    lessons.iter().scan(0, |start, l| {
        let room = Room { start: *start, deep: l.map.len() as i32, side: l.map[0].len() as i32 / 2 };
        *start += room.deep + 1;
        Some(room)
    })
}

/// What a slice of the yard across the way it runs is: `d` cells ahead of the origin.
pub(super) struct Slice {
    pub lesson: usize,
    /// Ahead of the room's near edge; -1 is the first wall, the room's depth the wall behind it.
    pub ahead: i32,
    /// The wall across, not a room's floor with its two side walls.
    pub across: bool,
    /// Where the outermost wall stands, to both sides.
    pub reach: i32,
}

/// The slice at `d`, None before and behind the yard.
pub(super) fn slice(lessons: &'static [Lesson], d: i32) -> Option<Slice> {
    let (lesson, room) = rooms(lessons).enumerate().find(|(_, m)| d <= m.start + m.deep)?;
    let ahead = d - room.start;
    let behind = rooms(lessons).nth(lesson + 1).filter(|_| ahead == room.deep).map_or(0, |next| next.side);
    let across = ahead == -1 || ahead == room.deep;
    (ahead >= -1).then_some(Slice { lesson, ahead, across, reach: room.side.max(behind) + 1 })
}

impl Tutorial {
    pub(super) fn room(&self, lesson: usize) -> Option<Room> {
        rooms(self.lessons()).nth(lesson)
    }

    /// How far the yard runs, the last wall included.
    pub(super) fn long(&self) -> i32 {
        rooms(self.lessons()).last().map_or(0, |m| m.start + m.deep + 1)
    }

    /// The cell `r` to the right, `d` ahead and `y` above the yard's near middle.
    pub(super) fn at(&self, r: i32, d: i32, y: i32) -> IVec3 {
        let dir = usize::from(self.dir);
        self.origin + DIRS[(dir + 1) % 4] * r + DIRS[dir] * d + UP * y
    }

    /// The same, `d` ahead of the near edge of lesson `lesson`'s room.
    pub(super) fn in_room(&self, lesson: usize, r: i32, d: i32, y: i32) -> IVec3 {
        self.at(r, d + self.room(lesson).map_or(0, |m| m.start), y)
    }

    /// How far `pos` lies along the yard: the `d` of `at`.
    pub(super) fn ahead(&self, pos: IVec3) -> i32 {
        let (fwd, rel) = (DIRS[usize::from(self.dir)], pos - self.origin);
        rel.x * fwd.x + rel.z * fwd.z
    }

    /// The foot of the gate (its middle) behind lesson `lesson`; a plain wall behind the last one.
    pub(super) fn gate(&self, lesson: usize) -> IVec3 {
        self.in_room(lesson, 0, self.room(lesson).map_or(0, |m| m.deep), 1)
    }

    /// Where the two lamps beside that gate go once the lesson is done.
    pub(super) fn lamps(&self, lesson: usize) -> [IVec3; 2] {
        let right = DIRS[(usize::from(self.dir) + 1) % 4];
        [-1, 1].map(|side| self.gate(lesson) + right * (side * (GATE + 1)) + UP * WALL)
    }

    /// The (lowest) cell that lesson `lesson`'s map marks `mark`, above the ground or in its pit (`mine.rs`).
    pub(super) fn cell_in(&self, lesson: usize, mark: char) -> Option<IVec3> {
        let (r, d) = self.lessons()[lesson].find(mark)?;
        Some(self.in_room(lesson, r, d, *mine::levels(mark).start()))
    }

    /// The same for the lesson at hand.
    pub(crate) fn cell(&self, mark: char) -> Option<IVec3> {
        self.lesson()?;
        self.cell_in(usize::from(self.done), mark)
    }

    /// Every cell of the lesson at hand with `mark`.
    pub(crate) fn cells(&self, mark: char) -> Vec<IVec3> {
        let lesson = usize::from(self.done);
        let marks = self.lesson().into_iter().flat_map(|l| l.marks());
        let here = marks.filter(|m| m.0 == mark);
        here.flat_map(|(_, r, d)| mine::levels(mark).map(move |y| self.in_room(lesson, r, d, y))).collect()
    }

    /// The cells of a line of belts running `way` in the order they carry.
    pub(crate) fn line(&self, mark: char, way: char) -> Vec<IVec3> {
        let (mut cells, dir) = (self.cells(mark), DIRS[usize::from(self.facing(way))]);
        crate::math::sort_small_by_key(&mut cells, |c| c.x * dir.x + c.z * dir.z);
        cells
    }

    /// Whether `pos` is ground, wall, gate, lamp or one of the things that stood in a lesson from the start.
    pub(super) fn is_yard(&self, pos: IVec3) -> bool {
        let dir = usize::from(self.dir);
        let (right, rel) = (DIRS[(dir + 1) % 4], pos - self.origin);
        let (r, d) = (rel.x * right.x + rel.z * right.z, self.ahead(pos));
        let Some(s) = slice(self.lessons(), d).filter(|s| r.abs() <= s.reach) else { return false };
        let done = s.lesson < usize::from(self.done) && s.across && s.ahead > 0;
        if rel.y > WALL {
            return rel.y == WALL + 1 && done && r.abs() == GATE + 1;
        }
        // An open gateway is no wall: what the player sets down there must come up again.
        let open = done && r.abs() <= GATE && s.lesson + 1 < self.lessons().len();
        let side = self.room(s.lesson).map_or(0, |m| m.side) + 1;
        // The bed's head is the cell ahead of its mark.
        let given =
            |(mark, mr, md)| mr == r && (GIVEN.contains(mark) && md == s.ahead || mark == 'B' && md + 1 == s.ahead);
        rel.y <= 0
            || (if s.across { !open } else { r.abs() == side })
            || rel.y == 1 && !s.across && self.lessons()[s.lesson].marks().any(given)
    }

    /// How the yard lies: its middle, the way it runs and the way to its right, and how far it goes both ways from there.
    pub(crate) fn lie(&self) -> (Vec3, Vec3, Vec3, f64) {
        let dir = usize::from(self.dir);
        let half = self.long() / 2;
        (self.at(0, half, 1).as_vec3(), DIRS[dir].as_vec3(), DIRS[(dir + 1) % 4].as_vec3(), f64::from(half))
    }

    /// The facing (a `DIRS` index) of an arrow on the maps.
    pub(crate) fn facing(&self, arrow: char) -> u8 {
        let turn = "^>v<".find(arrow).unwrap_or(0) as u8;
        (self.dir + turn) % 4
    }
}
