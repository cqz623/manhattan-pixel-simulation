# Phase 6D — hybrid spatial navigation and Real City studies

The existing Abstract/Real environments, architecture and measured archives are preserved. Hybrid navigation and coordination are explicit mission options; the existing grid/avoidance policies remain controls. No commit, push or deployment was performed.

## Connectivity audit: what the fragmentation means

The audit reconstructs the same metric source polygons, subtracts building footprints and historical tree disks, erodes pedestrian space by the configured **0.65 m robot-center radius**, and compares continuous vector components with the existing cardinal swept-edge grid. Every component records area, entrance membership, depot accessibility, and boundary proximity. No gaps are automatically connected.

| Network | Source pedestrian vector components | Robot-center vector components | Runtime raster components | Tiny raster components ≤10 cells | Tiny-cell area m² |
| --- | ---: | ---: | ---: | ---: | ---: |
| baseline | 12 | 12 | 102 | 55 | 152 |
| hypothetical | 2 | 2 | 90 | 48 | 115 |

The baseline has **12 clipped source sidewalk components**, still 12 after building/tree subtraction and robot-radius erosion. Four vector components are split into many separate raster components. In the hypothetical model, two eroded vector components become 90 grid components; the main continuous vector component contains all 91 inferred entrances, but only 35 are reachable from the depot in the retained grid. These are properties of the modeled geometry, not a survey of public/legal access.

Thus the 102/90 counts are not 102/90 proven physical barriers. The dominant excess fragmentation comes from 1 m sampling, conservative whole-square source-building exclusion, rounded clearance thresholds and cardinal swept links on diagonal/narrow paths. Clearance removes area and contributes to the discrete bottlenecks, but does not split the continuous model beyond its original component count in this extract. No prepared building/sidewalk/roadbed/crossing polygon is invalid; the prior recorded repair is a roadbed geometry, not a newly diagnosed invalid sidewalk.

Clipping matters locally: 8 baseline raster components and 2 hypothetical components have centers within 2.15 m of the study boundary. This is boundary proximity, not proof that each connects outside the study. The cached larger query contains many polygons outside the ROI; its 96 preclip components cannot be directly compared as a causal connectivity count to the smaller ROI. No route is allowed outside the study boundary.

The retained preparation audit reports **42 baseline components at 0.5 m**, versus 102 at 1 m. This supports a resolution/topology explanation. The full 0.5 m grid remains above the existing 512-cell dimension limit, and has not silently replaced the verified-only baseline or its old results. A future explicit finer-grid/chunked study is needed to address that limit.

Missing crossing evidence still separates source sidewalk spaces: the conservative vector model has 12 components versus 2 when inferred corridors are enabled. The 38 official ramp points remain point evidence only. No complete verified crossing geometry, curb-ramp compliance, signals or grade model is inferred from those points. Hypothetical corridors are inspectable, editable using the existing connection tools and enabled only by an explicit action. Construction/intervention cost is **unpriced/null**, not assumed free; operating costs and optional illustrative UI design charges are separate.

[Full vector/raster audit](REAL_CITY_6D_CONNECTIVITY.json) · [Source evidence](../data/real-city/crossing-evidence.json)

## Hybrid architecture and knowledge boundary

The metric grid remains the collision/navigation authority. A graph compresses validated degree-two straight chains and retains junctions, bends, semantic places, entrances and depots. Query endpoints split existing chains without changing geometry. Every edge retains its exact grid-cell path, metric length, traversability, required clearance, crossing classification, free-flow weighted time and provenance. Width is a conservative minimum inscribed diameter from source center/swept clearances where available, not a surveyed full sidewalk width; private graphs leave unmeasured width null. Source widths are not asserted after manual barrier geometry without recomputation.

The baseline graph has **6495 nodes / 9634 edges** for 6644 accessible cells. Broad sidewalks retain many grid junctions, so this is a dense conservative graph, not a dramatically reduced street-centerline skeleton. A graph cannot repair the retained grid’s false disconnections without introducing forbidden shortcuts. No edge crosses a blocked grid cell, building or unverified roadway.

