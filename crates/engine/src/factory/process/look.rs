//! What a processor's `parts` are made of: a box or round body (`Part`) in the machine's frame and what it shows
//! (`Look`), with the constructors spec rows use. `model.rs` draws them.
//! To add a look: a variant here, its arm in `model::draw_dynamic_body`, and (when it is no box) `model/tests.rs`.

use super::super::render::{Axis, Form, UPRIGHT};

/// How a part is textured, and whether it moves.
#[derive(Clone, Copy)]
pub enum Look {
    /// Top, side and bottom layers.
    Tex([u16; 3]),
    /// The tier band: its top layer, sides in the tier's stripe (`tex::stripe`).
    Band(u16),
    /// Lit while working, else this layer.
    Fire(u16),
    /// The status lamp: green working, yellow output full, red for a missing recipe, fuel or power.
    Lamp,
    /// Moves down by this share of the press stroke while working.
    Press(f32, [u16; 3]),
    /// The mouth of a chimney or exhaust: no box, but smoke while working (`factory/smoke.rs`), puffs scaled by
    /// the part's width.
    Smoke,
    /// Where the rocket stands (`rocket.rs`, the part's centre on the mount): drawn only while a batch runs, its engines
    /// lighting at `IGNITE_AT` and lifting it off at `LIFT_AT`.
    Rocket,
    /// A solid mark in the machine's channel colour (a pod launcher or pad: `pods/channels.rs`).
    Channel,
    /// The product display (`display.rs`): the part is its slot (square, on a roof), a turning plate at its floor and
    /// the product standing on it. Every machine that makes items has one (tested).
    Product,
    /// A dock's stream of goods (`docks.rs`): no box, but while it trades with a train its first stored item falls
    /// from the part's top to its bottom, `POUR_ITEMS` at a time, the part's width across.
    Pour,
    /// The assembler's work cell in motion (`assembly_view.rs`): its arms, the batch's inputs, the work cloud, the
    /// hammer and the product. No box; the part only marks the fixture's top.
    Work,
    /// A hoist winch's drum and depth dial, turned by whoever rides its shaft (`hoist.rs`).
    Winch,
    /// A solar panel's table, leaning after the sun (`solar_view.rs`).
    SunTable,
    /// The charge in an accumulator's cells and the rings that show its flow (`solar_view.rs`).
    Cells,
    /// What stands and moves on a drone port's deck (`hangar_view.rs`).
    Port,
    /// A forester's crane (`forester/view.rs`): no box, but the crane from the part's centre (its pivot), its head, and the fence round its patch.
    Crane,
    /// A pumpjack (`pump/view.rs`): no box, but the whole machine, its beam rocking with its turning crank.
    Jack,
    /// A seismic thumper's hydraulic drop-hammer and impact shock ring (`thumper.rs`).
    Thumper,
    /// A water wheel's rotating wooden wheel, water-filled buckets and splash spray (`hydro/view.rs`).
    WaterWheel,
    /// A site grader's slewing turret, 3-stage telescoping boom, spinning bucket wheel and site guides (`grader/view.rs`).
    Grader,
    /// An electric arc furnace's 3-phase regulating electrodes, plasma arcs and pulsing molten glow (`furnace_view.rs`).
    ArcFurnace,
    /// A blast furnace's reciprocating skip car, cycling charging bell, glowing tuyeres and flowing tap (`furnace_view.rs`).
    BlastFurnace,
    /// A research center's counter-rotating gyroscopic analysis rings and glowing holographic prism (`furnace_view.rs`).
    ResearchCenter,
    /// A smelter's roaring firebox, spinning air blower, molten metal pour, and cast ingot (`furnace_view.rs`).
    Smelter,
    /// A constructor's reciprocating hydraulic ram, clamping jaws, live workpiece, and impact sparks (`press_view.rs`).
    Constructor,
    /// A farm depot's mobile articulated tractor / combine harvester and 16×16 field markers (`farm_depot/view.rs`).
    FarmRig,
    /// A piped sprinkler's rotating twin-arm brass nozzle and water spray droplets (`sprinkler.rs`).
    Sprinkler,
    /// A horticultural Grow Light's emissive full-spectrum LED diode bar (`grow_light.rs`).
    GrowLight,
    /// A Greenhouse Heater's glowing ceramic radiant coil bars (`heater.rs`).
    Heater,
    /// A fishing platform's pilings and its net, going down and up (`fishing/view.rs`).
    Net,
    /// Feed in a pasture gate's trough: only drawn while there is some (`pasture_gate.rs`).
    Feed,
    /// Moving fittings use their own local pivot and stay seated when powered down.
    Instrument(super::instruments::Drive),
    /// An upgrader's revolver, jaws, arms and the piece between them (`upgrader/view.rs`).
    Upgrader,
    /// A recycler's rolls, flywheel and eyes, and what goes in and comes out (`recycler/view.rs`).
    Recycler,
    /// A glass kiln's fire, lamp and blowpipe (`kiln/view.rs`).
    Kiln,
    /// A logic bench's lettered posts, their lamps and the strip of lights that follows a run (`bench/view.rs`).
    Bench,
}

#[derive(Clone, Copy)]
pub struct Part {
    pub at: [f32; 3],
    pub size: [f32; 3],
    pub look: Look,
    /// Extra turn about its own centre, in quarter turns (a mirror's plate stands at 45°).
    pub turn: f32,
    /// A box, or a round body filling the box (`push_round`).
    pub form: Form,
}

pub const fn part(at: [f32; 3], size: [f32; 3], look: Look) -> Part {
    Part { at, size, look, turn: 0.0, form: Form::Box }
}

/// A part turned `turn` quarter turns more than its machine.
pub const fn turned(at: [f32; 3], size: [f32; 3], look: Look, turn: f32) -> Part {
    Part { at, size, look, turn, form: Form::Box }
}

/// A part turned `turn` quarter turns more than its machine, then leaned by `pitch` about its own x (`Form::Lean`):
/// with no turn its top goes towards +z, a quarter turn more towards -x (a robot's arm, a sloped hood).
pub const fn leaned(at: [f32; 3], size: [f32; 3], look: Look, turn: f32, pitch: f32) -> Part {
    Part { at, size, look, turn, form: Form::Lean(pitch) }
}

/// An upright round body (a tank, column or drum) `size` across, high and deep.
pub const fn round(at: [f32; 3], size: [f32; 3], look: Look) -> Part {
    Part { at, size, look, turn: 0.0, form: UPRIGHT }
}

/// An upright round body whose top is `taper` times as wide as its foot (a furnace's stack, a dome).
pub const fn tapered(at: [f32; 3], size: [f32; 3], look: Look, taper: f32) -> Part {
    Part { at, size, look, turn: 0.0, form: Form::Round(Axis::Up, taper) }
}

/// A round body lying along x (a boiler drum), `size` long, high and deep.
pub const fn round_x(at: [f32; 3], size: [f32; 3], look: Look) -> Part {
    Part { at, size, look, turn: 0.0, form: Form::Round(Axis::X, 1.0) }
}
