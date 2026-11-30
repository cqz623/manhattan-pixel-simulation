# Manhattan Delivery Lab — semantic spatial model

Research question: **How do different spatial configurations influence the navigation, learning, and performance of autonomous agents?**

This document maps the supplied project requirements to implemented behavior. The referenced final-submission PDF and two visual-reference images were not included among the accessible attachments, so this is a checklist against the supplied text, not a claim of PDF compliance.

## Space, layers and truth

Space is a compact, orthographic **128 × 72 abstract pixel city**, using the original seeded Manhattan-inspired generator. An index is `row × width + column`. Square cells and a single camera align static geometry, entities, landmarks, remembered cells, plans, trails and heatmaps. Connected orthogonal streets surround rectangular blocks, parks, construction and crowd zones. The layout is schematic, not real Manhattan geography; the application does not import or require GIS assets. The entire grid is active initially, with optional custom subareas retained.

The editable scenario has four layers:

1. **Static**: one primary terrain per cell.
2. **Dynamic**: saved robot/pedestrian placements. Runtime positions are separate objects; movement never overwrites static terrain.
3. **Semantic**: depot, delivery destination, charger or generic landmark over underlying terrain.
4. **Overlays**: temporary road closure.

Abstract parks are traversable with profile-specific costs. Optional `access[index]` and `rules.parkAccess = 'marked'` remain supported for previously saved scenarios; access-only edits remain undoable. The restored default does not require an access mask or geographic data.

`terrain.js` centralizes passability, opacity, temporariness, base movement preferences, occupancy costs and memory descriptors; `environment.js` adds layered objects. Colors never determine behavior.

| Semantic category | Display | Movement / perception |
| --- | --- | --- |
| ROAD | Black | Unit cost, open sight |
| BUILDING | Bright blue | Permanently impassable, occludes sight |
| PARK | Green | Traversable in the abstract city; visitor/explorer and courier costs differ |
| CONSTRUCTION | Orange-red | Blocked by default, or high-cost according to a saved rule |
| CROWD_ZONE (`crowd`) | Pink | Base cost 2.5 by default, configurable 1–8; detected occupants add cost. Congestion preset uses base 2.5 without extra pedestrians. |
| DEPOT | White D | Pickup affordance, discoverable landmark, does not open blocked terrain |
| DESTINATION | Yellow diamond | Delivery affordance and discoverable landmark over walkable terrain |

Water and static obstacles are blocked; obstacles also occlude. Sidewalk/open/slow terrain, chargers and the original visitor game remain compatible with earlier scenarios. Destinations or depots painted on a blocked cell stay inaccessible; the editor does not silently clear buildings.

## Two notions of location

**Global**: the agent's own integer column/row in the rectangular simulation grid. The abstract default has no geographic coordinates. Coordinate conversion remains available for compatible imported scenarios, without exposing hidden terrain.

**Relative / semantic**: offsets north/south/east/west of a remembered depot, or the nearest remembered landmark if no depot is known. Adjacency to a park is reported only from remembered neighbor cells. Without a remembered reference, the relationship is unknown. Both are shown in the Agent Inspector. Geographic transforms use metadata only, and active-area zoom never renumbers the grid.

## Two notions of distance

For the selected agent and a remembered delivery destination:

- **Manhattan distance** = `abs(dx) + abs(dy)`, ignoring obstacles; cells, not meters.
- **Known traversable route** = weighted Dijkstra through remembered, passable cells within the known operational area. The UI reports both the number of cardinal steps along the least-cost route and its summed movement cost. Least cost need not mean fewest steps.

Unknown cells cannot be traversed by the planner. No known route is different from zero distance. Only remembered destinations appear in the read-only distance selector. The selector does not command an agent.

## Agents and learning sequence

The abstract-city game alternates **Explorer** and **Courier**, 2–10 total agents, initially four. Each has independent memory. Legacy schematics can still use Visitor/Courier with charging missions.

**Explorer** selects reachable observed frontiers to discover unknown space and landmarks. With Use Landmarks enabled, discovered, unvisited generic orientation landmarks become known-map goals; physically reaching them changes the next scan and frontier planning. This makes landmark configuration influence actual decisions, rather than only visualization. It avoids known obstacles, rotates to scan when needed, and can use a previously visited landmark on a frontier route as an orientation waypoint. It records real movement and coverage; it does not fabricate delivery or tour completions.

**Courier** starts an assigned delivery attempt, discovers/reaches its assigned depot, then delivers to its assigned destination. Dispatch provides opaque task/place IDs, not coordinates. It explores frontiers when the place or connecting route is unknown. After delivery it repeats with accumulated knowledge, up to four tasks per courier in the default game. Completed couriers yield locally to keep mission cells accessible. Travel cost remains measured; the simplified Explorer/Courier game has no charging/inventory mission. Legacy battery behavior is retained only for legacy Visitor/Courier scenarios.

