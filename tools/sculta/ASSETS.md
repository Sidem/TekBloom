# Sculta redesign checklist

Every 3D asset the game draws, grouped in the order of `docs/SCULTA_PLAN.md`. `npm run art:status` counts the boxes;
`npm run art:status -- --probe` also asks the engine for every model it draws and fails if one is missing here.

Tick an asset only when all four hold:
1. Every tier's in-world model comes from a Sculta recipe (`tools/sculta`), animated parts included.
2. Its inventory icon and its held, dropped and belt-riding model come from the same recipe (needs SCULTA-ICONS).
3. It was reviewed in the gallery at play distance, idle and working, in all four rotations.
4. It fits its triangle budget (needs SCULTA-DRAW) and `npm run art:check` passes.

`[~]` marks an asset that is authored and in the game but still waits for point 3 or 4. Everything from the Weather
Station down to section 9 was authored on 2026-12-24 in the realistic style (`README.md`, "Style") and waits for the user's
review; its yards are `npm run art:gallery -- --yard=farm|town|plant|tech`.

"pilot" marks a placed model already built in Sculta. All 19 pilot tiers now use the same authored mesh IDs for
inventory icons, held, dropped and close-up belt items (2026-12-18); the four lift and four underpass tiers
also reuse their authored placed models. Full visual/GPU review is still pending.

The ramp, lift and underpass fixes were approved in the live game by the user on 2026-12-18;
their exhaustive four-heading/tier review and shared GPU gate remain open.
The splitter, merger and ejector were approved in the live routing gallery on the same day;
the filter was revised to be immediately distinguishable from the splitter and awaits user review.

## 0 · Foundation (pipeline work, see the plan)

- [x] SCULTA-REG: data-driven asset registry (no Rust per asset, any tier count)
- [x] SCULTA-BIN: binary mesh pack loaded with the art, mesh ids up to 1023
- [x] SCULTA-MAT: material slots (brand palette, tier colours, glow) instead of baked colours
- [x] SCULTA-ANIM: animated parts and anchors as recipe data
- [~] SCULTA-DRAW: renderer, ghosts, static shadows, LOD and provisional budgets implemented; GPU/visual gate pending ([verification](../../docs/SCULTA_DRAW_VERIFICATION.md))
- [x] SCULTA-ICONS: icons and held, dropped and belt items from the same meshes (19 pilot tiers; verified in browser and engine)
- [x] SCULTA-REVIEW: general gallery, contact sheets, incremental build
- [x] Retrofit the three pilots (Smelter, Assembler, Research Center) onto the foundation

## 1 · Belts and the starter line