Two builders stay separate: `groundTruthGraph(environment)` is for diagnostics/authoring; `knownGraph(memory)` accepts only private observed cells and links. Agents start with empty memories/graphs. New observed terrain/cost/link information increments a private revision; no edit notification inserts remote cells. Graph edges record their first-discovery times, while complete movement-confirmed links and their traversal times are archived separately as a **subset** of all visually observed connections. Live diagnostics may show additional observed-but-untraversed branches; the archive does not pretend to preserve a complete perception history. No robot-to-robot map sharing was added.

Hybrid planning uses A* on known graph connections for long routes and the same grid planner in a bounded local neighborhood around near occupancy. Supplied task addresses bias accessible-frontier exploration when a destination is not connected in memory. There are no unknown-space shortcuts. Existing grid planning remains selectable. Graphs rebuild on relevant observed revisions at planning time; routine optimization is throttled. Repeated identical route requests and failed local passing searches are memoized until the relevant private pose/topology/occupancy changes. Display overlays build separate read-only graphs and do not prime planner caches or advance time.

## Local coordination

The optional coordination mode adds expiring one-step intent messages from **visible** neighbors, host movement reservations, stable-role/ID yielding, local passing routes through private known space, and prolonged-stall/oscillation detection. Host reservations expose acceptance/rejection of the robot’s own move, not a remote map. Grid collision/footprint checks remain authoritative; robots cannot teleport or overlap.

Metrics distinguish conflict events (not unique actor pairs), cumulative waiting, suspected local-stall episodes, and progress-based resolutions. A resolution requires at least two actual legal moves with **at least two cells of net displacement**; back-and-forth moves are not counted. This is an operational local-stall criterion, not proof of a globally resolved wait-for cycle or guaranteed multi-agent completion. Event histories are bounded; counters cover the full run.

## Focused controlled studies

Five matched seeds (1–5), 5 frozen households, 10 packages, capacity 5, baseline allocation/destination order, 30-minute deadlines, fixed robot dimensions/speeds/costs and two fixed Explorers are used. Study A varies navigation, with an additional explicit coordination condition. Study B changes one depot while keeping addresses, package IDs, starts and garage bays fixed. Study C changes only the explicitly hypothetical corridor network and tests one/two Couriers. Successful and unsuccessful outcomes are retained.

**35 actual runs supply 45 logical comparisons**; ten identical control records are reused with their frozen inputs. The source archives and geometry are SHA-256 checked before/after. The three initial one-seed pilots precede the five-seed matrix; a disconnected-goal error and unnecessary passing-search repetition were fixed before the final published matrix. No deadline or difficult destination was removed to force success.

| Study / condition | Full completions / 5 | Mean delivered / 10 | Courier m | Wait robot-s | Operating cost | Meaningful replans |
| --- | ---: | ---: | ---: | ---: | ---: | ---: |
| A / grid | 1 | 6.4 | 1801.0 | 240.1 | 398.12 | 8.0 |
| A / hybrid | 1 | 5.8 | 1769.0 | 243.2 | 391.43 | 10.0 |
| A / hybrid-reservations | 1 | 5.0 | 1791.8 | 230.3 | 395.99 | 35.2 |
| B / original-depot | 1 | 5.0 | 1791.8 | 230.3 | 395.99 | 35.2 |
| B / alternative-depot | 2 | 5.8 | 1754.0 | 230.3 | 388.17 | 37.0 |
| C / baseline-R1 | 1 | 5.0 | 1791.8 | 230.3 | 395.99 | 35.2 |
| C / baseline-R2 | 0 | 5.4 | 2986.2 | 1064.0 | 673.24 | 145.8 |
| C / hypothetical-R1 | 1 | 3.8 | 1906.4 | 1.4 | 417.51 | 3.6 |
| C / hypothetical-R2 | 0 | 5.6 | 3553.0 | 37.1 | 781.07 | 37.0 |

**Navigation:** grid and hybrid each fully complete 1/5 seeds; mean package delivery is 6.4 versus 5.8. Hybrid plus coordination delivers 5.0 on average. There is no overall delivery improvement claim. Completed-time averages use different successful seeds and must not be interpreted as a paired speed improvement.

