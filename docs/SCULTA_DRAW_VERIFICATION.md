# SCULTA-DRAW implementation and verification (2026-12-18)

Status: **in progress**. Renderer and offline budget enforcement are implemented. The straight-belt pilot is in game, and the factory save now has a GPU measurement on an RTX 3060. Close, far, preview, and shadow review is still open, so SCULTA-DRAW stays unchecked. No gameplay or save schema changes; existing mesh IDs remain stable.

## Runtime

- `render/hybrid-meshes.ts`: batches visible static authored instances across chunks by mesh ID, with one retained instance buffer per geometry per view (scene plus the three cached shadow cascades). Rebase to a visible chunk origin to preserve precision. A stable visible chunk/LOD set does not reupload; additions, removals, changed chunks and LOD transitions rebuild that view only.
- Dynamic, ghost and red-ghost passes share reusable growable packed buffers and a four-slot GPU ring. Ghosts always use full detail. Ordinary static box regions no longer carry redundant authored instances.
- Full meshes within 64 blocks; static chunks touching that sphere remain detailed, and farther meshes over 72 triangles use their far shape (`render/mesh-lod.ts`): the full mesh with its vertices merged on a 10-cell grid, made the first time it is needed. It keeps the outline and the materials. Dynamic meshes use the same distance at their centre. Static mesh shadows use opaque depth; moving parts follow the existing dynamic-box shadow policy (no separate dynamic shadows).
- The depth shader no longer discards authored surfaces because of their grain texture's alpha. It also restores depth-only `v_haze` for ordinary solid boxes (beacons remain excluded); that can change the shadow workload and needs the GPU comparison. Cached shadows invalidate when the mesh pack loads.

## Provisional triangle ceilings

`tools/sculta/budgets.mjs` enforces triangles per tier, including every copy of each moving part. The existing per-mesh cap still applies.

| Class | Triangles per asset/tier | Reason |
|---|---:|---|
| Belt | 72 | Six box-equivalents; ~4,600 cells would submit ~331k triangles at full detail. |
| Item | 48 | Four box-equivalents; items may ride belts by the thousand. |
| Common machine | 2,400 | Accommodates current pilot Smelter Mk5 (2,232) and Assembler Mk5 (1,520). |
| Rare machine | 6,000 | Larger, infrequent machines; Research Center Mk5 including four shutters is 2,540. |

These are authoring ceilings based on the existing factory workload and pilot complexity, **not measured GPU budgets**. Reassess after the first actual Sculta belt family and item family run on the factory save.

## Evidence from this session

- `npm run check`: all checks passed (2,059 Rust tests); the final web test suite passed all 268 tests. No Rust simulation changes.
- `npm run art:build`, `npm run art:check`, `npm run art:gallery`, `npm run art:gallery:creative`, `npm run art:verify`: existing pinned Sculta 0.4.7 works; 30 mesh IDs across all five tiers, normal/creative galleries, and real working parts verified. The Assembler body and scan part also appear in both actual valid and blocked packed ghost streams.
- `npm run art:status -- --probe`: 310 engine model assets, none missing from the checklist. No asset's completion box was ticked.
- WebGL command-recorder regression (not a GPU benchmark): 4,600 synthetic pilot instances in 46 chunks reduce to two draws (near full mesh, distant shared proxy). Over 60 identical static draws: zero instance reuploads. Tests also cover scene/shadow cache independence, exact packed bits, memory growth, removals and ghost detail.
- `node scripts/bench-flight.mjs artifacts/bench/factory.ocworld 60 0 8 0 still`: 36,312 static and ~25,922 dynamic instances; update 2.24 ms average, total 2.34 ms average / 6.77 ms p99; 0/3,600 frames over 16.6 ms. Zero static box events but 245 terrain mesh events on the existing save; do not claim zero total terrain remeshes.
- `npx vite build` passed using the existing WASM. Full `npm run build` was blocked fetching wasm-bindgen-cli 0.2.130 due to network restrictions; the engine itself compiled. `art:setup` offline reinstall also lacked the npm cache, but the installed pinned release successfully passed art build/check.
- `frame-bench.mjs` could not connect to headless Chrome/Edge in the sandbox; the in-app browser could not connect to local Vite either. No GPU timing or rendered gallery inspection is claimed.

