# Final project implementation report

Research question: **How do different spatial configurations influence the navigation, learning, and performance of autonomous agents?**

The existing application was extended in place. The default remains the retained 128 × 72 abstract Manhattan-inspired pixel city. The island map, GIS street geometry and silhouette were not restored. No backend, runtime dependency, repository reset, commit, push, deployment or Git remote change was introduced.

## Existing systems audited and preserved

The project already had centralized terrain semantics, four independent environment layers, deterministic abstract generation, editor/history, camera, Explorer/Courier and legacy Visitor behavior, bounded occluded perception, timestamped spatial memory, known-map Dijkstra/frontier planning, actual movement/landmark/shared overlays, relative locations/distances and fixed-cohort A/B runs. Existing regression tests were run before changes and retained.

## Completed work

- Explicit Save current as A, duplicate/edit B, matched sequential A+B execution and separate A/B runs. The canvas displays the environment actually being run, with fresh memory in each condition.
- Per-scenario map/result/condition snapshots, IDs, parent lineage, iteration and timestamps. Evaluated snapshots survive later editing; manual edits create drafts/children. Selected maps seed the next iteration. Study JSON export includes exact changed cells/rules, maps, conditions and completed-trip evidence.
- Two or three distinct route-valid alternatives: small construction/crowd treatments, a passage or orientation landmark. Start/goal cells are protected; host connectivity checks include fixed assignments and every active-area depot/destination. Insufficient alternatives are reported, not duplicated.
- Three reproducible abstract test pairs: Shortcut, Congestion and Landmark. Outcome values come from real simulation runs, and actual treatment-cell visits/observers verify discovery/use.
- Explorer-only coverage, discovery and weighted cost, separate from all-agent coverage. Actual movement-weighted cost is separate from step count and legacy energy effort. Comparison adds a recorded pickup→target Manhattan benchmark and first/later task metrics.
- Discovered orientation landmarks become Explorer goals when enabled and can later anchor frontier plans. Hidden landmarks remain unavailable to planning. Fixed an Explorer waypoint case that incorrectly entered charger handling.
- Interactive placement validation for new agents/goals/landmarks on walkable terrain, while preserving the lower-level editor's existing compatibility behavior. Crowd base cost is configurable; the congestion experiment uses 2.5 without added pedestrians.
- Optional verified NYC park-type counts informing abstract park-block generation. The live aggregate API verified 17 categories, 396 selected property records and 66 Neighborhood Park records. The saved ratio changes one simulation parameter; no source geographic shapes enter the app.
- Requirement mapping, semantic documentation, instructions, three-experiment recording plan and actual headless experiment output.

## Files changed or added for this task

| Area | Files |
| --- | --- |
| Existing model and editing | `src/terrain.js`, `src/scenario.js`, `src/editor.js`, `src/abstract-manhattan.js` |
| Agent state/decisions/measurement | `src/agents/state.js`, `src/agents/agent.js`, `src/agents/simulation.js` |
| Design and comparison | `src/design.js`, `src/ab-comparison.js`, `src/ab-ui.js` |
| New scenario/experiment modules | `src/scenarios.js`, `src/experiments.js` |
| Interface | `src/main.js`, `src/agent-ui.js`, `index.html`, `styles.css` |
| Small real-data input | `data/nyc-park-profile.js`, `data/nyc-park-types.csv`, `data/PARK_PROFILE.md`, `scripts/build-park-profile.py` |
| Reproducible evidence | `scripts/run-experiments.mjs`, `docs/experiments/results.json` |
| Tests | `tests/final-project.test.js`, `tests/ui.test.js`, `tests/abstract.test.js` |
| Submission documentation | `README.md`, `SEMANTIC_MODEL.md`, `FINAL_REQUIREMENTS.md`, `FINAL_DEMO_PLAN.md`, this report |

The raw geographic snapshot, island factory, historical reports and earlier compatibility tests were not repurposed as the active map. They remain inactive archival/compatibility files. Several project files were already untracked before this task, so Git status alone does not identify which changes belong to this milestone.

## Verification performed

