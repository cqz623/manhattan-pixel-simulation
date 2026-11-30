import test from 'node:test';
import assert from 'node:assert/strict';
import { createAbstractEnvironment } from '../src/abstract-manhattan.js';
import { createFleetStudy, fleetPlan, createFleetRun, recordFleetRun, summarizeFleetStudy, FleetStudy, verifyFleetReplay, fleetCSV } from '../src/optimization/study.js';
import { auditDelivery } from '../src/delivery/runtime.js';
const env = () => createAbstractEnvironment({ width: 32, height: 32 });
const options = { minimum: 1, maximum: 2, repetitions: 1, mission: { households: 5, packages: 5, capacity: 5, deadlineMinutes: 15, loadingSeconds: 0, deliverySeconds: 0 } };
const finish = run => { while (!run.advance(100)); return run; };
test('fleet matrix freezes demand, geometry, cost, seed and Explorer starts across fleet sizes and strategies', () => {
  const definition = createFleetStudy(env(), { ...options, maximum: 10, repetitions: 5 });
  assert.equal(definition.jobs.length, 200); assert.equal(definition.templates.length, 5);
  for (const job of definition.jobs) {
    const plan = fleetPlan(definition, job), template = definition.templates[job.repetition];
    assert.deepEqual(plan.mission.households, template.mission.households); assert.deepEqual(plan.mission.packages, template.mission.packages);
    assert.deepEqual(plan.starts.filter(s => s.type === 'explorer'), template.starts.filter(s => s.type === 'explorer'));
    assert.equal(plan.starts.length, job.robots + 2); assert.equal(new Set(plan.starts.map(s => s.index)).size, job.robots + 2);
    assert.equal(plan.mission.config.capacity, 5); assert.equal(plan.seed, job.seed);
  }
  assert.notDeepEqual(definition.templates[0].mission.households, definition.templates[1].mission.households);
  assert.throws(() => createFleetStudy(env(), { minimum: 10, maximum: 1 }));
  assert.throws(() => createFleetStudy(env(), { repetitions: 2 }));
  const changed = env(); changed.layers.static[0] = 'crowd';
  const reference = createFleetStudy(changed, options, definition); assert.deepEqual(reference.templates, definition.templates); assert.equal(reference.repetitions, 5); assert.notDeepEqual(reference.environment, definition.environment);
});
test('aggregation separates failures and conditional time samples, checks every repetition, and uses strict Pareto dominance', () => {
  const definition = createFleetStudy(env(), { ...options, repetitions: 5 });
  const records = definition.jobs.map(job => ({ ...job, key: `${job.robots}:${job.allocation}:${job.routing}`, completed: job.repetition !== 4, requirementMet: job.repetition !== 4, targetTime: 20, metrics: { completionTime: job.repetition === 4 ? null : 20, cost: { total: job.robots === 1 ? 10 : 20 }, completion: job.repetition === 4 ? .5 : 1, distance: 10, waitingTime: 1, workingTime: 10, elapsed: 20 } }));
  let summary = summarizeFleetStudy(definition, records); assert.equal(summary.recommendations.fastest, null); assert.equal(summary.configurations[0].successfulRuns, 4); assert.equal(summary.configurations[0].meanTime, 20); assert.equal(summary.configurations[0].reliability, .8);
  definition.reliability = .8; summary = summarizeFleetStudy(definition, records);
  assert.equal(summary.recommendations.minimumFleet.robots, 1); assert.equal(summary.recommendations.lowestCost.meanCost, 10); assert.equal(summary.pareto.length, 4); // tied 1-robot controls coexist
  const partial = summarizeFleetStudy(definition, records.filter(r => r.index !== 0)); assert.equal(partial.complete, false); assert.equal(partial.configurations[0].feasible, false);
  assert.ok(fleetCSV(records).startsWith('index,robots'));
});
test('real fleet batch, replay and variable-frame playback have identical measurements, decisions, packages and trajectories', () => {
  const definition = createFleetStudy(env(), { ...options, maximum: 1 }); const job = definition.jobs[0];
  const first = finish(createFleetRun(definition, job)), expected = recordFleetRun(definition, job, first); auditDelivery(first.simulation.delivery); assert.equal(expected.robots, 1); assert.equal(expected.robotRecords.length, 1); assert.ok(Number.isFinite(expected.metrics.explorationCoverage)); assert.equal(expected.completed, expected.metrics.status === 'completed'); assert.equal(expected.requirementMet, expected.completed);
  const animated = createFleetRun(definition, job);
  for (let frame = 0; !animated.done; frame++) { animated.simulation.advance([16, 17, 33, 8][frame % 4] * 16); animated.refreshDone(); }
  assert.ok(verifyFleetReplay(expected, recordFleetRun(definition, job, animated)));
  const replay = finish(createFleetRun(definition, job)); assert.ok(verifyFleetReplay(expected, recordFleetRun(definition, job, replay)));
  const batch = new FleetStudy(definition); batch.advance(1); batch.cancel(); assert.equal(batch.done, true); assert.equal(batch.snapshot().summary.complete, false);
});

test('partial targets never create full-completion samples; no-time failures cannot enter the frontier', () => {
  const definition = createFleetStudy(env(), { ...options, maximum: 1, requiredCompletion: .8 });
  const job = definition.jobs[0], record = { ...job, key: '1:baseline:baseline', completed: false, requirementMet: true, targetTime: 100, metrics: { completionTime: null, completion: .8, cost: { total: 10 }, distance: 10, waitingTime: 2, workingTime: 20, elapsed: 900 } };
  const summary = summarizeFleetStudy(definition, [record]); assert.equal(summary.configurations[0].successfulRuns, 0); assert.equal(summary.configurations[0].meanTime, null); assert.equal(summary.configurations[0].meanTargetTime, 100); assert.equal(summary.configurations[0].feasible, true);
});

