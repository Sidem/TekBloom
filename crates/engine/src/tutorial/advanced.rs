//! The advanced tutorial's lessons (`Tutorial::course` 1), for players who can build a line: research, and the screens that
//! say what is going on (map, power, machines, blueprints), with an ore mine between them (`mine.rs`). Rows as in `lessons.rs`, whose rules hold here too.
//!
//! What this yard has besides (`yard.rs`): it lies over a vein for the scanner to find; `E` is an electric smelter; the tech of the Research lesson lacks one pack, and ghost mode's is done.

use super::facts::Fact;
use super::mine::MINE;
use super::task::{at_machine, b, boxed, crafted, look, screen, task, Goal, Lesson, TAKE_ALL};
use crate::block::{BELT, COAL_ORE, GENERATOR, IRON_ORE, LAB, SMELTER, STORAGE};
use crate::item::{COPPER_WIRE, IRON_INGOT, IRON_PLATE, RED_PACK, SCANNER, SCREW};
use crate::opening::Panel;
use crate::research::ids::ORE_SCANNING;

pub(super) const ADVANCED: [Lesson; 6] = [
    Lesson {
        name: "Research",
        map: &[
            ".............",
            ".............",
            "....l........",
            ".............",
            "....P...G....",
            ".............",
            "...S.........",
            ".............",
            ".............",
        ],
        stock: &[('S', b(LAB), 1), ('S', IRON_PLATE, 1), ('S', COPPER_WIRE, 2)],
        makes: None,
        tasks: &[
            boxed(Goal::Hold(b(LAB), 1), "*New machines come from research:* take the Research Lab and the parts from the box.",
                TAKE_ALL),
            task(Goal::Set('l', LAB), "*Set the Research Lab* on the outline."),
            task(Goal::Wire('P', 'l'), "*A lab needs power:* [Right-click] the pole, then the Research Lab."),
            screen(Goal::Study(ORE_SCANNING), "*Choose what to learn:* press [T] for the research screen.", Panel::Research,
                "*Ore Scanning:* click it, then press *Research*. It shows what it costs in science packs and what it unlocks."),
            crafted(RED_PACK, "*Research is paid in science packs:* press [E] and click the glowing *White Science Pack*.",
                "*Click the glowing White Science Pack* once. In a real factory machines make them for you."),
            at_machine(Goal::Load('l', RED_PACK), "*Feed the lab:* [Right-click] it to open it.",
                "*Put the pack in:* press the glowing button. A belt can bring packs too."),
            task(Goal::Learn(ORE_SCANNING), "*The lab works:* it had 19 of the 20 packs already, yours is the last. Every tech opens \
                something new to build."),
        ],
    },
    Lesson {
        name: "Finding ore",
        map: &[
            ".............",
            ".............",
            ".............",
            ".............",
            ".............",
            ".............",
            "...S.........",
            ".............",
            ".............",
        ],
        stock: &[('S', IRON_PLATE, 4), ('S', COPPER_WIRE, 6), ('S', SCREW, 4)],
        makes: None,
        tasks: &[
            boxed(Goal::Hold(SCREW, 4), "*You learned to build a Scanner:* it finds ore under the ground. Take its parts from the box.",
                TAKE_ALL),
            crafted(SCANNER, "*Press [E]* and click the glowing *Scanner*.", "*Click the glowing Scanner* once."),
            task(Goal::Left(SCANNER), "*Into the left hand:* press [J]. There it works beside whatever the right hand does."),
            task(Goal::Do(Fact::Scanned), "*Ping:* press [G], the key for what the left hand holds. Ore under the ground lights up."),
            task(Goal::Do(Fact::Map), "*It is on the map now:* press [M]."),
            screen(Goal::Do(Fact::Pinned), "*Mark a place:* press [M] and click anywhere on the map.", Panel::Map,
                "*Mark a place:* pick a color under the map, then click a spot. It stands in the world as a column of light, \
                so you find your way back."),
        ],
    },
    MINE,
    Lesson {
        name: "Power",
        map: &[
            "...............",
            "...X>>E>>O.....",
            "...............",
            "...X>>E>>O.....",
            "...............",
            "......P........",
            "...............",
            "..S.....G.g....",
            "...............",
            "...............",
        ],
        stock: &[('S', b(GENERATOR), 1), ('S', b(COAL_ORE), 5), ('X', b(IRON_ORE), 40)],
        makes: None,
        tasks: &[
            screen(Goal::Do(Fact::PowerTab), "*The electric Smelters ahead are slow.* Why? Press [P].", Panel::Stats,
                "*Open the Power tab:* it shows what the generators make and what the machines want."),
            look(Goal::Do(Fact::ReadShort), "*Look at the power once more:* press [P].", Panel::Power,
                "*Look at the red box:* the one number to check whenever machines are slow.",
                "The Smelters want 80 kW, the generator makes 60. 20 are missing, so all of them run slow. A second \
                generator will fix it."),
            boxed(Goal::Hold(b(GENERATOR), 1), "*They want 80 kW and get 60,* so everything on this pole slows down. Take a \
                second generator from the box.", TAKE_ALL),
            task(Goal::Set('g', GENERATOR), "*More power:* set the Coal Generator on the outline."),
            at_machine(Goal::Fuel('g'), "*Light it:* [Right-click] it to open it.", "*Put coal in:* press the glowing button."),
            task(Goal::Wire('P', 'g'), "*Join it to the others:* [Right-click] the pole, then the new generator."),
            task(Goal::Full('P'), "*Full speed* in a moment: enough power for all of them."),
            look(Goal::Do(Fact::ReadSpare), "*See what changed:* press [P] again.", Panel::Power,
                "*The same box again:* it is not red any more.",
                "Nothing is missing now. This much power is left for more machines."),
        ],
    },
    Lesson {
        name: "What holds it up?",
        map: &[
            "...............",
            "...X>>C>>O.....",
            "...............",
            "......P..G.....",
            "...............",
            "...............",
            "...Xa>C>>U.....",
            "...............",
            "...........S...",
            "...............",
            "...............",
        ],
        stock: &[('S', b(BELT), 1), ('X', IRON_INGOT, 40)],
        makes: Some(IRON_PLATE),
        tasks: &[
            screen(Goal::Do(Fact::MachinesTab), "*One of the lines ahead stands still.* Let the factory tell you why: press [P].", Panel::Stats,
                "*Open the Machines tab:* it lists the machines that wait, and what each one waits for."),
            look(Goal::Do(Fact::ReadHeld), "*Look at the machines once more:* press [P].", Panel::Machines,
                "*Slowest machines:* whatever holds a factory up stands in this list.",
                "This Constructor works at 0% because it is waiting for input. So look at the belts that lead to it."),
            boxed(Goal::Hold(b(BELT), 1), "*The Constructor waits for ingots:* one belt before it is missing. Take a new one from the box.",
                TAKE_ALL),
            task(Goal::Run('a', BELT, '>'), "*Close the gap:* put the belt in the outline, running right."),
            task(Goal::Get('U', IRON_PLATE, 1), "*Found it.* In a big factory this screen finds the one machine that holds up the rest."),
        ],
    },
    Lesson {
        name: "Blueprints",
        map: &[
            ".................",
            ".........e.......",
            "....X>F>O........",
            "...b.............",
            ".................",
            ".................",
            ".................",
            "....nnnnn........",
            ".................",
            ".................",
            "......S..........",
            ".................",
            ".................",
        ],
        stock: &[('S', b(STORAGE), 2), ('S', b(BELT), 2), ('S', b(SMELTER), 1), ('X', b(IRON_ORE), 24), ('F', b(COAL_ORE), 8)],
        makes: None,
        tasks: &[
            boxed(Goal::Hold(b(SMELTER), 1), "*Build it once, copy it forever.* Take the parts for a second line like this one.", TAKE_ALL),
            task(Goal::Do(Fact::Ghosts), "*Ghost mode:* press [B]. In it you plan first and build later, and planning is free."),
            task(Goal::Do(Fact::Corner), "*Start here:* look at the glowing corner on the ground and press [Z]."),
            task(Goal::Do(Fact::Copied), "*End here:* go to the other glowing corner, look at it and press [Z]. All that stands in the gold \
                box is copied."),
            task(Goal::Do(Fact::Planned), "*Place it here:* look at the middle of the green outline and [Right-click]. [R] would turn the copy."),
            task(Goal::Another(SMELTER), "*Build it:* stand near the ghosts and hold [X] until all of them are real. The parts come out of your pack."),
            task(Goal::Do(Fact::Library), "*Every copy is kept:* press [L] for your blueprints. You have them in every world."),
            task(Goal::Do(Fact::GhostsOff), "*Leave ghost mode:* press [B] again. While you are in it, the panel on the right shows every key you can use."),
        ],
    },
];