- [~] Conveyor Belt (Mk1), Belt Mk2, Belt Mk3, Belt Mk4 · `factory/belt_model.rs` · straight folded rails (48 triangles/Mk) and mitered corner rail variant (28 triangles/Mk), existing moving tread/end stops/studs; shared straight-item model; corner gallery generated; full play-distance visual/GPU gate pending
- [~] Belt Ramp Up and Belt Ramp Down · shared reversible continuous slope chassis/rail mesh (48 triangles/Mk), pitched scrolling tread with the same UV crop as flat belts; original hit geometry retained; visual/GPU gate pending
- [~] Belt Lift Mk1–Mk4 · modular standalone/foot/middle/head frames (48–72 triangles/Mk) and item-driven carrier (32 triangles, inset lip to prevent z-fighting); placed/item mesh shared; visual/GPU gate pending
- [~] Underpass Mk1–Mk4 (with Underpass Exit) · open folded hood and exposed rails (72 triangles/Mk; recessed bent hood 36 plus the corner rail); curved item path clearance and matching ray hull tested; actual pair placement and tier/item models retained; visual/GPU gate pending
- [~] Splitter · low open deck at belt height (guides .31 over the floor, belt rails .26), the joined belts' tread running through it, items riding across; round teal corner guides, steel turntable with one blue way in and three orange ways out; its `rail` closes an unused side of all three routers; reworked 2026-12-26 on user feedback, awaits user review
- [~] Merger · the same low deck; brick-red corner wedges and an arrow-shaped plate, three blue ways in and one orange way out; reworked 2026-12-26 on user feedback, awaits user review
- [~] Filter · the same low deck; square copper-capped corner posts that carry the outlets' signs (items, or the authored star for everything else), dark plate with a lit scanner slot; reworked 2026-12-26 on user feedback, awaits user review
- [~] Belt Ejector · open inclined discharge trough (240 triangles), actual drop origin and status lamp retained; placed/item mesh shared; visual/GPU gate pending
- [~] Power Belt Mk1–Mk4 · folded conveyor rails matching `belt.mjs` with copper bus strips and right-rail copper tap post (276–468 triangles/Mk), top crown at `TAP_Y = 0.84` with clearance for the dynamic grid-coloured collar; original tread/end stops/left-rail studs and hit hull retained; placed/item mesh shared; visual/GPU gate pending
- [~] Burner Miner · open four-post foundry derrick, firebrick furnace housing with copper lintel frames, fuel hopper and iron smokestack aligned to `chimney_mouth`, plus reciprocating poppy-trimmed yoke and spinning 4-blade cooling rotor (1,676 triangles total); live helical drill, rising ore chunks, firebox glow and beacon retained; placed/item mesh shared; visual/GPU gate pending
- [~] Miner Mk1–Mk5 · `factory/miner_model.rs` · open four-post rotary derrick with motor housings from Mk1 iron to Mk5 ivory, reciprocating yoke and spinning cooling rotor (1,404–2,320 triangles/Mk), oriented cleanly across all 6 drill faces; live helical drill/bit, rising ore chunks, Mk studs and status beacon retained; placed/item mesh shared; visual/GPU gate pending
- [~] Storage Box Mk1–Mk5 · five containers: plank crate with rope handles, iron-bound trunk, corrugated freight container on a pallet, drawer cabinet, ivory vault with a round door and windows (624–1,908 triangles/Mk); flush `y = +0.50` top for stacking and dynamic lid labels; placed/item mesh shared; visual/GPU gate pending
- [~] Power Pole Mk1–Mk4 · `factory/pole.rs` · 2-block-tall TekBloom utility mast with standing `body`, wall-mounted `wall` variant and directional `bracket` variant (544–872 triangles/Mk); wire seats at `INSULATOR_X/Y + POLE_RISE`, dynamic grid-colour ring/caps, near Mk collars and slender legacy hit hull retained; placed/item mesh shared; visual/GPU gate pending
- [~] Power Cable · octagonal petrol-and-copper junction hub plus modular 6-way conduit `arm` variant (112 triangles) with live grid-colour hub collar; placed/item mesh shared; visual/GPU gate pending
- [~] Coal Generator Mk1–Mk2 · steam boiler with circular hoops, coal hopper, iron smokestack aligned to `CHIMNEY_MOUTH` and spinning poppy-weighted spoked flywheel (952–1,044 triangles/Mk); live status lamp and near Mk studs retained; placed/item mesh shared; visual/GPU gate pending
- [~] Research Lab Mk1–Mk4 · open four-pillar observatory dome with telemetry mast(s) and hovering spinning poppy-tabbed optical gimbal (980–1,532 triangles/Mk); live glowing cyan core, near Mk studs and status lamp retained; placed/item mesh shared; visual/GPU gate pending
- [~] Smelter Mk1–Mk5 · every Mk a brick furnace with a glowing arched hearth over a casting bench, and its own way to melt: bloomery with bellows and brick chimney, steel-strapped shaft furnace with charging lid, induction crucible with stirrer, tilting converter, plasma crucible under a lid of four plates (2,032–2,268 triangles/Mk with parts `works` and `melt`); live fire, pour, blower (Mk2 on) and plasma in `furnace_view::draw_smelter`; product display on its own `display` anchor; placed/item mesh shared; visual/GPU gate pending
- [~] Constructor Mk1–Mk5 · `process/press_view.rs` · open 2-post portal hydraulic press with flat through-track, a taller crown module every Mk and spinning pressure-governor handwheel driven via `hybrid.rs` (592–1,072 triangles/Mk); live hydraulic ram, cyan work bar, gliding workpiece, status lamp and product display retained; placed/item mesh shared; visual/GPU gate pending
- [~] Assembler Mk1–Mk5 · an automated cell: two robot arms over a clear table, better tooling every Mk; visual/GPU gate pending
- [~] Torch (wall torch and held) · `fire_view/placed_torch.rs`, `item_models/fire.rs` · turned oiled-walnut torch with brass pommel, bound leather grip and wrought-iron fire-cup (`body`, 444 triangles), plus `floor_socket` (116 triangles) and wall `sconce` (192 triangles) variants; live glowing ember crown and hand/placed flames retained; placed/item mesh shared; visual/GPU gate pending
- [~] Sign · `signs/view.rs`, `item_models/fixtures.rs` · framed 2×1×1 TekBloom timber-and-petrol note board with standing two-post `body` (364 triangles) and flush `wall` variant (252 triangles); live dynamic `SIGN_FACE` text panels retained; placed/item mesh shared; visual/GPU gate pending
- [~] Camp Stove · `factory/process/stove.rs` · hearth-brick & cast-iron camp stove with copper firebox trim, stovepipe chimney aligned to flue smoke anchor, copper pot (`body`, 676 triangles) and simmering animated `lid` (108 triangles) driven via `hybrid.rs`; live ember grate lamp and cooktop product display retained; placed/item mesh shared; visual/GPU gate pending
- [~] Bed · `rest/bed_view.rs`, `item_models/fixtures.rs` · sculpted 2×1×1 frontier timber-and-wool bed with finial posts, plank headboard/footboard, cream mattress, linen pillow, folded cuff and terracotta quilt (`body`, 592 triangles; scales Z×0.5 for legacy 1×1 beds); placed/item mesh shared; visual/GPU gate pending

