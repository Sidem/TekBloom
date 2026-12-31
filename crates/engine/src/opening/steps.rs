//! The opening's steps: their numbers for the host, the words of each, the floating prompt it shows, and the words that
//! replace them while the panel the step needs is open (`in_panel`, `ONB-PANEL`): a tip about opening the box says
//! "Press Take all" once it is open.
//!
//! Invariants: `STEPS` is append only (the host counts by it). Text markup: `*words*` highlighted, `[keys]` drawn as
//! keys, a lead-in before the first colon is the title. To add a step: a variant, its place at the end of `STEPS`, its
//! text here and its condition in `Opening::step` or `Game::opening_now`.

/// What the opening asks of the player now.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Step {
    /// Break the loose belt.
    Pick,
    /// Walk over the dropped belt.
    Collect,
    /// Put it in the gap.
    Place,
    /// Turn it (R) until it runs the way the line does.
    Rotate,
    /// Take the ingots from the box at the end.
    Take,
    /// Craft a coal miner.
    Craft,
    /// Set it against the starter coal patch.
    PlaceCoal,
    /// Give the coal miner on coal its first fuel.
    FuelCoal,
    /// Set the second against the starter iron patch.
    PlaceIron,
    /// Give the coal miner on iron fuel.
    FuelIron,
    Done,
    /// Craft the second coal miner, the first standing on coal.
    CraftIron,
    /// Give the lit coal miner on coal a box beside it (or a belt away) to fill.
    BoxCoal,
    /// Placed the belt somewhere other than the gap: pick it back up and put it in the blue outline.
    Misplaced,
    /// What the next step sets down is in the pack but not in hand (`Game::opening_now`, never `Opening::step`).
    Select,
    /// The miners run: show that the furnace and the boxes were a gift and where more can be crafted (`START-KIT`). Nothing
    /// has to be made: the pack can pay for neither, and its stone is wanted for the generator.
    StartKit,
}

/// The steps by number for the host (`api/opening.rs`): 0 is done. Append only.
pub const STEPS: [Step; 16] = [
    Step::Done,
    Step::Pick,
    Step::Collect,
    Step::Place,
    Step::Rotate,
    Step::Take,
    Step::Craft,
    Step::PlaceCoal,
    Step::FuelCoal,
    Step::PlaceIron,
    Step::FuelIron,
    Step::CraftIron,
    Step::BoxCoal,
    Step::Misplaced,
    Step::Select,
    Step::StartKit,
];

/// What a floating prompt over the scene shows (`Opening::marker`; drawn by `web/src/ui/key-prompt.ts`).
/// A place with nothing to press there now: only the maps and the bearing show it.
pub const PROMPT_NONE: u8 = 0;
pub const PROMPT_HOLD_LEFT: u8 = 1;
pub const PROMPT_RIGHT_CLICK: u8 = 2;
pub const PROMPT_KEY_R: u8 = 3;
pub const PROMPT_OPEN: u8 = 4;
/// 5 is the stall lesson's (`stall_lesson.rs`).
pub const PROMPT_COAL: u8 = 6;
pub const PROMPT_IRON: u8 = 7;
/// The copper patch while the Go electric tip shows (`first_steps.rs`).
pub const PROMPT_COPPER: u8 = 8;
/// 9 to 11 are the blueprint lesson's and the tree target's (`blueprint_lesson.rs`, `api/felling.rs`); a wire's end and a
/// bed to lie down in, and the start of a line of belts to drag.
pub const PROMPT_WIRE: u8 = 12;
pub const PROMPT_BED: u8 = 13;
pub const PROMPT_DRAG: u8 = 14;
/// The corners of a copy, where to put it down, and hold X to build it (`tutorial/copying.rs`).
pub const PROMPT_START: u8 = 15;
pub const PROMPT_END: u8 = 16;
pub const PROMPT_PLACE_COPY: u8 = 17;
pub const PROMPT_BUILD: u8 = 18;
/// The open gate into the tutorial's next room (`tutorial/entry.rs`).
pub const PROMPT_ENTER: u8 = 19;

