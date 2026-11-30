# Pixel City Spatial Simulation — Manhattan Pixel Lab

**Research question:** How many delivery robots are needed to serve a neighborhood efficiently, and how do spatial configuration and intelligent decision-making influence the delivery strategy?

**DESIGN → RUN → COMPARE → SELECT → ITERATE.**

A full-screen, editable **128 × 72 abstract Manhattan-inspired pixel city** with autonomous Explorer/Courier agents. Built with vanilla HTML/CSS/JavaScript ES modules and Canvas 2D, with no backend. Real City optionally loads a local vendored Three.js renderer.

The original compact map generator is restored: connected orthogonal black roads, blue building blocks, green parks, orange construction, pink crowd zones and yellow destinations. **This is schematic, not real Manhattan GIS data.** Abstract City does not load the full-island raster or require geographic datasets. Optional Real City uses a separate bounded neighborhood extract.

## Run locally

```sh
npm start
```

Open **http://127.0.0.1:4173**. Only Python 3 is required to serve the app; no installation/build step is needed. Alternatively run `python3 -m http.server 4173 --bind 127.0.0.1`. If this repository is already served there, refresh the existing page. ES modules require HTTP rather than `file://`.

Tests use Node.js 20+ and a development-only DOM dependency:

```sh
npm ci
npm test
```

All asset/module URLs are relative for GitHub Pages project subpaths. These commands do not commit, push or deploy anything.

## GitHub Pages preparation

Expected URL: **https://cqz623.github.io/manhattan-pixel-simulation/**. The site remains buildless; `npm run build` only copies its public files into ignored `dist/`. Verify the staged site beneath the repository prefix with:

```sh
npm run build
npm run check:pages
```

The existing `.github/workflows/pages.yml` runs tests, packages and validates the site, then publishes using official Pages actions **automatically on pushes to `main`**. Manual dispatch on `main` remains available. The production path is `/manhattan-pixel-simulation/`; existing relative asset URLs work beneath it without rewriting the application. The new delivery-mission changes are local only and have not been committed, pushed or deployed. The public site retains the previously approved version until another publication is approved. See [publication instructions and verification limits](docs/GITHUB_PAGES.md).

## Map and editing

The entire rectangular city fits the available viewport with square cells. Panels float over the fixed canvas; opening panels and changing knowledge modes do not resize the grid. Zoom with the wheel or +/- buttons; pan with Space + drag, middle drag or Pan. **Fit Grid** restores the complete map. The entire city is initially active; the existing custom-area selection and active-area zoom remain available.

Open **Editor** to use:

- Single-cell or 3/5/9-cell square brushes, click or drag with interpolated strokes.
- Rectangle fill and connected-region flood fill.
- Layer-specific erasing; dynamic entities and semantic landmarks never replace static terrain.
- Undo/redo, one action per gesture/preset/rule edit, with 60-action history.
- Seeded abstract generation and square/rectangular resolution presets; the classic schematic generator remains available.
- Construction, Crowd, Passage and Destination presets.
- Reset changes / Restore Original A or the loaded scenario; replacements are undoable.
- Save/Load JSON, preserving layers, dimensions, rules, seed, source and simulation settings. Legacy/plain-array and larger RLE scenarios remain compatible. Runtime memory/results are session-only.

Keyboard: `B/R/G/E` = Brush/Rect/Fill/Erase, `I/H` = Inspect/Pan, `F` = Fit Grid, `+/-` = Zoom, Cmd/Ctrl Z and Shift Z = Undo/Redo. Arrow keys select a cell; Enter applies the current edit tool.

Abstract parks are traversable at configurable costs. New agent/landmark/depot/destination placements require walkable cells. Buildings and blocked construction prevent movement; construction can alternatively impose high cost. Crowd cost combines a configurable base (default 2.5, range 1–8) with detected nearby occupants. The Congestion preset uses base 2.5 without added pedestrians. Depots/destinations are semantic landmarks over walkable terrain. Robot painting changes saved starts for the next reset, not live positions. Terrain/rule edits preserve agent memory and enter it only when sensed.

## Neighborhood delivery missions

Open **Delivery Mission** in the top toolbar. The existing rectangular map, editor, free exploration, Explorer/Courier knowledge views, environment presets and A/B history remain available.

