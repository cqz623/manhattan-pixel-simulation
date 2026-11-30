import { createDeliveryPlan, validateDeliveryEnvironment } from '../delivery/mission.js';
import { FixedEnvironmentRun } from '../ab-comparison.js';
import { auditDelivery } from '../delivery/runtime.js';

export const STRATEGIES = ['baseline', 'intelligent'].flatMap(allocation => ['baseline', 'intelligent'].map(routing => ({ allocation, routing })));
export const configurationKey = ({ robots, allocation, routing, variant }) => `${variant ? variant + '|' : ''}${robots}:${allocation}:${routing}`;
const mean = values => values.length ? values.reduce((a, b) => a + b, 0) / values.length : null;
export function createFleetStudy(environment, options = {}, reference = null) {
  const { minimum = 1, maximum = 10, repetitions = 5, requiredCompletion = 1, reliability = 1, includeDecision = false, label = environment.name, mission = {} } = options;
  if (![minimum, maximum].every(n => Number.isInteger(n) && n >= 1 && n <= 10) || minimum > maximum) throw new Error('Fleet range must be ordered integers from 1 to 10.');
  if (![1, 5, 10].includes(repetitions) || !(requiredCompletion > 0 && requiredCompletion <= 1) || ![.8, .9, 1].includes(reliability)) throw new Error('Invalid repetitions, completion requirement or reliability.');
  const templates = reference ? structuredClone(reference.templates) : Array.from({ length: repetitions }, (_, repetition) => createDeliveryPlan(environment, { ...mission, robots: 10, seed: ((mission.seed || 1) - 1 + repetition) % 4294967295 + 1 }));
  for (const plan of templates) validateDeliveryEnvironment(environment, plan);
  const strategies = [...STRATEGIES, ...(includeDecision ? ['baseline', 'intelligent'].map(allocation => ({ allocation, routing: 'decision' })) : [])];
  const jobs = [];
  for (let robots = minimum; robots <= maximum; robots++) for (const strategy of strategies) for (let repetition = 0; repetition < templates.length; repetition++) jobs.push({ index: jobs.length, robots, ...strategy, repetition, seed: templates[repetition].seed });
  return { version: 1, engine: 'AgentSimulation / fixed 0.2 s', label, environment: structuredClone(environment), templates, minimum, maximum, repetitions: templates.length, requiredCompletion: reference?.requiredCompletion ?? requiredCompletion, reliability: reference?.reliability ?? reliability, includeDecision, jobs, eventSchedule: [], demandSource: reference?.demandSource || label, initialKnowledge: 'Empty independent memories; public task addresses. Two fixed Explorers.', starts: 'Courier prefix of 10 reserved non-blocking bays; Explorers use fixed bays 11 and 12. Demand and headings generated before selecting fleet prefix.' };
}
export function fleetPlan(definition, job) {
  const plan = structuredClone(definition.templates[job.templateIndex ?? job.repetition]);
  plan.starts = plan.starts.filter(start => start.type !== 'courier' || Number(start.id.split('-')[1]) <= job.robots);
  Object.assign(plan.mission.config, { robots: job.robots, allocation: job.allocation, routing: job.routing });
  return plan;
}
export function createFleetRun(definition, job) {
  const plan = fleetPlan(definition, job);
  return new FixedEnvironmentRun(definition.environment, plan, plan.mission.config.deadlineMinutes * 60);
}
/** Stable FNV-1a trace fingerprint, for reproducibility checks, not cryptographic security. */
export function movementFingerprint(simulation) {
  let hash = 2166136261;
  const add = text => { for (let i = 0; i < text.length; i++) hash = Math.imul(hash ^ text.charCodeAt(i), 16777619) >>> 0; };
  for (const agent of simulation.agents) { add(agent.id); for (const step of agent.trail) add(`${step.index}:${step.time}:${step.trip};`); }
  return hash.toString(16).padStart(8, '0');
}
export function recordFleetRun(definition, job, run) {
  if (!run.done) throw new Error('Cannot record an unfinished run.');
  const runtime = run.simulation.delivery; auditDelivery(runtime);
  const metrics = runtime.metrics(run.simulation.time), packages = structuredClone([...runtime.packages.values()]);
  const known = new Set(run.simulation.agents.flatMap(agent => agent.memory.cells.flatMap((cell, index) => cell ? [index] : [])));
  metrics.explorationCoverage = known.size / run.simulation.agents[0].memory.total;
  const completed = metrics.status === 'completed' && metrics.fleetReturnedAt <= run.ticks * .2 + 1e-7;
  const timestamps = packages.filter(p => p.deliveredAt !== null).map(p => p.deliveredAt).sort((a, b) => a - b);
  const targetTime = timestamps[Math.ceil(packages.length * definition.requiredCompletion) - 1] ?? null;
  const requirementMet = definition.requiredCompletion === 1 ? completed : targetTime !== null && targetTime <= run.ticks * .2 + 1e-7;
  return { ...job, key: configurationKey(job), completed, requirementMet, targetTime, metrics, packages, movementFingerprint: movementFingerprint(run.simulation),
    usage: [...run.simulation.agents.filter(agent => agent.type === 'courier').reduce((counts, agent) => { for (const step of agent.trail.slice(1)) counts.set(step.index, (counts.get(step.index) || 0) + 1); return counts; }, new Map())].sort((a, b) => a[0] - b[0]),
    robotRecords: runtime.robots.map(robot => ({ id: robot.id, distance: robot.distance, replans: robot.replans, landmarkReuse: robot.landmarkReuse, ...structuredClone(robot.delivery), trips: structuredClone(robot.trips) })) };
}
export function summarizeFleetStudy(definition, records) {
  if (definition.variants) {
    const variants = definition.variants.map(variant => ({ ...variant, summary: summarizeFleetStudy({ ...definition, variants: null, jobs: definition.jobs.filter(job => job.variant === variant.id) }, records.filter(record => record.variant === variant.id)) }));
    return { complete: records.length === definition.jobs.length, completedRuns: records.length, totalRuns: definition.jobs.length, configurations: variants.flatMap(v => v.summary.configurations), variants, recommendations: { fastest: null, lowestCost: null, minimumFleet: null }, pareto: [], minimumFleetTies: [], recommendationTies: { fastest: [], lowestCost: [], minimumFleet: [] }, message: 'Select a study condition; recommendations are never pooled across different deadlines or demand.' };
  }
  const groups = new Map();
  for (const job of definition.jobs) if (!groups.has(configurationKey(job))) groups.set(configurationKey(job), []);
  for (const record of [...records].sort((a, b) => a.index - b.index)) groups.get(record.key)?.push(record);
  const configurations = [...groups].map(([key, runs]) => {
    const setting = definition.jobs.find(job => configurationKey(job) === key), { robots, allocation, routing, deadlineMinutes, variant } = setting, successful = runs.filter(r => r.completed), times = successful.map(r => r.metrics.completionTime), avg = mean(times), reliability = runs.length ? runs.filter(r => r.requirementMet).length / runs.length : 0;
    const targetSamples = runs.filter(r => r.requirementMet).map(r => r.targetTime);
    return { key, robots: Number(robots), allocation, routing, ...(deadlineMinutes !== undefined ? { deadlineMinutes } : {}), ...(variant ? { variant } : {}), runs: runs.length, successfulRuns: successful.length, expectedRuns: definition.repetitions, meanTime: avg, timeStdDev: avg === null ? null : Math.sqrt(mean(times.map(t => (t - avg) ** 2))), meanTargetTime: mean(targetSamples), targetTimeStdDev: targetSamples.length ? Math.sqrt(mean(targetSamples.map(t => (t - mean(targetSamples)) ** 2))) : null, objectiveTime: definition.requiredCompletion === 1 ? avg : mean(targetSamples),
      packageCompleteRuns: runs.filter(r => r.metrics.completion === 1).length, meanFinalPackageTime: mean(runs.map(r => r.metrics.finalPackageTime).filter(Number.isFinite)), meanMissionTime: mean(successful.map(r => r.metrics.fleetReturnedAt)), meanReplans: mean(runs.map(r => r.metrics.replans)), meanResequences: mean(runs.map(r => r.robotRecords?.reduce((sum, robot) => sum + robot.decisions.filter(event => event.kind === 'sequence' && event.old || event.kind === 'decision' && event.evaluation?.selected === 'reorder').length, 0)).filter(Number.isFinite)), meanCost: mean(runs.map(r => r.metrics.cost.total)), meanCompletion: mean(runs.map(r => r.metrics.completion)), reliability, fullMissionReliability: runs.length ? successful.length / runs.length : 0,
      meanCoverage: mean(runs.map(r => r.metrics.explorationCoverage).filter(Number.isFinite)), meanDistance: mean(runs.map(r => r.metrics.distance)), meanWaiting: mean(runs.map(r => r.metrics.waitingTime)), meanUtilization: mean(runs.map(r => Math.max(0, r.metrics.workingTime - r.metrics.waitingTime) / (r.robots * r.metrics.elapsed))),
      feasible: runs.length === definition.repetitions && reliability + 1e-10 >= definition.reliability, seeds: runs.map(r => r.seed) };
  });
  const feasible = configurations.filter(c => c.feasible && c.objectiveTime !== null);
  const pareto = feasible.filter(a => !feasible.some(b => b.objectiveTime <= a.objectiveTime && b.meanCost <= a.meanCost && (b.objectiveTime < a.objectiveTime || b.meanCost < a.meanCost))).map(c => c.key);
  const choose = compare => [...feasible].sort((a, b) => compare(a, b) || a.key.localeCompare(b.key))[0] || null;
  const fastest = choose((a, b) => a.objectiveTime - b.objectiveTime || a.meanCost - b.meanCost);
  const lowestCost = choose((a, b) => a.meanCost - b.meanCost || a.objectiveTime - b.objectiveTime);
  const minimumFleet = choose((a, b) => a.robots - b.robots || a.meanCost - b.meanCost || a.objectiveTime - b.objectiveTime);
  const ties = candidate => candidate ? feasible.filter(c => candidate.robots === c.robots && candidate.meanCost === c.meanCost && candidate.objectiveTime === c.objectiveTime).map(c => c.key) : [];
  return { complete: records.length === definition.jobs.length, completedRuns: records.length, totalRuns: definition.jobs.length, configurations, pareto, recommendations: { fastest, lowestCost, minimumFleet }, minimumFleetTies: ties(minimumFleet), recommendationTies: { fastest: fastest ? feasible.filter(c => c.objectiveTime === fastest.objectiveTime).map(c => c.key) : [], lowestCost: lowestCost ? feasible.filter(c => c.meanCost === lowestCost.meanCost).map(c => c.key) : [], minimumFleet: minimumFleet ? feasible.filter(c => c.robots === minimumFleet.robots && c.meanCost === minimumFleet.meanCost).map(c => c.key) : [] }, message: feasible.length ? 'Best among tested configurations; minimum-fleet ties use cost, then time, then stable strategy order.' : 'No tested configuration satisfies the current delivery requirements.' };
}
export class FleetStudy {
  constructor(definition, reuse = null) { this.reuse = reuse; this.definition = definition; this.records = []; this.current = null; this.cancelled = false; }
  get done() { return this.cancelled || this.records.length === this.definition.jobs.length; }
  cancel() { this.cancelled = true; this.current = null; }
  advance(ticks = 20) {
    if (this.done) return true;
    const job = this.definition.jobs[this.records.length];
    const cached = reuseDeadlineRecord(this.definition, job, this.reuse);
    if (cached) { this.records.push(cached); return this.done; }
    this.current ||= createFleetRun(this.definition, job);
    if (this.current.advance(ticks)) { this.records.push(recordFleetRun(this.definition, job, this.current)); this.current = null; }
    return this.done;
  }
  snapshot() { return { format: 'pixel-city-fleet-study', definition: this.definition, records: this.records, cancelled: this.cancelled, summary: summarizeFleetStudy(this.definition, this.records) }; }
}
export function fleetCSV(records, definition = null) {
  const fields = ['index', 'robots', 'allocation', 'routing', 'seed', 'completed', 'requirementMet', 'completionTime', 'fleetReturnedAt', 'targetTime', 'completion', 'cost', 'distance', 'waitingTime', 'workingTime', 'replans', 'returnTrips', 'explorationCoverage', 'utilization', 'households', 'packages', 'capacity', 'deadlineMinutes', 'loadingSeconds', 'deliverySeconds', 'activationCost', 'distanceCost', 'workingTimeCost', 'requiredCompletion', 'requiredReliability', 'movementFingerprint'];
  if (definition?.variants) fields.push('variant', 'demandLabel', 'distribution', 'reused');
  const escape = value => { const text = String(value ?? ''); return /[",\n\r]/.test(text) ? '"' + text.replaceAll('"', '""') + '"' : text; };
  return fields.join(',') + '\n' + records.map(r => {
    const config = definition?.templates[r.templateIndex ?? r.repetition]?.mission.config || {};
    const data = { ...config, ...r, ...r.metrics, packages: r.metrics.totalPackages, cost: r.metrics.cost.total, utilization: Math.max(0, r.metrics.workingTime - r.metrics.waitingTime) / (r.robots * r.metrics.elapsed), requiredCompletion: definition?.requiredCompletion, requiredReliability: definition?.reliability };
    return fields.map(key => escape(data[key])).join(',');
  }).join('\n') + '\n';
}
export function verifyFleetReplay(expected, actual) {
  return JSON.stringify([expected.metrics, expected.packages, expected.robotRecords, expected.movementFingerprint]) === JSON.stringify([actual.metrics, actual.packages, actual.robotRecords, actual.movementFingerprint]);
}

/** Reuse only complete, deadline-independent runs with exactly matched frozen inputs. */
export function reuseDeadlineRecord(definition, job, source) {
  if (definition.mode !== 'deadline' || !source || job.routing === 'decision') return null;
  if (JSON.stringify(definition.environment) !== JSON.stringify(source.definition.environment)) return null;
  const original = source.records.find(r => r.seed === job.seed && r.robots === job.robots && r.allocation === job.allocation && r.routing === job.routing && r.completed && r.metrics.fleetReturnedAt <= job.deadlineMinutes * 60 + 1e-7);
  if (!original) return null;
  const normalize = plan => { const copy = structuredClone(plan); delete copy.mission.config.deadlineMinutes; copy.mission.config.distribution ||= 'uniform'; return JSON.stringify(copy); };
  if (normalize(fleetPlan(definition, job)) !== normalize(fleetPlan(source.definition, original))) return null;
  return { ...structuredClone(original), ...job, key: configurationKey(job), reused: true, reuseSource: { label: source.definition.label, index: original.index, deadlineMinutes: fleetPlan(source.definition, original).mission.config.deadlineMinutes }, reuseReason: 'Full return precedes the tested deadline; this original policy has no deadline-dependent actions. All other inputs match.' };
}