**Depot:** the original depot is cell 115940 `(205,293)` and the evaluated alternative is cell 105225 `(155,266)`. Both reach 11 entrances, 1,321 m² and all five seed-1 addresses, with four greedy separated staging centers within 8 m. The alternative is the lowest seed-1 network-distance **alternative candidate**, not an automatically chosen winner; the original’s summed distance is 386 m versus 577 m at the alternative. Actual five-seed completion changes from 1/5 to 2/5, and mean operating cost from 395.99 to 388.17 illustrative units. Finite private exploration/coordination can therefore matter more than that one geometric distance score. The human still selects A/B. Other candidates in different components are reported with unreachable demand; no household is silently deleted. Only one-depot comparisons are implemented.

**Connectivity/fleet:** neither the baseline nor hypothetical network has a fleet with 5/5 full completion within the tested **R1–R2 range**. Minimum feasible fleet is therefore null in that bounded study, not a claim that no larger fleet could ever succeed. Hypothetical R1 has lower average deliveries (3.8 versus 5.0), while hypothetical R2 has slightly higher average deliveries (5.6 versus 5.4); both R2 groups fully complete zero seeds. More physical connectivity did not uniformly improve limited-knowledge performance.

Failures retain actual actor status, whether the current target is observed, and whether a route exists in private terrain memory. Unknown targets, occupancy/stall histories and unfinished routes/returns at the deadline remain. These end states do not uniquely attribute every earlier delay or establish a reliable navigation/coordination optimum. The inherited operating model charges Couriers; fixed Explorer costs and calibrated construction/economic values are absent.

[Complete records/plans/trails](REAL_CITY_6D_STUDIES.json) · [CSV](REAL_CITY_6D_RUNS.csv) · [Compact UI summary](REAL_CITY_6D_SUMMARY.json)

## Computational measurements

| Condition | Mean wall seconds / run |
| --- | ---: |
| A / grid | 5.239 |
| A / hybrid | 3.961 |
| A / hybrid-reservations | 4.132 |
| B / original-depot | 4.132 |
| B / alternative-depot | 4.762 |
| C / baseline-R1 | 4.132 |
| C / baseline-R2 | 8.015 |
| C / hypothetical-R1 | 9.202 |
| C / hypothetical-R2 | 12.296 |

These are actual sequential host wall measurements, affected by execution load, paths and different amounts of exploration. They are not controlled GPU/browser benchmarks or proof that one planner is universally faster.

A separate offline fully observed memory fixture uses **20 unique endpoint pairs**. Median grid query: **0.455 ms**; hybrid query: **1.388 ms**; immediate repeated hybrid query: **0.0013 ms**. The cold graph build is included in the first hybrid query. All path costs match the grid. Unique hybrid queries are slower in this small fixture; cache reuse is much cheaper. The fixture is not initial agent knowledge.

Failed passing-search memoization was checked against the pre-cache controls: **all 45 logical cases retain identical main mission metrics and complete movement trajectories**. The [hash audit](REAL_CITY_6D_MEMO_AUDIT.json) records before/after evidence. Coordination-resolution definitions are separate from that proof. Hybrid counters record planning requests/cache hits and successful-search expansions; they are diagnostic counters rather than a complete CPU profiler.

The independent verifier audits **162,817 actual moves** and reconstructed end-of-movement-tick spacing; the smallest robot separation is **1.414 m**, above the 1.3 m exclusion diameter. A completed hybrid/reservation seed is replayed with variable animated frame durations and exactly matches the measured ledger and every actor trajectory.

[Replay, graph and timing verification](REAL_CITY_6D_VERIFICATION.json)

## Interface and operation

1. Select Real City. In Mission choose **Existing grid** or **Hybrid · known graph + local grid**, plus existing avoidance or local intents/reservations. Generate a new frozen mission to apply the choices; toggling views does not change the mission. Generic free-running playback remains the grid control. Fleet settings mirror the mission options; referenced study parameters stay locked.
2. Navigation Diagnostics → **Spatial network** selects designer source graph, selected robot-known graph, current private route, local conflict events or candidate depot service area. Analytical and Urban views use the same metric transforms/state. Dense edges are sampled at low zoom. Designer source/service overlays hide in private-knowledge viewing; known graphs never reveal unobserved cells.
3. **Analyze single-depot candidates** uses a selected referenced fleet baseline when available, otherwise the current frozen mission. It reports reachable entrances/demand, component area, distance and staging. **Use candidate in referenced A/B** fills the existing Spatial depot intervention controls; a completed referenced fleet baseline is required. Starts/demand/costs stay frozen and selection remains human. Service shading describes the currently displayed map.
4. Select an inferred corridor and **Inspect corridor**; use the existing connection tools for explicit hypothetical edits and the baseline/hypothetical network buttons for classification. Ramp points remain evidence only.
5. **Load measured Phase 6D studies** displays the actual group summaries without replacing the running mission. Full per-seed outcomes and traces are downloadable.

