# Final assignment requirement verification

Research question: **How do different spatial configurations influence the navigation, learning, and performance of autonomous agents?**

Status reflects the supplied task text and executed checks, not an unseen grading rubric. **Complete** means the feature exists and has automated/model verification. **Partial** means a material verification or submission step remains. **Missing** identifies a deliverable not produced. No video, browser screenshot or presentation is implied by model-render outputs.

| Requirement | Status | Implemented evidence / code | Verification |
| --- | --- | --- | --- |
| Compact abstract rectangular pixel city; no island/GIS geometry | Complete | `abstract-manhattan.js`, `main.js`, `index.html`, fixed Canvas styling | Exact retained default geometry; browser import graph excludes geographic assets; camera and UI tests |
| Semantic objects independent of colors | Complete | `terrain.js`, `environment.js`; static/dynamic/semantic/overlay layers | Consistent passability, opacity, costs and remembered descriptors; semantic/editor tests |
| Two distinct location frames | Complete | `coordinates.js`, `locations.js`, `agent-ui.js` | Global grid pose and offsets from a remembered reference; no known landmark → no relative position |
| Two distances, physical steps versus weighted cost | Complete | `locations.js`, `agents/pathfinding.js`, agent Inspector and comparison | Manhattan endpoints, known obstacle detours, crowd-cost bypass, actual trip costs tested |
| Explorer and Courier goals/performance | Complete | `agents/agent.js`, `state.js`, `simulation.js` | Real exploration/delivery records, separate Explorer coverage/cost/landmarks, actual courier trips |
| Bounded sensing and occlusion | Complete | `agents/perception.js` | Range/cone, near awareness, wall/corner and hidden-occupant tests |
| Individual spatial memory and partial observability | Complete | `agents/memory.js`; planner consumes remembered cells | Unknown cells excluded, stale conditions until sensed, hidden-map counterfactual tests |
| Landmarks affect decisions and are reused | Complete | Discovered orientation goals/frontier anchors; retained semantic tasks and walked associations | Hidden/disabled landmarks do not create Explorer goals; observed ones do; actual reuse tested |
| Planning ahead and replanning | Complete | Known-map weighted Dijkstra, frontiers, perception-driven route updates without global unseen-edit invalidation | Cost detours, closure/reopening, actual replans and known-only route tests |
| Multi-agent conflict avoidance | Complete | Detected-occupant avoidance, deterministic local recovery, host occupancy checks | Multi-agent/pedestrian exclusive-occupancy tests; no teleportation |
| Obstacles, hindrances, affordances | Complete | Buildings/closures, construction/crowds, parks, pickups/destinations and orientation landmarks | Passability/visibility/cost/goal tests; interactive valid-placement checks |
| Recorded A/B spatial behavior | Complete | `spatial-comparison.js`, `comparison-renderer.js`, `ab-ui.js` | Actual A/B/overlay trajectories, categorized changed cells, sensing/use/route differences and metric explanations; read-only snapshots and stable camera tested |
| Meaningful replan metric | Complete | `agents/planning-metrics.js` | Initial/routine/search diagnostics separated from obstacle/information/goal/occupancy/blocked route revisions; no-route scans cannot inflate main metric |
| Individual and aggregate knowledge views | Complete | `visualization.js`, `raster-cache.js`, four switches and individual veil | Truthful arrivals, distinct landmark holders, current-state overlap, no unseen terrain leaks |
| Editing, generation and undo/redo | Complete | `editor.js`, `abstract-manhattan.js`, source seed/rules in JSON | Brush/drag/rect/fill, batched history, profile generation, reset and load/save integration tests |
| Save A, duplicate/edit B, run and compare | Complete | `ab-comparison.js`, `ab-ui.js` | Real HTML handlers and fixed-step studies; map displayed matches active condition |
| Matched experimental conditions | Complete | Fixed starts/headings/types/counts/tasks/pickups/seed/sight/strategy/battery policy/deadline; empty memories | Plan equality, exact replay, blocked-start rejection, zero-success denominator and cancellation tests |
| Each scenario preserves map, result and metadata | Complete | `scenarios.js`, archive history, study JSON export | Independent clones, immutable evaluated drafts, actual results/conditions and history survive later iterations |
| Required comparison metrics | Complete | Success, mean successful time, actual route, weighted cost, Manhattan benchmark, Explorer coverage, replans | Means recomputed from completed trips; no samples → null/—; all assigned tasks stay in success denominator |
| Two–three valid distinct alternatives | Complete | `design.js`: controlled changes, connectivity, exact patches | Determinism, uniqueness, protected starts/goals, actual patch values and feasibility tests |
| Select and iterate; inspectable experiment history | Complete | Explicit Select A/B and Next Iteration; measured baseline provenance; compact iteration metrics and read-only archived A/B/overlay inspection | Both selection branches reproduce carried measurements, preserve prior evidence, continue valid variations and restore the working study/camera |
| Three final experiments and closure validation | Complete | `experiments.js`; run-experiments, validate-ab and validate-iterations scripts | Shortcut, Congestion and Landmark final presets, plus Road Closure; matched actual runs, replay/frame equality and repeated iterations |
| At least one real-world data secondary function | Complete | `data/nyc-park-profile.js`, CSV, `build-park-profile.py`, generator toggle | Raw source hash/count extraction, actual optional generation effect, saved provenance; public count API verified |
| Real-world 3D + time measurement alternative | Not selected | Real-data option above satisfies the requested OR branch | No claim of 3D measurement |
| Browser runtime without backend/build | Complete | Relative vanilla ES modules and Canvas; no new dependencies | Syntax/module/asset checks and local HTTP smoke checks; no deployment performed |
| Desktop browser interaction/layout QA | Partial | Fixed canvas/panels and real DOM handlers tested; native Canvas renders inspected | Browser/native access host unavailable; actual CSS layout, pointer behavior and fullscreen need a browser check |
| Semantic model, setup/research/data instructions | Complete | `SEMANTIC_MODEL.md`, `README.md`, `data/PARK_PROFILE.md` | Documents actual costs, frames, agents, metrics, generation, transformation and limits |
| Instruction-manual recording and presentation plan | Complete | `FINAL_DEMO_PLAN.md` | Explicit walkthrough, presets, evidence/export and suggested diagrams |
| Recorded instruction-manual video | Missing | Recording instructions supplied | No recording fabricated; presenter must record actual app |
| Final presentation/slide deck | Missing | Diagram/storyboard suggestions supplied | Diagrams/storyboard supplied; final deck remains to be authored |