import { evaluateDeliveryDecision } from '../src/delivery/decision-policy.js';
import { SpatialMemory } from '../src/agents/memory.js';
import { MISSION_DEFAULTS } from '../src/delivery/mission.js';
test('decision policy uses memory only, suppresses tiny switches and exposes actual action calculations', () => {
  const memory = new SpatialMemory(16, 16); memory.cells.fill({ terrain: 'road', closure: false });
  const robot = { position: { x: 0, y: 0 }, memory, path: [16, 17, 18, 19, 3], intendedGoal: 'test', delivery: { phase: 'parking', cargo: [], sequence: [], rememberedOccupants: {} } };
  const runtime = { config: MISSION_DEFAULTS, definition: { depot: { index: 0 } }, households: new Map(), packages: new Map() };
  Object.defineProperty(runtime, 'world', { get() { throw new Error('Hidden map accessed'); } });
  const target = { id: 'test', index: 3 }, evaluation = evaluateDeliveryDecision(robot, target, runtime, 0);
  assert.equal(evaluation.selected, 'continue'); assert.equal(evaluation.alternatives.find(a => a.action === 'replan').travelSeconds, 3 / 2.5);
  assert.equal(evaluateDeliveryDecision(robot, target, runtime, 0, .1).selected, 'replan');
  robot.delivery.rememberedOccupants.other = { index: 16, observedAt: 0 };
  assert.ok(evaluateDeliveryDecision(robot, target, runtime, 0).alternatives.find(a => a.action === 'wait').available);
  robot.path = []; memory.cells.fill(null); const unknown = evaluateDeliveryDecision(robot, target, runtime, 3600);
  assert.ok(unknown.alternatives.find(a => a.action === 'replan').basis.includes('lower bound')); assert.ok(unknown.alternatives[1].deadlineRisk > 0);
  assert.equal(unknown.knownObstacles, 0); assert.deepEqual(robot.delivery.cargo, []);
});
test('enhanced policy retains cargo ownership, private knowledge and recorded decisions in real runs', () => {
  const definition = createFleetStudy(env(), { ...options, maximum: 1, includeDecision: true });
  const job = definition.jobs.find(job => job.routing === 'decision'), run = createFleetRun(definition, job);
  while (!run.advance(20)) auditDelivery(run.simulation.delivery);
  const record = recordFleetRun(definition, job, run); auditDelivery(run.simulation.delivery);
  assert.ok(record.robotRecords[0].decisions.some(event => event.kind === 'decision' && event.evaluation.alternatives.length >= 3));
  assert.ok(record.packages.every(parcel => parcel.assignedRobot === 'C-1')); assert.equal(record.packages.length, 5);
  const replay = finish(createFleetRun(definition, job)); assert.ok(verifyFleetReplay(record, recordFleetRun(definition, job, replay)));
});
test('matched spatial A/B/C studies preserve source demand and leave earlier records unchanged', () => {
  const a = createFleetStudy(env(), { ...options, maximum: 1 }); const before = structuredClone(a);
  const protectedCells = new Set([...a.templates[0].requiredCells, ...a.templates[0].starts.map(s => s.index)]);
  const crowd = structuredClone(a.environment), index = crowd.layers.static.findIndex((t, i) => t === 'road' && !protectedCells.has(i)); crowd.layers.static[index] = 'crowd';
  const b = createFleetStudy(crowd, { ...options, maximum: 1 }, a), c = createFleetStudy(env(), { ...options, maximum: 1 }, a);
  assert.deepEqual(a, before); assert.deepEqual(a.templates, b.templates); assert.deepEqual(a.templates, c.templates);
  const results = [a, b, c].map(def => recordFleetRun(def, def.jobs[0], finish(createFleetRun(def, def.jobs[0]))));
  assert.ok(verifyFleetReplay(results[0], results[2])); assert.notEqual(b.environment.layers.static[index], a.environment.layers.static[index]);
});

import { Worker as NodeWorker } from 'node:worker_threads';
test('module-worker execution yields progress and matches the same recorded fixed-step engine', async t => {
  const definition = createFleetStudy(env(), { ...options, maximum: 1 });
  const code = `import { parentPort } from 'node:worker_threads'; globalThis.self = { postMessage: data => parentPort.postMessage(data) }; await import(${JSON.stringify(new URL('../src/optimization/worker.js', import.meta.url).href)}); parentPort.on('message', data => self.onmessage({data}));`;
  const worker = new NodeWorker(new URL(`data:text/javascript,${encodeURIComponent(code)}`)); t.after(() => worker.terminate());
  let progress = 0; const records = [];
  await new Promise((resolve, reject) => { worker.on('error', reject); worker.on('message', data => { if (data.type === 'error') return reject(new Error(data.message)); records.push(...data.records); progress++; if (data.type === 'done') resolve(); }); worker.postMessage({ type: 'start', definition }); });
  assert.equal(records.length, 4); assert.ok(progress >= 1);
  const expected = recordFleetRun(definition, definition.jobs[0], finish(createFleetRun(definition, definition.jobs[0]))); assert.ok(verifyFleetReplay(expected, records[0]));
});
