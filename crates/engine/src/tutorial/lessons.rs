//! The tutorial's lessons as data (the first course; the advanced one is `advanced.rs` and `mine.rs`). A lesson is a map (seen from above, the far row first, the player enters at the bottom),
//! what its boxes hold, and its tasks in order; it is done, and the next gate opens, when no task is left.
//!
//! The map's marks: `S` the box of parts, `X` a box that feeds the line, `O` and `U` the boxes it fills, `^ > v <` belts,
//! `F` a smelter, `C` a constructor, `G` a generator, `P` a pole (put up when the lesson opens, wired to a
//! burning `G`, the `C` and the `E`), `E` an electric smelter, `B` a bed (its head
//! away from the player), `o` iron ore in the ground, `K` a box of coal for belts (its generator stands cold). Every
//! other small letter is a place a task names; `m` lies on ore. A letter may mark several cells: a line of belts, or
//! machines that are all set up alike.
//!
//! Invariants: a lesson's place in its course is its number in saves, so after a change of order or yard an unfinished older tutorial no
//! longer fits its lessons (the title screen's Tutorial starts a new one). The boxes hold enough and nothing that belongs
//! to another lesson; `tests.rs` plays every lesson by its tasks alone. Text markup as in `opening/steps.rs`.
//! To add a lesson: a row here. A new kind of task: a `Goal`, its test in `Sim::goal_met`, its pointers in `guide.rs`.

use crate::block::{
    BlockId, BELT, COAL_MINER, COAL_ORE, CONSTRUCTOR, GENERATOR, IRON_ORE, POLE, SMELTER, SPLITTER, STONE, STORAGE,
    TORCH,
};
use crate::item::{ItemId, COPPER_INGOT, IRON_INGOT, IRON_PLATE, IRON_ROD, STICK};
use crate::opening::Panel;

use super::facts::Fact;

/// What a task asks for. The letters are marks on the lesson's map.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub(crate) enum Goal {
    /// Take this many out of the box of parts.
    Hold(ItemId, u32),
    /// Make one by hand.
    Craft(ItemId),
    /// Put this block there.
    Set(char, BlockId),
    /// Put this there running this way (an arrow of the maps): a belt or a splitter.
    Run(char, BlockId, char),
    /// Break what stands there from the start (a block running this way) and pick it up.
    Take(char, BlockId, char),
    /// Fill every cell with this mark with a belt running this way, in one drag.
    Lay(char, char),
    /// Give it fuel.
    Fuel(char),
    /// Wire the pole to it.
    Wire(char, char),
    /// Choose what the constructor makes.
    Recipe(char, ItemId),
    /// Wait until the box holds this many.
    Get(char, ItemId, u32),
    /// Lie in bed until morning.
    Sleep,
    /// Do this once with hands or screens (`facts.rs`).
    Do(Fact),
    /// Hold it in the left hand.
    Left(ItemId),
    /// Choose this tech for the labs, and wait until it is learned.
    Study(u8),
    Learn(u8),
    /// Give the lab a pack.
    Load(char, ItemId),
    /// The pole's grid gives all its machines ask for.
    Full(char),
    /// Set the quarry there as the ore mine's lesson asks, and wait until its pit is open (`mine.rs`).
    Pit(char),
    Dug,
    /// A belt and a column of lifts from its end up the wall, both facing this way, in one drag.
    Climb(char, char, char),
    /// The player's own one of these works somewhere, besides those the yard came with.
    Another(BlockId),
}

pub(crate) struct Task {
    pub goal: Goal,
    pub text: &'static str,
    /// The words while the screen it needs is open.
    pub open: Option<(Panel, &'static str)>,
}

pub(crate) struct Lesson {
    pub name: &'static str,
    pub map: [&'static str; 7],
    pub stock: &'static [(char, ItemId, u32)],
    /// What the constructor that stands there makes from the start.
    pub makes: Option<ItemId>,
    pub tasks: &'static [Task],
}

impl Lesson {
    /// Every mark on the map with its place: to the right of the middle, and ahead of the near edge.
    pub fn marks(&self) -> impl Iterator<Item = (char, i32, i32)> + '_ {
        let deep = self.map.len() as i32;
        self.map.iter().enumerate().flat_map(move |(i, row)| {
            let half = row.len() as i32 / 2;
            row.chars().enumerate().map(move |(r, mark)| (mark, r as i32 - half, deep - 1 - i as i32))
        })
    }

