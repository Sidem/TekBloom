# Sculta redesign plan

Goal: every 3D asset in TekBloom is authored as a Sculta recipe in `tools/sculta`, in the TekBloom style, and the
icon, the held item and the placed model all come from that one recipe. Progress lives in
[tools/sculta/ASSETS.md](../tools/sculta/ASSETS.md) (213 boxes); `npm run art:status` counts them and
`npm run art:status -- --probe` checks against the engine that no model is missing from the list (311 engine models
named, 2026-12-17). Tasks are `SCULTA-*` and `ART-*` in the plan store (`node scripts/plan.mjs`, track "art").

## Where we start (measured 2026-12-17)

The pilot pipeline (`tools/sculta/README.md`) builds 30 meshes: Smelter, Assembler and Research Center bodies in
five tiers plus three animated parts. It is a good proof, and it does not scale yet:

| Finding | Evidence | Consequence |
|---|---|---|
| Icons and held items still use the old boxes | Held Smelter and hotbar icon show the old model next to placed Sculta Smelters (browser, dev build) | The same machine looks two ways |
| Ghost previews skip meshes | `drawGhost` (`render/boxes.ts`) has no mesh pass, but `process::model::draw` emits mesh records | Planned pilots draw only their leftover box parts (by code; confirm in SCULTA-DRAW) |
| Mesh data is JSON text in the JS bundle | 2.14 MB for 27,680 vertices (77.5 bytes each), +210 KB gzipped, parsed at startup | At ~450 meshes it would be tens of MB (fixed by SCULTA-BIN: 559 KB binary pack, bundle 3.37 to 1.23 MB) |
| Mesh ids stop at 511 | `push_mesh` asserts `id < 512`; the packer kept 22 bits of the mode word | Tiers, animated parts and items need roughly 450 ids (fixed by SCULTA-BIN: 1..1023) |
| Colours are baked into vertices | 20 distinct RGB values across the 30 meshes; the shader forces glow to 0 on meshes | Tier colours ignore the player's palette setting; status lamps and furnace glow can't be authored (fixed by SCULTA-MAT: material names, runtime palette, tier and status materials, glow) |
| Triangles grow a lot | Old Smelter about 10 boxes (~120 triangles), Sculta Smelter 552 (Mk1) to 2,064 (Mk5) | Fine for rare machines, not for belts |
| Belts set the budget | Bench save `artifacts/bench/factory.ocworld`: about 4,600 belt cells, 31,876 static and 24,457 dynamic box instances near the player | Belts and items on belts need strict budgets and a far LOD |
| Animation is hand-written per machine | `factory/process/hybrid.rs` matches block ids and moves each part in code; the generated table assumed five tiers (fixed by SCULTA-REG) | Every new machine would need Rust code, against "content is data" (fixed by SCULTA-ANIM: motions and smoke anchors are recipe data) |
| Static meshes batch per chunk and per mesh id | `render/hybrid-meshes.ts` makes a VAO per chunk per id; `drawDynamic` allocates maps and arrays each frame | Draw calls and garbage grow with variety |

## Foundation (do before mass production)

Each step is one task, one session or two, finished green with `npm run check` and `npm run art:check`.

1. **SCULTA-REG, asset registry.** Recipes declare their target as data: block and tier, item, or animated part of a
   machine, with any number of tiers. The build generates one table that maps (block, tier) and item to mesh ids;
   `hybrid.rs` becomes one generic lookup. Done when adding a machine needs a recipe and one registry line, no Rust.
2. **SCULTA-BIN, binary mesh pack.** Positions as int16 in the mesh's bounds, octahedral normals, a material byte,
   uint16 indices; one file loaded beside the texture pack, not imported into the bundle. Raise mesh ids to 1023.
   Done when the 30 pilot meshes load from the binary with identical pixels and the bundle loses the 2.1 MB.
