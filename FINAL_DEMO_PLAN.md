# Final demonstration and recording plan

Research question: **How do different spatial configurations influence the navigation, learning, and performance of autonomous agents?**

This is a recording plan, not a claim that a video or presentation has been produced. Record the actual running application and measured results. Do not splice different conditions into an apparent matched experiment.

## Prepare

1. Run `npm start` and open http://127.0.0.1:4173. Use a desktop viewport such as 1440 × 900. The compact, colorful rectangular map is the world; it is schematic, not Manhattan GIS.
2. Open Editor and Knowledge briefly. Show that panels float without resizing the map. Close a panel to keep the recording readable.
3. Use four agents, seed 1, sight 6, landmarks enabled, 480 simulated seconds and 16× speed for the presets. Uncheck Fast calculation for visible live behavior, or explicitly explain when skipping playback.
4. Use Export study JSON to retain maps, exact changes, matched conditions, lineage and actual completed-trip records. Save environment JSON separately if needed. Study archives are downloadable evidence, not a supported import format; live sessions are not automatically persisted.

## Instruction-manual segment, about 2–3 minutes

1. State the research question and designer role: change space, then observe autonomous agents.
2. Show roads/buildings/parks/construction/crowds/destination colors. Explain costs and opacity as semantic properties, not color-based rules. Costs/time are model assumptions, not real measurements.
3. Paint a road, add a valid destination and drag a rectangle. Undo/redo, regenerate from a seed and reset changes. Point out that markers do not overwrite static terrain and new starts/goals require walkable cells.
4. Play/Pause/Step and show speed, Fit Grid, wheel zoom and Space-drag pan.
5. Select an Explorer. Show known versus unknown cells, limited vision, a remembered landmark, its planned route and actual trail. Show global column/row and offsets relative to that remembered landmark.
6. Select a Courier with a remembered destination. Read Manhattan distance and known route steps/cost. Unknown space cannot be used by the planner.
7. Switch All Paths, Landmark Heatmap and Shared Knowledge. Explain that the last mode is overlap of independent memories, not communication.

## Environment design and iteration segment, about 2–3 minutes

1. Save current as A. Duplicate A → B. Add a small construction or crowd treatment without blocking starts/missions.
2. Run matched A + B. Explain identical types/counts, starts/headings, assignments, seed, sight, duration and empty initial memory. The displayed world changes to the actual running scenario.
3. Compare success, mean successful time, route length, weighted cost, Explorer coverage and replans. A lower mean based on fewer successes is not automatically better; zero successes have no mean time.
4. Use Show A Paths, Show B Paths, Overlay A/B and Show Changed Cells. Cyan solid is A; pink dashed is B. The overlay explicitly uses B terrain. Optionally compare discovered cells and remembered places. Inspect per-cell sensing/entry counts, first-sensing times and actual metric changes. Return to Live World before editing. View A/B maps and actual paths. Distinguish an observed outcome from a causal explanation or general claim.
5. Select A or Select B using the measured tradeoffs. Click Next Iteration: the selected map becomes A, with its source measurement and original controlled conditions retained. Duplicate/edit B or Generate 2–3 Variations. Run B and repeat. Open Experiment History; inspect an earlier A, B and overlay, then Return to Current Iteration. Show earlier results and decisions surviving selection and later edits.
6. Export study JSON for evidence. Editing during a study cancels unfinished results; changing the generator/grid/region requires a new A.

## Three final experiments and an additional closure validation

Open Knowledge → Experiment presets, select the preset, Load demonstration A/B pair, then Run matched A + B. Loading sets seed/count/sight/strategy/duration and keeps previous archives. These are 40 × 28 abstract testbeds. Use the same prescribed conditions for comparisons; use additional seeds for broader conclusions.

### Experiment 1 — Shortcut

- A has a street loop around a blocked central band. B opens a two-cell-wide cross-block connection.
- Compare a selected agent's Manhattan distance with its known least-cost steps/cost. Inspect B's actual paths and treatment-cell visits to verify use, rather than inferring use from appearance.
- Compare delivery time, route length, success and first/later task times. A geometrically shorter connection can increase exploration or interaction and need not improve total time.

### Experiment 2 — Congestion

- Both maps have the central route. B changes part of that route to crowd terrain with base cost 2.5; the normal map uses road cost 1. There are no extra pedestrians in this preset, isolating the terrain-cost intervention.
- Observe which cells are sensed, when agents replan, whether a bypass is used and how actual route length differs from weighted cost.
- Costs are last observed; agents are not told the hidden location of the crowd treatment. Completion times and rerouting are measured, not scripted.

