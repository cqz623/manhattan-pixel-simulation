# Phase 6B implementation report

The original rectangular Abstract City, its measurements, engine and prior experiment workflows are retained. Real City supplies a separate source geometry/metric environment adapter to the same simulation; there is no second robot engine. No commit, push or deployment was performed.

## Implemented

- Bounded official-source acquisition with recorded queries, dates, checksums, units and terms. Offline Shapely/PyProj preparation clips/repairs real polygons and constructs a conservative pedestrian grid.
- Morningside Heights boundary from actual named-street intersections; configurable preparation boundary. 96 source building features, 12 sidewalk polygons, 19 roadbeds, 164 historical tree records. Published positive roof height is available for all 96 buildings.
- One-meter metric environment, exact swept-edge clearance, physical robot footprint/occupancy rules, 91 explicitly inferred building-access candidates, closed unverified crossings, synthetic household demand, metric movement/speed/cost adapter.
- Separate Abstract/Real in-memory environments, undo histories, frozen missions, live memory/state, A/B scenario archives and fleet results. Source identity checks reject cross-mode/mismatched geometry records and imports. Existing measured Abstract source archives are retained.
- Urban orbit, Analytical and third-person Robot view adapters. Material-only Realistic/Clay/Analysis options. Exact polygon extrusion preserves horizontal irregularity/holes and published roof height; procedural details are qualified. Recorded A/B overlays use the existing Analytical renderer and actual recorded trajectories.
- Source-safe hypothetical sidewalk closure/widening, connections, barriers, congestion, depot relocation and entrance correction. Geometry/mask/cell changes are scenario metadata; source geometry remains intact. Referenced fleet interventions preserve demand/starts and intentionally document depot changes.
- Local vendored Three.js with MIT license and npm integrity provenance; raw GIS snapshots excluded from the Pages build. Static site remains repository-relative and self-contained.

## Evidence and results

The [source/operation guide](../data/real-city/README.md) documents every acquired endpoint, geometry extent/coordinate system, verified versus inferred fields, reproduction commands and operating steps. The [preparation manifest](../data/real-city/manifest.json) includes control points, repairs, source metadata and 0.5/1-meter grid comparisons.

Automated checks cover PyProj/JS coordinate alignment, polygon extrusion/holes/heights, pedestrian centers and swept capsules, building/roadway exclusion, entrance validity, scenario JSON round trips, physical start spacing, hidden-change perception, full-cell edited barrier clearance/undo, Real mission identity, real A/B deterministic stepping, metric distance/speed at 0.5 m, scene/style synchronization and separate mode restoration. A scene-construction test does not exercise WebGL rendering.

[Actual Real mission records](./REAL_CITY_VALIDATION.json) and [CSV](./REAL_CITY_RUNS.csv): eight independent runs, five inferred-address households, ten synthetic packages, seed 1, thirty minutes, 1–2 Couriers, two Explorers and four baseline/intelligent policy combinations. Recorded physical separation is checked every tick; package conservation and all recorded movements are audited. Preparation and mission validation wall times are recorded independently from simulated time.

| Couriers | Allocation | Routing | Delivered / 10 | Full mission |
| --- | --- | --- | --- | --- |
| 1 | Baseline | Baseline | 9 | Incomplete |
| 1 | Baseline | Intelligent | 2 | Incomplete |
| 1 | Intelligent | Baseline | 9 | Incomplete |
| 1 | Intelligent | Intelligent | 2 | Incomplete |
| 2 | Baseline | Baseline | 0 | Incomplete |
| 2 | Baseline | Intelligent | 8 | Incomplete |
| 2 | Intelligent | Baseline | 5 | Incomplete |
| 2 | Intelligent | Intelligent | 6 | Incomplete |

This is a limited one-seed validation, not a fleet recommendation or a demonstrated real-world improvement. The conservative pedestrian graph and existing local multi-agent policies can leave unreachable-in-memory goals and incomplete missions. Actor end-state diagnostics are recorded; no unique causal attribution is asserted. No failure is hidden from cost/reliability summaries. Abstract performance is never reused as Real performance.

## Changed/added files for this phase