    pub fn find(&self, mark: char) -> Option<(i32, i32)> {
        self.marks().find(|m| m.0 == mark).map(|m| (m.1, m.2))
    }
}

pub(super) const fn b(block: BlockId) -> ItemId {
    ItemId::block(block)
}

pub(super) const fn task(goal: Goal, text: &'static str) -> Task {
    Task { goal, text, open: None }
}

pub(super) const fn boxed(goal: Goal, text: &'static str, open: &'static str) -> Task {
    Task { goal, text, open: Some((Panel::Box, open)) }
}

pub(super) const fn at_machine(goal: Goal, text: &'static str, open: &'static str) -> Task {
    screen(goal, text, Panel::Machine, open)
}

/// A task that goes on in a screen of the host.
pub(super) const fn screen(goal: Goal, text: &'static str, panel: Panel, open: &'static str) -> Task {
    Task { goal, text, open: Some((panel, open)) }
}

pub(super) const fn crafted(item: ItemId, text: &'static str, open: &'static str) -> Task {
    Task { goal: Goal::Craft(item), text, open: Some((Panel::Build, open)) }
}

pub(super) const TAKE_ALL: &str = "*Press Take all:* everything goes into your pack. Then close the box with [E].";

pub(crate) const LESSONS: [Lesson; 11] = [
    Lesson {
        name: "First steps",
        map: [
            "...........",
            "......O....",
            "......^....",
            ".X>>>ab....",
            "...........",
            "..S........",
            "...........",
        ],
        stock: &[('S', b(BELT), 4), ('X', b(IRON_ORE), 12)],
        makes: None,
        tasks: &[
            task(Goal::Do(Fact::Ran), "*Run:* hold [Shift] while you walk with [W] [A] [S] [D]."),
            task(Goal::Do(Fact::Crouched), "*Crouch:* hold [C]. You move slowly and never fall off an edge."),
            boxed(Goal::Hold(b(BELT), 2), "*Belts carry things:* [Right-click] the box to open it and take the belts.", TAKE_ALL),
            task(Goal::Run('b', BELT, '^'), "*Lay the corner first:* a belt runs the way you face. Stand in front of the outline at \
                the corner, look ahead and [Right-click]. Wrong way round? Look at it and press [R]."),
            task(Goal::Run('a', BELT, '>'), "*Close the gap:* put a belt in the other outline and turn it with [R] until its arrows \
                point right."),
            task(Goal::Get('O', b(IRON_ORE), 1), "*It runs!* Watch the ore turn the corner into the box."),
        ],
    },
    Lesson {
        name: "Move and connect",
        map: [
            "...........",
            "........n..",
            "..w.....b..",
            "........b..",
            ".Xaaaaaab..",
            "...........",
            "..S........",
        ],
        stock: &[('S', b(BELT), 12), ('X', b(IRON_ORE), 12)],
        makes: None,
        tasks: &[
            task(Goal::Take('w', STORAGE, '^'), "*This box stands in the wrong place:* hold [Left mouse] on it until it comes loose. \
                Anything you build can be picked up like this."),
            task(Goal::Set('n', STORAGE), "*And put down again:* [Right-click] the outline with the box in hand."),
            boxed(Goal::Hold(b(BELT), 9), "*Now one long line of belts:* take them from the box.", TAKE_ALL),
            task(Goal::Lay('a', '>'), "*Hold and drag:* hold [Right mouse] on the first outline, beside the box of ore. Look along \
                the line to its far end, then let go."),
            task(Goal::Lay('b', '^'), "*Up to the box:* hold [Right mouse] at the corner, look to the end of the outlines and let go."),
            task(Goal::Get('n', b(IRON_ORE), 1), "*One long line!* It turns a corner by itself when you drag it round one."),
        ],
    },
    Lesson {
        name: "Mining",
        map: [
            "...........",
            ".....ooo...",
            ".....omO...",
            ".....ooo...",
            "...........",
            "..S........",
            "...........",
        ],
        stock: &[('S', b(COAL_MINER), 1), ('S', b(COAL_ORE), 6)],
        makes: None,
        tasks: &[
            boxed(Goal::Hold(b(COAL_MINER), 1), "*Let a machine dig:* take the Burner Miner and the coal from the box.", TAKE_ALL),
            task(Goal::Set('m', COAL_MINER), "*Set it on ore:* [Right-click] the outlined ore with the Burner Miner in hand. It \
                digs out the whole deposit below it."),
            at_machine(Goal::Fuel('m'), "*It needs fire:* [Right-click] the Burner Miner to open it.",
                "*Put coal in:* press the glowing button."),
            task(Goal::Get('O', b(IRON_ORE), 1), "*It digs.* A miner fills the box or belt beside it, and stops when that is full."),
        ],
    },
    Lesson {
        name: "Smelting",
        map: [
            "...........",
            "...........",
            "...........",
            ".X>>f>>O...",
            "...........",
            "..S........",
            "...........",
        ],
        stock: &[('S', b(SMELTER), 1), ('S', b(COAL_ORE), 4), ('X', b(IRON_ORE), 12)],
        makes: None,
        tasks: &[
            boxed(Goal::Hold(b(SMELTER), 1), "*This line only carries ore.* A Smelter in the middle turns it into ingots: take one \
                and the coal from the box.", TAKE_ALL),
            task(Goal::Take('f', BELT, '>'), "*Make room in the line:* hold [Left mouse] on this one belt to pick it up. The others stay."),
            task(Goal::Set('f', SMELTER), "*Put the Smelter in the gap:* the belt before it brings ore, the one after it takes the \
                ingots away. Any machine fits into a line like this."),
            at_machine(Goal::Fuel('f'), "*Light it:* [Right-click] the Smelter to open it.", "*Put coal in:* press the glowing button."),
            task(Goal::Get('O', IRON_INGOT, 1), "*Ingots!* Belts feed machines and empty them, all by themselves."),
        ],
    },
    Lesson {
        name: "Crafting",
        map: [
            "...........",
            "...........",
            "...........",
            "......g....",
            "...........",
            "..S........",
            "...........",
        ],
        stock: &[('S', IRON_INGOT, 16), ('S', COPPER_INGOT, 12), ('S', b(STONE), 24)],
        makes: None,
        tasks: &[
            boxed(Goal::Hold(IRON_INGOT, 1), "*Now make a machine:* take the ingots and the stone from the box.", TAKE_ALL),
            crafted(b(GENERATOR), "*Press [E]* and click the glowing *Coal Generator* once.",
                "*One click is enough:* click the *Coal Generator* once. Its plates and wire are made for you on the way."),
            task(Goal::Set('g', GENERATOR), "*Yours:* set the Coal Generator on the outline."),
        ],
    },
    Lesson {
        name: "Power",
        map: [
            "...........",
            "...........",
            ".X>>C>>O...",
            "...........",
            "....p...G..",
            "..S........",
            "...........",
        ],
        stock: &[('S', b(POLE), 1), ('S', b(COAL_ORE), 5), ('X', IRON_INGOT, 16)],
        makes: Some(IRON_PLATE),
        tasks: &[
            boxed(Goal::Hold(b(POLE), 1), "*This Constructor has no power:* take the Power Pole and the coal from the box.", TAKE_ALL),
            at_machine(Goal::Fuel('G'), "*The generator burns coal:* [Right-click] it to open it.", "*Put coal in:* press the glowing button."),
            task(Goal::Set('p', POLE), "*A pole brings the power:* set it on the outline. It reaches machines within 5 blocks."),
            task(Goal::Wire('p', 'G'), "*Wire the generator:* [Right-click] the pole, then the Coal Generator."),
            task(Goal::Wire('p', 'C'), "*Wire the machine:* [Right-click] the pole again, then the Constructor."),
            task(Goal::Get('O', IRON_PLATE, 1), "*It has power:* plates come out as long as the generator has coal."),
        ],
    },
    Lesson {
        name: "Constructors",
        map: [
            "...........",
            "....P..G...",
            "...........",
            ".X>>C>>O...",
            "...........",
            "...........",
            "...........",
        ],
        stock: &[('X', IRON_INGOT, 16)],
        makes: None,
        tasks: &[
            at_machine(Goal::Recipe('C', IRON_ROD), "*A Constructor makes what you choose:* [Right-click] it.",
                "*Choose Iron Rod.* Belts bring the ingots and take the rods away."),
            task(Goal::Get('O', IRON_ROD, 1), "*Rods!* Everything you made by hand, a Constructor can make for you."),
        ],
    },
    Lesson {
        name: "Splitters",
        map: [
            "....O......",
            "....^......",
            "....s>>U...",
            "....^......",
            "....^..P.G.",
            "..S.X......",
            "...........",
        ],
        stock: &[('S', b(SPLITTER), 1), ('X', IRON_PLATE, 24)],
        makes: None,
        tasks: &[
            boxed(Goal::Hold(b(SPLITTER), 1), "*One line, two boxes:* take the Splitter from the box.", TAKE_ALL),
            task(Goal::Run('s', SPLITTER, '^'), "*Set it where the belts meet,* looking the way the plates run. It shares ahead and \
                to its sides; [R] turns it. The pole wires it by itself."),
            task(Goal::Get('O', IRON_PLATE, 1), "*It shares:* one for this belt, one for that."),
            task(Goal::Get('U', IRON_PLATE, 1), "*It shares:* one for this belt, one for that."),
        ],
    },
    Lesson {
        name: "Coal by belt",
        map: [
            "...........",
            ".X>F>C>O...",
            "...e..P....",
            "...e.......",
            "...KhhhhG..",
            ".S.........",
            "...........",
        ],
        stock: &[('S', b(BELT), 8), ('X', b(IRON_ORE), 16), ('K', b(COAL_ORE), 30)],
        makes: Some(IRON_PLATE),
        tasks: &[
            boxed(Goal::Hold(b(BELT), 6), "*No more carrying coal by hand:* belts can feed a fire too. Take the belts from the box.",
                TAKE_ALL),
            task(Goal::Lay('h', '>'), "*Coal for the generator:* hold [Right mouse] beside the box of coal, look along the outlines to \
                the Coal Generator and let go."),
            task(Goal::Lay('e', '^'), "*Coal for the Smelter:* the same again. Step beside the box first, so that you see the outlines."),
            task(Goal::Get('O', IRON_PLATE, 1), "*Both burn by themselves now.* With a miner on coal at the start of such a line, they \
                never go out."),
        ],
    },
    Lesson {
        name: "Your first line",
        map: [
            "...........",
            "....P..G...",
            "...........",
            ".XafbcdO...",
            "...........",
            "..S........",
            "...........",
        ],
        stock: &[
            ('S', b(BELT), 4),
            ('S', b(SMELTER), 1),
            ('S', b(CONSTRUCTOR), 1),
            ('S', b(COAL_ORE), 4),
            ('X', b(IRON_ORE), 24),
        ],
        makes: None,
        tasks: &[
            boxed(Goal::Hold(b(CONSTRUCTOR), 1), "*Now the whole line:* ore goes in on the left, iron plates come out on the \
                right. Take the parts from the box.", TAKE_ALL),
            task(Goal::Run('a', BELT, '>'), "*Belt, Smelter, belt, Constructor, belt:* start with a belt from the box of ore, running right."),
            task(Goal::Set('f', SMELTER), "*Then the Smelter:* it takes the ore."),
            task(Goal::Run('b', BELT, '>'), "*A belt after it,* running right."),
            task(Goal::Set('c', CONSTRUCTOR), "*Then the Constructor:* it takes the ingots."),
            task(Goal::Run('d', BELT, '>'), "*And a last belt* into the box."),
            task(Goal::Wire('P', 'c'), "*It needs power too:* [Right-click] the pole, then the Constructor."),
            at_machine(Goal::Fuel('f'), "*Light the Smelter:* [Right-click] it.", "*Put coal in:* press the glowing button."),
            at_machine(Goal::Recipe('c', IRON_PLATE), "*Tell the Constructor what to make:* [Right-click] it.", "*Choose Iron Plate.*"),
            task(Goal::Get('O', IRON_PLATE, 2), "*Your first automated line.* Two plates in the box and you are done here."),
        ],
    },
    Lesson {
        name: "Night",
        map: [
            "...........",
            "...........",
            "....t..B...",
            "...........",
            "...........",
            "..S........",
            "...........",
        ],
        stock: &[('S', STICK, 2), ('S', b(COAL_ORE), 2)],
        makes: None,
        tasks: &[
            boxed(Goal::Hold(STICK, 1), "*Night is coming:* take the sticks and the coal from the box.", TAKE_ALL),
            crafted(b(TORCH), "*Press [E]* and click the glowing *Torch*.", "*Click the Torch:* a stick and a piece of coal make four."),
            task(Goal::Set('t', TORCH), "*Light the place:* [Right-click] the outline with a Torch in hand."),
            task(Goal::Left(b(TORCH)), "*Light to carry:* with a Torch in hand press [J]. Your left hand holds it and lights the way while \
                your right hand works. Tools like the Scanner go there too."),
            task(Goal::Sleep, "*Off to bed:* once it is dark, [Right-click] the bed and *look up*. The night flies past."),
        ],
    },
];