### Road Closure Test

- Both maps start with a connected central route. B blocks four central road cells while preserving the upper/lower bypasses.
- Run matched A+B. Show Changed Cells and Overlay A/B on B terrain. Read the recorded A entries versus zero B entries at the closure, and compare actual completed routes and metrics.
- A path crossing orange B terrain belongs to A; it is not a B collision. The preset does not prescribe a slower B result.

### Experiment 3 — Landmark

- Both maps share static terrain and task locations. B adds eight semantic orientation landmarks.
- Explorers choose discovered, unvisited orientation landmarks as goals when Use Landmarks is enabled, then can reuse visited places on frontier routes. They never receive hidden landmark coordinates.
- Compare landmark discovery, Explorer cost/coverage, actual plans, replans and repeated courier tasks. New landmarks need not improve courier time; this preset chiefly tests landmark-guided exploration and resulting interactions.
- Optionally use the separate retention experiment or rerun with Use Landmarks off, capturing a fresh A to make the different strategy explicit.

Explain Replans as actual changes to unfinished routes; show separate initial plans, path searches and no-route diagnostics. Do not describe thousands of routine searches as thousands of route revisions.

Headless reproduction of the same model:

```sh
node scripts/run-experiments.mjs
node scripts/validate-ab.mjs
node scripts/validate-iterations.mjs
```

Actual seed-1 outputs, conditions, changes and completed trips are saved in `docs/experiments/results.json`. Present those as one measured run, not as a guaranteed outcome or a statistical finding. Recompute after code changes before presenting.

## Secondary-data segment, about 30 seconds

Show Editor → Use NYC park-type ratio and the linked source/method. Explain 66 Neighborhood Park records / 396 selected Manhattan property records = 16.7% optional random park-block chance. Enable it, generate with a saved seed, and show abstract source/provenance in exported JSON. Explain that this transformation is a modeling choice, not land-cover measurement, GIS geometry or real-world performance.

## Suggested presentation diagrams

1. Semantic stack: static terrain, saved placements/runtime occupants, semantic goals and temporary overlays.
2. Observe → remember → plan → move → update loop. Show the host sensing/physics boundary and no direct hidden-map arrow into planning.
3. Two location frames: absolute grid axes versus an agent's offsets from a discovered landmark; unknown landmark means no relative reference.
4. One source/target pair with a Manhattan lower bound, an obstacle detour and a higher-cost short route.
5. A/B fairness diagram: identical cohort/seed/tasks/empty memory/duration, different environment, actual measured outcomes.
6. Scenario lineage tree: selected parent → next A → three sibling variations, each with its own map, conditions and results.
7. Data provenance diagram: NYC property records → category counts → assumed probability → abstract blocks; no imported geographic shape.

## Finish honestly

Show the selected environment and explain why you chose it, considering both success and time. Note single-seed limits, discrete cell/unit assumptions, possible deadlocks, and no agent communication. The video and final slide deck still need to be recorded/authored by the presenter; the available browser host could not be used for interactive layout QA in this implementation session.

## Current Phase 4 primary demonstration — about 5 minutes

Use http://127.0.0.1:4173 at a desktop viewport (e.g.1440×900). This is a plan, not an existing recording. The browser access host was unavailable during implementation; manually check scrolling/layout and interactions before recording. Keep the map visible and close unused panels.

