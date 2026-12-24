# TekBloom — Living Industry asset pipeline

## Style

Start from the real machine: look up what does this job today, and keep its proportions, its working parts and its
fittings. Clean, well kept and a little ahead of our time; no faces, flowers or other storybook shapes. Bodies in ivory,
petrol and steel with copper for what carries heat or current; no pink. One small accent in the logo's orange (`poppy`),
only where real equipment is painted (a guard, a hook, a hazard edge), or none. Things people can hold follow the real thing in
size and make too. Trains are modern high-speed stock; the rocket is a Super Heavy with Starship.

## Reviewing the 15 machines and conveyor pilot

Import `TekBloom-Mk-Research.ocworld` in the launcher. Five rows show Mk1 through
Mk5, front to back (z=0,-6,-12,-18,-24); left smelters (x=-5), center assemblers
(x=0), right research centers (x=5), at y=141. Signs label the machines.
This normal review world has all other research unlocked and Space Elevator
active; the machines are powered and stocked. Their production eventually stops
when inputs run out or output fills; reload for a fresh run or restock/remove
products manually. `TekBloom-Mk-Gallery.ocworld` is the flyable creative counterpart
(research is complete by definition, so its shutters rest).

Both galleries also have the four straight conveyor Mks on the right, at
x=12,16,20,24 and z=0,-6,-12,-18. Every row has all four orientations;
the first two lanes carry iron ingots from storage, the other two are empty.
The folded straight rails and mitered outer corner rail are authored in Sculta,
while the scrolling rubber tread, end stops and Mk studs retain their existing
render paths. The ramp, lift and underpass family also use authored casings;
Power Belts remain procedural until their review. One symmetric corner rail serves both bend hands;
its static variant is selected from the actual belt shape. Icons and carried
unplaced belts use the straight model.
`npm run art:gallery -- --corners` writes `TekBloom-Belt-Corners.ocworld`
with 64 corners (four tiers, both hands, four headings, stocked/empty lanes).
Generate this along with the two Mk galleries before `npm run art:verify`.
Run `npm run art:gallery -- --belt-shapes` for `TekBloom-Belt-Shapes.ocworld`:
224 stations spanning Mk1–Mk4, all four headings, rising/falling ramps, lifts/drops
(stocked three-piece columns and idle single lifts), straight/left/right underpass
pairs, and real storage-to-storage transport, plus a three-machine entrance showcase.
The rows progress from ramps to lifts
to underpasses toward negative Z; Mk and heading progress toward positive X.
The verification also checks the actual static and item-driven mesh records in this save.
`npm run art:gallery -- --routers` writes `TekBloom-Routers.ocworld`: 36 routing stations
including one working and one idle example of each of the four headings per router/ejector,
plus a four-station entrance display. The splitter feeds all three outputs, the merger combines
three distinct feeds, the filter separates iron/copper from steel, and the ejector throws real items.
The front splitter and filter are side by side for easy visual comparison. `art:verify` checks
the placed and item meshes, rotation records, packed ejector silhouette, and filter/splitter appearance.
`npm run art:gallery -- --starter` writes `TekBloom-Starter.ocworld`: Power Belt Mk1–Mk4 in all
four headings (wired with live grid collars and stocked), Burner Miner and Miner Mk1–Mk5 (working
on real Iron Ore deposits and idle), and Storage Box Mk1–Mk5 (stocked with lid labels, empty, and stacked).
`npm run art:gallery -- --starter-power` writes `TekBloom-Starter-Power.ocworld`: Power Pole Mk1–Mk4
(standing and wall-mounted), Power Cable (run and stub), Coal Generator Mk1–Mk2 (supplying real load
and idle), Research Lab Mk1–Mk4 (actively researching and idle), and Constructor Mk1–Mk5 (all four
headings, working and idle).
`npm run art:gallery -- --camp` writes `TekBloom-Camp.ocworld`: Torch (floor socket and all four wall
sconces), Sign (standing and wall-mounted in all four headings), Camp Stove (cooking with simmering pot
lid and smoke vs idle, all four headings), and Bed (all four headings).
`npm run art:gallery -- --industry` writes `TekBloom-Industry.ocworld`: Blast Furnace Mk1–Mk5,
Crusher Mk1–Mk3, Ore Washer Mk1–Mk3 (piped to real pumped water), and a live Boiler + Steam Turbine
steam plant powering live loads, all in working/idle states and all four headings.
`npm run art:gallery -- --water` writes `TekBloom-Water.ocworld`: three live Pump → Pipe → Outlet →
Water Wheel loops (one per pump Mk), a six-way pipe junction, a steam run, a mixed (faulty) network,
and idle Pumps, Outlets and Water Wheels, the last two in all four headings.
`npm run art:gallery -- --earthworks` writes `TekBloom-Earthworks.ocworld`: Quarry Mk1–Mk3 digging real pits, a
hillside and a terraced cut, and every Mk paused in all four headings; Forester Mk1–Mk3 felling woods of their own,
Hoist Winches round 40-block shafts, and Silos from empty to full.
`npm run art:gallery -- --power` writes `TekBloom-Power.ocworld`: six solar fields with an Accumulator each, from empty
to full and one feeding a winch, Power Breakers closed, open and on a signal channel, and two wired Long-Distance Poles.
`npm run art:gallery -- --control` writes `TekBloom-Control.ocworld`: Sensors in all nine modes on and off and in a wired
chain, Logic Benches idle, stopped and solved, and Drone Ports Mk1–Mk5 with drones at home, out building and without power.
`npm run art:gallery -- --workshop` writes `TekBloom-Workshop.ocworld`: Upgraders raising a pole, a smelter and a drone port,
Recyclers eating, full and without power, and belt-fed Glass Kilns in five colours, firing clay and out of fuel.
`npm run art:gallery -- --yard=farm|town|plant|tech` writes `TekBloom-Yard-<name>.ocworld`: every machine of that trade, running
and supplied, to walk round (`gallery-yard.mjs`).
Moving meshes have a stream of their own (`mesh_instance_ptr`, not `instance_ptr`); cached hulls come from `static_box_ptr`.
For a belt-focused spawn view, use `node tools/sculta/gallery.mjs --belts` and
import `TekBloom-Belt-Gallery.ocworld` from `artifacts/sculta/`.
`npm run art:gallery -- --families belt,smelter` writes
`TekBloom-Family-belt-smelter-Research.ocworld`: each named family, every tier,
idle and working, all four rotations. A list that includes `research_center`
uses a research world so the shutters are not already finished.