1. Configure households, total packages, Couriers, cargo capacity, deadline, seed, allocation and destination sequencing. Every household must request at least one package, so total packages must be at least the household count.
2. Click **Generate Mission**. This creates reproducible IDs, building-associated doorsteps, package demand, a road-accessible depot and non-blocking staging positions. It does not edit terrain or start time. Inspect the pending household markers.
3. Click **Start Delivery**. Each Courier receives packages, travels to the depot, loads within capacity, visits multiple households, replenishes and finally returns through the depot to its staging cell. Two fixed Explorers continue their existing frontier/landmark behavior. Initial terrain memories are empty.
4. Use **Pause / Resume**, **Simulation Speed** and **Fast Calculation**. Both pacing modes use the same fixed-step engine. **Reset Mission** clears measurements and memory while retaining the same generated mission. Change settings and Generate again to create a different mission.
5. Toggle household demand, assignments, planned paths, actual trails, delivery status and spatial knowledge. Pending = yellow, assigned = cyan, partial = orange, completed = green. Click a household for demand/status; Inspect a robot for cargo, sequence, current task and actual decision events. Individual memory hides unobserved household markers.
6. To compare environments, use **Capture Mission as A**, then the existing **Duplicate A → B**, editor/variations, **Run matched A + B**, route overlays, **Select A/B**, **Next Iteration** and **Experiment History**. Mission data and strategies remain frozen across the pair. Study JSON exports actual ledgers, conditions, costs and trajectories. Save Environment JSON continues to save the map only; mission state is session-only until recorded/exported through the study workflow.

| Parameter | Default | Supported range |
| --- | ---: | --- |
| Households | 30 | 5–100 valid building doorsteps |
| Packages | 60 | 5–200; at least one per household |
| Delivery robots | 4 | 1–10 Couriers, plus two fixed Explorers |
| Cargo capacity | 5 | 1–10 packages/robot |
| Deadline | 60 min | 15–120 simulated minutes |
| Seed | 1 | Positive 32-bit integer |

Services default to **2 s/package loading** and **5 s/package delivery**, editable in the panel. The clock advances in 0.2 s steps; service durations round up to that step. Distance is actual grid steps, with the existing Courier speed **2.5 cells/s before terrain costs**. No cell-to-meter conversion or real-world speed calibration is asserted.

Baseline allocation is package-level round robin. Spatial allocation groups capacity-sized portions of household demand using address proximity, estimated finish time, capacity and existing workload. Baseline routing keeps assignment order; intelligent routing uses a nearest-next heuristic and can revise the sequence when newly observed information changes estimates. These heuristics are not guaranteed globally optimal or better than baseline.

The dispatcher knows addresses and demand. Terrain paths use each robot's own observed memory. When no observed route exists, estimates explicitly use an **address Manhattan lower bound**, and navigation explores remembered frontiers toward that address. Recently observed occupant positions persist for up to 30 s, or until a visible vacancy/new location updates them; no hidden live positions are queried. Explorers and Couriers do not share terrain memories.

Live metrics distinguish packages from completed households and record final-package time separately from fleet return time. A feasible mission requires all packages and depot/staging returns by the deadline. Incomplete missions retain actual partial outcomes and costs, with **no feasible completion time**. Runs stop after fleet return or at the common deadline; Explorer coverage is measured at that actual stopping time.

Operating cost uses editable **abstract units**, with defaults:

```text
total = activated Couriers × 20
      + actual Courier grid steps × 0.2
      + Courier working seconds × 0.01
```

Working time includes initial depot travel, loading, travel, delivery, waiting and final return/staging. Waiting is a component of work, not a second cost charge. Unassigned idle robots are not activated. Explorer costs remain available separately in the existing metrics. Cost per delivered package is — when none were delivered. No incomplete scenario is automatically recommended because it is cheap.

Reproduce the actual seed-1 validation:

```sh
npm test
node scripts/validate-delivery.mjs
npm run build
npm run check:pages
```

[Actual delivery validation](docs/DELIVERY_VALIDATION_RESULTS.json) records four allocation/routing combinations with the same 30 households, 60 packages, four Couriers and two Explorers, as well as identical A/B and fast/frame checks. The measured intelligent-allocation/baseline-routing case delivered its final package at 518.8 s; enabling adaptive routing in the same seed changed that to 521.8 s. This is a single-seed observation, not a hardcoded superiority claim or a fleet optimum.

## Simulation and comparisons

The existing controls remain: Play/Pause/Step/Reset, 1×/4×/16× speed, 2–10 agents, seed, sensing range and Use Landmarks. Default: four agents, six-cell sight, four assigned tasks per courier. **Simulation Reset** clears runtime memory/history and keeps the edited map.

Explorers discover frontiers and landmarks; when enabled, observed orientation landmarks become explicit goals and visited places can anchor frontier routes. Couriers discover their depot and assigned destinations, route through known space and repeat deliveries with accumulated memory. Both retain limited perception, wall/corner occlusion, independent spatial memory, observed-occupant avoidance and route replanning. The restored default uses the current Explorer/Courier mode; legacy Visitor/Courier scenarios remain supported.