Each 0.2-second step follows:

**PERCEIVE → REMEMBER → PLAN → MOVE → UPDATE**

- Perception: default six-cell range, approximately 100° forward cone, immediate awareness within 1.5 cells, supercover wall/corner occlusion. The active area is a known operational boundary.
- Memory: nullable known-cell records with timestamps, unknown cells, obstacles, last-observed temporary conditions and costs, discovered landmarks, inferred intersections, walked landmark connections, visited cells, plans, actual trails and completed deliveries.
- Planning: weighted known-map Dijkstra, frontier exploration and observed-occupant avoidance; no hidden free-space assumption.
- Movement: cardinal steps whose credit accrues according to profile speed and remembered movement cost. Host physics checks actual passability/exclusive occupancy. Blocked moves trigger sensing/replanning, not hidden rescue routes.
- Update: actual arrivals, visited landmarks, walked connections, trip time/distance/cost, and completed task records.

Buildings can hide both geometry and pedestrians. Crowd planning costs count only detected occupants, excluding self; hidden people do not leak through congestion estimates. Pedestrians use seeded independent motion. Agents wait, sidestep or backtrack based on local observations; they neither overlap nor teleport. Constrained one-cell deadlocks can remain unresolved.

## Retention, edits and partial observability

With **Use Landmarks** on, couriers retain semantic place locations and walked associations across trips; reuse requires an actual later-trip route to a previously remembered place. With it off, each next trip forgets place locations/associations and search coverage, while retaining terrain and last-observed conditions. Current trips retain their starting condition. Explorers consult the toggle for future orientation-goal and landmark-waypoint choices; their single exploration run retains sensed terrain and place records.

Cell, access and rule edits update simulation truth while preserving active paths and memory. No global invalidation or task reassignment alerts an agent to an unseen edit. Changed values enter memory only when sensed; a real rejected move is also a legitimate physical signal. Newly sensed off-route connections can improve a known route, but unseen connections cannot. Robot painting edits future start positions; it does not move a live agent. Region changes, scenario replacement, and Reset begin a fresh run. In-place design presets are one undoable cell edit and retain live memory. A/B studies always use a fresh run. No inter-agent communication is implemented.

Host access to complete geometry is limited to source preparation, demo authoring, start placement, collision validation, rendering, aggregate evaluation and variation feasibility checks. `agent.js` and `pathfinding.js` consume memory/observations only. Valid-route checks never copy terrain into agent memory.

## Visualization

All modes use the same grid/camera; controls and panels overlay a fixed canvas.

| Mode | Actual measured data |
| --- | --- |
| No Layer | Editable semantic map and runtime occupants |
| All Paths | Cumulative actual cell arrivals, normalized to the current maximum; no spawn/plan counts |
| Landmark Heatmap | Distinct active agents currently remembering each discovered place |
| Shared Knowledge | Number of active agents whose remembered terrain/access/closure/base costs match current truth |
| Individual view | Unknown veil, dim remembered terrain, visible-cell tint, remembered landmarks, dashed plan and solid actual trail; only sensed other occupants |

Shared Knowledge means overlap, **not communication**. Overview rendering caches one raster pixel per cell; close zoom uses detailed glyphs and cell overlays. Aggregate animation can refresh every four simulation ticks; paused views use exact current data. Static overview pixels are reused until invalidated. Runtime occupancy/trails remain separately rendered.

## Measurable performance

**Average Successful Delivery Time** is the arithmetic mean of completed courier trip durations in simulated seconds, from the start of each attempt through pickup/search/travel to arrival. It includes exploration, waiting and recovery; it is not a real-world ETA.

**Success rate** is completed deliveries / the fixed assigned task budget, including tasks not yet attempted at the deadline. Zero successes produce `—` delivery time, not zero. In a legacy unlimited live run, the denominator is attempted tasks; A/B always uses a fixed workload.

Additional measures:

- Average route length: mean actual moved cells per completed courier trip, including search and pickup.
- Explorer coverage: union of Explorer-known cells / all active-area cells. Courier observations are excluded from this measure. All-agent coverage remains separately available. Both include observed blocked cells and water. This measures knowledge coverage, not percent of traversable cells visited.
- Replans, metric version 2: replacement or abandonment of an unfinished route after a sensed obstacle, a different strictly cheaper informed route, an active goal change, an occupancy conflict or a rejected physical move. Initial plans and normal frontier/task continuations are separate; identical computations and failed searches do not count. Path-search diagnostics and reason/time/old-route/new-route event records remain available. Counts include Explorers and Couriers.
- Landmark discovery: distinct IDs ever discovered by run participants, including inferred intersections and observed temporary barriers.
- Weighted travel cost: sum of actual entered-cell traversal costs, including the configured base and actual local congestion, separately accumulated from geometric steps and legacy energy effort. Completed-trip weighted cost and all-agent totals are both reported. Predicted route cost instead uses last-observed values and can differ from actual cost. Explorer cost excludes couriers.
- Average depot→target Manhattan distance: mean geometric distance between recorded pickup and completed target cells. This is a point-to-point benchmark; actual trip route length includes pickup/search, detours and recovery. Missing completed samples produce no mean.
- Actual visits, obstacle encounters, landmark reuse, per-agent/trip histories and incomplete tasks are also recorded.