- **84 tests passed, 0 failed**, including all previous regression cases, new model tests and expanded real-HTML/entry-point tests. Coverage includes valid terrain/connected missions, layer edits/history, hidden information, perception/memory, meaningful landmarks, two location frames, distance/cost, replanning, occupancy safety, matched studies, actual metrics, distinct alternatives, lineage, result preservation/export and the data transformation.
- All **40** checked JavaScript source/test/script/profile modules pass syntax/import resolution checks. HTML IDs are unique and relative local assets resolve. The Python profile extractor compiles, and `git diff --check` passes.
- Existing localhost preview returned **11 HTTP 200 responses**, with bytes exactly matching workspace files, for the page, principal modules, small profile/CSV, stylesheet and submission documents.
- Native offscreen Canvas rendered the actual default scene and all four knowledge views for each actual 480-second demonstration state at 1440 × 900. The compact map, congestion/path view and individual landmark-memory/trail view were visually inspected; view changes preserved the camera. These are real model renders, not browser screenshots.
- The original NYC source hash and category counts are verified by tests. The public aggregate API was queried read-only and matched the saved 66/396 ratio. No live GIS service is required by the application.
- Actual three-preset outputs were regenerated using `node scripts/run-experiments.mjs`; their fixed conditions, per-cell changes and completed trips are saved in `docs/experiments/results.json`. Unit tests recompute metrics from runtime/trip data and reproduce the runs exactly.

## Requirement status and remaining work

The supplied software requirements are implemented and verified at the model/DOM level: semantic model, distinct location frames, both distances, two agent types, limited perception/partial knowledge, memory/landmarks, goals/planning/interactions, truthful views/metrics, design comparison/selection/iteration, valid alternatives, three presets and a real-world data secondary component. See the detailed [requirement matrix](../FINAL_REQUIREMENTS.md) for code/test evidence and explicit status.

Actual browser interaction/CSS/fullscreen QA remains **partial**. Browser inventory returned no usable browser or native app because the access host could not start. Automated DOM/camera checks and native Canvas renders do not verify real browser layout. A manual check at common desktop sizes should precede recording.

The instruction-manual **video and final slide deck have not been produced**. A recording script and suggested diagrams are supplied in [FINAL_DEMO_PLAN.md](../FINAL_DEMO_PLAN.md). No video, screenshot, experimental winner or citation was fabricated. Any course rubric beyond the supplied text still needs review against the original assignment.

Model limits: single-seed experiments are not general conclusions; movement costs/times are assumptions; no direct agent communication, automatic persistence or study-import UI; narrow deadlocks or finite-time failures may remain. The secondary data's count-share→probability mapping is a simulation assumption, not land-cover measurement or geographic reconstruction.

Local preview: **http://127.0.0.1:4173**. Existing server left running.
# Neighborhood delivery extension — November 27, 2026

The neighborhood mission extends the existing Courier engine with reproducible building-associated households and package IDs, cargo limits, loading/delivery service, multi-destination trips, depot replenishment/return, two allocation and two sequencing strategies, perception-only routing/replanning, remembered occupants, actual performance and abstract operating cost. Existing Explorer behavior, map/editor, distance/location tools, A/B comparison, selection/history and Pages configuration remain available. No learning behavior, strategy superiority or optimal fleet is fabricated.

Operate locally through **Delivery Mission → Generate Mission → Start Delivery**, with Pause/Resume/Reset, speed/fast calculation and overlay controls. Inspect doorsteps and Couriers. For controlled spatial studies, use **Capture Mission as A**, then duplicate/edit/run/compare/select/next iteration in the existing A/B panel. Export study JSON to preserve actual plans, package ledgers, costs and trajectories. Detailed semantics and assumptions are in `SEMANTIC_MODEL.md` and the README mission section.

Validation: **124 tests pass** (including all previous tests), plus successful production packaging and Pages-prefix asset checks. Actual seed-1 default runs use 30 households, 60 packages, four Couriers, two fixed Explorers, capacity five and a 60-minute deadline. All four tested combinations completed 60/60 packages and depot/staging returns:

| Allocation | Routing | Final package | Fleet returned | Cost units |
| --- | --- | ---: | ---: | ---: |
| Baseline | Baseline | 695.2 s | 720.4 s | 1169.026 |
| Baseline | Intelligent | 645.8 s | 709.6 s | 1158.556 |
| Intelligent | Baseline | 518.8 s | 560.4 s | 861.612 |
| Intelligent | Intelligent | 521.8 s | 593.0 s | 886.978 |