Inspect an agent to see its known/unknown/visible area, remembered landmarks, planned route, actual trail and metrics. Global grid and relative semantic locations remain available. Read-only distance measurements distinguish Manhattan distance, known least-cost route steps and weighted cost. No geographic coordinates are invented for the abstract grid.

Knowledge modes are preserved:

| Mode | Actual data |
| --- | --- |
| No Layer | Colorful terrain and runtime occupants |
| All Paths | Cumulative actual cell arrivals |
| Landmark Heatmap | Distinct agents remembering discovered places |
| Shared Knowledge | Current terrain knowledge overlap, not communication |
| Individual knowledge | Only the selected agent's observations, memory, plans and trail |

**Environment A/B** now supports the full design workflow:

1. **Save current as A** captures an immutable baseline and experimental conditions. **Duplicate A → B**, then edit B. View A/B without changing the baseline.
2. **Run matched A + B** evaluates fresh isolated runs with identical starting cells/headings, types/counts, assignments/pickups, seed, sensing, landmark strategy, battery policy, memory and simulated deadline. The displayed map switches to the actual condition being run. Individual A/B runs are also available.
3. Compare success, successful delivery time, route length, weighted cost, Manhattan benchmark, **Explorer-only coverage**, Explorer discovery/cost, replans and first/later task times. Unfinished tasks remain in the success denominator; missing time samples show —. Weighted movement cost is separate from physical steps and legacy energy effort.
4. Inspect exact changed cells, recorded paths, remembered places and terrain-rule changes. After both matched runs finish, use **Select A** or **Select B** based on the measured tradeoffs. No winner is assigned automatically. Selection records the completed iteration and preserves its actual results.
5. **Next Iteration** uses the selected archived environment as the new A, even if another map was subsequently previewed. Its measured baseline, full conditions, paths and knowledge are retained with a source scenario ID; this does not imply a new run. Duplicate A into B and edit manually, or **Generate 2–3 Variations** with route-valid passage/construction/crowd/landmark edits. B begins with empty memory under the same starts/tasks/seed/deadline. Generating variations immediately after selection also advances to the next iteration.
6. Expand **Experiment History** for each completed iteration: parent, exact change summary, configuration, duration, A/B success, successful delivery time, travel cost, coverage, replans and your selection. **Inspect A**, **Inspect B** or **Overlay** revisits actual archived evidence without replacing the current editable study. **Return to Current Iteration** restores its map, results and camera. All scenario snapshots, including unevaluated drafts marked with —, are also inspectable. **Export study JSON** (version 2) saves maps, full conditions, exact changes, spatial records and iteration decisions. Evaluated results cannot be overwritten by later runs. Study import and automatic browser persistence are not implemented; export before closing the page.

Editing during a run cancels incomplete results. A new grid, generator/seed/profile or active area requires a new A; earlier records remain in history. Connected layouts can still fail under limited knowledge or finite time. No improvement is guaranteed or hardcoded. The separate landmark-retention experiment remains available.

## Spatial comparison and validation presets

Knowledge → Experiment presets → choose **1 · Shortcut**, **2 · Congestion** or **3 · Landmark** (the Road Closure Test remains under additional validation) → Load demonstration A/B pair → Run matched A + B. Each uses a 40 × 28 authored abstract testbed, seed 1, four agents, sight 6, landmarks enabled, four tasks per courier and 480 simulated seconds. At 16×, each condition takes about 30 seconds of playback; optional Fast calculation skips real-time pacing.

- **Shortcut:** B opens a cross-block connection. Compare geometric distance with actual routes, time and measured shortcut use.
- **Road Closure:** B blocks four central road cells that A actually uses, while preserving a bypass.
- **Crowd / Congestion:** B applies cost 2.5 to part of the central road. Compare a short costly route with a longer bypass, observed rerouting and delivery time.
- **Landmark:** B adds eight orientation features. Compare discovered places, Explorer goals/cost, replans and repeated courier tasks. Only discovered landmarks can influence decisions.

Run the same actual model headlessly:

```sh
node scripts/run-experiments.mjs
node scripts/validate-iterations.mjs
```

After both runs, use **Show A Paths**, **Show B Paths**, **Overlay A/B**, **Show Changed Cells**, and optional discovered-cell/landmark comparison. A is solid cyan; B is dashed pink. Overlay uses B terrain, clearly labeled. Recorded views are read-only; Live World or an editing tool returns to the editable map without changing the camera. The explanation reports exact sensed/entered cells, route-sequence differences and actual metric changes, rather than inventing a causal story.

