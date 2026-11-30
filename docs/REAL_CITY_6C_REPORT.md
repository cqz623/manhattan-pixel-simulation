# Phase 6C — navigation evidence and architectural refinement

Abstract City and the shared engine remain in place. Original failed Real runs and all measured Abstract archives are preserved; the eight original Real records replay exactly. No commit, push or deployment was performed.

## Diagnosis of the original eight failures

The conservative ground-truth network has **102 components / 6,644 navigable cells**. Its depot component contains **1,321 cells** and **11 of 91 inferred entrances (12.09%)**. All **five frozen mission entrances are reachable from that depot**. Consequently, missing crossings restrict the broader neighborhood but do not make these particular five task destinations statically unreachable. The depot and all 91 candidates pass source geometry/clearance checks. Five of the 96 source building features have no qualifying candidate; these buildings and the 80 disconnected candidates are now disclosed rather than represented as successful demand.

The exact-replay end-state evidence separates two mechanisms: **8 of 12 Courier end states still have an unobserved current target**; **4 have a route in private terrain memory that disappears when observed/recently remembered occupancy is included**. Those four include both single-Courier baseline-policy records and one Courier in each two-Courier intelligent-allocation record. This is measured evidence of knowledge/exploration limitations and occupancy blockage; it is not a unique causal decomposition of every earlier delay.

Legacy frontier detection also admits 0–5 closed-link frontier candidates per actor at termination: neighboring terrain is unknown, but the already observed swept-edge mask forbids that connection. New navigation rejects these candidates using private observed links. Exhausted actors can otherwise remain in tight pedestrian space; the new local yielding maneuver uses only observed Couriers and privately known safe cells. No ground-truth path, topology map or other robot’s private knowledge is injected.

The original deadline is genuinely 1,800 simulated seconds; incomplete runs terminate there. Successful completion additionally requires all packages, depot return and final garage staging. Finite service/loading time, travel, search and occupancy waits are retained. Neither the deadline nor the number of robots was increased to manufacture success. Distances/speeds remain metric; moving alone does not establish useful goal progress.

[Original replay diagnostics](REAL_CITY_6C_DIAGNOSTICS.json) retain source hashes, all eight exact replay checks, actor statuses, known-route tests, planning counters and recent moves/decisions. The original `REAL_CITY_VALIDATION.json` and CSV have not been overwritten.

## Crossing investigation and actual connectivity