## Straight conveyor pilot (follow-up, 2026-12-18)

- `tools/sculta/families/belt.mjs`: four parameterized folded-rail meshes, 48 triangles each (IDs 31–34). Petrol/ivory shells, tier-coloured upper faces, original 1×0.26×1 envelope and open 0.84-wide tread. The existing animated textured tread, conditional end stops, and near-camera Mk studs remain procedural, so the complete instance workload also includes those boxes (60 triangles in a joined cell before studs; up to 84 at exposed ends). The authored-only ceiling is not a GPU guarantee.
- The engine's registry moved from `factory/process/sculta` to `factory/sculta`; straight placed belts and previews use authored rails, but aim/hit boxes keep the original separated geometry. Curves, ramps, lifts, underpasses, and Power Belts retain their previous models. Held belt and icon matching were subsequently implemented in SCULTA-ICONS.
- Low-complexity meshes (up to 72 triangles) use their authored geometry at distance: a bounds cube across two rails would incorrectly cover the moving tread. The WebGL command recorder now batches 4,600 actual belt mesh instances across 46 chunks in one draw per tier with zero static reuploads across 60 unchanged frames.
- `npm run art:build` and `npm run art:check` passed using pinned Sculta 0.4.7. `npm run check` passed: 2,061 Rust and 269 web tests. `npm run art:status -- --probe` found 310 engine model assets and none missing. `npm run art:verify` passed on fresh WASM: 19 static/15 animated IDs and all 16 tier/rotation belt placements in both galleries; Assembler valid/blocked preview records and a planted conveyor ghost emit their authored meshes.
- Generated `artifacts/sculta/TekBloom-Belt-Gallery.ocworld` with `node tools/sculta/gallery.mjs --belts`, in addition to the updated normal and creative Mk galleries. Successfully imported and viewed the belt-focused gallery on localhost: four Mk rows, active ingot transport and empty lanes in four orientations. The screenshot confirms the tread is not covered by rails. A close-up/all-angle, preview, and distant GPU review is still required.
- Fresh WASM stationary factory benchmark (`bench-flight.mjs`, 3,600 frames): 31,518 static instances versus 36,312 in the earlier run, 2.47 ms mean total / 7.38 ms p99, 0/3,600 frames over 16.6 ms, zero static events. Terrain mesh events remain 245 (same as the earlier run). This measures engine CPU only, not GPU time. The sandbox's full build still failed to fetch wasm-bindgen, but the running dev watcher produced the fresh WASM and `npx vite build` succeeded.
- The actual loaded factory contains 6,813 belt cells globally; its resident static chunks emitted 4,794 authored straight-belt rail meshes (3,554 Mk1, 398 Mk2, 619 Mk3, 223 Mk4) plus 28 pilot machine bodies. The GPU benchmark was attempted again on the fresh distribution, but the sandbox still could not connect to headless Chrome's local debugging port. Run the command below outside the sandbox.

## Curved conveyor follow-up (2026-12-18)

- `belt.mjs` now authors the continuous mitered outer rail for each Mk as an alternate body (IDs 35–38,
  28 triangles each, versus 36 triangles in the three old rail boxes). One rail serves both bend hands by
  a quarter turn. The three scrolling tread pieces, their existing texture phase and the original hit hull
  stay unchanged. Underpass corners still use the old rails until their family review.
- The registry and budget check distinguish alternate static bodies from animated parts and charge the
  largest exclusive body, not the sum; the belt ceiling remains 48/72 authored triangles per tier.
- `npm run art:check` passed with the installed pinned 0.4.7. `art:verify` on rebuilt WASM confirmed 64
  placed corner meshes (every tier, heading, bend and flow state) and a bent planned placement. The
  `TekBloom-Belt-Corners.ocworld` save also asserts successful iron delivery on all 32 stocked lanes.