## Agent authoring commands

| Command | Purpose |
|---|---|
| `npm run art:setup` | Install the exact stable Sculta tool pinned in version.json under ignored .sculta/npm |
| `npm run art:mcp` | Optional stdio MCP bridge to the installed Sculta; configure your agent to run node tools/sculta/mcp.mjs from root |
| `npm run art:build` | Evaluate strict DSL and export GLBs, PNGs, generated DSL and game assets. Skips a recipe whose source hash is unchanged, and writes `artifacts/sculta/<family>-sheet.png` (tiers across, body then parts) |
| `npm run art:check` | Re-evaluate every recipe (no skip) and require byte-identical generated geometry/metadata |
| `npm run art:gallery -- --families belt,smelter` | One gallery for those families: every tier, idle and working, four rotations |
| `npm run art:gallery -- --routers` | Live splitter, merger, filter and ejector gallery |
| `npm run art:update` | Resolve latest stable release, install it, update the version pin |
| `npm run art:gallery` | Generate active normal-world gallery after WASM build |
| `npm run art:gallery:creative` | Generate creative counterpart |
| `npm run art:verify` | Reload saves and assert mesh IDs/animated parts and real Mk names |
| `npm run art:status` | Redesign progress from `ASSETS.md`; add `-- --probe` to check the list against every model the engine draws |

The normal game build needs no Sculta and never ships its GPL code or WASM.
For this offline review an existing upstream 0.4.8-dev snapshot (WASM Git blob
ead438b824f0fc3e7c96ca3506a8477baa02ad43) was used. The pinned published release
0.4.7 is the network-enabled setup target; compare the regenerated assets when
installing it, because the development snapshot may differ. CI refuses the
offline fallback. The weekly Sculta release job downloads the newest stable
release, strictly compiles and checks assets, then proposes changes in a PR
rather than changing live production. GitHub must allow Actions to open PRs.
Do not auto-merge upstream changes; normal CI and visual gallery review apply.

## Author once, parameterize tiers