Bounded queries retrieved **38 official pedestrian-ramp points** in the study polygon from [NYC DOT Pedestrian Ramp Locations](https://data.cityofnewyork.us/d/ufzp-rrqu). [Enhanced Crossings](https://data.cityofnewyork.us/d/6ax4-q5k4) and [Raised Crosswalk Locations](https://data.cityofnewyork.us/d/uh2s-ftgh) both returned zero points inside the study polygon. Raw bounded responses, metadata, dates, queries and SHA-256 hashes are retained in `data/real-city/crossing-source/`; the [browser evidence asset](../data/real-city/crossing-evidence.json) distinguishes ramp/crossing points from route geometry.

These tables do not supply verified continuous crossing polygons. Ramp points do not certify accessibility or ADA compliance; DOT explicitly cautions that collected measurements require further compliance assessment. The [DOT typical marking drawings](https://www.nyc.gov/html/dot/downloads/pdf/nycdot_highwaydesign_typicalmarkings.pdf) are design standards, not evidence of the exact markings or ramp connections at this site. Zero records in these specialized point tables does not mean no crosswalk exists.

The conservative baseline therefore retains **zero verified crossing polygons** and keeps 22 inferred corridor candidates closed. The separate hypothetical scenario explicitly enables only those precomputed corridors; it does not open all roadbeds. A defect in the prior generic design-clearance gate was corrected: merely enabling a hypothetical network no longer turns historical cylindrical tree trunks into larger square obstacles. Full-square clearance applies to actual authored barriers; original trunks retain source-derived disk clearance.

| Scenario | Components | Navigable cells | Depot component cells | Depot-reachable entrances | Frozen mission addresses reachable |
| --- | ---: | ---: | ---: | ---: | ---: |
| baseline | 102 | 6644 | 1321 | 11/91 (12.09%) | 5/5 |
| hypothetical | 90 | 7302 | 5550 | 35/91 (38.46%) | 5/5 |

The hypothetical graph still has disconnected components. Its 5,550-cell depot component and 35 reachable entrances are diagnostic measurements, not verified public accessibility.

## Implemented navigation and diagnostics

- Designer-only analytical overlays: colored components, tiny isolated segments, depot reachability, clearance restrictions, reachable/disconnected entrances, dashed inferred crossings and official ramp points. Private-knowledge viewing hides this overlay. No diagnostic output enters planning.
- Building-specific entrance inventory with geometry/clearance validation and explicit no-candidate/disconnected counts. Manual corrections stay within 4.5 m of the associated source building and remain labeled unsurveyed; regenerated missions use the corrections. Source-linked 3D entry details refresh after correction.
- Version 2 navigation for new Real missions: observed-link frontier filtering, local observed-space yielding, and reusable stamped cost/parent buffers. Historical definitions without a version retain legacy behavior for exact replay. Mixed-version A/B missions are rejected. Abstract behavior and records retain their original semantics.
- Real version 2 sight/near-awareness parameters are meters; they convert to cells at the sensing boundary. A 6 m sight radius is 12 cells on a 0.5 m grid, and near awareness remains 1.5 m. Cargo service/loading and operating costs continue to use seconds and actual Courier meters.
- Hypothetical access/link changes now appear in the existing changed-cell comparison, even when terrain arrays are unchanged. Referenced-study matching includes the navigation version and robot profile.

The pathfinding fixture benchmark is separate from agent experiments: a fully observed depot-component memory fixture runs 40 matched queries, interleaving implementations. Paths/costs are identical. Median legacy search was **0.442 ms**, versus **0.283 ms** with reusable buffers on this host. The legacy implementation fills about **1.97 MB per search**; the reusable implementation allocates **2.62 MB of scratch arrays per memory** and initializes only touched entries. This trades resident memory for less repeated allocation; it is not a browser/GPU benchmark or a guarantee for every query.

## Controlled measured results

Twenty small controls use the original seed 1, five addresses, ten packages, capacity 5, thirty-minute deadline, original service/cost parameters and common starts. Eight fleet policy cases run on each network; four additional individual-Courier cases remove only the two Explorers. Allocation/routing and actor count are explicit factors. No difficult address was dropped and no new demand was sampled.

**Seven of twenty runs fully complete.** Both improvements and regressions are retained. Enabling more physical connections does not guarantee more useful exploration under limited private knowledge. Two-Courier missions still exhibit unresolved coordination/search limits. These one-seed controls do not establish a fleet optimum or a causal claim that either network/policy always wins.

| Network | Actors | C | Allocation / routing | Delivered / failed | Full completion s | Courier m | Wait s | Cost |
| --- | --- | ---: | --- | ---: | ---: | ---: | ---: | ---: |
| baseline | +2 Explorers | 1 | baseline / baseline | 10 / 0 | 1610.8 | 2016 | 7.2 | 440.78 |
| baseline | +2 Explorers | 1 | baseline / intelligent | 2 / 8 | — | 2135 | 0.0 | 465.00 |
| baseline | +2 Explorers | 1 | intelligent / baseline | 10 / 0 | 1610.8 | 2016 | 7.2 | 440.78 |
| baseline | +2 Explorers | 1 | intelligent / intelligent | 2 / 8 | — | 2135 | 0.0 | 465.00 |
| baseline | +2 Explorers | 2 | baseline / baseline | 6 / 4 | — | 3260 | 621.4 | 725.89 |
| baseline | +2 Explorers | 2 | baseline / intelligent | 3 / 7 | — | 2469 | 1506.6 | 569.80 |
| baseline | +2 Explorers | 2 | intelligent / baseline | 6 / 4 | — | 2954 | 585.8 | 661.74 |
| baseline | +2 Explorers | 2 | intelligent / intelligent | 8 / 2 | — | 3244 | 531.8 | 721.72 |
| baseline | Individual | 1 | baseline / baseline | 10 / 0 | 1439.0 | 1818 | 0.4 | 399.46 |
| baseline | Individual | 1 | baseline / intelligent | 10 / 0 | 677.0 | 984 | 0.0 | 225.70 |
| hypothetical | +2 Explorers | 1 | baseline / baseline | 0 / 10 | — | 2142 | 4.4 | 466.40 |
| hypothetical | +2 Explorers | 1 | baseline / intelligent | 10 / 0 | 808.6 | 1142 | 0.0 | 258.62 |
| hypothetical | +2 Explorers | 1 | intelligent / baseline | 0 / 10 | — | 2142 | 4.4 | 466.40 |
| hypothetical | +2 Explorers | 1 | intelligent / intelligent | 10 / 0 | 808.6 | 1142 | 0.0 | 258.62 |
| hypothetical | +2 Explorers | 2 | baseline / baseline | 5 / 5 | — | 4257 | 6.2 | 927.40 |
| hypothetical | +2 Explorers | 2 | baseline / intelligent | 9 / 1 | — | 3052 | 1.8 | 676.51 |
| hypothetical | +2 Explorers | 2 | intelligent / baseline | 7 / 3 | — | 3143 | 4.2 | 695.39 |
| hypothetical | +2 Explorers | 2 | intelligent / intelligent | 8 / 2 | — | 3247 | 2.8 | 717.09 |
| hypothetical | Individual | 1 | baseline / baseline | 0 / 10 | — | 2146 | 1.6 | 467.20 |
| hypothetical | Individual | 1 | baseline / intelligent | 10 / 0 | 677.0 | 984 | 0.0 | 225.70 |

Times marked — are missing because those missions did not fully complete; no failure is presented as a fast completion. Full [actual records and spatial traces](REAL_CITY_6C_VALIDATION.json), [compact summary](REAL_CITY_6C_SUMMARY.json), [CSV](REAL_CITY_6C_RUNS.csv) and [replay/benchmark verification](REAL_CITY_6C_VERIFICATION.json) are separate from the original failures. Per-case failure evidence distinguishes unobserved targets, observed occupancy-blocked routes, known return routes not finished by deadline, and missing private routes.

Every simulation tick is checked for physical separation; all actual trajectory steps meet pedestrian and swept-edge clearance. Package conservation, metric movement cost/distance, matched original demand/seeds and archive hashes are asserted. One fully completed representative is independently replayed with variable animated frame durations; its complete metrics and spatial trace match the recorded fast run exactly.

## Architectural, streetscape and camera changes

Actual footprint extrusions, holes and published roof heights are retained. New procedural details add measured-scale brick/stone/concrete/asphalt textures (128 px), floor bands, repeated window proportions/reveals, oriented inferred entrances, simplified explicitly hypothetical shopfronts and parapets below the source roof height. Construction year informs a procedural material choice, not a surveyed facade or land-use classification.

Street detail adds paving joints, 0.12 m edge trims placed outside navigable sidewalk boundaries, restrained procedural lane paint on elongated source roadbed geometry, tree pits, simplified lamps/benches/hydrants away from baseline routes and upright authored construction barriers. Curbs are hidden for hypothetical crossing connections instead of inventing surveyed ramps. Historical source trunk disks remain simulation obstacles; paving/paint/contact shading and decorative furniture are visualization-only. Furniture is hidden after physical/design changes. No unsupported white crosswalk geometry is added.

Realistic/Clay/Analysis share geometry and state. PBR roughness, daylight/shadow bias and low-opacity contact shading supply restrained appearance. Contact shading is a cheap visual approximation of ambient occlusion, not an implemented screen-space AO pipeline. No high-resolution remote textures or permanent backend were added.

Third-person follow uses a 2.1 m display camera; street-level uses at least 0.85 m, adjusted above configured robot height. Exact footprint intersection tests reject camera positions and intervening segments through buildings, including when both endpoints are outside. Ground clearance is enforced. The HUD and overlays use the same selected Courier for destination, planned route, actual observed cells/range/obstacles and recent decisions. Neighboring robots are physical scene actors, but their private routes are not displayed as the selected robot’s knowledge. The rendered camera is not a vision sensor.

## Operation and reproduction

Open Real City, then **Navigation diagnostics**. Choose components, depot reachability or clearance. **Verified-only baseline** and **Hypothetical connected crossings** are separate explicit authored scenarios; pause playback before changing one. Capture A/duplicate B to use the existing controlled A/B workflow. **Load measured Phase 6C results** displays the actual twenty outcomes without altering live simulation state; CSV/full traces remain downloadable. Urban/Robot controls retain all three styles and add a third-person/street-level follow selector.

From the repository root:

```sh
/private/tmp/pixel-real-gis/bin/python scripts/real-city/acquire_crossings.py
/private/tmp/pixel-real-gis/bin/python scripts/real-city/test_pipeline.py
node scripts/diagnose-real-city.mjs
node scripts/validate-real-city-6c.mjs
node scripts/verify-real-city-6c.mjs
npm test
npm run build
npm run check:pages
```

The Python environment uses the existing pinned GIS requirements. The website needs no GIS runtime. Raw crossing/source snapshots are excluded from Pages. The local preview remains at `http://127.0.0.1:4173/`.

## Remaining limits

The browser service could not start: native-app startup failed and the browser access host was unavailable. No screenshots, observed GPU frame rate, shader compilation, browser console/network review or manual visual acceptance is claimed. Node/DOM scene construction and camera intersection tests are not browser visual testing.

Verified crossing polygons/ramps with complete accessible connections, surveyed entrances, continuous terrain/grades, present-day infrastructure, LoD2 roofs and exact facade/storefront appearance remain unverified/unimplemented. Robot dimensions, costs, demand and perception are illustrative. Multi-robot coordination, large detours under private exploration and finite-deadline failures remain. No robot-to-robot knowledge sharing was added. Original grading-rubric confirmation, demonstration video and final slide deck remain final-submission work.

## Files changed for Phase 6C

- Added `src/real-city/diagnostics.js`, `network.js`, `navigation.js`, `architecture.js`, `materials.js`, `camera.js`, `streetscape.js`; updated `ui.js`, `view3d.js`, `model.js`.
- Updated `src/agents/{simulation.js,pathfinding.js,agent.js}`, `src/agent-ui.js`, `src/delivery/{mission.js,navigation.js,ui.js}`, `src/design.js`, `src/spatial-comparison.js`, `src/optimization/spatial-design.js` and `styles.css`.
- Added bounded crossing acquisition/evidence and raw metadata; updated prepared environment metadata/building inventory and `scripts/real-city/{prepare.py,test_pipeline.py}`. Source footprint/roof/tree geometry is unchanged.
- Added `scripts/{diagnose-real-city.mjs,validate-real-city-6c.mjs,verify-real-city-6c.mjs}` and separate `docs/REAL_CITY_6C_*` measurements.
- Added `tests/real-city-6c.test.js`; extended DOM/GIS coverage and Pages raw-data exclusions; updated project/source/semantic/requirements documentation. All earlier unrelated uncommitted work is retained.

The metric validation also rejects a declared speed that cannot be represented by one-cell movement at the fixed 0.2 s physics step: a 0.5 m grid supports at most 2.5 m/s under this integrator. Default 1.2/1.0 m/s assumptions are unchanged. This avoids silently displaying a speed the discrete integrator cannot attain. Tree visuals, facade elements and eligible curb trims use instanced meshes/shared resources; browser performance is still unmeasured.

## Final validation status

- Full JavaScript suite: **170 passed, zero failed/skipped**. This includes component/reachability/crossing/entrance/clearance tests, cached-search equivalence, metric sight/speed checks, source-geometry preservation, camera segment collision, decorative curb clearance, separate workspaces and actual result-table integration.
- Full GIS suite: **5 passed**, including source polygons/heights/capsules, candidate access checks, bounded point evidence and raw-response hash/inventory checks.
- Original delivery audit passes package/cargo conservation, matched demand/starts, identical A/B and fast/animated equivalence.
- Original fleet audit validates **200 recorded runs and 9 exact replays**; focused spatial audit validates **1,075 conditions (245 new / 830 proven reuses)**. Primary measured archives are unchanged.
- All **8 original failed Real runs** replay exactly. **20 new controls** retain every actual outcome; **7 fully complete**. Final representative animated replay matches recorded metrics and complete spatial trace exactly; 40 offline path queries match across buffer implementations.
- Production build passes. Final Pages verification covers **112 declared assets / 64 ES modules** beneath `/manhattan-pixel-simulation/`, with case, MIME and content checks. Both raw GIS snapshot folders are excluded. The site remains static and the local preview responds on port 4173.
- Actual browser inspection was attempted but unavailable. No screenshots, shader/GPU/console/network inspection or manual visual acceptance are claimed. No commit, push or deployment occurred.