- Sculta contact sheet and the loaded localhost game gallery overview were visually inspected; near Mk1
  joins and the distant Mk2–Mk4 rows show the appropriate rail tints, and the tread remains open.
  Close play-distance views of all tiers, GPU timing and static shadows remain open; no completion tick yet.

## GPU gate (2026-12-18, outside the Codex sandbox)

`dist` was the 15:27 build. Chrome headless, ANGLE NVIDIA GeForce RTX 3060, Direct3D11. `VSYNC=1 GPU=1 ONLY_PLAYING=1`.

Factory save `artifacts/bench/factory.ocworld` (6,813 belt cells, 435 meshes, 105 draws): 480 frames at p50 16.7 / p99 16.8 / max 16.8 ms, none over 25 ms. Mean GPU time 5.56 ms per frame (boxes 0.93, terrain 1.73, shadows 0.11, post 0.61). That is inside the about-6 ms draw budget on this card.

Research gallery `artifacts/sculta/TekBloom-Mk-Research.ocworld` (48 belts, 608,472 quads, 134 draws): p50 16.7 / p99 25.1 / max 33.4 ms, 5 frames over 25 ms, none over 50. Mean GPU time 9.60 ms. Trees are 4.07 of that and boxes 0.26, so the overage is the gallery's trees, not the pilot meshes.

Stationary flight, same factory save, 3,600 frames: 31,518 static instances, update 2.31 ms average / 7.01 p99, total 2.41 average / 7.25 p99 / 13.71 max. 0 frames over 16.6 ms, 26 over 8 ms. `staticEv` 0. Terrain mesh events 245, the same count as the earlier sandbox run. JSON: `artifacts/sculta/draw-factory.json`, `artifacts/sculta/draw-gallery.json`.

## Play-test save (2026-12-18)

`playtester_save/` is local only (gitignored). `Newray.ocworld` is the belt measurement: 10,015 belt cells against 6,813 in `artifacts/bench/factory.ocworld`. Same machine and build as the factory run above, after a fresh `npx vite build` of the current wasm.

Standing flight, 3,600 frames, spawn `(4, 73, 41)`: 46,793 static instances, update 3.86 ms average / 5.76 p99, total 3.87 average / 5.78 p99 / 9.56 max. 0 frames over 16.6 ms, 3 over 8 ms. `meshes` 0 and `staticEv` 0, so this world at rest remeshes nothing. The 245 terrain events belong to the factory bench save, not this one.

Chrome, vsync, RTX 3060: 480 frames at p50 16.7 / p99 25.2 / max 33.4 ms, 7 frames over 25 ms, none over 50. Mean GPU time 6.96 ms per frame (boxes 2.07, terrain 1.35, shadows 0.66, post 0.49). That is over the about-6 ms draw budget. JSON: `artifacts/sculta/draw-playtester.json`.

The same save with straight rails forced back to the old two boxes (everything else identical, including the other Sculta machines): GPU frame 7.12 ms, boxes 2.18, 206 draws against 102, 53,898 static instances against 46,793. CPU average 3.83 ms against 3.87, with a worse tail (p99 7.95 ms, 34 frames over 8 ms, one frame at 26.1 ms). The folded rails are not what pushes this world over the budget.

## Distance look and load time (2026-12-24)

`Newray.ocworld` again, now 11,889 belt cells and 2,152 chunks. Chrome headless, vsync, RTX 3060, v0.23.3 against the working tree (water batch, smelter and storage rework, far shapes). Rows of 8 s, two per run; the 110-block view has two runs of v0.23.3 and full detail, one of far shapes.

Until now every mesh over 72 triangles became a box in one colour past 64 blocks, so machines and power poles turned into cream or orange blocks. The far shapes replace that: 138 meshes, 86,704 triangles merged to 36,051, at most 2.4 ms for one mesh, once. In daylight photos at 75, 110 and 160 blocks they look nearly the same as full detail.