impl Step {
    /// The HUD tip for this step (empty when done). `*words*` are highlighted and `[keys]` drawn as keys
    /// (`web/src/ui/hints.ts`).
    pub fn text(self) -> &'static str {
        match self {
            Step::Pick => "*The line has stopped:* a belt came loose. Hold [Left mouse] on it to pick it up.",
            Step::Collect => "*Got it loose.* Walk over the belt to pick it up.",
            Step::Place => "*Put it back:* [Right-click] the gap outlined in blue.",
            Step::Rotate => {
                "*Wrong way round!* A belt runs the way you face. Look at it and press [R] to turn it until its \
                 arrows point to the furnace."
            }
            Step::Take => {
                "*It runs again!* Ingots collect in the box at the end, where stone and coal wait too: [Right-click] \
                 the box to open it."
            }
            Step::Craft => {
                "*Build a Burner Miner:* press [E], open the glowing *Production* tab and click *Burner Miner* \
                 (runs on fuel · mines any ore; iron parts queue up automatically). You have enough for two."
            }
            Step::PlaceCoal => {
                "*Coal first:* follow the floating marker to the dark speckled rock, then [Right-click] it with the \
                 Burner Miner in hand."
            }
            Step::BoxCoal => {
                "*Catch the coal:* a miner stops when it is full, so give it a *storage box* to fill. Take the empty \
                 box at the start of the line (hold [Left mouse]), then [Right-click] the outline beside the miner."
            }
            Step::CraftIron => {
                "*Another Burner Miner, for iron:* press [E] and craft a second *Burner Miner* in the *Production* tab \
                 (take the rest of the ingots from the furnace's box if you need more). Your first one digs coal; \
                 this one will dig iron."
            }
            Step::FuelCoal => {
                "*Light it:* [Right-click] the Burner Miner to open it."
            }
            Step::PlaceIron => {
                "*Now iron:* follow the floating marker to the rusty speckled rock, then [Right-click] it with your \
                 second Burner Miner."
            }
            Step::FuelIron => {
                "*Fuel it:* [Right-click] it and give it coal. It digs iron, not coal, so refill it now and then from \
                 the box beside your coal miner."
            }
            Step::Misplaced => {
                "*Missed the gap:* hold [Left mouse] on the belt you placed to pick it back up, then [Right-click] \
                 the gap outlined in blue."
            }
            // The live text names the slot (`Game::opening_text`).
            Step::Select => "*Take it in hand:* select it in your hotbar.",
            Step::StartKit => {
                "*These were a gift:* the furnace (a *Smelter*) and the *storage boxes* stood here when you arrived. You \
                 can craft more: press [E] to see where, the two glow."
            }
            Step::Done => "",
        }
    }

    /// The tip while the panel this step works in is open: the click inside it. None for a step done out in the world.
    pub fn in_panel(self, panel: Panel) -> Option<&'static str> {
        Some(match (self, panel) {
            (Step::Take, Panel::Box) => {
                "*Press Take all:* the ingots, stone and coal go into your pack. Then close the box with [E]."
            }
            (Step::Craft | Step::CraftIron, Panel::Build) => {
                "*Follow the ring:* open *Production*, then click the *Burner Miner*. Its iron parts are made on the \
                 way, from the ingots you took."
            }
            (Step::FuelCoal, Panel::Machine) => {
                "*Press Start with 1 coal:* on coal it keeps its own fire going, so keep the rest for your second miner."
            }
            (Step::FuelIron, Panel::Machine) => {
                "*Put coal in:* press the glowing button. It digs iron, not coal, so it needs more now and then."
            }
            (Step::StartKit, Panel::Build) => {
                "*These two:* a *Smelter* takes 16 stone, a *Storage Box* takes planks and iron plates. Remember where they \
                 are and craft them when you need more. Then close this with [E]."
            }
            _ => return None,
        })
    }
}

/// The kind of panel the host has open (`Game::set_open_panel`), by its name there.
#[derive(Clone, Copy, PartialEq, Eq, Debug)]
pub enum Panel {
    /// The inventory with the build menu.
    Build,
    /// A storage box beside the inventory.
    Box,
    /// A machine beside the inventory.
    Machine,
    Research,
    Map,
    /// The analytics: its Power tab, its Machines tab, any other.
    Power,
    Machines,
    Stats,
    /// The blueprints.
    Library,
    /// The quarry console.
    Quarry,
    /// Any other screen.
    Other,
}

impl Panel {
    pub fn from_name(name: &str) -> Option<Panel> {
        Some(match name {
            "build" => Panel::Build,
            "box" => Panel::Box,
            "machine" => Panel::Machine,
            "research" => Panel::Research,
            "map" => Panel::Map,
            "stats-power" => Panel::Power,
            "stats-machines" => Panel::Machines,
            tab if tab.starts_with("stats") => Panel::Stats,
            "blueprints" => Panel::Library,
            "quarry" => Panel::Quarry,
            "other" => Panel::Other,
            _ => return None,
        })
    }
}