## Empirical checks, not promised improvements

`docs/experiments/results.json` is generated from the actual simulation, with conditions, exact changes and all completed trips. Seed 1, four agents, radius 6, landmarks on, four tasks per courier, 480 simulated seconds:

| Preset | A success | A avg successful time | B success | B avg successful time |
| --- | ---: | ---: | ---: | ---: |
| Shortcut | 8/8 | 31.550 s | 8/8 | 39.850 s |
| Crowd | 8/8 | 39.850 s | 8/8 | 32.375 s |
| Landmark | 8/8 | 39.850 s | 8/8 | 39.175 s |
| Road Closure | 8/8 | 39.850 s | 8/8 | 34.050 s |

The new shortcut is used but does not improve overall task time in this seed; a short physical connection can change search and interactions. Congestion induces different routes in the measured run. Added landmarks change discovery and Explorer planning but do not guarantee faster deliveries. Full costs/steps/coverage/replans are in the result file. These are simulated units and single-seed observations, not calibrated NYC travel times, statistical findings or hardcoded expected winners.

## Remaining limits

The real-data component uses a property-type count ratio as a generation assumption, not actual land cover or street shapes. Agents have independent memory and no communication. The archive exports study evidence but has no study-import UI or automatic persistence. Local deadlocks and finite-time failures are possible and reported. Replanning metric version 2 excludes routine/unsuccessful computations; these remain separate diagnostics. Coverage counts sensed blocked cells as well as traversable cells. A manual browser review, actual video and final deck remain submission work. Verify any additional course rubric against the original assignment document before submitting.


Latest A/B audit: **98 tests pass**. Identical-map and full 960-second fast/frame-accumulated runs match exactly, including spatial histories. See [measured validation and changed files](docs/AB_VALIDATION.md). The exact original user-edited B file was not supplied; its 237.2-second value is not claimed as independently reproduced.

Phase 4 validation: **104 tests pass**, with all previous checks retained. Phase 4 adds explicit manual selection, measured baseline carry-forward, completed-iteration history and non-destructive history inspection. See [implemented changes and validation](docs/PHASE4.md) and [machine-readable actual results](docs/ITERATION_VALIDATION_RESULTS.json). The remaining submission work is unchanged: desktop browser review, recorded instruction-manual video and final presentation.

## Intelligent urban delivery phase