**Replans now means meaningful changes to unfinished routes**, not every path computation. Initial plans, normal frontier/task continuations, unchanged paths and no-route searches have separate diagnostics. Agents react to edited terrain only through sensing or a real rejected move; there is no global edit-triggered route reset. Empty crowd terrain now defaults to cost 2.5 rather than road-like cost 1; an explicit custom cost 1 remains supported. Prior results use different metric/cost semantics and should be rerun together. See the [detailed A/B audit](docs/AB_VALIDATION.md).

Full 960-second identity and fast/frame-accumulated checks plus the three validation presets can be reproduced with:

```sh
node scripts/validate-ab.mjs
```

[Phase 4 workflow report](docs/PHASE4.md) and [iteration validation output](docs/ITERATION_VALIDATION_RESULTS.json) cover both selection branches, retained baseline replay, valid variations, immutable history and all three final experiments. [Earlier A/B validation output](docs/AB_VALIDATION_RESULTS.json) includes actual initial states, per-cell exposure, completed delivery records and spatial fingerprints. Measured results, complete conditions, changes and trips are in [docs/experiments/results.json](docs/experiments/results.json). Outcomes vary by configuration/seed; the new shortcut is used but is slower overall in the saved seed-1 run. These are model results, not NYC travel predictions or statistical findings. See [recording and presentation plan](FINAL_DEMO_PLAN.md).

## Real-world data without geographic geometry

Enable **Editor → Use NYC park-type ratio** before generating. A verified NYC Parks property-type snapshot contains 66 Neighborhood Park records out of 396 selected Manhattan property records. The optional mapping uses **66/396 = 16.7%** as an additional random park-block probability, replacing the normal 11%. This is an explicit simulation-design assumption, not land-cover area or actual park distribution. Roads and all block shapes remain abstract; no island or GIS street geometry is loaded.

The tiny runtime profile records source URL, date, counts, fingerprint and transformation. Saved scenarios remain schematic and preserve a profile ID/attribution. See [source, API verification, CSV and method](data/PARK_PROFILE.md). To reproduce the profile from the retained snapshot:

```sh
python3 scripts/build-park-profile.py
npm test
```

## Architecture and restoration

- `src/abstract-manhattan.js`: retained original map generator plus a small adapter selecting the current Explorer/Courier mode over the entire grid.
- `src/main.js`, `index.html`, `styles.css`: abstract default, generation and map controls; island-specific controls removed.
- `src/environment.js`, `terrain.js`, `editor.js`, `scenario.js`: unchanged layered environment, semantics, editing/history and JSON support.
- `src/agents/`: retained perception, memory and movement engine; opt-in mission dispatch and memory-only address-biased frontier search extend Courier behavior.
- `src/delivery/`: reproducible mission generation, package ledger, capacity/service states, task allocation, multi-stop sequencing, remembered occupancy, cost metrics, compact mission UI and overlays.
- `src/visualization.js`, `raster-cache.js`, `camera.js`: existing overlays/camera; full-grid active areas no longer add a redundant dashed boundary.
- `src/ab-comparison.js`, `ab-ui.js`, `comparison.js`, `agent-ui.js`: fixed studies, comparison UI, preserved retention experiments and live Inspector.
- `src/scenarios.js`, `design.js`: immutable evaluated records, completed iteration decisions, retained baseline provenance, lineage/export, exact changes and valid distinct alternatives.
- `src/experiments.js`: deterministic Shortcut, Congestion and Landmark experiments plus the preserved Road Closure validation.
- `src/agents/planning-metrics.js`: meaningful replan events and separate search diagnostics.
- `src/spatial-comparison.js`, `comparison-renderer.js`: immutable observed histories, per-cell/route analysis and retrospective overlays.
- `data/nyc-park-profile.js`, CSV and build script: optional verified count-based generation input.

At restoration time, Git contained only the initial README commit, so a pre-island commit could not be checked out. The original abstract generator survived in the working tree and was reused **without changing its map geometry**. No application rebuild or repository-wide reset was performed. Prior GIS source assets/import helpers and their regression tests remain inactive historical/compatibility material; they are outside the application's import graph and have no restore button in the interface. Historical full-island documentation describes the earlier milestone, not the current default.

See [semantic model](SEMANTIC_MODEL.md), [final requirement matrix](FINAL_REQUIREMENTS.md), [final implementation and changed files](docs/FINAL_IMPLEMENTATION.md), [restoration history](docs/ABSTRACT_RESTORE.md) and [reference implementation audit](docs/REFERENCE_AUDIT.md).

## Verification

