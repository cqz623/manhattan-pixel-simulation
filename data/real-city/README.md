# Morningside Heights — prepared source geometry

This is a bounded, geographically grounded environment, separate from Abstract City. Open **Environment → Real City · Morningside**. The default remains Abstract City if loading fails. No source GIS service is contacted by the website; prepared JSON and vendored Three.js are local assets.

## Data and provenance

| Acquired source | Browser extract | Interpretation |
| --- | --- | --- |
| [NYC OTI Building Footprints service](https://services6.arcgis.com/yG5s3afENB5iO9fj/arcgis/rest/services/BUILDING_view/FeatureServer/0) / [official field documentation](https://raw.githubusercontent.com/CityOfNewYork/nyc-geo-metadata/main/Metadata/Metadata_BuildingFootprints.md) | 96 building features | Actual polygon geometry and roof-above-ground attributes; stable DOITT_ID identifiers. All 96 have positive published roof heights. |
| [NYC planimetric sidewalks](https://data.cityofnewyork.us/d/52n9-sdep) | 12 polygons | Source pedestrian-space geometry, not accessibility certification. |
| [NYC planimetric roadbeds](https://data.cityofnewyork.us/d/i36f-5ih7) | 19 polygons | Vehicle pavement, blocked to robots by default. |
| [NYC street centerlines](https://data.cityofnewyork.us/d/inkn-q76z) | Boundary construction | Actual named-street intersections determine the study polygon. |
| [2015 Street Tree Census](https://data.cityofnewyork.us/d/uvpi-gqnh) | 164 historical tree records | Positions and DBH are census attributes, not a present-day survival survey. Source DBH inches become meters. Tree crowns are procedural. |

The [processing manifest](./manifest.json) contains retrieval times, source update metadata, original queries, SHA-256 digests, coordinate controls, repair records, feature counts and resolution timings. Raw bounded snapshots are retained under `data/real-city/source/` for offline reproducibility and deliberately excluded from the Pages artifact. NYC Open Data [terms of use](https://opendata.cityofnewyork.us/overview/#termsofuse) apply; no CC0/CC-BY license is asserted. The sidewalk/roadbed metadata and [capture rules](https://raw.githubusercontent.com/CityOfNewYork/nyc-planimetrics/main/Capture_Rules.md) describe planimetric acquisition, not surveyed curb ramps or crossings.

The user-provided building view `3g6p-4u5s` is map-only; acquisition uses its official ArcGIS feature service instead. Sidewalk map view `vfx9-tbb6` is also not a tabular endpoint. Deprecated tree/older endpoints `5rq2-4hqu` and `nyn4-qq63` returned HTTP 404; the working 2015 census table has longitude/latitude attributes rather than a geometry column.

### 3D archive investigation

Both archive endpoints responded successfully to verified-TLS HEAD requests:

- [NYC 3-D Building Model catalog](https://catalog.data.gov/dataset/3-d-building-model): [CityGML bulk download](https://s-media.nyc.gov/agencies/oti/DA_WISE_GML.zip), 916,369,666 bytes; HTTP Last-Modified December 1, 2022. Catalog issued 2016, updated 2023.
- [TUM 3D City Model of NYC](https://www.asg.ed.tum.de/en/gis/projects/3d-city-model-of-new-york-city/): [LoD2 CityGML archive](https://www.3dcitydb.net/3dcitydb/fileadmin/public/datasets/NYC/NYC_buildings_CityGML_LoD2/NYC_Buildings_LoD2_CityGML.zip), 2,465,425,579 bytes; Last-Modified April 26, 2017.

These are citywide bulk archives with no verified bounded feature-query endpoint. They were **not downloaded or imported**. That is a scope/size decision, not an assertion that they are inaccessible. Current bounded footprints and published roof heights supply a LoD1 extrusion. Roof shapes, vertical setbacks and exact individual facades have not been recovered. The source page did not establish a distinct unrestricted license for the academic archive; no redistribution right is assumed.

## Boundary and coordinate contract

The polygon follows official centerline intersections of Broadway and Amsterdam Avenue with W114 and Cathedral Parkway/W110. Broadway has multiple carriageway intersections; their midpoint is used. Approximate extent: longitude −73.966702 to −73.962009; latitude 40.802980 to 40.806714. The local bounding rectangle is **395 × 415 meters**; the actual study polygon remains clipped within it.

- Native NYC footprint metadata: EPSG:2263 (US survey feet); service EPSG:3857; bounded GeoJSON export EPSG:4326.
- Processing/physics: WGS84 / UTM zone 18N, **EPSG:32618**, meters.
- Local `(east,north)` = UTM coordinates minus the manifest's `originUTM`.
- Grid center `(column,row)` = `((column+.5)s, H-(row+.5)s)` in local meters.
- Three.js world = `(east, heightAboveFlatDisplayGround, -north)`. Analytical camera uses the same north-up inversion.
- Source `HEIGHT_ROOF` feet above ground × **0.3048** = roof height meters. Published building-base elevations are converted and retained as attributes. They are not a continuous terrain model.

Control-point tests compare JS transforms with PyProj within 2 mm; inverse geographic checks use 1e-7 degrees. Polygon extrusion tests verify horizontal bounds, holes and height. No browser screenshot is implied by those tests.

## Semantic/physical assumptions

The selected grid is **395 × 415 cells at 1 m** (163,925 cells). The 0.5 m evaluation has 790 × 830 cells (655,700), exceeding the existing 512-cell dimension limit. The manifest records processing time and estimated lower-bound memory; these are preparation measurements, not browser frame-rate or total-heap benchmarks.

Sidewalk minus actual building footprints and census-tree trunk disks defines baseline pedestrian space. Robot centers and cardinal swept segments must both meet source-boundary clearance. Building, roadway, water and unverified cells are blocked. **22 inferred crossing candidates are retained as a diagnostic geometry layer but are disabled in the baseline**; no verified crosswalk/curb-ramp/traffic-signal dataset was acquired. No unsourced park or publicly accessible courtyard is invented inside the study area.

Default illustrative robot: **0.60 m wide × 0.80 m long × 0.55 m high**, Courier **1.2 m/s**, Explorer **1.0 m/s**, minimum extra clearance **0.15 m**, cargo capacity **5**. Accessibility conservatively uses the circumscribed half-diagonal plus clearance (0.65 m radius). Occupancy separation uses twice that radius. Grid-authored barriers occupy full square cells. These assumptions do not certify legal accessibility, slopes, overhead clearances or a measured commercial robot specification.

There are **6,644 navigable cells**, 102 disconnected pedestrian components, and 91 inferred access candidates across the extract. The largest component has 1,516 cells. Mission authoring chooses the component with the most building access candidates: **11**, with its depot. Closed unverified crossings explain the constrained scope; no citywide accessibility claim is made. Default Real mission settings are 5 households, 10 packages, 1 Courier plus the existing 2 Explorers, 30 minutes. Requests exceeding available candidate addresses fail explicitly.

Access points are nearest safe sidewalk candidates within 4.5 m of a source building, with stable building IDs and an inferred status. Household demand is synthetic. Inspect a nearby accessible cell and use **Correct nearest inferred entrance** (within 6 m); regenerate the mission afterward. User corrections remain explicitly unsurveyed.

## Views and design workflow

- **Analytical:** existing editor, semantic raster, exact footprint outlines, live knowledge/routes and recorded A/B overlays. Individual-memory views do not receive remote source outlines.
- **Urban:** lazy-loaded local Three.js, orbit/pan/zoom, reset camera, actual footprint extrusion including polygon holes.
- **Robot:** third-person follow of the selected live agent (or a Courier), its actual pose and observed cells. The camera is a visualization, **not a computer-vision sensor**.
- **Realistic / Clay / Analysis:** shared geometry, material/overlay changes only. No view method advances or resets the engine. Recorded A/B views use Analytical automatically rather than displaying live 3D robots as recorded evidence.

Brick/stone treatment, windows, doors, roof-edge lines, curb lines, tree crowns, lamps and benches are procedural approximations. Construction year only informs a procedural brick/stone choice; it is not verified material classification. No commercial land-use or exact storefront appearance is asserted. Daylight/PBR materials and shadows are provided; screen-space ambient occlusion is not implemented. Procedural furniture is placed away from baseline navigable robot footprints and hidden after design/profile changes. Source tree trunks remain semantic obstacles. All styles use the same underlying source geometry.

Abstract and Real workspaces keep separate live environments, undo stacks, missions, agent state, scenario archives and fleet studies **in memory**. Switching pauses playback. Save JSON and export studies before reloading the page; this is not persistent database storage. Abstract presentation/standard archives cannot be loaded as Real results. The Real settings panel can load the actual separate Real validation records for existing fleet replay/result inspection.

For A/B: generate Real mission → Capture A → Duplicate A into B → edit B → run matched A/B → inspect changed cells and recorded paths → Select A/B → Next Iteration. The Real design panel supports closure, widening, connection, barrier, congestion and alternative depot. Source geometry is retained; hypothetical masks, cell patches and design geometry are separate scenario metadata. Frozen starts/addresses are protected. Moving a depot changes the task definition: use the existing referenced fleet intervention workflow (matched demand/starts, intentionally different depot) or generate a new mission, rather than claiming the same unchanged depot task. Real fleet intervention authoring uses actual recorded road usage and source clearance; no benefit is assumed.

## Reproduce offline preparation

Run from the repository root (Python only for data preparation):

```sh
python3 -m venv /private/tmp/pixel-real-gis
/private/tmp/pixel-real-gis/bin/pip install -r scripts/real-city/requirements.txt
# Existing raw snapshots are sufficient; acquisition overwrites only with explicit --refresh.
/private/tmp/pixel-real-gis/bin/python scripts/real-city/acquire.py --refresh
/private/tmp/pixel-real-gis/bin/python scripts/real-city/prepare.py
/private/tmp/pixel-real-gis/bin/python scripts/real-city/test_pipeline.py
node scripts/validate-real-city.mjs
npm test
npm run build
npm run check:pages
```

`acquire.py --bbox west south east north` configures the source query envelope. `prepare.py --boundary path/to/boundary.geojson --cell-size 1 --output path/to/output` accepts a custom EPSG:4326 Polygon within the acquired source coverage. Ordinary browser operation requires neither Python GIS packages nor a backend. Keep matching `geometry.json`, `environment.json` and `manifest.json` together. Scenario imports from another prepared dataset are rejected until matching geometry assets are prepared and the page reloaded.

## Validation and limitations

See the [actual Real validation JSON](../../docs/REAL_CITY_VALIDATION.json) and [CSV](../../docs/REAL_CITY_RUNS.csv). Eight runs use 5 inferred-address households, 10 synthetic packages, seed 1, 30 minutes, 1–2 Couriers and all four baseline/intelligent allocation/routing combinations, with two existing Explorers. They are independent Real City executions, not renamed Abstract measurements.

The initial complete audit delivered **0–9 / 10 packages** per run; **none fully completed** by 30 minutes. Recorded movements remain on the pedestrian network and meet source swept clearance. All failures, travel costs and waits remain recorded. Conservative single-file sidewalks and existing multi-agent policies can yield incomplete missions; no claim of a uniquely diagnosed cause, calibrated delivery performance or improved real-world strategy is made. The final validation script also audits physical separation every tick and preserves actor status diagnostics.

Browser access host was unavailable during implementation. No screenshots, observed WebGL frame rate, GPU shader compilation, browser console/network inspection or manual camera/CSS acceptance is claimed. Scene construction, coordinate alignment, material switching and state synchronization are exercised in Node/DOM tests, which cannot replace actual visual review. Surveyed entrances/crossings/ramps, present-day tree survey, continuous terrain, roof LoD2, exact facade materials/storefronts, physical calibration and real congestion schedules remain outstanding data/model work.

## Phase 6C additions

The original eight failure records above remain immutable. New Real missions now carry `urban.navigationVersion: 2`; historical definitions with no version use legacy navigation for exact replay. Version 2 filters frontiers by observed swept links, uses a local observed-space clearance maneuver, reuses stamped search buffers and interprets sight/near-awareness parameters in meters. At 0.5 m resolution, 6 m sight becomes 12 cells; the default 1 m model retains its original physical sight distance.

**Navigation diagnostics** is a designer-only analytical layer, with component colors, tiny isolated segments, clearance masks, entrance validation/reachability and crossing evidence. Private agent-knowledge viewing hides it. All 91 inferred entrances are valid source-associated pedestrian candidates; 80 are outside the depot component, and five source buildings have no qualifying candidate. Generated mission status explicitly reports that scope rather than implying whole-neighborhood delivery coverage.

Bounded [DOT ramp points](https://data.cityofnewyork.us/d/ufzp-rrqu) yielded 38 locations inside the study polygon. [Enhanced crossing](https://data.cityofnewyork.us/d/6ax4-q5k4) and [raised crosswalk](https://data.cityofnewyork.us/d/uh2s-ftgh) point tables yielded zero local points. These are specialized point inventories, not complete continuous crossing geometries or compliance certification. The [crossing evidence asset](crossing-evidence.json) preserves classification/source queries. Raw `crossing-source/` snapshots are excluded from Pages alongside the original raw GIS source folder.

Baseline: 102 components, 6,644 navigable cells, depot component 1,321 cells and 11/91 reachable entrances. Explicitly hypothetical corridors: 90 components, 7,302 navigable cells, depot component 5,550 cells and 35/91 reachable entrances. Roadbeds remain blocked outside the defined corridors. Both networks retain the same five frozen mission addresses; adding connections does not guarantee improved discovery or delivery.

Use **Load measured Phase 6C results** to inspect 20 actual controls (seven fully complete) without changing the current mission. [Detailed Phase 6C report](../../docs/REAL_CITY_6C_REPORT.md), [CSV](../../docs/REAL_CITY_6C_RUNS.csv), [summary](../../docs/REAL_CITY_6C_SUMMARY.json), [exact original replay diagnostics](../../docs/REAL_CITY_6C_DIAGNOSTICS.json).

New decorative floor/window/entry/storefront details, parapets, generated 128 px material tiles, contact shading, curb trim, lane paint, tree pits and furniture are procedural. Curb/furniture placement checks the actual display-profile navigation mask and hides those details after source/profile/design changes. Hypothetical crossings hide curb trim rather than invent surveyed ramps. No white crosswalk geometry is asserted. Contact shading approximates ambient occlusion; no SSAO pipeline is claimed.

Robot follow now offers third-person (2.1 m) and street-level (at least 0.85 m, above configured robot body) cameras. Footprint intersection/ground checks protect camera positions and swept camera segments. HUD destination, route, observed cells/range and decisions use the same focused robot. Rendering remains separate from sensing; no image-based perception is implemented. The browser host is still unavailable, so visual acceptance is outstanding.

Reproduce the new data/controls with `scripts/real-city/acquire_crossings.py`, `scripts/diagnose-real-city.mjs`, `scripts/validate-real-city-6c.mjs` and `scripts/verify-real-city-6c.mjs`. Python uses the same pinned GIS requirements. Avoid overwriting original 6B/Abstract measurement archives when running new studies.

Version 2 validates the single-cell integrator's speed limit (`cellSizeMeters / 0.2` m/s). Thus a 0.5 m grid rejects speeds above 2.5 m/s rather than silently capping motion. The selected 1 m grid and default 1.2/1.0 m/s assumptions are unaffected. Trees, facade details and curb trims use instanced geometry/shared resources; actual GPU performance remains unverified.

## Phase 6D: conservative hybrid graph and single-depot controls

The [vector/raster audit](../../docs/REAL_CITY_6D_CONNECTIVITY.json) measures component areas, entrances, depot membership, tiny fragments and boundary proximity. Source/eroded vector components are 12 baseline and 2 hypothetical, while the retained cardinal grid remains 102 and 90. No geometry or original environment was rewritten to resolve the artifacts.

Mission Navigation selects grid or opt-in hybrid; Coordination selects existing avoidance or local reservations/passing. Generate a new mission to apply these controlled conditions. Diagnostics → Spatial network offers source graph (designer truth), private robot-known graph, active route, conflicts and candidate service areas. Both Analytical and Urban overlays use the existing grid/local/world transform. Ground-truth overlays hide during private knowledge inspection.

Analyze candidate depots from the selected referenced fleet baseline, or the current frozen mission if none is selected. The existing Spatial workflow then evaluates a single alternative with matched tasks, starts and costs. Different-component candidates are disclosed with unreachable demand; no address is silently dropped. Multiple depots are not implemented. Inferred corridor inspection/editing remains explicitly hypothetical; the 38 ramp points do not supply complete crossings. Intervention prices are unpriced/null unless the user supplies illustrative design assumptions.

[Phase 6D results](../../docs/REAL_CITY_6D_REPORT.md) retain 35 actual runs for 45 five-seed logical comparisons, including failures. The hybrid method does not improve aggregate deliveries in Study A; the alternative depot improves some seeds; no 5/5 reliable fleet is found within R1–R2 on either network. [Actual CSV](../../docs/REAL_CITY_6D_RUNS.csv). Source architecture, original measured archives and prepared baseline geometry remain unchanged.

Reproduce with `scripts/real-city/audit_connectivity.py`, `scripts/run-real-city-6d.mjs`, and `scripts/verify-real-city-6d.mjs`, followed by the full JS/GIS and Pages checks. Live rendering/interaction QA remains unavailable because the browser host cannot start; no new screenshots or GPU claims are made.