## 2 · Early industry, water and power

- [~] Blast Furnace Mk1–Mk5 · 2×2×3 cast-house base, hearth, tapered stack, copper bustle main with 4 tuyeres, inclined skip bridge aligned to `furnace_view::draw_blast`, Cowper hot-blast stove, twin bleeder stacks with smoke anchor and spinning pressure `governor` (1,536–1,944 triangles/Mk); live skip car, charging bell, glowing tuyeres and molten tap stream retained; placed/item mesh shared; visual/GPU gate pending
- [~] Crusher · Mk1–Mk3 jaw crusher with splayed feed hopper clearing `Drive::Jaw`, spoked side flywheels behind spinning brass crank arms, drive motor + V-belt and animated vibrating discharge `chute` (1,024–1,524 triangles/Mk); placed/item mesh shared; visual/GPU gate pending
- [~] Ore Washer · Mk1–Mk3 compact 1×1×1 ported hydro-scrubber tank recessed inside `±0.38` for all 4 ports, open water pool, left water riser & overhead rinse manifold, and spinning poppy-vaned wash `rotor` (944–1,336 triangles/Mk); placed/item mesh shared; visual/GPU gate pending
- [~] Boiler · `process/steam_view.rs` · 2×2×2 firebrick hearth with copper firebox lintel framing `Look::Fire`, horizontal petrol boiler drum with copper/steel hoops clearing the front sight glass, tapered smokestack with smoke anchor and spinning safety-valve `valve` wheel (1,612 triangles); coal chutes, water/steam fittings and water gauge retained; placed/item mesh shared; visual/GPU gate pending
- [~] Steam Turbine · 3×2×2 compound HP/LP ivory-and-petrol turbine casings, right steam admission towers with spinning poppy Watt `governor`, open central shaft bay clearing the live spinning 3-blade rotor, exhaust hood smoke anchor and left petrol-and-copper alternator clearing glowing excitation strips (2,056 triangles); placed/item mesh shared; visual/GPU gate pending
- [~] Pump Mk1–Mk3 · `factory/pipe_model.rs` · ivory volute in copper hoops on a petrol skid whose rim carries the tier colour, upright ribbed motor under a spinning poppy `fan`; Mk2 adds a guard frame, Mk3 an induction ring and two pressure accumulators (812–1,532 triangles/Mk); placed/item mesh shared; visual/GPU gate pending
- [~] Pipe · `factory/pipe_model.rs` · straight run, half `arm` and corner `hub`, each blue for water, orange for steam (`steam`) or both with a red lit collar when the network is mixed (`mixed`); runs are at most 72 triangles each (belt budget), so drawn in full at any distance; the item is the straight water run; visual/GPU gate pending
- [~] Outlet · `factory/pipe_model.rs` · petrol valve barrel with ivory cap and lamp, blue elbow and copper spout turned to the pouring side (988 triangles); live water jet retained; placed/item mesh shared; visual/GPU gate pending
- [~] Water Wheel · `process/hydro/view.rs` · 3×1×3 ivory trestles (456 triangles) and a spoked `wheel` attachment with poppy-lipped paddles, turned by the simulated angle (1,416 triangles); live water pockets, splashes and lamp retained; placed/item mesh shared; visual/GPU gate pending
- [~] Hoist Winch · `factory/process/hoist.rs` · a winding engine: rope drum between ivory standards, motor and gear, gallows with a sheave and hook (1,464 triangles, drum 1,256); the drum and the hand of its depth dial turn only with whoever rides the shaft; user review and visual/GPU gate pending
- [~] Quarry Mk1–Mk3 · `factory/quarry/model.rs`, `quarry-components.mjs` · Mk1 timber cable rig with a winding engine and a dropped chisel, Mk2 riveted steel gantry with a hydraulic power pack and an auger, Mk3 ivory portal with a glass cab and a twin-wheel trench cutter (stations with drum 1,500–2,340 triangles/Mk; a guide mast turns the line over the rim; gantry modules at most 72 each, stretched to fill their run); trolley, tool and drum follow the digging itself; the item is the station; user review and visual/GPU gate pending
- [~] Forester Mk1–Mk3 · `factory/process/forester/crane.rs`, `forester-components.mjs` · Mk1 timber log sled with a derrick worked by ropes, a motor under a shingle roof and a frame saw, Mk2 steel crawler with a glass cab, hydraulic knuckle boom and chain saw, Mk3 ivory four-legged walker with a slim telescoping arm and a disc saw (carriers 836–1,388 triangles, whole machine 3,300–4,300/Mk); boom, stick, rams, claws and saw follow the job itself; the item is the carrier with its crane drawn small; user review and visual/GPU gate pending
- [~] Silo · `families/silo.mjs` · staved ivory drum with copper hoops on a port house, cone roof with a railing, bucket elevator and caged ladder (2,304 triangles); a pointer on its level board shows how full it is; user review and visual/GPU gate pending
- [~] Solar Panel · `factory/process/solar_view.rs` · four framed modules of blue cells on a torque tube over a pedestal; the table leans after the sun, every panel the same way whatever its heading; user review and visual/GPU gate pending
- [~] Accumulator · `factory/process/solar_view.rs` · four caged glass cells under copper bus bars (2,296 triangles); the `charge` column (176) stands as high as the charge, a `pulse` ring (384) runs up it while charging and down while giving; the item shows it mostly full; user review and visual/GPU gate pending
- [~] Power Breaker · `factory/pole_breaker.rs` · switch cabinet with two copper blade `arm`s (96 each) on ribbed insulators, closed flat or thrown open to a V, and a green or red `lens` (148) on top (cabinet 976); wires hang from its own studs; user review and visual/GPU gate pending
- [~] Long-Distance Pole · `factory/pole_tower.rs` · petrol and ivory lattice pylon with cross-arms, insulator strings, ladder and red lights (2,364 triangles, one cached mesh at any distance); wires keep their old attachment points; user review and visual/GPU gate pending
- [~] Sensor · `factory/sensor/view.rs` · field instrument in a petrol case (1,284 triangles) whose lid is the sign of its mode; a caged `lens` (144) is green for yes and red for no, a `needle` (32) shows the reading on both sides of the dial, a `lever` (120) stands on a switch and an `antenna` (196) carries the colour of its radio channel; user review and visual/GPU gate pending
- [~] Logic Bench · `factory/process/bench/view.rs` · timber workbench with patch cables, valves, drawers and a work lamp (2,268 triangles); every post shows its letter and a `lamp` (88), a program `drum` (492) turns once a run, and the strip of 16 lights along the front fills green or stops red; user review and visual/GPU gate pending
- [~] Drone Port Mk1–Mk5 · `factory/process/hangar_view.rs` · a service house with the landing deck for its roof: plank stage, steel pad with a roller shutter, charging pads, instrument deck with a glazed cab, and a vertiport whose wind screens fold in; drones at home wait on the deck; user review and visual/GPU gate pending
- [~] Upgrader · `factory/process/upgrader/view.rs` · a revolver press over a round table (2,100 triangles): the `turret` (696) swings the `head` (284) in the colour of each step's kit over the piece, which leaves the press a Mk higher; four `jaw`s (56) grip it and two `arm`s (188) reach in; user review and visual/GPU gate pending
- [~] Recycler · `factory/process/recycler/view.rs` · a twin-shaft shredder under a flared hopper: two toothed `roll`s pull the items under, a `wheel` turns with them, a `glow` shows its state and coins slide out into a tray that fills; user review and visual/GPU gate pending
- [~] Glass Kiln · `factory/process/kiln/view.rs` · brick beehive with a crooked chimney (1,996 triangles), a `glow` (40) in its arch and a blow`pipe` (96) on a fork; the `gather` (168) on its end grows with every batch of glass, clay is fired without it; user review and visual/GPU gate pending
- [~] Weather Station
- [~] Seismic Thumper Mk1–Mk3
- [~] Site Grader
- [~] Street Lamp · `street/model.rs`