3. **SCULTA-MAT, material slots.** Recipes name materials from one palette file (`web/src/art/mesh-palette.json`, the
   brand guide colours per D-080: petrol and ivory bodies, poppy only on moving parts, heat orange, power cyan); the
   vertex keeps a material index; the shader reads colour, roughness grain and glow from a small runtime table. Tier
   colour slots follow `item_tier_colour` and the player's palette; glow slots light status lamps and hot parts.
   Done when changing the palette changes the pilots without rebuilding geometry, and a lamp glows.
4. **SCULTA-ANIM, parts and anchors as data.** Named parts in a recipe get a pivot and a channel (spin, slide,
   hinge, bob) driven by live status, progress or the clock, with tier speeds. Named anchors export ports, the
   product display, smoke and flame sources, lamps, the hand grip and item slots. Done when the pilots' governor, scan
   head run from data and `hybrid.rs` has no per-machine code. Shipped: spin, slide (a bob is a vertical
   slide) and hinge on the working clock, and smoke anchors. A progress driver and the other anchor kinds arrive with
   their first user (SCULTA-ICONS uses the bounds-based grasp for machines), each one variant in `sculta/mod.rs` and its use in `hybrid.rs`.
5. **SCULTA-DRAW, renderer scaling.** One instance buffer per mesh id across chunks, no per-frame allocation, meshes
   in the ghost and red ghost passes and in shadows, and a distance LOD (simplified from the full mesh, `render/mesh-lod.ts`).
   Set budgets per class (belt pieces, items on belts, common machines, rare machines) from measurements with
   `scripts/bench-flight.mjs` and `frame-bench.mjs` on the bench save. Done when a factory of pilots and Sculta belts
   stays inside the frame budget and "a standing scene remeshes nothing" still holds.
   Implementation and remaining verification (2026-12-18): [SCULTA_DRAW_VERIFICATION.md](SCULTA_DRAW_VERIFICATION.md).
   The straight belt pilot (four tiers) is authored and wired into placement/preview, with 48 triangles per rail
   assembly. On the play-test world they are slightly cheaper than the old rail boxes (GPU 6.96 ms against
   7.12, half the draws). The gallery look review is still open, so the ceilings stay provisional.
   Corner rails now use a data-driven alternative body (28 triangles per tier, one mesh for both hands);
   the original tread scroll and separated hit geometry are unchanged. The belt corner gallery exercises
   every combination of tier, heading, bend and idle/stocked state. The same rail language now extends to
   reversible ramps, modular lift/drop columns with item-driven authored trays, and open straight/bent
   underpass hoods. A combined belt-shape gallery is generated with `npm run art:gallery -- --belt-shapes`.
    The splitter, merger, filter and ejector now share the routing-family design: petrol and ivory
    gatehouses with directional roof legends, a distinct cross-shaped optical filter with three
    sorting displays and actual filter signs/last-served indicators, and an
    open ejector chute aligned with the real item discharge. The gallery (`--routers`) exercises
    all directions, idle and live stock-to-stock routing. Power Belt Mk1–Mk4, Burner Miner,
    Miner Mk1–Mk5 and Storage Box Mk1–Mk5 have authored Sculta families and a `--starter` gallery +
    verification pass; Power Pole Mk1–Mk4, Power Cable, Coal Generator Mk1–Mk2, Research Lab Mk1–Mk4
    and Constructor Mk1–Mk5 now have authored families and a `--starter-power` gallery + verification
    pass; Torch, Sign, Camp Stove and Bed complete section 1 with a `--camp` gallery + verification
    pass. Section 2 begins with Blast Furnace Mk1–Mk5, Crusher Mk1–Mk3, Ore Washer Mk1–Mk3, Boiler
    and Steam Turbine (`--industry` gallery + verification pass), then Pump Mk1–Mk3, Pipe, Outlet and
    Water Wheel (`--water` gallery + verification pass) and Quarry Mk1–Mk3, Hoist Winch,
    Forester Mk1–Mk3 and Silo (`--earthworks`), Solar Panel, Accumulator, Power Breaker and
    Long-Distance Pole (`--power`), Sensor, Logic Bench and Drone Port Mk1–Mk5 (`--control`), and
    Upgrader, Recycler and Glass Kiln (`--workshop`). Everything else followed on 2026-12-24 in the realistic style of
    D-083: the rest of the machines, vehicles, goods, food, tools and gear (`--yard=farm|town|plant|tech`).