These are actual single-seed model results, not calibrated predictions or an optimization outcome. Adaptive sequencing is not uniformly superior: with spatial allocation it took longer in this seed. The reproducible artifact `docs/DELIVERY_VALIDATION_RESULTS.json` includes exact plans/demand, package completion data, metrics and trajectory fingerprints, plus identical A/B and fast/frame checks. Reproduce with `node scripts/validate-delivery.mjs`.

Files changed in this extension:

- New: `src/delivery/mission.js`, `allocation.js`, `navigation.js`, `runtime.js`, `renderer.js`, `ui.js`.
- Engine: `src/agents/simulation.js`, `src/agents/pathfinding.js`.
- Integration: `src/main.js`, `src/agent-ui.js`, `src/ab-comparison.js`, `src/ab-ui.js`, `src/design.js`, `src/panels.js`, `src/scenarios.js`, `src/spatial-comparison.js`, `src/visualization.js`.
- Interface: `index.html`, `styles.css`.
- Validation: `tests/delivery.test.js`, `tests/ui.test.js`, `scripts/validate-delivery.mjs`, `docs/DELIVERY_VALIDATION_RESULTS.json`.
- Documentation: `README.md`, `SEMANTIC_MODEL.md`, `FINAL_REQUIREMENTS.md`, this report.

Known limits: one designated depot, no mission/study import or automatic persistence, conservative 30-second observed-occupant memory, potential partial-knowledge failures or local congestion, fixed two-Explorer cohort, illustrative cells/time/cost coefficients, and single-seed validation examples. Relocating the depot requires a new mission; matched A/B keeps it fixed. Runs stop after all depot/staging returns or at the shared deadline, so Explorer coverage snapshots may span different actual elapsed times. Interactive browser QA remains unavailable; real DOM handlers, camera/renderer invariants and a native Canvas map render were checked, without claiming a browser screenshot.

Remaining research work is the fleet-size/strategy/environment batch study, multiple seeds, feasible-only comparisons, minimum fleet meeting the deadline and the time–cost Pareto frontier. Manual desktop review, the instruction-manual video and final slide deck remain assignment deliverables. No new changes were committed, pushed or deployed. The existing local live-reload preview remains at http://127.0.0.1:4173/.

# Fleet optimization — November 27, 2026

Phase 3 extends the existing simulator rather than replacing it. Fleet Optimization shares Mission settings, runs deterministic fleet/strategy/seed matrices through the same engine in a yielding worker (or chunked frame fallback), retains completed measurements on cancellation, filters feasibility, reports three recommendations and ties, computes a strict Pareto frontier, and provides four selectable charts, filters, sorting, export and exact seed-specific replay. Frozen study templates can be reused on edited A/B/C environments while the prior A/B history/selection/iteration remains untouched. A separately selectable decision policy records memory-only action scores and displays them in Knowledge Inspector.

The required **200-run Standard Study is complete**: default 128×72 abstract map, 30 households, 60 packages, fleet 1–10, two fixed Explorers, capacity five, original four strategy combinations, matched seeds 1–5, deadline **3,600 simulated seconds**. Defaults: loading 2 s/package, delivery 5 s/package; activation 20, movement 0.2, working time 0.01 cost units. Individual actual JSON/CSV and nine exact replay checks are included. At robust 100% full-mission reliability, 39/40 configurations are feasible and 11 lie on the frontier.

| Recommendation among tested | Configuration | Mean full completion ± population SD | Mean cost | Required success |
| --- | --- | ---: | ---: | ---: |
| Fastest | 10, intelligent allocation / intelligent routing | 356.24 ± 53.77 s | 1,315.1764 | 5/5 |
| Lowest cost / minimum fleet | 1, baseline allocation / intelligent routing | 1,767.64 ± 51.98 s | 716.0764 | 5/5 |

The one-robot intelligent/intelligent result is an exact cost/time tie; stable key order selects baseline/intelligent. An illustrative 60-minute deadline allows a one-robot solution; it does not establish adequacy for a real delivery service. Ten/intelligent/baseline fails robust feasibility (4/5 full missions): seed 3 delivered all packages at 327.4 s, but a robot did not finish its return by 3,600 s. That run's full completion time remains null and its 2,930.21 accrued cost remains included. Its conditional mean of 350.85 s over four successes cannot make it a robust recommendation.

## Seed-1 strategy investigation