Within a run, later deliveries can use previously acquired terrain and landmark knowledge. No decreasing-time rule, learning multiplier, neural model or fixed performance improvement is built in. Learning is empirical memory accumulation; congestion and exploration can make a later trip slower.

## Environment A/B and variation

Run A captures an immutable scenario plus a cohort plan. The plan freezes agent IDs/types, starting cells/headings, assigned pickup and task IDs, seed, sensing radius, count, landmark strategy, empty starting memory and fixed duration. Duplicate A into B, edit, run B, inspect measured side-by-side results, and choose a design. Added destinations in B do not change the locked tasks. Blocking a fixed start rejects B instead of relocating the agent. Editing during a study cancels its incomplete result; changing the grid or operational area requires a new baseline.

Both conditions use isolated clones and exactly the same number of ticks. Starting memory is empty in both; pedestrians get deterministic per-origin random streams. Their paths may diverge as a consequence of environment edits and interactions. Success rate ranks first, followed by lower successful-delivery time among equal-success designs. No completed deliveries means no time ranking. Single-seed results are not statistically generalizable evidence.

Changes are summarized by layer and rule; actual path and metric deltas show their observed consequences. A generated variation deterministically changes at most four unprotected terrain cells and verifies connectivity from fixed starts through required missions. It never guarantees improved behavior, grants routes to agents, or performs evolution. Construction, Crowd, Passage and Destination presets plus brush/rectangle/fill tools enable additional experiments.

## Academic requirement mapping

| Requirement | Demonstration / module |
| --- | --- |
| Semantic spatial model; obstacles; hindrances; affordances | Terrain registry, access mask, layered depot/destination and crowds |
| Two locations and two distances | Agent Inspector; `coordinates.js`, `locations.js` |
| Two agent types; goals; planning ahead | Explorer frontiers; Courier fixed tasks; known-map route preview |
| Limited scanning; partial knowledge; memory; landmarks | Perception cone/occlusion, individual veil, persistent observations |
| Multi-agent interaction | Exclusive occupancy, observed avoidance, local recovery, moving pedestrians |
| Real performance | Completed trips, success denominator, measured coverage/cost/replans |
| Multiple environments and comparison | Seeded abstract/classic generators, editable A/B, route-valid small variations |
| Real-world data secondary function | Optional NYC Parks property-type counts inform random park-block probability; no geographic shapes or street geometry enter the app |

Future phases may add explicit communication, richer perception/learning, calibrated movement, richer GIS import and multi-seed experiments. None is represented as already implemented.


## Final workflow, experiments and real-data parameter

**DESIGN → RUN → COMPARE → SELECT → ITERATE.** Save current as A captures a map plus locked cohort conditions without requiring a run. Duplicate A to B, edit, then Run matched A + B. Each runner uses an isolated clone, the same plan and an exact tick deadline; the displayed map switches to the scenario actually being evaluated. Individual runs remain available. Pausing through a modal/hidden tab changes wall-clock duration, not simulated deadlines.

The scenario archive retains each map, label, ID, parent ID, iteration, timestamp, exact cell/rule changes, actual completed result and its conditions. Editing an evaluated B makes a child draft rather than deleting the earlier result. Selecting a map and generating again captures the next iteration from that selected parent. Generator/grid/operational-area changes require a new baseline while retaining history. Export study JSON saves these records for evidence; importing study archives and automatic browser persistence are not implemented.

Generate Variations creates two or three distinct siblings by small construction/crowd treatments, an explicit passage or an orientation landmark. It protects starts/mission cells, records exact patches and requires connectivity for fixed starts, assigned goals and all active-area depots/destinations. It rejects identical maps and reports when fewer than two feasible alternatives can be found. This is manual design iteration, not an evolutionary optimizer. A valid connected map can still produce failures under partial observability and finite time.

Three validation 40 × 28 authored pairs are in `src/experiments.js`: Shortcut opens a central connection; Road Closure blocks a used central segment while preserving a bypass; Crowd/Congestion applies base movement cost 2.5 to a corridor. The earlier Landmark pair, adding eight orientation features without changing static terrain, is retained. Their seed-1 fixed-step results are generated by `scripts/run-experiments.mjs` and saved in `docs/experiments/results.json`. Outcome signs are not hardcoded. B also reports actual treatment-cell visits and observers, including Courier visits, so shortcut use is verifiable independently of its appearance.