6. **SCULTA-ICONS, one model everywhere.** Icons, held items, dropped items and items on belts come from the mesh:
   either the icon painter draws meshes, or the build bakes an icon atlas from Sculta's iso view export. Grip comes
   from the hand anchor or the mesh bounds (`avatars/grasp.rs`). Done when the held Smelter matches the placed one.
   Implementation (2026-12-18): placed-model capture retains every authored mesh ID, tier tint and parked pitch;
   a depth-tested icon miniature reads the same binary pack and runtime palette. Held items use bounds-based
   grasp; loose and close-up belt items emit the same IDs. Far belt items retain their simple LOD.
   Live inventory review covers the 19 authored tiers; `art:verify` tests the real item and instance records.
   Items that are no block are recipes in `tools/sculta/items` (`item_meshes.rs`, `item_models/sculpted.rs`).
7. **SCULTA-REVIEW, review tooling.** `gallery.mjs` takes any family list and lays out every tier idle and working
   in four rotations; the build writes a contact sheet per family; `art:build` skips recipes whose source hash is
   unchanged; a test keeps every mesh inside its footprint and hit box. Landed as
   `npm run art:gallery -- --families belt,smelter` (a research center, or `--research`, uses a research world).
   The build skips a recipe whose source, motion, anchors and palette stamp are unchanged and writes
   `artifacts/sculta/<family>-sheet.png`. The containment test allows 0.02 past the footprint edge and one block
   above it, because the old smelter chimney already rose that far. Straight belt rails are placed from the cell
   floor, and their corners have to sit in the original rail hit hull. Then **SCULTA-PILOTS** moves the three pilots
   onto all of the above.

## Redesign order

Each phase is a task (`ART-P1` to `ART-P10`); work inside a phase goes family by family, one family per session.

1. **Belts and the starter line** first: the most seen and most numerous assets, the brand's "Tek", and the
   real test of the budgets and LOD. Then miners, storage, poles and the first machines a new player builds.
2. **Early industry, water and power.** 3. **Farming, towns and rail.** 4. **Oil, gas, chemistry and heavy power.**
5. **Computing, lasers and space.** 6. **Vehicles and flying machines** (trains, drones, lifters, rockets).
7. to 9. **Items**: parts and materials, food, tools and gear. Colour families (barrels, pigments, packs, kits, ore
   heaps) share one mesh through material slots. Items ride belts by the thousand, so they get the tightest budget.
10. **Characters and creatures** last and only after an evaluation: the surveyor, townsfolk and animals use skinned
   or posed organic meshes in their own renderers, and Sculta is a B-rep modeller. Evaluated 2026-12-24: they stay in
   `web/src/render/sculpt.ts`, whose lofts now give townsfolk and animals real proportions.

Not Sculta work: cube blocks, shaped terrain blocks (doors, ladders, fences, railings), trees, plants, crops and
effects stay in their pipelines (`docs/ART_STYLE.md`).

## Per-asset workflow

1. Read the old model (`plan.mjs map <name>`) for footprint, ports, moving parts and what the icon must show.
2. Write or extend the recipe from shared components (`tools/sculta/components.mjs`); tiers add modules.
3. `npm run art:build`, look at the contact sheet, then `npm run art:gallery` and check in the browser pane.
4. `npm run art:check`, `npm run check`, `npm run art:status -- --probe`; tick the box in `ASSETS.md`.

## Open questions (plan store)

- Where the art track ranks against the farming release.