## 3 · Farming, towns and rail

- [~] Mill
- [~] Grain Silo
- [~] Farm Depot
- [~] Sprinkler
- [~] Grow Light
- [~] Greenhouse Heater
- [~] Pasture Gate
- [~] Dairy
- [~] Abattoir
- [~] Fish House
- [~] Fishing Platform
- [~] Town Depot
- [~] Loading Dock and Unloading Dock
- [~] Rail
- [~] Rail Signal

## 4 · Oil, gas, chemistry and heavy power

- [~] Pumpjack Mk1–Mk2 · `process/pump/view.rs`
- [~] Refinery
- [~] Cracker
- [~] Chemical Plant
- [~] Diesel Generator
- [~] Electrolyser
- [~] Electrolytic Cell
- [~] Centrifuge
- [~] Gas Well
- [~] Wellhead Separator
- [~] Gas Plant
- [~] Gas Turbine
- [~] Steam Reformer
- [~] Arc Furnace
- [~] Nuclear Reactor
- [~] Cooling Tower

## 5 · Computing, lasers and space

- [~] Research Center Mk1–Mk5 · an observatory on a laboratory: its dome turns while it researches, another instrument on the roof every Mk
- [~] Chip Fab
- [~] Datacenter
- [~] AI Lab
- [~] Optimizer
- [~] Fibre Node
- [~] Laser Emitter
- [~] Laser Receiver
- [~] Laser Mirror
- [~] Data Receiver
- [~] Swarm Hub
- [~] Launch Site
- [~] Rectenna
- [~] Ground Station
- [~] Pod Launcher
- [~] Landing Pad
- [~] Elevator Anchor