The optional **NYC park-type ratio** takes 66 Neighborhood Park records / 396 selected Manhattan park-property records from NYC Parks Properties, snapshot 2026-11-18, and uses 0.166667 as the generator's additional random park-block probability instead of 0.11. Mapping a record-count share to that probability is an explicit simulation assumption, not observed park area, geographic distribution or access. Bounds remain null, source kind remains schematic and saved source metadata identifies the profile. The runtime data contains counts only. See [source, transformation and reproduction](data/PARK_PROFILE.md).

The interactive editor rejects new agent/goal/landmark placement on blocked cells. The underlying low-level editor's optional validation preserves compatibility with old layered-authoring scenarios; generators/variations and the application enable valid placement. Painting an obstacle over an existing goal can deliberately create an unsuccessful environment; host feasibility checks and real success metrics report it honestly.


## Retrospective A/B spatial behavior

Completed runs record actual agent movement samples (including trip number), known cells/first-sensing times, current remembered landmarks, and meaningful replan events. The renderer never synthesizes a trajectory or feeds these host measurements into agent decisions. A cyan solid trace shows A, a pink dashed trace shows B; the overlay explicitly uses B terrain. Changed cells distinguish blocked roads, crowd costs, passages, other cost changes and semantic/layer edits. Rule-only effective cost changes are also classified.

Discovered-cell/landmark comparison uses recorded individual memories, aggregated for display. Individual live-memory mode excludes designer-only remote-change highlights. Recorded views inspect saved terrain/base costs without pretending to know historic occupant costs. Editing/playback returns to the live world; view switching does not replace the editable environment or move/resize the map.

Per-cell exposure distinguishes sensing from entering, reports first-sensing times/agent IDs and actual entry counts, and compares ordered agent trails and matched completed-delivery routes. Completed-trip routes exclude post-delivery yielding. Equal route sequences can have different timing; equal rounded coverage need not imply different underlying coverage, so exact equality/deltas are reported from actual values. A multi-cell treatment is not automatically attributed to one causal cell.

Result `initialConditions` stores the actual controlled-agent starts/headings/assignments, initial known-cell counts, seed/sight/strategy and pedestrian starts. The panel verifies this metadata; intentionally changed entity placements produce a disclosed mismatch and suppress matched winner ranking rather than making a false fully matched claim. Fast batching and frame accumulation call the same fixed-step engine and are regression-tested for exact complete-result/snapshot equality.

Default crowd base cost was corrected from 1 to 2.5 in this audit. Explicit cost 1 still models an uncongested zone with no added base penalty. Earlier score records use the former assumptions and old replan definition; current results mark `replanMetricVersion: 2` and record the default crowd cost. See [audit and measured validation](docs/AB_VALIDATION.md).

## Neighborhood delivery mission extension

The mission is an opt-in fixed `ExperimentPlan.mission` over the existing environment. It does not overwrite static, dynamic, semantic or overlay cells. The free-exploration and earlier authored experiment modes remain compatible. The primary neighborhood workload is configured through Delivery Mission rather than the old repeated opaque Courier tasks.

| Entity | Recorded fields and meaning |
| --- | --- |
| Mission depot | Stable ID and road-accessible cell. Existing eligible road depots are preferred; otherwise generation chooses a free road cell. Other semantic depots remain landmarks but do not redirect the mission. |
| Household | Stable `H001…` ID, associated building cell, adjacent traversable delivery point, requested package count, assigned robot IDs, actual delivered count and completion timestamp. A large household can be split across robots/batches; it completes only after every requested package. |
| Package | Stable `P0001…` ID, household ID, one assigned Courier, status `pending → assigned → loaded → in transit → delivered`, loading/departure/completion timestamps when applicable. The ledger rejects duplicate deliveries and inconsistent loading transitions. |
| Courier | Existing spatial-agent state plus cargo capacity/IDs, assigned packages/households, remaining visit sequence, current target, service timer, operating state, working/waiting time, return count and decision events. Existing path, memory, trail, weighted cost, landmark reuse and planning diagnostics are retained. |
| Explorer | Two fixed existing Explorer agents, with their original frontier, perception and landmark behavior. Their starts/headings remain fixed when the Courier fleet size changes. They interact physically with the fleet but are excluded from Courier operating cost. |

Generation uses host geometry only to author valid addresses, connected road access and twelve staging cells that leave the traversable network connected while parked. Households have unique doorsteps adjacent to building cells, not inaccessible targets inside buildings. All households receive one package before seeded distribution of the remainder. Addresses, package IDs/demand and staging are independent of the chosen robot count and strategies for the same map/seed. Existing terrain is unchanged. Parameter combinations with fewer packages than households or insufficient valid doorsteps/staging are rejected explicitly.

The **dispatcher** receives delivery addresses and demand, and assigns each package exactly once. Baseline uses round robin. Spatial assignment evaluates capacity-sized demand groups using estimated completion time, existing workload, loading/delivery time, capacity and address proximity. It does not read global terrain or runtime occupancy. Observed memory routes supply costs when available; otherwise a labeled Manhattan address lower bound is used. Initial memories are empty, so initial estimates have no secret GIS/terrain knowledge.