**98 tests pass**, covering connected roads/reachable missions, restored default roles and map independence from GIS, navigation/collision avoidance, limited memory and perception, overlays, editing/history, regeneration/reset, JSON, camera fitting/zoom/pan, custom areas, both comparison workflows, independent scenario history/export, next-iteration alternatives, all validation presets, exact runtime cost/Explorer metrics, the optional data transformation, meaningful replan reasons, recorded overlays and precise fast/frame equivalence.

The actual renderer was checked using native offscreen Canvas output. Browser interaction/CSS layout QA remains unavailable because the browser host cannot start; DOM tests and mathematical camera checks do not replace browser layout testing. Movement costs/times are model units, not real-world travel predictions. Constrained deadlocks or insufficient observation time can leave deliveries incomplete.

## Fleet Optimization — Phase 3

Open **Fleet Optimization** in the top toolbar. Its household/package/capacity/deadline/seed/service/cost fields synchronize with Delivery Mission. Choose a fleet range, Quick (1 seed), Standard (5) or Detailed (10), a delivery requirement and reliability threshold, then **Run Optimization**. Four original allocation/routing combinations run for every fleet size and matched seed. The optional decision-policy checkbox adds two separate controls; it is off in the Standard Study. A module worker advances the existing fixed-step engine without rendering ticks; a chunked fallback is available. Cancel retains completed runs and marks the study incomplete.

Results include three feasible-only recommendations, population completion-time standard deviation and successful sample counts, four interactive charts, allocation/routing filters and a sortable table. Yellow rims mark strictly non-dominated feasible time/cost points; crosses are infeasible. Missing time samples are omitted, never plotted as zero. Click a point or table row, choose a recorded seed, then **Replay Selected Scenario**. Replay restores the frozen map (undoable) and executes the same engine through Delivery Mission; at completion it checks exact counters, ledger, robot decisions and a movement fingerprint. It never displays an averaged path. Use Mission Pause/Resume/speed and the existing knowledge/actual-route overlays while inspecting a robot. The default objective changes emphasis, not the feasibility rule or the user's environment selection.

For spatial comparisons, run the first environment, edit or load another using the existing A/B/editor workflow, then select the earlier study under **Demand / assumptions** and run again. This freezes its addresses, package IDs, seeds, costs, service times, perception and depot on the edited geometry. Protect all locked starts/doorsteps/depot; disconnected but standable tasks can fail honestly. The environment-study list retains measured minimum fleet, fastest/cheapest, reliability and frontier summaries. Existing A/B selection/iteration remains manual. Studies are session-local; export JSON to retain all completed measurements, frozen maps/plans and decisions, or CSV for individual-run analysis. General study import is not implemented.

**Load measured 200-run Standard Study** opens the actual included results without rerunning. Reproduce and audit locally:

```sh
node scripts/run-fleet-study.mjs
node scripts/validate-fleet.mjs
npm test
npm run build
npm run check:pages -- /manhattan-pixel-simulation/
```

The study uses the default abstract 128 × 72 map, 30 households, 60 packages, 1–10 Couriers, two fixed Explorers, capacity five, seeds 1–5 and a **60-minute deadline**. Services: loading 2 s/package, delivery 5 s/package. Costs: 20/activated robot + 0.2/actual step + 0.01/working second. All 200 runs completed evaluation; 199 finished deliveries and returns. At 100% required reliability, 39/40 configurations are feasible.

| Best among tested configurations | Robots | Allocation / routing | Mean successful delivery time | Mean cost | Reliability |
| --- | ---: | --- | ---: | ---: | ---: |
| Fastest feasible | 10 | Intelligent / intelligent | 356.24 s (SD 53.77; 5/5) | 1,315.1764 | 100% |
| Lowest cost / minimum fleet | 1 | Baseline / intelligent | 1,767.64 s (SD 51.98; 5/5) | 716.0764 | 100% |

The one-robot intelligent-allocation/intelligent-routing configuration ties the selected cost/time result; stable strategy order resolves the exact tie. Minimum fleet first minimizes count, then cost, time and stable strategy order. These are tested optima under illustrative assumptions, not global optima or calibrated fleet recommendations. See [actual JSON](docs/FLEET_STANDARD_RESULTS.json), [individual-run CSV](docs/FLEET_STANDARD_RUNS.csv), [validation and seed-1 diagnostics](docs/FLEET_VALIDATION.json) and [methodology](SEMANTIC_MODEL.md).

**Decision policy** is a separate Mission routing option. Inspect a Courier in Knowledge Inspector to see its objective, cargo, observed obstacles, time/cost/uncertainty/deadline estimates, scored alternatives, threshold and actual selected reason. No LLM/RL, hidden terrain, assumed obstruction clearance or arbitrary cargo reassignment is used. Its heuristic weights are illustrative; superiority is not assumed and the required 200-run study uses the four original strategies.