## 6 · Vehicles and flying machines

- [~] Locomotive · `factory/trains/model.rs` · power car of an electric high-speed train
- [~] Wagon · coach of the same train set
- [~] Drone (construction drone, in flight and as item) · `drone_view.rs`
- [~] Cargo Drone
- [~] Personal Drone · `companion_view.rs`
- [~] Pallet Jack · `lifters/model.rs`
- [~] Electric Forklift
- [~] Rocket in flight and Drop Pod · `orbit_fx.rs` · Super Heavy with Starship, off a tower with catch arms

## 7 · Parts and materials (items)

- [~] Iron Ingot
- [~] Copper Ingot
- [~] Steel Ingot
- [~] Aluminium Ingot
- [~] Iron Plate
- [~] Steel Plate
- [~] Aluminium Plate
- [~] Iron Rod
- [~] Steel Beam
- [~] Screws
- [~] Copper Wire
- [~] Gear
- [~] Stick
- [~] Scrap Metal
- [~] Silicon
- [~] Wafer
- [~] Plastic
- [~] Sulfur
- [~] Quicklime
- [~] Charcoal
- [~] Wood Ash
- [~] Ore heaps, one mesh: Crushed Iron, Crushed Copper, Crushed Bauxite, Washed Iron, Washed Copper, Washed Bauxite
- [~] Science packs, one mesh: White Science Pack, Green Science Pack, Blue Science Pack, Purple Science Pack, Gold Science Pack
- [~] Upgrade kits, one mesh: Green Kit, Blue Kit, Purple Kit, Gold Kit
- [~] Motor
- [~] Circuit
- [~] Processor
- [~] Servo
- [~] Actuator
- [~] Battery
- [~] Fuel Cell
- [~] Drone Cell
- [~] Guidance Module
- [~] AI Accelerator
- [~] Barrels, one mesh: Empty Barrel, Crude Oil Barrel, Naphtha Barrel, Diesel Barrel, Heavy Oil Barrel, Acid Barrel, Lubricant Barrel, Hydrogen Barrel, Oxygen Barrel, Pure Water Barrel, Rocket Fuel Barrel, Raw Gas Barrel, Methane Barrel, Ethane Barrel, LPG Barrel, Ethylene Barrel, Lye Barrel
- [~] Pigments, one mesh: Red Pigment, Green Pigment, Black Pigment, White Pigment, Yellow Pigment, Blue Pigment, Orange Pigment, Purple Pigment, Cyan Pigment, Lime Pigment, Pink Pigment, Sky Pigment, Grey Pigment, Brown Pigment, Maroon Pigment, Navy Pigment
- [~] Light Frame
- [~] Rocket Engine
- [~] Fuel Tank
- [~] Avionics
- [~] Survey Satellite
- [~] Comms Satellite
- [~] Power Satellite
- [~] Science Satellite