The four original controls reproduce prior results exactly. Comparing spatial allocation with baseline versus intelligent routing, assignments are identical (15,15,17,13 packages for C-1…C-4), both make 13 depot returns, and all 60 packages/returns succeed. The fully intelligent combination takes 3 s longer for the last package and 32.6 s longer for final return, travels 124 more cells (3,808→3,932), works 56.6 more robot-seconds (2,001.2→2,057.8), waits 7 more robot-seconds (57.2→64.2) and accrues 25.366 more cost units. Cost delta decomposes exactly into 124×0.2 = 24.8 movement plus 56.6×0.01 = 0.566 work; activation is unchanged. Conversely its average package delivery timestamp improves from 259.99 to 250.4433 s. Different metrics favor different outcomes; no result was forced.

C-4 remains the final-return bottleneck: its work/finish rises 560.4→593.0 s and waiting 4.4→27.4 s. Its second batch changes H013→H017→H019 into H017→H013→H019; batch distance rises 356→428 cells and time 181→219.8 s. Its third batch reverses H019→H030 into H030→H019, saving 48 cells and 6.2 s, insufficient to offset the previous increase. C-3's third batch changes H021→H022→H026 into H026→H022→H021 after a recorded new-information resequence, with distance 228→314 cells and batch time 127.4→162.2 s. C-1 and C-2 also change visit order. The greedy next-destination policy optimizes a local estimate, not the whole loaded tour or final return under later observations.

Observed-occupancy replanning is present in both runs: C-4 has 19 versus 18 occupancy events, with zero rejected physical moves or sidestep events in either. More waiting therefore cannot be attributed solely to “more congestion events.” Waiting includes lack of an observed route/frontier and remembered occupants; event counts do not isolate causal delay. The factual evidence supports different sequences, partial-information estimates and interactions as explanations, not proof that intelligent routing is inherently worse or a claim of a hidden-map bug. Full per-robot trips, sequence decisions and event counts are in `FLEET_VALIDATION.json`.

## Files and operation

Added `src/optimization/{study,worker,charts,ui}.js`, `src/delivery/decision-policy.js`, `scripts/{run-fleet-study,fleet-run-worker,validate-fleet}.mjs`, `tests/optimization.test.js`, `docs/FLEET_STANDARD_RESULTS.json`, `docs/FLEET_STANDARD_RUNS.csv`, `docs/FLEET_VALIDATION.json`. Extended `src/delivery/{mission,navigation,runtime,ui}.js`, `src/{main,panels,agent-ui}.js`, `index.html`, `styles.css`, `scripts/check-pages.mjs`, `tests/{ui,pages}.test.js`, README, semantic model, final requirements and this existing report. Earlier uncommitted delivery/A/B work remains in the working tree. GitHub Pages workflow and runtime dependencies are unchanged.

Operate **Fleet Optimization → configure → Run → select chart/table point → recorded seed → Replay**. Use the included measured Standard Study button for immediate inspection, or rerun it. Use Demand / assumptions to match another spatial environment. Choose Decision policy in Mission routing (or optional batch checkbox) to inspect scored actions. Export session studies before reload. Local live preview remains **http://127.0.0.1:4173/**.

Limits: model units/illustrative coefficients and heuristic scores, finite-time partial-knowledge failures, five-seed empirical reliability without confidence intervals, early-stop coverage durations, no general study import/persistence, replay re-execution instead of a full 200-trajectory archive, no calibrated real-world delivery data. Browser host is unavailable, so actual CSS/layout and real-browser worker review remain manual; DOM/worker/camera tests do not substitute for that. Remaining submission work: actual instruction-manual recording and final presentation, plus physical scale/cost/service/crowd measurements if making real-world claims. No commit/push/deploy was performed.

Final Phase 3 verification (November 28): **133 tests passed, zero failures/skips**, including all previous tests, matched fleet generation, failures/partial targets, feasibility/Pareto/ties, seed replay, enhanced-policy knowledge/cargo constraints, matched A/B/C maps, a real module-worker execution and full DOM optimization/replay/cancel/history integration. The all-record audit checks 200 measurements and nine exact replays. Production build and Pages-prefix HTTP checks pass: **72 files / 44 ES modules**, including the worker and recorded-study JSON. `git diff --check` is clean. Existing live-reload preview responds on port 4173. Browser host remains unavailable; no visual browser QA is claimed. The approximately 20 MB Standard Study JSON loads only when requested.