Current local implementation adds a reproducible neighborhood mission, accessible building-associated households, package conservation, cargo capacities, depot loading/replenishment/return, configurable service times, package/household completion, actual time/distance/work/wait metrics, abstract operating cost, round-robin/spatial allocation, original-order/adaptive multi-stop sequencing, factual decisions and delivery overlays. It reuses the existing Courier state, physics/perception/memory, pathfinder and A/B/archive/selection loop. The rectangular map, editor, Explorer behavior, semantic distance/location tools and GitHub Pages workflow are retained.

**124 tests pass**, including all prior tests. New checks cover deterministic generation, fixed addresses across fleet sizes, valid depot/doorsteps, conservation/no duplicates, ownership/capacity, multi-destination trips, replenishment/household status, deadlines, cost arithmetic, hidden edits, observed obstacles/crowd costs, remembered occupancy, retained plans, truthful renderer coordinates, actual DOM mission controls/inspection, controlled A/B, fast/frame equivalence and selected mission evidence across iterations. Seed-1 measured outcomes for four allocation/routing combinations are recorded in [delivery validation results](docs/DELIVERY_VALIDATION_RESULTS.json), without predetermined superiority.

Remaining delivery research work: batch fleet-size experiments over 1–10 Couriers, multiple seeds, strategy/environment factors, feasible-scenario filtering, minimum fleet meeting the deadline, fastest/least-cost feasible outcomes and a time–cost Pareto frontier. The reusable generator keeps demand, addresses and Explorer starts fixed across fleet sizes; no large optimization interface or automatic recommendation is implemented yet. Further browser layout/interaction review, instruction-manual video and final slide deck remain submission work. All units/costs remain illustrative, and single-seed outcomes are not statistical or calibrated real-world conclusions. New local delivery changes have not been committed, pushed or deployed.

## Phase 3 — Fleet optimization

Implemented: matched fleet/strategy/seed matrix; shared Mission settings; Quick/Standard/Detailed repetitions; chunked module-worker execution and cancellation; feasible-only fastest/cost/minimum-fleet recommendations and ties; conditional time/sample/variability statistics; reliability; interactive time/cost/reliability/Pareto charts; filters/sorting; exact selected-seed replay; JSON/CSV export; matched spatial environment study references; separate memory-only decision policy and factual decision inspector. Existing map/editor, Explorer/Courier, memory, landmarks, A/B selection/iteration and Pages workflow remain intact.

Actual required Standard Study: **200/200 evaluated runs**, 30 households, 60 packages, fleet 1–10, capacity five, four original strategy combinations, seeds 1–5, **60-minute deadline**. 199 full missions; 39/40 robust-feasible configurations; 11 non-dominated configurations. Fastest: ten Couriers, intelligent/intelligent, mean 356.24 s and 1,315.1764 units. Lowest-cost/minimum fleet: one Courier, baseline/intelligent (tied intelligent/intelligent), mean 1,767.64 s and 716.0764 units. Nine exact seed replays and all-record consistency checks are in `docs/FLEET_VALIDATION.json`; raw results in JSON/CSV. No fabricated outcomes or automatic environment winner.

Remaining Final Assignment work: manual desktop browser/layout and worker responsiveness review (browser host unavailable here), recorded instruction-manual video and final slide deck. Existing real-data secondary function is retained; real delivery/fleet/crowd measurements, calibrated cost/speed/service data, physical cell scale and external validation remain research requirements, not claims made by the abstract simulator. The enhanced heuristic is separately selectable and tested for constraints/replay, but is not included in the required four-control Standard Study or claimed superior. Multi-environment matching is tested on small A/B/C cases; no large multi-environment benchmark is claimed. No new changes committed, pushed or deployed.

Final Phase 3 automated verification: **133/133 tests pass**, no failures/skips; production build passes; Pages repository-prefix checks pass for 72 files / 44 modules, including worker and measured-study assets. Existing local live-reload preview remains available. Browser visual review is still explicitly pending.

## Phase 4 — sensitivity, spatial design and source review

Implemented within the existing architecture: Deadline and Demand Study modes, condition-separated metrics/recommendations/charts, conservative auditable completed-run reuse, uniform/clustered/dispersed synthetic demand, all four controlled spatial interventions, recorded high-use-road evidence, fixed-garage depot relocation, optional separate design/combined costs, side-by-side measured spatial results, and explicit verified A/B baseline selection preserving prior archive/iteration results. Advanced parameters are collapsible and the guided demand→perception→allocation→routing→decisions→measurement→fleet→redesign workflow is visible.