Phase 3 verification at that milestone: **133 tests pass**, production build succeeds and the Pages-prefix check verifies 72 files / 44 ES modules, including worker URLs and recorded data. The 200-record audit and nine exact replays pass. The approximately 20 MB recorded Standard Study JSON loads on demand. Browser visual/layout QA remains pending because browser access is unavailable; no new commit, push or deployment was performed.

## Phase 4 — sensitivity and spatial design

The current workflow is **Delivery Mission → observe Simulation → Fleet Optimization → Spatial Design → Results/export**. All panels overlay the same rectangular map. Service/cost assumptions are collapsible. Open Fleet Optimization and choose:

- **Fleet configurations:** the existing fleet/strategy comparison.
- **Deadline Study:** enter comma-separated minute deadlines (default 10,15,20,30,60). A recorded-study reference freezes its demand and assumptions. Each deadline has its own recommendations and three additional charts: deadline/minimum fleet, deadline/minimum operating cost and fleet/deadline reliability. Select a condition before inspecting its ordinary charts/table/replay. Results never pool different deadlines into a winner.
- **Demand Study:** choose Low (15 households/30 packages), Medium (30/60) or High (60/120), or compare them; choose uniform, clustered, dispersed or all three. These explicitly override the base household/package fields. Demand is seeded and synthetic; insufficient accessible doorsteps produce an error, never a smaller workload. Costs, seed cohort, perception and initial starts stay matched across demand conditions.

Deadline reuse is conservative: only the original policies, identical frozen inputs and a recorded **full return before the new deadline** qualify. Other cases rerun the existing engine; enhanced-policy runs always rerun because deadline risk can affect decisions. Each reused record names its source. Final package time is separate from full depot/garage return time. Package-only success can be 100% while full-mission reliability is lower. The required feasibility rule remains all packages and returns in every seed by default.

In **Spatial Design**, choose a completed Environment A study, choose an intervention and **Prepare editable B from A**. Connections open a checked road corridor; closures and congestion target recorded Courier usage and protect alternative routes. A loaded legacy study must first replay a seed to obtain road-usage evidence. Depot presets use optional column/row coordinates or a central accessible road. They retain household/package demand and initial/final garage positions; painting a map depot symbol alone does not move a frozen mission depot. Inspect/refine B in Editor, then Run Optimization with A's conditions. The two study selectors show measured outcomes side by side, including changed cells, distances, waits, operating/design/combined costs and Pareto counts. Select a study to inspect its frontier in full.

Optional design costs are **one-time illustrative units**, separate from per-mission Courier operating cost. Combined cost adds one mean mission and one design charge; no amortization, municipal budget or real construction estimate is implied. **Select A / Select B** verifies a recorded seed, preserves the fleet results, and carries that actual scenario/result into the existing A/B baseline. Then Duplicate A → B, edit/run/select and Next Iteration as before. Previous snapshots and measurements remain available; no environment winner is automatic.

Use **Load measured Phase 4 focused studies** for the actual included evidence (approximately 63 MB, fetched only on request). The three focused comparisons all use five matched seeds, 30 households, 60 packages, capacity five and two fixed Explorers:

| Deadline | Minimum robust-feasible fleet (1–10 tested) | Lowest feasible mean operating cost | Feasible configurations |
| --- | ---: | ---: | ---: |
| 10 min | 5 | 903.5800 (5, intelligent/intelligent) | 14/40 |
| 15 min | 3 | 789.7260 (3, intelligent/intelligent) | 30/40 |
| 20 min | 2 | 789.7260 (3, intelligent/intelligent) | 33/40 |
| 30 min | 2 | 789.7260 (3, intelligent/intelligent) | 35/40 |
| 60 min | 1 | 716.0764 (1, baseline/intelligent; tied) | 39/40 |

For the focused closure comparison at 10 minutes with intelligent allocation/routing and fleets **1–6** tested, A's minimum feasible fleet is 5 and B's is 4. At the same four-robot count, full-mission reliability changes 4/5→5/5, but mean distance rises 3,923.4→3,999.6 and operating cost 885.0640→900.7328. The observed benefit is not a universal closure improvement. Comparing each environment's minimum-cost feasible solution, A costs 903.58 and B 900.7328; B's enabled one-time design charge is 15, making its combined cost 915.7328. The user decides the tradeoff.

Under that same closure, four robots and intelligent allocation, baseline/intelligent/enhanced routing complete full missions in 3/5, 5/5 and 5/5 seeds, respectively. Mean operating costs are 913.1108, 900.7328 and 879.1816; waiting 53.36, 57.92 and 41.60 robot-seconds. The enhanced policy performs better on those measures in this comparison; five seeds and one disturbance do not establish general superiority. Failed-return runs remain in cost/distance/wait means and are excluded from qualified completion-time means.