# Phase 4 — Spatial design and sensitivity — November 28, 2026

The existing fixed-step delivery/fleet/A/B engines remain in use. Added Deadline and Demand Study modes with condition-specific recommendations and replay; conservative documented completed-run reuse; reproducible uniform/clustered/dispersed demand; road connectivity, recorded high-use closure/congestion and coordinate-selectable depot interventions; optional separate one-time design costs; side-by-side actual environment results; and explicit verified selection into the existing measured A/B baseline/iteration archive. The map, editor, Explorer/Courier memory/perception/landmarks, original policies and Pages workflow are retained. The guided workflow is visible and advanced assumptions are collapsible.

## Measured focused studies

All final comparisons use five matched seeds, 30 households, 60 packages, capacity five, two fixed Explorers and the original geometry unless explicitly treated. There are **1,075 evaluated conditions**, comprising **245 fresh measured runs** and **830 verified recorded reuses**; a separate seed-1 road-usage replay selected the closure. A reuse is not an additional independent random repetition. The outer deadline study has no pooled winner.

| Deadline | Minimum feasible fleet, among 1–10 | Cheapest feasible mean operating cost | Cheapest fleet / allocation / routing | Robust-feasible configurations |
| --- | ---: | ---: | --- | ---: |
| 10 min | 5 | 903.5800 | 5 / intelligent / intelligent | 14/40 |
| 15 min | 3 | 789.7260 | 3 / intelligent / intelligent | 30/40 |
| 20 min | 2 | 789.7260 | 3 / intelligent / intelligent | 33/40 |
| 30 min | 2 | 789.7260 | 3 / intelligent / intelligent | 35/40 |
| 60 min | 1 | 716.0764 | 1 / baseline / intelligent (exact tied strategy) | 39/40 |

The ten-robot intelligent/intelligent combination remains fastest among feasible tested controls at every tested deadline (qualified final-package mean 356.24s; full return mean 409.92s). The one-robot cheapest configuration has qualified final-package mean 1767.64s but full return mean 1807.64s; a deadline on deliveries alone differs from full mission feasibility. Shortened failures are actually simulated for real truncated costs/ledgers. Enhanced policies always rerun for each deadline because their scores depend on lateness risk. There were 184 fresh /816 reused deadline evaluations.

The spatial comparison tests intelligent allocation/routing, fleets **1–6** and a 10-minute deadline. B blocks three actual high-use road cells at zero-based `(3,36),(6,36),(8,36)`, with alternative routes checked and baseline seed-1 entries 22,22,20. The intervention preserves all five seeds' households/package IDs/depot/starts and associated building cells. Minimum feasible fleet changes 5→4. At the **same four-robot fleet**, reliability rises 4/5→5/5 but mean distance rises 3923.4→3999.6, wait 45.68→57.92 robot-seconds and operating cost 885.0640→900.7328. Thus the result does not support a blanket efficiency improvement. At their respective cheapest feasible configurations, A uses 5 robots/cost 903.58 and B 4 robots/cost 900.7328. B's one-time design charge 15 makes combined cost 915.7328, higher than A's 903.58. No automatic environment winner is selected. The pair contributes 60 evaluated conditions (46 fresh/14 reused).

The disturbance-policy comparison holds that same B, fleet 4, intelligent allocation and seeds 1–5 fixed:

| Routing | Full missions | Package-only complete | Mean qualified final delivery | Mean operating cost | Mean distance | Mean wait | Mean meaningful replans | Mean resequences |
| --- | ---: | ---: | ---: | ---: | ---: | ---: | ---: | ---: |
| Baseline | 3/5 | 5/5 | 556.87s (3 samples) | 913.1108 | 4060.6 | 53.36s | 58 | 0 |
| Intelligent | 5/5 | 5/5 | 522.24s (5 samples) | 900.7328 | 3999.6 | 57.92s | 53 | 1.2 |
| Enhanced decision | 5/5 | 5/5 | 519.68s (5 samples) | 879.1816 | 3894.8 | 41.60s | 44 | 0.6 |

All 15 policy runs are fresh. Baseline delivers every package but two robots' return missions miss the common deadline. Failed-return costs/distances/waits stay in means; they contribute no qualified full-mission time sample. The enhanced policy has favorable observed results here, not demonstrated general superiority. Recorded action alternatives and scores remain inspectable. No learning, congestion explanation or calibrated economic benefit is invented.