| View | Build | p50 / p99 ms | GPU frame ms | boxes ms |
|---|---|---|---|---|
| Factory from 110 blocks | v0.23.3 (boxes) | 16.7 / 16.8-16.9 | 7.76-8.62 | 0.39-0.46 |
| | far shapes | 16.7 / 16.8-33.3 | 7.13-8.03 | 0.42-0.51 |
| | full detail everywhere | 16.7 / 16.8-33.3 | 7.92-8.22 | 0.49-0.55 |
| The save's own position | v0.23.3 | 16.7 / 16.8-16.9 | 7.64-7.73 | 0.49-0.72 |
| | far shapes | 16.7 / 16.8 | 7.79-8.37 | 0.56-0.66 |

The differences are about the size of the run-to-run noise. The frame stays over the about-6 ms draw budget in all of them; terrain (about 2.4), trees, water, shafts and post are the largest parts, not the meshes.

Page open to playable: 3.7-3.9 s in both builds. All terrain in: 17.4-18.9 s against 17.6-20.7 s; last mesh drawn: 20.8-22.4 s against 21.7-23.5 s (4 loads each, taken before the far shapes; 4 more with them: playable 3.6-3.8 s, terrain 16.3-19.2 s, last mesh 18.7-22.3 s). The engine alone generates it in about 4.7 s, so the rest is the streaming budget per frame (`WORK_BUDGET_MS` in `main.ts`).

## Quarries (2026-12-24)

The earthworks gallery: 17 quarries, 5 digging and 12 paused, all in view. v0.23.4 against the Sculta quarries, two runs each in turn, RTX 3060, uncapped, 15 s settled.

| | v0.23.4 | Sculta quarries |
|---|---|---|
| Chrome frame p50 | 1.4 / 1.1 ms | 1.4 / 1.6 ms |
| Draw calls | 103-106 | 191 |
| GPU boxes and meshes (not settled) | 0.14 ms | 0.24-0.25 ms |
| Engine share, median (headless, still) | 0.07-0.08 ms | 0.14-0.16 ms |
| Moving instances | 782 | 1,331 |

No headless frame went over 16.6 ms in either. The rig is drawn anew every frame, so its cost grows with the number of quarries, not with how many work.

## Hoist Winch, Forester and Silo (2026-12-24)

The earthworks gallery seen from above its east half: 6 foresters at work, 5 winches, 4 silos and the 17 quarries. The build with Sculta quarries against the one with these three added, two runs each in turn, RTX 3060, uncapped.

| | Quarries only | With these three |
|---|---|---|
| Chrome frame p50 | 1.7 / 1.7 ms | 2.0 / 2.2 ms |
| Draw calls | 146 | 243-245 |
| GPU boxes and meshes | 0.16 ms | 0.18-0.20 ms |
| GPU frame | 4.7 ms | 4.8 / 5.2 ms |
| Engine share, median (headless, still) | 0.19 / 0.22 ms | 0.19 / 0.24 ms |
| Moving instances | 1,639 | 1,651 |

No headless frame went over 16.6 ms in either. A crane is 13-15 separate meshes and each mesh is a draw call per pass, so the calls grow with the number of different Mks in view, not with the number of foresters.

### Solar panels, accumulators, breakers and long poles (2026-12-24)

The power gallery with 200 more panels beside it (248 panels, 6 accumulators, 5 breakers, 2 long poles), v0.23.5 against the build with these four, two runs each in turn, RTX 3060, uncapped.

| | v0.23.5 | With these four |
|---|---|---|
| Chrome frame p50 | 1.9 / 1.9 ms | 2.5 / 2.7 ms |
| Chrome frame p95 | 13.9 / 12.8 ms | 11.0 / 11.8 ms |
| Draw calls | 105 | 121 |
| GPU boxes and meshes | 0.13 ms | 0.20-0.22 ms |
| GPU frame | 4.2 ms | 4.3 / 4.6 ms |
| Engine share, average (headless, still) | 0.22 / 0.24 ms | 0.27 / 0.23 ms |
| Cached records | 3,581 | 603 |

No headless frame went over 16.6 ms in either. Both builds remesh the same 11 chunks in 10 s of standing still.

### Sensors, logic benches and drone ports (2026-12-24)

The control gallery with 300 more sensors and 20 more ports of 8 drones each, 07538d1 against the build with these three, two runs each in turn, RTX 3060, uncapped. The new build also held unrelated, uncommitted sound work.