**Sequencing** is distinct from task allocation and pathfinding. Baseline follows assigned household order within loaded cargo. Intelligent sequencing uses greedy nearest-next selection through observed-route estimates, with cargo demand as a tie-breaker. New observations may reorder remaining destinations when the newly preferred estimate is strictly lower. No global TSP optimum, learning algorithm, LLM or reinforcement-learning policy is claimed.

**Pathfinding** reuses the weighted Dijkstra engine over individual remembered cells. If a supplied address is not reachable in memory, a reachable known frontier is selected using known travel cost plus Manhattan distance to the public address. Unknown cells are never put in a route. Active plans persist until observed obstruction/cost change, goal change, meaningful observed improvement or occupancy recovery warrants an update. No-path retries are throttled. Each robot remembers its own observed occupants for at most 30 s, clears visible vacancies and updates re-observed positions. This conservative dynamic memory prevents repeatedly routing through a parked robot after turning away; it does not query hidden live positions. Explorers retain their existing avoidance implementation.

Robot operating states are Idle, Loading, Traveling, Delivering, Returning to depot, Replanning, Waiting and Completed. A batch begins with loading at the mission depot, contains up to cargo capacity packages, visits one or more households and ends on actual return to the depot. Couriers replenish until all assignments are delivered, then return through the depot to their own staging positions. Inactive robots keep a non-blocking staging position. Completed-batch records retain package/household IDs and actual movement cost/distance. Package completion timestamps remain separate from batch completion.

All time is simulated seconds on the existing 0.2 s clock; the UI deadline is minutes × 60. Loading defaults to 2 s/package and delivery to 5 s/package, editable and quantized to ticks. Existing Courier movement is 2.5 grid cells/s before terrain cost. No physical meter conversion is introduced. These are illustrative design assumptions, not measured operating data.

The final-package timestamp is recorded when the ledger becomes fully delivered. Feasibility additionally requires every activated Courier to return through the depot to staging by the deadline. If that does not occur, status is incomplete and feasible completion time remains null, including the case where all packages arrived but a return missed the deadline. The actual final-package timestamp, partial household/package counts and accrued costs remain visible. A/B `seconds` is the common locked deadline budget; the same early-stop condition (all returns completed) applies to both runs. Elapsed time and Explorer coverage are actual snapshots at each stopping time, not artificially forced equal.

Operating cost is activation units + movement units + working-time units. Default coefficients are 20 per activated Courier, 0.2 per actual Courier grid step and 0.01 per Courier working second. Work includes loading, service, motion, waiting and returns; waiting is reported separately without double-charging. Idle unassigned robots are not activated. The aggregate cost is computed from runtime counters, not planned route estimates. Cost per delivered package is null with no delivered sample. Feasibility is explicit and no mission winner is chosen automatically.

Mission A/B capture freezes the full plan: household/building/doorstep locations, package IDs and demand, depot, Courier count/capacity, two Explorers, all starts/headings, seed, sight/landmark strategy, allocation/sequencing, services, cost coefficients and deadline. B edits cannot block locked doorsteps/depot/starts; disconnected but individually traversable targets can produce honest failures. Route-valid alternatives protect the fixed mission cells. The archive retains actual mission ledgers, cost, decisions and spatial histories. Selected results and plans carry into the next iteration with measurement provenance. Environment JSON remains the map format; study export includes the mission evidence, with no study-import or automatic persistence UI.

Renderer household/status/assignment markers are designer-only observations of the ledger. They never feed decisions. Individual views hide unobserved household cells. A/B route comparison uses actual multi-household depot-to-depot batches; it does not mislabel them as individual package routes. Live planned paths contain observed terrain only. Existing Manhattan/known-route distances and global/remembered-relative locations remain available in the agent Inspector.

## Fleet optimization and decision evaluation

`optimization/study.js` freezes one host-authored ten-Courier template per repetition before choosing any fleet prefix or strategy. Seeds are consecutive positive 32-bit integers starting at the Mission seed (wrapping at 4,294,967,295). All twelve staging bay headings are generated after demand; Couriers use bays 1–N, Explorers always bays 11–12. Package/household IDs, public addresses, depot, capacity, service times, costs, perception/landmark settings, empty independent initial memories and geometry are identical within each seed. Existing pedestrian randomness uses its separate seeded stream. No scheduled interventions are added: `eventSchedule: []`. Geometry is snapshotted; edits during a batch do not alter it. A referenced spatial study copies its templates rather than regenerating addresses on the edited map. Individual standability is validated; failures on disconnected maps are measured rather than silently corrected.