1. **Define and observe (45s).** Delivery Mission:30 households/60 packages, capacity 5, seed 1, two fixed Explorers. Show synthetic demand, service/cost assumptions and independent unknown initial terrain. Start visible playback, select a Courier, inspect cargo, known obstacles, current plan/actual path and remembered landmarks. Select Decision policy for a separate demonstration of actual alternatives/scores; do not splice it into a baseline experiment.
2. **Deadline sensitivity (60s).** Fleet Optimization → Load measured Phase 4 focused studies (on-demand approximately 63 MB). Select the deadline study and show minimum robust-feasible fleet 5/3/2/2/1 at 10/15/20/30/60 minutes. Explain that final package delivery and full depot/garage return differ. At 20/30 minutes, minimum fleet 2 is not the cheapest solution (fleet 3 is cheaper). Each recommendation uses five matched seeds and its own condition; no pooled deadline winner.
3. **Spatial design (60s).** Choose the focused A/B studies. Show three construction cells at columns 3,6,8 / row 36, selected from actual seed 1 Courier usage. Explain fixed households/packages/starts and alternative routes. At the same fleet 4, reliability changes 4/5→5/5, but distance and operating cost rise. Among tested fleets 1–6, minimum feasible changes 5→4. Show operating versus one-time design cost: B's 900.7328+15=915.7328 combined versus A 903.58 at their respective cheapest feasible solutions. Do not imply closures inherently improve performance.
4. **Policy evidence and replay (60s).** Choose the disturbance-policy study (four robots, intelligent allocation). Baseline/intelligent/enhanced full-mission success 3/5,5/5,5/5. Costs 913.1108,900.7328,879.1816; waits 53.36,57.92,41.60 robot-seconds. Baseline still delivers all packages but misses two returns. Select a specific recorded seed and replay it; show actual decision evaluations and the exact-match verification. Describe favorable observed results for this disturbance, not proof of universal superiority.
5. **Choose and iterate (45s).** In Spatial Design explicitly Select A or B based on tradeoffs. Verification carries one real measured seed into the existing A/B baseline while fleet summaries stay retained. Duplicate A→B, paint/refine an intervention, run and use existing Select/Next Iteration/history. Show results export. Demand Study supports focused Low/Medium/High and spatial distributions, but no full demand factorial benchmark is claimed.
6. **Data and limits (30s).** Show the documented NYC Parks secondary function (66/396 category records, retained November 18 snapshot and November 28 source check). It informs park-block probability only. The map, household demand, time/cost coefficients and robot policies remain abstract/un-calibrated. Close with the research question and the recorded tradeoffs, plus five-seed, finite-time, physical-scale and browser-review limits.

Evidence files: `docs/SPATIAL_STUDIES.json`, `docs/SPATIAL_STUDIES_RUNS.csv`, `docs/SPATIAL_VALIDATION.json`. There are 1,075 condition evaluations but only 245 newly simulated comparison runs;830 safely reused completed controls are explicitly marked, not independent new repetitions. Reproduce with `node scripts/run-spatial-studies.mjs` then `node scripts/validate-spatial-studies.mjs`. The actual video and final presentation still need to be produced; no published demonstration is claimed.

## Phase 5 presentation sequence and recording script

Research question: **How do spatial design, limited knowledge and delivery requirements change robot behavior and feasible fleet size?** Use the five modes in order: Mission, Simulation, Optimization, Spatial Design, Results. This plan and the measured records are ready; no screenshot, video recording or slide deck has been fabricated.

Suggested slide sequence: research question → semantic layers and two locations/distances → observe/remember/plan/move mechanism → matched fleet/seed feasibility method → deadline findings → fixed-fleet spatial tradeoff → limitations/future data. Draw the private-observation boundary explicitly. “Shared Knowledge” is a designer view of independent memories, not communication. Real park-property counts inform abstract generation only.

### Demo 1 — How Many Robots? (about 60 seconds)

In Results choose Demo 1 and the deadline. It loads precomputed measured data once, then selects the stable `deadline` study, minimum-feasible configuration and seed 5. Keys are `deadline-10|5:intelligent:intelligent`, `deadline-15|3:intelligent:intelligent`, `deadline-20|2:intelligent:intelligent`, `deadline-30|2:intelligent:intelligent`, and `deadline-60|1:baseline:intelligent`. Click Replay Selected Scenario for actual motion, not a mean path. State: “With all packages **and garage returns** required in all five matched seeds, the tested minimum is 5,3,2,2,1. The cheapest fleet need not be the smallest.”

### Demo 2 — How Does a Robot Think? (about 60 seconds)

Results → Demo 2 selects `intelligence`, `4:intelligent:decision`, seed 1, robot C-2. Replay starts with empty memory and an individual knowledge view, then pauses after the recorded 26.2-second decision. Read the actual alternative-time/movement-cost/score table and selected reason. State: “The robot evaluates what it has observed; the unfamiliar terrain is not given to its planner. These are heuristic estimates, not predicted ground truth.” Resume to complete the exact replay check. The event and all alternative calculation values are recorded in `docs/PRESENTATION_DEMOS.json`; do not invent a better route or extra reasoning.

### Demo 3 — How Does Spatial Design Change Performance? (about 90 seconds)

