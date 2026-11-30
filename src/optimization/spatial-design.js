import { metricIntervention } from '../real-city/experiments.js';
import { environmentChanges, hasValidRoutes } from '../design.js';
import { isTraversable } from '../environment.js';
import { neighbors, positionOf, insideArea } from '../agents/nav.js';
import { validateDeliveryEnvironment, manhattan } from '../delivery/mission.js';
import { fleetStudySlice } from './sensitivity.js';
import { summarizeFleetStudy } from './study.js';
export const DESIGN_COST_DEFAULTS = Object.freeze({ enabled: false, roadAdded: 10, roadModified: 5, depotRelocated: 100, obstructionModified: 5 });
export function interventionCost(before, after, settings = {}, { depotRelocated = false } = {}) {
  const config = { ...DESIGN_COST_DEFAULTS, ...settings };
  for (const key of ['roadAdded', 'roadModified', 'depotRelocated', 'obstructionModified']) if (!Number.isFinite(config[key]) || config[key] < 0) throw new Error('Design costs must be finite and nonnegative.');
  const counts = { roadAdded: 0, roadModified: 0, depotRelocated: Number(depotRelocated), obstructionModified: 0 };
  for (let index = 0; index < before.layers.static.length; index++) {
    const a = before.layers.static[index], b = after.layers.static[index];
    if (a !== b && b === 'road' && a !== 'road') counts.roadAdded++;
    else if (before.layers.overlays[index] === 'closure' && after.layers.overlays[index] !== 'closure') counts.obstructionModified++;
    else if (a === 'road' && (a !== b || before.layers.overlays[index] !== after.layers.overlays[index])) counts.roadModified++;
    // Categories are exclusive: obstruction→road is charged as road addition, not twice.
    else if (a !== b && ['obstacle', 'construction'].includes(a)) counts.obstructionModified++;
  }
  const components = Object.fromEntries(Object.keys(counts).map(key => [key, config.enabled ? counts[key] * config[key] : 0]));
  return { enabled: config.enabled, assumptions: config, counts, components, total: Object.values(components).reduce((a, b) => a + b, 0), units: 'Illustrative abstract design units, not municipal expenditure. One-time total; operating cost is a per-mission mean.' };
}
export function observedRoadUsage(records) {
  const counts = new Map(); for (const record of records) for (const [index, count] of record.usage || []) counts.set(index, (counts.get(index) || 0) + count); return counts;
}
function valid(environment, templates) { return templates.every(plan => { try { validateDeliveryEnvironment(environment, plan); return hasValidRoutes(environment, plan); } catch { return false; } }); }
function distance(environment, start, goal) {
  const seen = new Set([start]), queue = [[start, 0]], area = environment.simulation.activeArea, width = environment.grid.width;
  for (let head = 0; head < queue.length; head++) { const [index, steps] = queue[head]; if (index === goal) return steps; for (const next of neighbors(index, width, environment.grid.height)) if (!seen.has(next) && insideArea(next, width, area) && isTraversable(environment, next)) { seen.add(next); queue.push([next, steps + 1]); } } return Infinity;
}
/** Host-only design authoring; global connectivity checks never enter robot memory. */
export function createSpatialIntervention(source, type, { records = [], depotIndex = null, costs = {} } = {}) {
  if (!['connectivity', 'closure', 'congestion', 'depot'].includes(type)) throw new Error('Unknown spatial intervention.');
  if (source.environment?.urban || source.definition?.environment?.urban) return metricIntervention(fleetStudySlice(source), type, { records, depotIndex });
  const definition = fleetStudySlice(source), environment = structuredClone(definition.environment), before = structuredClone(environment), width = environment.grid.width, height = environment.grid.height, area = environment.simulation.activeArea;
  const protectedCells = new Set(definition.templates.flatMap(plan => [...plan.requiredCells, ...plan.mission.households.map(h => h.buildingIndex), ...plan.mission.stagingCells]));
  const available = index => insideArea(index, width, area) && !protectedCells.has(index) && !environment.layers.semantic[index] && !environment.layers.dynamic[index];
  let evidence = null;
  if (type === 'connectivity') {
    const candidates = [];
    for (let start = 0; start < width * height; start++) if (environment.layers.static[start] === 'road' && isTraversable(environment, start) && insideArea(start, width, area)) for (const [dx, dy] of [[1, 0], [0, 1]]) {
      const cells = []; let end = null;
      for (let length = 1; length <= 10; length++) { const x = start % width + dx * length, y = Math.floor(start / width) + dy * length; if (x >= width || y >= height) break; const index = y * width + x;
        if (environment.layers.static[index] === 'road' && isTraversable(environment, index)) { if (cells.length) end = index; break; }
        if (!available(index) || isTraversable(environment, index)) break;
        cells.push(index);
      }
      if (end !== null) candidates.push({ start, end, cells, saving: distance(environment, start, end) - cells.length - 1 });
    }
    const best = candidates.filter(c => Number.isFinite(c.saving) && c.saving > 0).sort((a, b) => b.saving - a.saving || a.cells.length - b.cells.length || a.start - b.start)[0];
    if (!best) throw new Error('No protected-cell-safe straight road connection found. Paint a connection manually and run a referenced study.');
    for (const index of best.cells) { environment.layers.static[index] = 'road'; environment.layers.overlays[index] = null; }
    evidence = { kind: 'geometry', endpoints: [best.start, best.end], existingWalkableDistance: best.saving + best.cells.length + 1, newConnectionSteps: best.cells.length + 1, interpretation: 'Shorter host-checked physical connection; delivery benefit is not assumed.' };
  } else if (type === 'depot') {
    const old = definition.templates[0].mission.depot.index;
    const candidates = environment.layers.static.flatMap((terrain, index) => terrain === 'road' && available(index) && isTraversable(environment, index) && manhattan(index, old, width) >= 8 ? [index] : []);
    const next = depotIndex ?? candidates.sort((a, b) => manhattan(a, Math.floor(height / 2) * width + Math.floor(width / 2), width) - manhattan(b, Math.floor(height / 2) * width + Math.floor(width / 2), width) || a - b)[0];
    if (!candidates.includes(next)) throw new Error('Choose an accessible road depot outside locked demand/start cells, at least eight cells from the old depot.');
    for (const plan of definition.templates) { const oldIndex = plan.mission.depot.index; plan.mission.depot = { id: 'DEPOT', index: next, position: positionOf(next, width) }; plan.requiredCells = [next, ...plan.mission.households.map(h => h.index)]; if (environment.layers.semantic[oldIndex] === 'depot') environment.layers.semantic[oldIndex] = null; }
    environment.layers.semantic[next] = 'depot'; evidence = { oldDepot: old, newDepot: next, starts: 'All initial positions and final garage bays remain fixed to isolate depot location. Couriers travel to the relocated depot to load/return.' };
  } else {
    const usage = observedRoadUsage(records);
    if (!usage.size) throw new Error('This intervention requires recorded road usage. Run a fleet study, or replay a recorded Standard Study seed first.');
    const ranked = [...usage].filter(([index]) => available(index) && environment.layers.static[index] === 'road' && isTraversable(environment, index)).sort((a, b) => b[1] - a[1] || a[0] - b[0]);
    const changed = [];
    for (const [index, visits] of ranked) { const original = environment.layers.static[index]; environment.layers.static[index] = type === 'closure' ? 'construction' : 'crowd'; if (!valid(environment, definition.templates)) environment.layers.static[index] = original; else changed.push({ index, baselineVisits: visits }); if (changed.length >= (type === 'closure' ? 3 : 6)) break; }
    if (!changed.length) throw new Error('No observed high-use road cells can be changed while protecting demand and alternative routes.');
    evidence = { kind: 'recorded Courier movements', cells: changed, sourceRuns: records.filter(r => r.usage?.length).map(r => ({ key: r.key, seed: r.seed, movementFingerprint: r.movementFingerprint })), treatment: type === 'closure' ? 'Static construction obstruction, alternative routes retained.' : 'Static high-cost crowd terrain; no invented temporary event schedule or extra pedestrian stream.' };
  }
  if (!valid(environment, definition.templates)) throw new Error('Intervention does not preserve all matched starts and reachable delivery points.');
  environment.name = `${before.name} · ${type}`; definition.environment = environment;
  definition.label = environment.name; definition.intervention = { type, changes: environmentChanges(before, environment), evidence, designCost: interventionCost(before, environment, costs, { depotRelocated: type === 'depot' }) }; definition.demandSource ||= source.label;
  return definition;
}
export function compareSpatialStudies(a, b) {
  const normalize = definition => definition.templates.map(plan => ({ navigationVersion: definition.environment.urban?.navigationVersion||null, robotProfile:plan.robotProfile||null, seed: plan.seed, households: plan.mission.households, packages: plan.mission.packages, config: { ...plan.mission.config, distribution: plan.mission.config.distribution || 'uniform' }, starts: plan.starts }));
  const matrix = definition => definition.jobs.map(job => [job.robots, job.allocation, job.routing, job.seed]).sort();
  const matched = JSON.stringify(matrix(a.definition)) === JSON.stringify(matrix(b.definition)) && JSON.stringify(normalize(a.definition)) === JSON.stringify(normalize(b.definition)) && a.definition.requiredCompletion === b.definition.requiredCompletion && a.definition.reliability === b.definition.reliability;
  const summarize = study => { const measured = summarizeFleetStudy(study.definition, study.records), cost = study.definition.intervention?.designCost || { total: 0, enabled: false }; return { label: study.definition.label, complete: measured.complete, changedCells: study.definition.intervention?.changes.cells.length || 0, intervention: study.definition.intervention?.type || 'baseline/manual', recommendations: measured.recommendations, configurations: measured.configurations, pareto: measured.pareto, designCost: cost, combinedLowestCost: measured.recommendations.lowestCost ? measured.recommendations.lowestCost.meanCost + cost.total : null }; };
  return { matched, note: matched ? 'Matched demand, policy matrix, seeds and operating assumptions. Depot relocation intentionally changes only the depot and its semantic markers; starts/garages stay fixed.' : 'Unmatched inputs: inspect exported conditions before attributing differences to space.', a: summarize(a), b: summarize(b) };
}