## Validation and source review

**140 tests pass, zero failures/skips**, including every prior test, matched/deadline-dependent reuse constraints, demand generation, four valid interventions, exclusive costs, source hash/count evidence, real worker execution, and DOM study/filter/chart/replay/cancel/selection/history integration. `validate-spatial-studies.mjs` audits all 1,075 conditions and CSV rows, cost/ledger/matching/feasibility/statistics, eight exact seed replays and enhanced-policy fast/frame equivalence. The original 200-record audit and nine exact replays still pass. Reproduce with the commands in README; no large demand factorial benchmark is claimed. Demand modes and all interventions are tested on actual small runs, while the final five-seed spatial benchmark intentionally focuses on one closure.

The existing NYC Parks Properties secondary function already qualifies under the documented real-data requirement. Its November 18 retained source hash remains unchanged. Official metadata and the identical Manhattan non-retired category query were checked November 28:396 records,66 Neighborhood Park records, source rows-update timestampNovember 25 14:08:56 UTC. Review evidence is saved separately. Borough-wide property counts inform optional abstract park-block probability only. No physical cell scale, real household demand, speed, service, crowd intensity or money calibration is claimed; those measurements and external validation remain necessary for real-world recommendations. The rectangular map is not replaced with GIS.

Browser inventory was retried and returned no apps/browsers with an unavailable access host. Consequently no manual browser QA is claimed for panel layout/scrolling, mission generation, robot selection, optimization/progress/cancellation, chart interaction, replay, editing, A/B comparison, exports or responsive desktops. Automated DOM, worker, camera, source and path checks cover their stated scope, not CSS/pointer/browser responsiveness. A manual desktop review, real instruction-manual video and final slide deck remain Final Assignment work. `FINAL_DEMO_PLAN.md` now provides a concise five-minute walkthrough grounded in these actual results.

## Files changed in Phase 4

- Added `src/optimization/sensitivity.js`, `spatial-design.js`; extended existing `study.js`, `worker.js`, `charts.js`, `ui.js`.
- Extended `src/delivery/mission.js`, `ui.js`, `index.html`, `styles.css`; no simulation-physics or original-policy replacement.
- Added `scripts/run-spatial-studies.mjs`, `validate-spatial-studies.mjs`; added `tests/sensitivity.test.js` and extended `tests/ui.test.js`, `pages.test.js`.
- Added `docs/SPATIAL_STUDIES.json`, `SPATIAL_STUDIES_RUNS.csv`, `SPATIAL_VALIDATION.json`, `data/PARK_PROFILE_VALIDATION.json`; updated `data/PARK_PROFILE.md`.
- Updated README, semantic model, final requirements, demonstration plan and this existing implementation report. `docs/FLEET_STANDARD_RESULTS.json` gains derived return/package/replan/resequence statistics; its original plans and measured records are preserved. `docs/FLEET_VALIDATION.json` is refreshed by the unchanged prior audit.

Earlier uncommitted delivery/Phase 3/A/B improvements remain in the working tree. No new dependency, commit, push or deployment was introduced. Existing live-reload preview remains at **http://127.0.0.1:4173/**. The focused study JSON is about 63 MB and loads only on request; general study import/persistence, physical/economic calibration and large demand/multiple-disturbance inference remain outside the completed focused studies.

Final production verification: `npm run build` succeeds; repository-prefix HTTP checks pass for **78 files /46 ES modules**, including both new analysis modules, the module worker, source-review evidence and the large measured-study exports. `git diff --check` is clean. Package/dependency files and `.github/workflows/` remain unchanged. The local preview responds with the Phase 4 controls on port4173. Manual browser QA remains explicitly pending.

# Phase 5 — Final interface, transparency and demonstrations

The interface now has five compact work modes using the existing panel/controller architecture: Mission, Simulation, Optimization, Spatial Design and Results. Existing DOM control nodes/handlers are reorganized rather than replaced with a new application. Mission definition is separated from playback; current robot cargo/decision alternatives precede collapsible metrics; single-seed A/B/iteration is in Spatial Design; measured archives and three presentation entry points are in Results. Advanced assumptions/free exploration/technical diagnostics remain available. Primary mission actions, simulation clock/Pause/Resume and active optimization progress/cancellation have fixed panel controls, while bodies scroll independently. Existing utility buttons remain available through Map tools/Map options. Keyboard mode navigation and unchanged canvas dimensions are tested.