The architectural building geometry, heights, facades, streetscape and historical tree records are unchanged. New overlays use common grid/local/Three.js transforms. Robot street-level movement and private routes remain visible; no rendered image is used as a perception sensor.

## Reproduction

```sh
/private/tmp/pixel-real-gis/bin/python scripts/real-city/audit_connectivity.py
/private/tmp/pixel-real-gis/bin/python scripts/real-city/test_pipeline.py
node scripts/run-real-city-6d.mjs
node scripts/verify-real-city-6d.mjs
npm test
npm run build
npm run check:pages
```

The website is static; Python is only an offline GIS requirement. Raw GIS folders remain excluded from Pages. The local preview remains `http://127.0.0.1:4173/`.

## Modified files and limits

- Added `src/real-city/{graph.js,hybrid.js,coordination.js,depots.js,network-view.js}` and corresponding UI/Urban overlay wiring.
- Updated private-memory revision tracking, optional simulation strategy/reservation wiring, perception-local intent messages, and planning dispatch in `src/agents/*` and `src/delivery/*`. Legacy policies remain the default and original records retain their frozen conditions.
- Added Mission/Fleet controls in `index.html`, `src/delivery/ui.js`, `src/optimization/ui.js`, `src/real-city/ui.js`, plus a generic-reset ownership fix in `src/agent-ui.js` so immutable scenario edits cannot leave Generate locked behind an orphaned replay flag.
- Added `scripts/real-city/audit_connectivity.py`, `scripts/run-real-city-6d.mjs`, `scripts/verify-real-city-6d.mjs`; separate `docs/REAL_CITY_6D_*` evidence, JS/GIS/DOM coverage and documentation. Source environment/geometry and all original measured archives remain unchanged.

Browser QA was attempted: native service startup failed and the browser access host was unavailable. No screenshots, observed WebGL overlay alignment, camera appearance, frame rate, console/network inspection or manual interaction acceptance are claimed. Node/DOM/scene tests cannot replace browser review.

Remaining limits: dense graph size on broad sidewalks, raster fragmentation and the 512-cell dimension cap; incomplete knowledge and non-guaranteed local coordination; only five seeds and R1–R2 fleet bounds; no verified continuous crossings/terrain or calibrated intervention/robot costs; no multi-depot optimization. Improved completion, reliable minimum fleet and exact facade/crossing reconstruction are not claimed.

## Final validation status

- Full JavaScript suite: **183 passed, zero failed/skipped**, preserving the previous 170 tests and adding graph, private-knowledge, hierarchy, coordination/deadlock, depot and DOM workflow coverage. After the final overlay fixture/color alignment check, all **22 focused Real/6D tests** passed again.
- GIS suite: **6 passed**, including the independently reconstructed eroded-vector area, component audit, bounded crossing evidence and retained source checks.
- Existing delivery validation passes; **200 original fleet records and nine exact replays** pass; focused spatial audit passes **1,075 conditions (245 new / 830 proven reuses)**.
- New verifier checks every source edge, **162,817 actual moves**, physical separation at recorded movement ticks, exact animated hybrid replay, and twenty unique memory-only route costs. Minimum recorded separation is **1.414 m**, above the modeled 1.3 m diameter.
- Primary original archives, source geometry and prepared environment remain byte-identical. The new records are separate `REAL_CITY_6D_*` artifacts.
- Production build and Pages checks pass for **124 declared assets / 69 ES modules** under `/manhattan-pixel-simulation/`. No backend, external map runtime or raw-GIS browser download is introduced.
- Local preview responds at `http://127.0.0.1:4173/`. Browser-service failure leaves WebGL appearance, manual controls/camera interaction, console/network review and GPU performance unverified. No screenshot or deployment is claimed.