Every job is a `FixedEnvironmentRun` / `AgentSimulation` with the same 0.2 s stepping, motion, sensing, ledger and early-stop/deadline rules as animated playback. The module worker yields between short chunks, reports completed/total/current configuration and never renders ticks. Without workers, frame-scheduled 12 ms chunks use the same model. Cancellation preserves finished records and excludes the unfinished active run. A configuration cannot qualify until all planned repetitions are measured, even if an incomplete overall study contains other fully evaluated configurations.

Full-mission success means all packages **and all depot/staging returns** complete by the configured deadline. The completion-time mean and population SD include only such runs, with an explicit successful sample count. Cost, completion fraction, distance, waiting and exploration include every evaluated run, including failures. Mean productive utilization is `(Courier working seconds − waiting seconds) / (configured Couriers × actual elapsed seconds)` averaged across runs; loading/service count as productive, inactive capacity does not. Coverage is the union of agents' currently remembered observed cells divided by active-area cells, including observed blocked cells. Explorers are not charged to Courier operating cost. Early stopping means observation durations can differ.

Default feasibility requires full mission success in 100% of repetitions. Reliability is observed requirement successes / evaluated repetitions, with available thresholds 80/90/100%; it is an empirical frequency, not a population confidence guarantee. If a user explicitly reduces required package completion below 100%, target time is the timestamp of the `ceil(required fraction × packages)`th delivered package; depot returns are then not required for that partial target. Such runs remain incomplete full missions and contribute no full-mission completion-time sample. Optimization time and its SD then refer to successful partial targets; full-mission statistics remain separate. No missing duration is imputed from the deadline or displayed as zero.

Recommendations filter feasibility first: fastest mean successful time, lowest mean total cost, and smallest fleet followed by cost/time/stable strategy key. Exact primary-objective ties are reported. Cost includes actual failed-run expenditure, including prolonged return attempts. Pareto dominance is no worse in mean time and cost and strictly better in at least one; only feasible configurations enter the frontier and equal points coexist. Results describe the best **among tested** settings. No evolutionary or global optimization is claimed.

Each run retains configuration/seed, package ledger, robot assignments, batch trips, decisions, actual metrics and an FNV-1a movement fingerprint (non-cryptographic). JSON includes frozen environment/templates; CSV contains individual numeric/boolean outcomes with empty missing values. To avoid hundreds of full cell-memory/trajectory snapshots, replay deterministically re-executes the selected seed and verifies exact metrics, ledger, robot state/decisions and movement fingerprint. The live renderer then uses that run's actual recorded movements and memory; no averaged trajectory is synthesized. Environment A/B's separate full spatial archive and manual selection/iteration behavior are unchanged. General fleet-study import, persistence and arbitrary event schedule editing are outside this phase.

The separate `decision` routing policy leaves baseline and intelligent controls unchanged. It evaluates continue, memory-only replan, loaded-household reorder, one-second observation wait when occupancy was observed, and required return when cargo/task phase permits. Unknown legs use explicitly labeled public-address Manhattan lower bounds, never hidden terrain. Known routes use observed terrain cost. Remaining estimates include loaded destinations, their service and depot return, but **exclude future unloaded batches**; they are local estimates, not a mission completion forecast. Waiting is an observation interval, not a prediction that construction or an occupant will clear. Reordering only permutes the robot's loaded household IDs; ownership and depot loading rules remain intact.

The transparent illustrative score is remaining seconds + estimated movement cost units + estimated working-time units + 2 × predicted late seconds + 5 × unknown legs. Additional detour, waiting cost, basis and each term are retained. Optional switches require an improvement greater than five score units; safety/invalid active routes bypass optional switching. Evaluations occur at most every two seconds, or on target changes. The existing perception and physical collision checks remain authoritative. The Inspector shows evaluation timestamps and all actual alternatives/selected reasons; completed evaluations persist with the robot's decision events. These weights mix illustrative numeric units and are not calibrated monetary or behavioral models. There is no LLM, RL, guaranteed improvement or robot-to-robot cargo transfer.

## Phase 4 — controlled sensitivity and spatial design

Sensitivity is a set of explicitly separated conditions over the existing engine, not another model. Each variant has its own template offset, five (or selected 1/10) seed repetitions and fleet/policy groups. Variant keys prevent different deadlines/demand distributions from being averaged together. The outer study has no pooled recommendations; each condition retains its own feasibility, qualified final-package mean/SD, full return mean, package-only completed-run count, operating metrics and Pareto frontier. Final-package timestamps can exist in failed-return runs; these contribute to package-only statistics while full-mission completion remains null.

Deadline studies copy identical addresses/package IDs, depot, starts, service/cost/perception settings and seeds, changing only deadline. Deadlines are integer 1–120 minutes, allowing the requested 10-minute condition. For baseline and intelligent policies, a completed archived trajectory that returns before a new deadline has unchanged decisions and can be reused after exact environment/plan equality checks (ignoring only deadline and normalizing the preexisting uniform-distribution default). Reuse records identify original index/deadline/source. Shortened runs that cannot finish must rerun to obtain real truncated ledgers, waiting/cost and observations. Enhanced policies always rerun: their lateness-risk term can change action ranking. No record is truncated by inventing intermediate state or amortized into an independent repetition.