## 8 · Food and farm goods (items)

- [~] Wheat
- [~] Soybeans
- [~] Potatoes
- [~] Straw
- [~] Flour
- [~] Bran
- [~] Vegetable Oil
- [~] Vegetable Protein
- [~] Milk
- [~] Eggs
- [~] Wool
- [~] Manure
- [~] Bone Meal
- [~] Cheese
- [~] Butter
- [~] Whey
- [~] Beef
- [~] Mutton
- [~] Pork
- [~] Chicken
- [~] Animal Fat
- [~] White Fish
- [~] Oily Fish
- [~] Fish Fillet
- [~] Fish Oil
- [~] Fishmeal
- [~] Cherries
- [~] Coconut
- [~] Packed Meal
- [~] Hearty Meal
- [~] Animal crates, one mesh with an animal per kind: Cattle Crate, Sheep Crate, Pig Crate, Chicken Crate
- [~] Breeding pairs, sharing the crate: Cattle Breeding Pair, Sheep Breeding Pair, Pig Breeding Pair, Chicken Breeding Pair

## 9 · Tools and gear (items, worn and held)

- [~] Scanner and Scanner Mk2
- [~] Core Drill
- [~] Planner
- [~] Telescope
- [~] Bladerang
- [~] X-ray Goggles
- [~] Flamethrower
- [~] Paint Sprayer
- [~] Headlamp
- [~] Line Hook
- [~] Fishing Rod
- [~] Coal Jetpack
- [~] Hover Pack
- [~] Hauler Pack Mk1–Mk5
- [~] Spring Boots
- [~] Servo Boots
- [~] Exo Frame
- [~] Work Gloves Mk1–Mk5
- [~] Tool Belt Mk1–Mk5

## 10 · Characters and creatures (own renderers; evaluate Sculta first)

Sculta makes rigid meshes; these bend at joints, puff with their genes and blend poses in their shaders, so they stay in
`web/src/render/sculpt.ts`, whose `addLoft` runs a body through measured sections.

- [x] Surveyor avatar and first-person hands · `web/src/render/avatar-*.ts`, skinned 22-bone rig · evaluated: already realistic, kept
- [~] Townsfolk · `web/src/render/townsfolk-mesh.ts` · realistic proportions, faces and hands (4,900 triangles near, 1,600 beyond 12 blocks); user review pending
- [~] Cattle, Sheep, Pig, Chicken (live animals) · `web/src/render/animal-meshes.ts` · lofted anatomy, cloven hooves, bending necks (3,500–4,300 triangles); user review pending
- [ ] Wild animals (WILD, not built yet)

## Not Sculta assets (stay in the terrain, shaped and texture pipelines)

- Cube blocks: stone, soils, sands, ores, bricks, planks, floors, tiles, roofs, glass, stained glass, concretes, lamps, Metal Panel, Hoist Shaft, Clay, Kaolin and the rest of the voxel palette (textures, `tools/art`).
- Shaped blocks meshed with the terrain: Ladder, all doors, Wood Fence, Railing, Catwalk, Window, Rope, Timber Frame, Cactus.
- Trees and plants: logs, branches, leaves, saplings (Sapling, Birch Sapling, Pine Sapling, Palm Sapling, Cherry Sapling, Baobab Sapling, Acacia Sapling, Redwood Sapling, Eucalyptus Sapling, Bamboo Shoot), ground cover, crops in fields (`render/crops.ts`).
- Effects: smoke, fire, sparks, water, sky.