There are **1,075 evaluated conditions: 245 fresh measured runs and 830 verified reuses** of existing completed controls, plus the road-usage evidence replay. No repeated condition is presented as a new independent sample. See [all actual study definitions/records](docs/SPATIAL_STUDIES.json), [individual-condition CSV](docs/SPATIAL_STUDIES_RUNS.csv) and [audit, eight exact replays and enhanced fast/animated verification](docs/SPATIAL_VALIDATION.json). Reproduce with:

```sh
node scripts/run-spatial-studies.mjs
node scripts/validate-spatial-studies.mjs
npm test
npm run build
npm run check:pages -- /manhattan-pixel-simulation/
```

The existing [NYC Parks secondary function](data/PARK_PROFILE.md) qualifies as a documented data-informed generation input. Its retained November 18 snapshot/hash is unchanged; official metadata/counts were rechecked November 28. This is **not robot-performance calibration**: cell scale, demand, movement/service times, crowds and economic coefficients remain synthetic/illustrative. Actual browser access remains unavailable; layout/scrolling/pointer interactions, worker responsiveness, chart clicks, selection, editing, replay/export and desktop responsiveness have automated checks where stated, but no successful manual browser QA is claimed. See the [updated demonstration plan](FINAL_DEMO_PLAN.md); the actual video and slide deck remain to be produced. No commit, push or deployment was performed.

Phase 4 verification at that milestone: **140 tests passed**, focused and original-study audits/replays pass, production build succeeds, and Pages-prefix checks pass for **78 files /46 ES modules**. The live-reload preview remains at http://127.0.0.1:4173/. Manual browser QA is still pending.

## Final interface and recorded demonstrations — Phase 5

Use the five work modes at the top: **Mission → Simulation → Optimization → Spatial Design → Results**. They organize the existing controls and unchanged simulation engines. Map tools remain a utility; panels float over the same crisp rectangular map. Mission Generate/Start, Simulation clock/Pause/Resume and active calculation controls remain accessible while panel bodies scroll. Strategies, service assumptions, free-exploration transport and technical Inspector metrics are collapsible. A form-change notice explains when Generate is required to replace a frozen mission.

Quick Start gives five short steps. **Data & assumptions** distinguishes the real NYC Parks count input from synthetic demand, assumed speed/capacity and illustrative costs. “Shared Knowledge” means a designer view of independent memories, not robot communication. Household completion, package completion, qualified last-package time and full depot/garage completion are separate. No real NYC delivery forecast is claimed.

In **Results → Recorded demonstrations**:

1. **How many robots?** Select 10/15/20/30/60 minutes. The recorded deadline condition and minimum-feasible configuration are selected with seed 5. Replay uses the original engine and verifies actual motion.
2. **How does a robot think?** Replays `intelligence / 4:intelligent:decision / seed 1`, selects C-2 with its individual knowledge, and pauses after its actual 26.2-second decision. The Inspector shows real time/movement-cost/score alternatives and the selected reason. Resume to complete verification.
3. **How does spatial design change performance?** Verifies `spatial-a` and `spatial-b`, `4:intelligent:intelligent`, seed 5; shows their actual A/B trajectories and changed cells. Results also offers animated A/B replay. Five-seed fleet comparisons remain separate from this representative trajectory.

Precomputed measured archives are labeled; new studies are identified as session studies with any proven reuses counted separately. The approximately 63 MB focused archive loads once on request. Stable source study/configuration IDs, seeds and the exact decision event are in [demo manifest](docs/PRESENTATION_DEMOS.json). [Closure investigation](docs/CLOSURE_INVESTIGATION.json) contains the five exact fixed-fleet paired trajectories, assignments, wait/order/depot/replan evidence and recorded observations.

The closure's fleet-threshold change is narrow: seed 5 A delivers all packages and reaches the final depot at599.6s but has not reached final garage staging at600s. The existing longer control records full completion at600.4s; B completes at573.2s. This0.4-second strict-cutoff edge explains the robust-feasibility difference in the sample. The upstream mechanism connecting route/observation/conflict changes to the earlier return is **unresolved**. Do not generalize this into a claim that closures reduce real fleet requirements.