Uniform demand samples eligible unique building-adjacent doorsteps without replacement. Clustered demand ranks the seeded shuffled candidates by Manhattan distance to the first sampled center; dispersed demand iteratively selects the candidate farthest from the selected set, with seeded ordering resolving ties. Every selected household receives at least one package; remaining package IDs/demand use the existing seeded generator. Requested counts and accessible points are validated before generation. Low/medium/high mean 15/30,30/60,60/120 households/packages. Within each condition, demand is identical across fleet/policy combinations. Across demand conditions, initial bay positions/headings and fixed Explorers are copied from the base templates, holding deployment constant while workload/locations change. This is synthetic authoring, not inference of real household demand.

Spatial interventions are host-only authoring operations. Road connectivity searches straight blocked corridors between existing roads and opens a checked positive-detour-saving connection. Closure and congestion candidates are ranked by actual recorded Courier trail-entry counts; old archives without those counts require a verified replay. Three construction cells or six static high-cost crowd cells are applied where possible, protecting all matched doorsteps, associated building cells, depot and twelve staging bays across seeds. Actual changes and source usage evidence are retained. Connectivity/standability checks keep alternatives available; they do not populate memories. Treatments are present from run start, learned through perception. No temporary closure-duration or synthetic event schedule is invented.

Depot relocation changes the public mission depot and its map markers while preserving household/package locations/IDs, starts/headings and final garage bays. Thus Couriers travel from fixed deployment to the new loading depot, return through it and finish at their original garage bays. This explicit fixed-garage assumption isolates depot location; it is not a depot-and-garage relocation model. The selected depot must be accessible and outside matched protected cells, at least eight grid steps from the original. User coordinate inputs select an alternative; semantic painting alone does not alter a frozen mission plan.

Design-cost categories are exclusive per edited cell: new road, removal/change of an existing closure, existing road modification, or other prior obstruction modification. Depot relocation is a separate one-time charge. Defaults (disabled) are road addition10, road modification5, depot relocation100, obstruction modification5 abstract units. Operating cost is unchanged. Combined cost = one mean mission operating cost + one design charge, with no amortization or physical/monetary calibration. Feasibility and existing operating-cost recommendations never silently change into combined-cost optimization. User selection remains explicit.

Side-by-side spatial comparisons check matched demand/configuration/starts/seeds, feasibility thresholds and tested fleet/policy matrices; mismatches are labeled rather than given a causal interpretation. Full study snapshots and individual outcomes are retained independently of selection. Select A/B re-executes one recorded seed through the fixed-step engine, verifies it and creates a measured baseline in the existing scenario archive, annotated with fleet-study provenance. It carries that individual result, not an aggregate trajectory, into the existing Duplicate/Edit/Run/Select/Next Iteration loop. All aggregate study results and earlier archive snapshots remain unchanged.

The secondary-data function remains NYC Parks Properties (`enfh-gkve`), Manhattan non-retired property records from the retained November18 observation, units=category record counts. The ratio 66/396 informs optional park-block generation probability; the borough-wide study area is explicit and no neighborhood or full-island geometry is reconstructed. A November28 live source/count/metadata review and retained source SHA are saved separately in `data/PARK_PROFILE_VALIDATION.json`; the original snapshot is not replaced. Source rows-update metadata (November25) is distinct from the saved snapshot observation date. This meets the documented real-data secondary function, not empirical calibration of robot speed, cost, traffic, demand or service. Real operating data, physical grid scale and external validation would be required for deployment recommendations.

## Final interface transparency

The five work modes are presentation state only. `workspace.js` moves existing control nodes with their original handlers; it does not create a new world, planner, memory or simulation. Mission form fields versus frozen mission inputs are explicitly distinguished. The synchronized optimization fields remain views of the existing mission settings. Simulation playback and free exploration transport are labeled separately. Current cargo/decision alternatives precede optional spatial/search diagnostics; collapsing or limiting the visible log to its latest50 events does not discard any stored decision record. Inspector disclosure state persists across rendering.

A recorded demonstration identifies source study, configuration and seed. Its replay executes the same fixed-step model and checks metrics, package ledger, robot state/decisions and movement fingerprint. The26.2-second demonstration pause is a UI playback pause after a recorded event, not a new robot action or a changed deadline. The Inspector refreshes at the pause so the displayed alternatives belong to that actual evaluation. Demo3 reconstructs two verified individual trajectories into the existing A/B archive/renderer; it does not draw an aggregate path. Recorded-study loading is deduplicated in-session; precomputed measured archives and newly created study definitions are explicitly labeled.