Three actual five-seed focused studies are complete: deadline comparisons (10/15/20/30/60 minutes), baseline/closure at 10 minutes with intelligent allocation/routing and fleets 1–6, and three routing policies under that closure at fleet 4. **1,075 controlled condition evaluations = 245 fresh runs + 830 verified recorded reuses**, plus the usage-evidence replay. Robust minimum fleet across 1–10 is 5,3,2,2,1 for those deadlines. The focused closure changes the minimum among 1–6 from 5 to 4; its one-time cost can outweigh a small operating-cost improvement. Enhanced routing has favorable measured outcomes in this one disturbance, without a superiority claim. JSON/CSV, eight exact seed replays and enhanced batch/animated equality are documented in the spatial study artifacts.

The NYC Parks real-data secondary function is retained and independently source/hash/count reviewed. It informs park generation only; real robot performance remains uncalibrated. No full Manhattan geography, replacement engine or new dependency was introduced. Large demand/distribution factorial benchmarking was intentionally not run; generation/real-run integration is tested and the UI supports user-selected focused demand studies. Browser host remains unavailable, so manual layout/scrolling, mission generation/robot selection, optimization/cancellation, charts/replay, editing/A/B, exports and responsive desktop QA remain unverified manually. The real instruction-manual recording and final slide deck remain deliverables. Prior milestone test/result paragraphs describe their dates; current Phase 4 verification is reported below.

Current Phase 4 verification: **140/140 tests pass**, no failures/skips; all1,075 focused records plus eight exact replays and enhanced fast/animated equivalence pass their audit; the original200 records and nine replays still pass. Production build succeeds; Pages checks pass for **78 files /46 modules**. Local preview remains available. Manual browser QA, actual video and final deck are still pending; no deployment was performed.

## Phase 5 final compliance review

No original assignment PDF/DOCX or separate grading rubric was found in the repository. This review checks the user's supplied requirement list and the existing semantic model/tests; it is not certification against an unseen rubric. Earlier “Complete” rows mean implemented with model/automated evidence, not manually reviewed browser behavior.

| Requested requirement | Current evidence | Remaining gap |
| --- | --- | --- |
| Semantic spatial model | `environment.js`, `terrain.js`, four layers and `SEMANTIC_MODEL.md` | Real physical/economic calibration is absent |
| Two notions of location | `locations.js`: grid pose and offsets from a discovered remembered landmark | Unknown references remain explicitly unknown |
| Two notions of distance | Manhattan lower bound versus known obstacle/cost-aware route and actual steps | Grid cells are not measured meters |
| Two agent types | Explorer discovery and Courier package/depot goals | No robot-to-robot communication is claimed |
| Limited perception | Range/cone, near awareness, occlusion and observed occupants | Desktop visualization needs manual review |
| Spatial memory | Private remembered terrain/semantic places, no unknown-space planning | Partial knowledge can fail within a finite deadline |
| Landmark recognition/reuse | Observed semantic identities, orientation goals and retained trip associations | Not a trained visual-recognition model |
| Goal-directed behavior/planning | Public delivery tasks, observed weighted paths, frontiers and adaptive decisions | Heuristic local decisions, not global optimality |
| Multi-agent occupancy | Observed/recent occupancy avoidance plus exclusive physical moves | Congestion and late returns remain possible |
| Obstacles and affordances | Buildings, closure/crowd costs, accessible depots/doorsteps/parks | Costs are illustrative |
| Multiple environment options | Editable snapshots, valid variations and four spatial interventions | Final focused study tests one closure, not all city designs |
| Performance comparison | Matched seeds, feasibility, real package/return times/costs/Pareto | Five-seed frequencies are not confidence guarantees |
| Environment selection/iteration | Human Select A/B, immutable recorded results, next-baseline lineage | Session archives require export before reload |
| Qualifying real-world data | Documented NYC Parks category-count input with source/hash/count audit | It does not calibrate real NYC delivery performance |
| Presentation-ready demonstrations | Three stable recorded study/configuration/seed entry points and factual decision pause | Actual video and final slide deck are not produced |
| Browser and publication | Build/path checks and automated mode/demo workflow tests | Manual browser QA blocked by unavailable host; publication not authorized |

The closure threshold is especially sensitive: fixed-fleet seed 5 delivered all packages in A, reached its final depot at 599.6 s, but missed the **garage-staging completion** criterion at 600 s. Its existing 60-minute control completes at 600.4 s; B completes at 573.2 s. This observed 0.4-second threshold edge explains why the robust minimum changes in this sample. Different trajectories/sequences/conflicts are recorded, but a unique upstream causal mechanism is unresolved. Do not present “closing roads reduces fleet requirements” as a general finding. See `docs/CLOSURE_INVESTIGATION.json`.