See [final requirement review](FINAL_REQUIREMENTS.md), [presentation sequence, recording script and manual QA checklist](FINAL_DEMO_PLAN.md), and [implementation/file report](docs/FINAL_IMPLEMENTATION.md). No original assignment PDF/DOCX was found; compliance is assessed against the supplied requirement list. The browser host remains unavailable: automated tests are not a claim of manual browser layout, console or network QA. Perform the checklist at1280×800 and1440×900 before recording or publication. Actual video and final slides are still outstanding. No commit, push or deployment has been performed.

Latest Phase 5 verification: **144 tests passed**; A/B, iteration, delivery, fleet and spatial audits/replays passed; production build and Pages-prefix checks passed for **82 files /48 modules**. Original recorded spatial evidence matches its manifest hash. Manual browser QA remains blocked by unavailable browser access. No commit/push/deployment was performed; the static package is technically prepared pending manual review and publication approval.

## Phase 6B — Real City

Use **Environment → Real City · Morningside** for the actual W110–W114 / Broadway–Amsterdam study polygon. The source-based model contains 96 buildings, 12 sidewalk polygons, 19 roadbeds and 164 historical tree records. Its 1 m pedestrian grid runs the existing Explorer/Courier and delivery/fleet/A-B engine. Abstract City remains the default, with separate in-session missions and records.

**Analytical**, **Urban** and **Robot** views share state. Urban/Robot load vendored Three.js only when requested. Realistic/Clay/Analysis change display materials; no remote map service or backend is required. Real geometry and roof heights are source-backed; entrances/crossings and procedural appearance are explicitly qualified. Crossings are closed by default.

See [Real City sources, coordinates, preparation and operating guide](data/real-city/README.md), [Phase 6B implementation report](docs/REAL_CITY_IMPLEMENTATION.md), [actual Real run records](docs/REAL_CITY_VALIDATION.json) and [Real run CSV](docs/REAL_CITY_RUNS.csv). The first eight Real runs delivered 0–9 of 10 packages; none fully completed by 30 minutes. These outcomes are retained without a fabricated improvement claim. Robot dimensions/speeds/costs and household demand remain illustrative.

The raw bounded GIS snapshots are excluded from the static production package; only prepared assets are served. Source preparation needs the pinned Python GIS dependencies; running the website does not. The existing Pages base path and deployment workflow are preserved. No publication is performed by this phase.

## Phase 6C — navigation diagnostics and controlled Real City experiments

Open **Real City → Navigation diagnostics** for connected components, depot reachability, entrance checks, clearance restrictions and documented ramp/inferred crossing evidence. The default conservative graph has 102 components and 11/91 depot-reachable inferred entrances; all five original mission addresses are statically reachable. The separate hypothetical crossing graph has 90 components and 35/91 reachable entrances. Thirty-eight official ramp points were acquired; no verified continuous crossing polygon was obtained.

New Real missions use versioned memory-only frontier/yielding fixes and reusable search buffers; old records retain exact legacy replay. The 20 matched controls produced **7 complete missions**, with both improvements and regressions retained. Original failed-run files and Abstract studies remain unchanged. See the [Phase 6C evidence/report](docs/REAL_CITY_6C_REPORT.md), [actual controlled CSV](docs/REAL_CITY_6C_RUNS.csv) and [complete spatial records](docs/REAL_CITY_6C_VALIDATION.json).

Urban/Robot views add procedural facade/floor/storefront details, small metric textures, paving/curb/furniture refinements, contact shading and collision-aware follow/street cameras. These are visual approximations; screenshots and actual WebGL visual acceptance remain unavailable because the browser host cannot start. No new publication has been performed.

## Phase 6D — hybrid navigation and depot studies

Mission now offers **Existing grid** or **Hybrid · known graph + local grid**, plus optional local intents/reservations/passing. Generate a fresh frozen mission after selecting a method. The graph derives only from traversable grid chains; each robot’s graph contains only privately observed cells/links. Navigation Diagnostics adds source/robot-known graphs, routes, local conflicts and candidate-depot service areas in Analytical and Urban views.

The vector audit finds 12 baseline / 2 hypothetical continuous robot-center components versus 102 / 90 raster components, exposing significant discretization effects. No missing connection was automatically opened. Five-seed controls retain 35 actual runs across 45 logical comparisons. Grid and hybrid each fully complete 1/5 navigation seeds; the tested alternative depot completes 2/5 versus 1/5 at the original. Neither network has a fully reliable fleet in the tested R1–R2 range. No general performance improvement or winner is claimed.

See [Phase 6D report](docs/REAL_CITY_6D_REPORT.md), [connectivity audit](docs/REAL_CITY_6D_CONNECTIVITY.json), [controlled CSV](docs/REAL_CITY_6D_RUNS.csv) and [complete records](docs/REAL_CITY_6D_STUDIES.json). Original archives and architecture remain unchanged. Browser QA is still unavailable.