The five-seed closure investigation separates an observable feasibility mechanism from an unresolved causal mechanism. In the fixed four-robot seed5 pair, A's final depot arrival is599.6s and the longer recorded control's final garage completion is600.4s. The strict600s full-mission criterion therefore fails despite all packages arriving. B completes at573.2s. Assignments match; trajectories, delivery order, occupancy/waiting and replanning histories differ and are archived. This isolates the threshold-defining late garage return, but not a unique upstream explanation for why those coupled histories changed. The model's garage-return definition and0.2s discrete clock must be disclosed when presenting the result.

## Real City metric adapter (Phase 6B)

Abstract defaults and measured source records retain their original cell units. Real scenarios carry validated `urban` metadata and `grid.cellSizeMeters`. Source footprints, exact sidewalk/roadbed polygons, height attributes and raw provenance remain separate from computational cells. Runtime planners receive only observed cell traversability, costs and swept-edge link bits in their private memory. Host geometry/occupancy validation can reject unsafe moves without inserting hidden map data into memory.

Real source center and swept-edge clearances are tested against a circumscribed robot footprint plus minimum clearance. Newly authored barriers occupy full square cells; Real editor patches retain hypothetical metadata through undo/redo. Baseline vehicle roadways/unverified areas are blocked, and inferred crossings are disabled. Authored connections/widening use a separate design mask and free-space clearance, never erasing source footprints/trees. Depot interventions intentionally change a mission's depot while preserving frozen demand and starts in the referenced-study workflow.

Real delivery metrics/costs use actual grid movements multiplied by cell size, meters/seconds and metric speed. Raw internal trails/agent counters remain cell indices/steps for trace fidelity; Real metrics explicitly retain `distanceSteps`, `distanceMeters` and cell size. Half-meter synthetic adapter tests distinguish meters from steps; they are not neighborhood experimental data. UI camera/material adapters only read live state. Recorded A/B evidence uses Analytical mode. [Real City guide](data/real-city/README.md) documents source/inferred distinctions and limitations.

## Real City version 2 (Phase 6C)

New prepared Real environments explicitly select navigation version 2; historical Real definitions without that field remain version 1. A frozen mission's version is a controlled condition, checked on execution and referenced-study comparisons. Version 2 uses observed swept links when identifying frontiers and local observed-space yielding; neither algorithm receives the designer diagnostic graph. Stamped search arrays retain the same memory-only path results while reducing full-grid allocation. Sight/near-awareness parameters are meters converted at the sensing boundary. Service times stay seconds, and Courier costs use actual meters/working seconds.

Hypothetical crossing enablement changes access/link topology even when cell terrain arrays are unchanged; changed-cell comparisons now record this. Historical source tree disks are not silently inflated into square obstacles just because a non-barrier hypothetical metadata record exists. Explicit authored barriers still occupy their full square, with physical clearance.

Designer diagnostics validate all source building candidates and disclose disconnected/no-candidate buildings. Official ramp/crossing point evidence does not supply continuous accessible crossing geometry. Baseline remains conservative; only explicitly inferred corridor geometry may be enabled in the separate hypothetical scenario. Camera collision, contact shading, procedural facade/curb/paint/furniture details and HUDs read shared state; they do not update memory or move agents. [Actual Phase 6C evidence](docs/REAL_CITY_6C_REPORT.md) retains all original failures and mixed controlled outcomes.

## Phase 6D hybrid/private network boundary

`groundTruthGraph(environment)` is a designer/evaluation adapter. `knownGraph(memory)` accepts only privately observed traversable cells and locally observed link masks. Graph edges retain a valid cardinal grid path, metric length, source/sensed provenance, crossing class, clearance requirement and free-flow time. Numeric source width is a conservative center/swept-clearance bound where available; unknown private width is null. All motion is still authorized by the metric grid and physical occupancy checks. No vector connection may bridge a missing grid route.

Hybrid is opt-in through the frozen mission config (`navigation: hybrid`); existing grid policies remain controls. Known-graph A* uses local grid refinement around observed occupancy and accessible-frontier exploration toward supplied addresses. Relevant observed revisions invalidate caches; renderer graphs do not touch planner caches/state. Archived movement-confirmed connections are a subset of observed connections, not a full hidden-map reconstruction.

Optional `coordination: reservations` adds visible one-step intent messages, host arbitration and private-memory passing searches. Local-stall/oscillation counters use an explicit net-progress resolution criterion; they do not certify global deadlock freedom. Failed local searches are cached against own pose, observed revision and observed occupancy. Candidate depot diagnostics are ground truth; robots receive only the selected public depot address, not its complete service graph. Original demand/starts/garages remain fixed in the referenced single-depot workflow.

[Actual Phase 6D evidence](docs/REAL_CITY_6D_REPORT.md) separates raster artifacts, missing crossing evidence, hypothetical interventions, private knowledge limits and finite-deadline failures. Construction/intervention prices remain uncalibrated/null; operating costs are illustrative and separate.