Final Phase 5 verification: **144/144 tests passed**, no failures/skips; all five existing experimental audits pass, with recorded replay/animation checks and preserved source evidence. Production build and Pages base-path checks pass (**82 files /48 modules**). Work-mode/demonstration DOM checks do not certify browser CSS, console or network behavior. Remaining final submission gaps: original rubric confirmation if supplied, manual browser checklist, actual instruction video and final slide deck. Publication is technically prepared, not approved or performed.

## Phase 6B evidence and remaining real-world gaps

Optional Real City now uses a bounded Morningside Heights extract: 96 source footprint/roof-height features, 12 sidewalk and 19 roadbed polygons, 164 historical census trees, a 1 m metric grid, inferred building-access points and the existing simulation/optimization engine. Abstract City and its measurement archives remain separate. See [Phase 6B report](docs/REAL_CITY_IMPLEMENTATION.md) and [source/operating guide](data/real-city/README.md).

Real physical clearance, metric movement, perception-only map learning, deterministic stepping, geometry alignment, scene/style state preservation, undo and environment-context restoration have automated coverage. The actual eight-run Real validation retains 0–9/10 delivered packages and zero fully completed missions at 30 minutes; these are finite-deadline failures, not calibrated real-world findings. Conservative sidewalks and existing coordination/search limitations remain explicit.

The previous “grid cells are not measured meters” gap still applies to Abstract City; Real City has a documented metric coordinate/physical adapter. Remaining Real gaps: surveyed crossings/ramps/entrances, continuous terrain, present-day infrastructure validation, LoD2 roofs/exact facade details and robot/economic calibration. Browser host access is unavailable, so actual visual acceptance and screenshots remain outstanding. Original-rubric confirmation, video and slide deck remain final-submission work. No new publication is authorized or performed.

## Phase 6C update

All eight original Real failures replay exactly and remain unchanged. Static network analysis shows all five frozen mission addresses reachable, while 80/91 total candidates are outside the depot component and five buildings lack a candidate. End-state evidence distinguishes unobserved goals from occupancy-blocked remembered routes. Versioned observed-link frontier/yielding fixes, stamped search arrays, physically scaled perception and designer-only connectivity/entrance/clearance overlays are implemented.

Twenty controlled Real runs preserve the original addresses, seed, service/cost settings and 30-minute deadline; individual-robot controls explicitly remove only Explorers. Seven missions fully complete, with other failures and regressions retained. Conservative versus explicitly hypothetical crossing networks are reported separately. Thirty-eight official ramp points were acquired but no verified continuous crossing polygon was found; no all-roadbed pedestrian access is inferred. See [Phase 6C report](docs/REAL_CITY_6C_REPORT.md).

Procedural architectural/streetscape refinements and collision-aware robot cameras are implemented on the original geometry. Browser service access remains unavailable, so no screenshots or manual WebGL acceptance are claimed. Physical/economic calibration, surveyed continuous crossings/entrances, current infrastructure, terrain, exact architectural surveys, robust multi-robot completion, final video/slides and original-rubric confirmation remain limitations/submission work. No commit, push or deployment was performed.

## Phase 6D update

A vector/raster topology audit, conservative grid-backed graph, private observed graph, opt-in hierarchical navigation, local coordination/reservations, single-depot diagnostics and synchronized Analytical/Urban overlays are implemented. Every source graph edge maps to a legal swept grid route; no missing crossing or raster gap is silently connected. The source model has 12/2 vector components versus 102/90 raster components, revealing large discretization contributions.

Five-seed studies retain 35 actual runs across 45 logical comparisons. Grid/hybrid each fully complete 1/5 navigation seeds; the chosen alternative depot achieves 2/5 against 1/5 at the original; neither network has a fully reliable fleet within tested R1–R2. Results do not establish a general planner improvement, an optimum depot or a minimum fleet outside that bound. All original measured archives are preserved. [Phase 6D report](docs/REAL_CITY_6D_REPORT.md).

Remaining requirements/limits include browser visual and interaction QA, finer-grid/chunked topology work, reliable multi-robot completion, surveyed continuous crossings/entrances/terrain and physical/economic calibration. Architectural detail is preserved rather than redesigned. Final video/slides and original-rubric confirmation remain final-submission work. No commit, push or deployment occurred.