- `scripts/real-city/{acquire.py,prepare.py,test_pipeline.py,requirements.txt}`; `scripts/validate-real-city.mjs`.
- `data/real-city/{environment.json,geometry.json,manifest.json,README.md,source/*}`: processed assets, bounded raw snapshots and provenance.
- `src/real-city/{model.js,geometry.js,view3d.js,ui.js,design.js,experiments.js}`: metric adapter, coordinate contract, scene, separate workspaces and hypothetical design adapters.
- `src/vendor/three/*`: local renderer/controls, license and integrity provenance.
- `src/main.js`, `styles.css`, `src/visualization.js`: mode/view controls, real footprint overlay and shared state wiring.
- `src/environment.js`, `src/terrain.js`, `src/coordinates.js`, `src/regions.js`, `src/scenario.js`, `src/editor.js`: real terrain, transforms, swept connectivity, urban metadata/exports and undoable authored patches.
- `src/agents/{world.js,nav.js,pathfinding.js,simulation.js,agent.js,memory.js}`, `src/agent-ui.js`: sensed metric links, physical occupancy/speeds and memory-only route checks; Abstract defaults remain unchanged.
- `src/delivery/{mission.js,runtime.js,navigation.js,allocation.js,decision-policy.js,ui.js}`: inferred-door mission generation and metric units in the existing engine/UI.
- `src/optimization/{ui.js,spatial-design.js}`, `src/demonstrations.js`: workspace guards and source-safe Real interventions using existing comparisons.
- `scripts/build-pages.mjs`: exclude bounded raw GIS snapshots from publication artifact.
- `tests/real-city.test.js`, `tests/ui.test.js`: new geometry/metric/scene/workspace integration coverage.
- `docs/REAL_CITY_VALIDATION.json`, `docs/REAL_CITY_RUNS.csv`, this report, `README.md`, `SEMANTIC_MODEL.md`, `FINAL_REQUIREMENTS.md`: actual evidence and documentation. Previous phases already left many other uncommitted files; this report does not attribute those unrelated changes to Phase 6B.

## Remaining limitations / acceptance work

No browser surface was available: native service startup failed and the browser access host was unavailable. Therefore no screenshots, manually observed WebGL appearance, shader compilation/frame rate, browser console/network check or visual acceptance is claimed. Actual browser review of cameras/materials/viewport layout remains necessary.

The NYC and TUM bulk CityGML endpoints are accessible but their 916 MB / 2.47 GB citywide archives were not imported; current geometry is LoD1 extrusion, not LoD2 roof reconstruction. No verified facade survey, commercial land use/storefront survey, present-day furniture/tree survey, surveyed entrances/crosswalks/ramps, continuous DTM or physical/economic robot calibration was acquired. No screen-space ambient occlusion or computer-vision perception is implemented. These gaps are disclosed in the UI/guide rather than fabricated.

Previous final-submission gaps remain: confirm the original grading rubric if separately supplied, complete manual browser QA, and produce the final demonstration video/slide deck. This phase does not publish the site.

## Final automated verification

- `npm test`: **155 passed, 0 failed, 0 skipped**. After the final individual-view visibility guard, all **10 Real City tests** were rerun and passed.
- `scripts/real-city/test_pipeline.py`: **3 passed** against the final prepared source extract.
- Existing delivery audit: package conservation, no duplicate deliveries, cargo capacity, matched demand/starts, identical A/B and fast/animated equivalence pass.
- Existing fleet audit: **200 actual records** validated and **9 exact replays** match.
- Existing focused spatial audit: **1,075 conditions**, **245 new runs / 830 proven reuses**, including recorded animated replay verification, pass.
- Final Real audit: **8 actual runs**, physical separation checked on every tick including the final tick, legal pedestrian/swept movements, package conservation and JSON round trip pass. Total eight-run validation wall time was about **46.9 seconds** on this execution host; each mission allows 1,800 simulated seconds. This is not a browser benchmark.
- Production build succeeds. Pages path/MIME/case/content checks pass for **98 declared files / 57 ES modules** under `/manhattan-pixel-simulation/`. Prepared geometry is about 324 KB and the semantic environment about 12.8 MB uncompressed; Three.js/controls are about 2.05 MB and load only for 3D views. Raw GIS snapshots are excluded.
- Local preview responds at `http://127.0.0.1:4173/`. Browser visual review remains unavailable and is not inferred from HTTP/DOM/scene tests.