Quick Start provides the five-step workflow without covering the map. Data & Assumptions uses the displayed/prepared mission configuration and documents the NYC Parks category ratio, synthetic demand, cells/second, capacity, operating coefficients and separate one-time design charges. The model is not labeled a calibrated NYC prediction. A form-change/lock notice clarifies when Generate or clearing a matched reference is needed. Precomputed archives and new session studies have distinct labels; existing source data is not rewritten. The focused archive is fetched once per session.

Presentation entry points use the measured manifest `PRESENTATION_DEMOS.json`: deadline representatives (seed5), C-2's26.2s enhanced-policy decision (seed1) and the four-Courier A/B closure pair (seed5). Paths come from exact replay. Demo2 begins with individual empty knowledge, pauses after the actual event and refreshes the Inspector; Resume verifies completion. Demo3 chunk-replays and verifies both conditions into the existing A/B renderer/archive, showing the real three-cell treatment and cyan/pink trajectories. No averaged path, screenshot or video is fabricated. The actual recording and slide deck remain user deliverables; `FINAL_DEMO_PLAN.md` contains a short recording voiceover, sequence, stable IDs/seeds and a viewport-specific checklist.

The counterintuitive result has been audited with ten exact fixed-fleet replays across five seeds. The flip is caused at the feasibility criterion by seed5 A's unfinished C-1 garage return at600s. A's last package arrives538.4s; its final depot arrival is599.6s; the already recorded60-minute control finishes garage return600.4s. B delivers its last package516.4s and completes returns573.2s. Hence the strict cutoff misses A by0.4s; it does not show an inherently lower physical fleet requirement. Assignments match. Full trajectories, observed treatment cells, visit order, waits, occupancy events, return times and meaningful replans are archived in `CLOSURE_INVESTIGATION.json`. They do not isolate a unique upstream mechanism; that mechanism remains unresolved. Other seeds include slower B outcomes. Present the tradeoff and threshold sensitivity rather than a general causal claim.

Browser access was attempted again: inventory returned no apps/browsers because the native/browser access host is unavailable. **No manual browser QA is claimed**, including console/network inspection or1280×800/1440×900 CSS/pointer review. The full manual checklist states actions and expected results for generation/playback/inspection, optimization/cancellation, loading/charts/replay, editing/A/B/selection, exports and responsive layout. Automated DOM/engine/worker checks cover their stated behavior. No original assignment PDF/DOCX/rubric was found in the repository; `FINAL_REQUIREMENTS.md` audits the supplied list and identifies remaining manual/submission/data gaps rather than certifying an unseen rubric.

Files changed this phase: new `src/workspace.js`, `src/demonstrations.js`, `scripts/investigate-closure.mjs`, `tests/presentation.test.js`, `docs/PRESENTATION_DEMOS.json`, `docs/CLOSURE_INVESTIGATION.json`; extended `src/main.js`, `panels.js`, `agent-ui.js`, `delivery/ui.js`, `optimization/ui.js`, `index.html`, `styles.css`, `tests/ui.test.js`, `tests/pages.test.js`; updated README, semantic model, requirement matrix, demonstration plan and this report. The original measured fleet/spatial JSON/CSV files and the simulation/planning/physics policies are preserved. Audit reports may receive refreshed verification timestamps. No dependencies, commit, push or deployment are added.

Final Phase 5 validation: **144 automated tests pass**, zero failures/skips. Final focused interface/path regression checks also pass. The existing A/B, iteration, delivery, 200-record fleet and1,075-condition spatial audits all exit successfully, including their representative exact replays and fast/animated comparisons. Ten additional fixed-fleet paired replays underpin the closure investigation. Production build succeeds; Pages-prefix checks pass for **82 files /48 ES modules**, including both new UI modules and demonstration/evidence JSON. The original spatial-study SHA-256 matches the presentation manifest. `git diff --check` is clean; dependencies and Pages workflow are unchanged. The existing local live-reload preview responds at127.0.0.1:4173. Technically prepared for publication, with manual browser review and explicit publication approval still pending. No commit, push or deployment was performed.