| | 07538d1 | With these three |
|---|---|---|
| Chrome frame p50 | 1.5 / 1.5 ms | 1.6 / 1.7 ms |
| Chrome frame p95 | 12.4 / 11.3 ms | 10.4 / 10.5 ms |
| Draw calls | 625-627 | 663-665 |
| GPU boxes and meshes | 0.10-0.11 ms | 0.32 ms |
| GPU frame | 4.1 / 4.2 ms | 4.3 / 4.3 ms |
| Engine share, average (headless, still) | 0.25 / 0.25 ms | 0.28 / 0.30 ms |
| Moving instances | 3,419 | 1,811 |
| Cached records | 670 | 1,154 |

No headless frame went over 16.6 ms in either, and both remesh the same 161 chunks in 10 s of standing still.

### Upgraders, recyclers and glass kilns (2026-12-24)

The workshop gallery with 20 more upgraders, 20 recyclers and 40 belt-fed kilns, all at work, ce2a1e5 against the build with these three, two runs each in turn, RTX 3060, uncapped. Both builds held unrelated, uncommitted sound work.

| | ce2a1e5 | With these three |
|---|---|---|
| Chrome frame p50 | 2.0 / 1.8 ms | 2.4 / 2.5 ms |
| Chrome frame p95 | 9.4 / 9.7 ms | 10.1 / 9.7 ms |
| Draw calls | 109-111 | 134-136 |
| GPU boxes and meshes | 0.24 ms | 0.37 ms |
| GPU frame | 4.0 ms | 4.2 ms |
| Engine share, average (headless, still) | 0.84 / 0.85 ms | 0.93 / 0.91 ms |
| Moving instances | 2,056 | 2,146 |

No headless frame went over 16.6 ms in either, and both remesh the same 25 chunks in 10 s of standing still.

### Everything else, realistic (2026-12-24)

All remaining machines, trains, rocket, vehicles, drones, goods, tools, worn gear, animals and townsfolk (D-083; list in `tools/sculta/ASSETS.md`).
Old = `3f9643e`, new = the working tree, same PC, alternated, two runs each, standing still:

| | old | new |
|---|---|---|
| Engine, `factory` save, average frame | 1.78 / 1.79 ms | 1.61 / 1.63 ms |
| Engine, `newray` save, average frame | 1.54 / 1.63 ms | 1.54 / 1.54 ms |
| Chrome, `factory`, p50 / p95 | 2.0 / 6.4, 2.0 / 5.7 ms | 2.1 / 6.2, 2.2 / 5.7 ms |
| Chrome, `factory`, GPU | 3.00 ms | 3.05 ms |
| Draw calls, same view | 191 | 296 |
| Mesh pack, raw / gzip | 4.61 / 1.32 MB | 10.71 / 3.34 MB |

`art:verify` now also loads the five yards (`verify-yards.mjs`) and requires every body, part and item model to be drawn.
A weak GPU has not been measured.
## Remaining gate

The factory bench save fits the draw budget. The play-test world is over it with either belt rail, and the old boxes are the slightly slower of the two. SCULTA-DRAW stays open for the gallery look (close, blue and red previews, static shadows). The 245 terrain remeshes are only on the factory bench save.

```powershell
npm run build
npm run art:gallery
npm run art:gallery:creative
npm run art:verify
$env:VSYNC='1'; $env:GPU='1'; $env:ONLY_PLAYING='1'
node scripts/frame-bench.mjs dist chrome gpu artifacts/bench/factory.ocworld artifacts/sculta/draw-factory.json
node scripts/frame-bench.mjs dist chrome gpu artifacts/sculta/TekBloom-Mk-Research.ocworld artifacts/sculta/draw-gallery.json
node scripts/bench-flight.mjs artifacts/bench/factory.ocworld 60 0 8 0 still
```

Keep SCULTA-DRAW unchecked until visual and performance criteria in `SCULTA_PLAN.md` pass. SCULTA-ICONS and SCULTA-REVIEW can proceed independently; the pilots are not yet finished assets.