- `families/<family>.mjs`: one file per asset family, found automatically. It exports
  `block` (the block's const name in `crates/engine/src/block`), `tiers` (any count), `budgetClass` (`budgets.mjs`),
  `body(tier)`, optional mutually exclusive static `variants` (e.g. a belt corner), optional
  separately budgeted `attachments` (e.g. a lift tray, placed only by existing item progress),
  optional animated `parts` (a mesh and a motion per tier: the kinds are listed
  in `registry.mjs`; the clock drives them while the machine works, a `live` one always, a `level` by how full it is) and optional `anchors(tier)` (a smoke mouth, or where the product display stands); `registry.mjs` documents
  the fields. Author in Sculta coordinates (Z up); the build turns everything into the game frame.
  Hand-authored Mk1 shells sit beside it as `families/*.sculta`.
- `items/<group>.mjs`: goods, parts, food, tools, gear and vehicles that are no block. It exports `items`, one entry per item
  constant: a recipe, or `{mesh, budgetClass, dye, pieces}` where a piece is a mesh of its own with the `seats` it stands at (none
  when the engine poses it), and `aliases` for an item that wears another's model in its own tier or `dye` colour. The engine
  reads them through `sculta::item`; an item listed here needs no model in Rust.
- `shapes.mjs`: the shapes recipes share (rods, plates, shells, cones, corners, rings of copies).
- `ids.json`: stable mesh id per mesh name; `art:build` appends new meshes, ids are
  never reused. Commit it with the family.
- `components.mjs`: component functions and tier parameters; materials come from the palette below.
- `web/src/art/mesh-palette.json`: the material names a recipe may use and their colours (D-080). The game reads
  it at runtime, so a colour or glow change needs no `art:build`; a new name does. `tier` materials take the
  machine's tier colour from the player's tier-colour setting, `status` materials the status lamp colour (on
  animated parts only: static bodies are cached, so theirs stay off), and `glow` lights a material by itself. `heat` materials
  (`molten`) glow while the machine works, dimly while its output is full, and are a cold crust otherwise; like
  `status` they work on animated parts only.
- `build.mjs`: strict Sculta -> GLB validation -> deduplicated vertices, written by
  `pack.mjs` into the binary pack `web/src/art/hybrid-meshes.bin` (16-bit positions
  and normals, a material index per vertex and the material names; the layout is in its header comment), plus the
  generated Rust lookup `factory/sculta/meshes.rs` (block, part, tier -> mesh
  id and bounds). The game fetches the pack beside its other art
  (`render/mesh-pack.ts`); it is not part of the JS bundle. Mesh ids run 1..1023.
  Keep opacity, finite values, watertight parts, and <=3000 triangles per mesh. `budgets.mjs` also checks the total
  triangles per tier, including every animated copy; these class limits are provisional until measured on Sculta belts.
  `coplanar.mjs` runs automatically during `art:build` and `art:check` (and `web/test/sculta-coplanar.test.mjs`) to
  reject any same-facing cross-material coplanar face overlap within `2.5 mm` (`0.0025` blocks), both inside each mesh
  and between a static body and its resting animated parts, preventing depth-buffer z-fighting on all future assets.
- `factory/process/hybrid.rs`: any processor whose block has a Sculta body draws it
  in place of its textured casing, at its tier, moves its parts by their motions and
  smokes from its anchors (no code per machine; a new motion or anchor kind goes in
  `sculta/mod.rs` and `hybrid.rs`).
  Existing robot arms, molten casting, sparks, gyro, status lights and port mouths remain.
- Game model, collisions, recipe, world/save format, and upgrade mechanics remain
  authoritative. Authored placed-item models are captured at their exact tier in `item_models/placed.rs`.
  The icon painter (`ui/icon-mesh.ts`), wrist transforms and dropped/belt items all use these same mesh IDs
  and the parked parts. Non-authored assets retain their existing models; distant riding items retain their LOD.
  Verify silhouettes at all four rotations and play distance.

| Mk | Silhouette and motion language |
|---|---|
| 1 | Ivory and petrol mechanical shell with copper fittings; simple mechanisms |
| 2 | Braced structures, collars, heavier vents; faster actuation |
| 3 | Induction electrodes/cooling, servos, luminous instrumentation |
| 4 | Precision rails, shields and datarings; shorter/quicker motion cycles |
| 5 | Ivory crown modules |

Colours follow the brand guide (D-080, `docs/ART_STYLE.md`): petrol and ivory bodies,
poppy as a small painted accent, heat orange, power cyan and tier colours
unchanged. Accents that mark the tier use `tier` or `tier_lamp`, so they follow the
tier-colour setting.

Use existing material textures and lighting rather than unique texture atlases.
No per-building shader, PBR runtime, animation-state serialization or arbitrary
new render loop. The instance record stays eight words (word 6 bit 30 tags a rigid
mesh, bits 20..29 its ID). Indexed geometry is shared; static instances are
cached by chunk; dynamic parts use the same instanced path. Use actual status to
gate any emissions; electric smelters no longer emit chimney smoke.