Results → Demo 3 reconstructs and verifies `spatial-a` and `spatial-b`, configuration `4:intelligent:intelligent`, seed 5. Spatial Design displays their actual A/B overlay and three changed road cells; cyan solid is A and pink dashed is B on B terrain. Use Show A Paths/Show B Paths, or Results → Replay A/B for animated runs. The side-by-side fleet studies compare matched five-seed results. State: “At four robots A returns successfully in four of five seeds and B in five of five, while mean distance and operating cost rise. A's final garage return in the recorded longer control is 600.4 s—only 0.4 s beyond the strict cutoff. We have not isolated a unique deeper cause. This is a threshold-sensitive measured result, not a universal closure benefit.” Show the minimum tested fleet 5→4 and B's one-time 15-unit charge; combined cost is higher than A's cheapest feasible solution. Choose an environment explicitly, then demonstrate Duplicate A→B and Next Iteration with saved evidence.

### Short instruction-video voiceover (about 90 seconds)

“Open Mission. Set households, packages, Couriers, capacity and deadline. Advanced strategies and service assumptions are optional. Generate Mission freezes the addresses and assumptions; if the form changes, generate again. Start Delivery switches to Simulation. Pause or resume from the fixed controls, select a Courier and toggle its knowledge. Solid paths show movement; dashed paths are plans. Household completion means every package for that household arrived.

Open Optimization. Choose fleet range, repetitions and reliability. Deadline and Demand studies separate their conditions; results never pool them into a winner. Run or cancel; completed measurements remain available. In Spatial Design prepare B or use Map tools, keep the workload matched, and compare operating cost, reliability and the separate design charge. Select A or B yourself and continue the existing iteration workflow. In Results load the measured demonstrations, choose a recorded seed, replay and export JSON/CSV. Data & Assumptions explains what is real source data and what is a simulation assumption.”

### Manual browser QA checklist — required before recording/publication

Browser inventory was attempted again and returned no browsers/apps because the access host is unavailable. **None of the following manual browser checks is claimed passed.** Automated DOM/engine checks cover their stated scope only.

Run every row at **1280×800** and **1440×900**, with developer-tools Console and Network open (preserve logs). Record pass/fail, browser/version and any error/request URL.

| Check | Action | Expected visible result |
| --- | --- | --- |
| Navigation/layout | Visit all five modes, use arrow keys, open/close Map tools | One selected mode, relevant sections only, stable map dimensions, readable labels, no overlapping controls |
| Panel scrolling | Scroll Mission, Simulation, Optimization and Results independently | Mission Generate/Start, Simulation clock/Pause/Resume and active calculation controls remain accessible |
| Mission | Generate default mission; edit a field; regenerate | Pending households/packages; form-change notice; no run before Start |
| Playback | Start, Pause, Resume, change speed, Reset | Correct time/state; paused time stable; reset preserves frozen demand and clears measurements |
| Robot knowledge | Select C-2, toggle individual knowledge and actual/planned paths | Unknown terrain hidden; factual cargo/decisions; clear solid/dashed trajectories |
| Assumptions/help | Open Data & Assumptions and Quick Start | Source and assumptions distinguished; dialogs scroll and close; focus stays usable |
| Optimization | Run a small Quick Test, cancel midway, view results | Progress/current condition; completed rows retained and incomplete label; controls unlock |
| Measured loading | Load focused evidence twice | Loading feedback; one archive copy; no duplicated study history; precomputed label |
| Charts/replay | Filter, sort, click a Pareto point, choose a seed and replay | Correct configuration, no averaged path; verification message after completion |
| Demo 2 | Load and reach its decision pause; Resume | C-2's actual 26.2 s alternatives and selected reason; completed replay matches |
| Spatial editing | Prepare B, paint/rectangle/erase, Undo/Redo | Changes target correct layers; map remains rectangular; frozen A unchanged |
| A/B selection | Load Demo 3, inspect changed cells/A/B paths, Select, Next Iteration | Exact recorded seed-5 paths; measured lineage and previous results retained |
| Export | Export environment JSON and measured JSON/CSV | Download opens; metadata/seed/values match visible result; no missing values invented |
| Network/console | Review startup, worker execution, data loads and interactions | No uncaught errors, failed module/worker/style/data requests, root-path escapes or MIME errors |

The 63 MB measured archive loads only on request; document observed load time without presenting it as a simulation-time measurement. The publication build/path check does not replace this checklist. The actual video and final slide deck remain to be authored after manual review.
