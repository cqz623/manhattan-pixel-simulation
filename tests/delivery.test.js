import test from 'node:test';
import assert from 'node:assert/strict';
import { createAbstractEnvironment } from '../src/abstract-manhattan.js';
import { createDeliveryPlan, missionConfig, manhattan } from '../src/delivery/mission.js';
import { AgentSimulation } from '../src/agents/simulation.js';
import { EnvironmentComparison, FixedEnvironmentRun } from '../src/ab-comparison.js';
import { auditDelivery, operatingCost } from '../src/delivery/runtime.js';
import { estimateDeliveryTravel, deliverySequence } from '../src/delivery/allocation.js';
import { navigateDelivery } from '../src/delivery/navigation.js';
import { connectedComponents } from '../src/regions.js';
import { ScenarioArchive } from '../src/scenarios.js';
import { generateAlternatives } from '../src/design.js';
import { analyzeSpatialComparison } from '../src/spatial-comparison.js';
import { SpatialMemory } from '../src/agents/memory.js';
import { createEnvironment } from '../src/environment.js';
import { GridWorld } from '../src/agents/world.js';
import { drawDeliveryOverlay } from '../src/delivery/renderer.js';

const options = { households: 5, packages: 12, robots: 2, capacity: 3, deadlineMinutes: 15, loadingSeconds: .4, deliverySeconds: .6 };
const setup = (changes = {}) => { const environment = createAbstractEnvironment({ width: 32, height: 32 }); const plan = createDeliveryPlan(environment, { ...options, ...changes }); return { environment, plan, study: new EnvironmentComparison(environment, { missionPlan: plan }) }; };
const finish = run => { while (!run.advance(100)); return run.result(); };

test('delivery generation is deterministic, conserves demand and gives every household a valid building-associated doorstep', () => {
  const { environment, plan } = setup(), before = structuredClone(environment);
  assert.deepEqual(plan, createDeliveryPlan(environment, options)); assert.deepEqual(environment, before);
  assert.equal(new Set(plan.mission.packages.map(parcel => parcel.id)).size, 12);
  assert.equal(new Set(plan.mission.households.map(household => household.id)).size, 5);
  const component = new Set(connectedComponents(environment, plan.area)[0]);
  for (const household of plan.mission.households) {
    assert.equal(environment.layers.static[household.buildingIndex], 'building');
    assert.equal(manhattan(household.index, household.buildingIndex, 32), 1); assert.ok(component.has(household.index));
    assert.ok(household.requestedPackages >= 1);
    assert.equal(plan.mission.packages.filter(parcel => parcel.householdId === household.id).length, household.requestedPackages);
  }
  assert.ok(component.has(plan.mission.depot.index)); assert.equal(environment.layers.static[plan.mission.depot.index], 'road');
  assert.ok(plan.mission.packages.every(parcel => parcel.status === 'pending' && parcel.assignedRobot === null && parcel.deliveredAt === null));
  assert.throws(() => missionConfig({ households: 30, packages: 5 }), /at least/);
  for (const config of [{ capacity: 0 }, { robots: 11 }, { activationCost: -1 }, { allocation: 'oracle' }]) assert.throws(() => missionConfig(config));
});

test('the reusable generator keeps addresses and demand fixed when fleet size varies from one to ten', () => {
  const environment = createAbstractEnvironment({ width: 32, height: 32 });
  const a = createDeliveryPlan(environment, { ...options, robots: 1 }), b = createDeliveryPlan(environment, { ...options, robots: 10 });
  assert.deepEqual(a.mission.households, b.mission.households); assert.deepEqual(a.mission.packages, b.mission.packages);
  assert.deepEqual(a.starts.filter(agent => agent.type === 'explorer'), b.starts.filter(agent => agent.type === 'explorer'));
  assert.equal(new AgentSimulation(environment, { initialPlan: a }).delivery.robots.length, 1);
  const sim = new AgentSimulation(environment, { initialPlan: b }); assert.equal(sim.delivery.robots.length, 10); assert.equal(sim.agents.filter(agent => agent.type === 'explorer').length, 2);
  assert.throws(() => sim.setCount(2), /locked/);
});

test('packages obey capacity and ownership through loading, transit, multi-household batches and depot replenishment', () => {
  const { study } = setup(), run = study.runA(), seen = new Set(); let partial = false;
  while (!run.advance(1)) {
    auditDelivery(run.simulation.delivery);
    for (const parcel of run.simulation.delivery.packages.values()) seen.add(parcel.status);
    for (const household of run.simulation.delivery.households.values()) if (household.deliveredPackages > 0 && household.deliveredPackages < household.requestedPackages) partial = true;
  }
  const result = run.result(), mission = result.mission; auditDelivery(run.simulation.delivery);
  assert.equal(mission.status, 'completed'); assert.equal(mission.deliveredPackages, 12); assert.equal(mission.completedHouseholds, 5);
  for (const status of ['assigned', 'loaded', 'in transit', 'delivered']) assert.ok(seen.has(status), status);
  assert.ok(partial); assert.ok(result.trips.some(trip => trip.householdIds.length > 1)); assert.ok(mission.returnTrips > 2);
  const delivered = result.trips.flatMap(trip => trip.packageIds);
  assert.equal(delivered.length, 12); assert.equal(new Set(delivered).size, 12);
  assert.ok(mission.robots.every(robot => robot.cargo.length === 0 && robot.completed));
  assert.equal(mission.finalPackageTime, Math.max(...mission.packages.map(parcel => parcel.deliveredAt)));
  assert.ok(mission.fleetReturnedAt >= mission.finalPackageTime); assert.equal(mission.completionTime, mission.finalPackageTime);
  const snapshot = structuredClone(mission); for (let n = 0; n < 10; n++) run.simulation.step(); assert.deepEqual(run.result().mission, snapshot);
});

test('spatial assignment and destination sequencing maintain one owner per package without a hidden-map oracle', () => {
  for (const allocation of ['baseline', 'intelligent']) for (const routing of ['baseline', 'intelligent']) {
    const { study } = setup({ allocation, routing }), run = study.runA(), sim = run.simulation;
    assert.ok(sim.agents.every(agent => agent.memory.known === 0));
    const ledger = [...sim.delivery.packages.values()], ids = sim.delivery.robots.flatMap(robot => robot.delivery.assignedPackages);
    assert.equal(new Set(ids).size, ledger.length); auditDelivery(sim.delivery);
    const robot = sim.delivery.robots[0], household = [...sim.delivery.households.values()][0], from = sim.world.index(robot.position);
    assert.deepEqual(estimateDeliveryTravel(robot, from, household.index), { cost: manhattan(from, household.index, 32), basis: 'address Manhattan lower bound' });
    const result = finish(run); assert.equal(result.mission.status, 'completed'); assert.equal(result.mission.deliveredPackages, 12);
  }
});

test('deadline failures retain actual cost and undelivered packages, with no fabricated completion time', () => {
  const { study, plan } = setup({ loadingSeconds: 1000, deliverySeconds: 1000 }); const result = finish(study.runA());
  assert.equal(result.time, 900); assert.equal(result.mission.status, 'incomplete'); assert.equal(result.mission.completionTime, null);
  assert.equal(result.mission.finalPackageTime, null); assert.equal(result.mission.deliveredPackages, 0); assert.equal(result.mission.remainingPackages, 12);
  assert.equal(result.mission.costPerDeliveredPackage, null); assert.ok(result.mission.cost.total > 0);
  assert.throws(() => new FixedEnvironmentRun(study.a, plan, 10), /deadline is locked/);
});

test('operating costs use actual activated robots, travel distance and working time; waiting is accounted within work', () => {
  assert.deepEqual(operatingCost({ activatedRobots: 3, distance: 40, workingTime: 100 }, { activationCost: 5, distanceCost: 2, workingTimeCost: .1 }), { activation: 15, movement: 80, work: 10, total: 105 });
  const { study } = setup({ robots: 10, packages: 5 }), run = study.runA(), result = finish(run), m = result.mission;
  assert.equal(m.status, 'completed', 'idle staging must not seal the depot or road network');
  assert.equal(m.activatedRobots, 5); assert.equal(m.fleetSize, 10);
  assert.equal(m.distance, run.simulation.delivery.robots.reduce((sum, robot) => sum + robot.distance, 0));
  assert.equal(m.workingTime, m.robots.reduce((sum, robot) => sum + robot.workingTime, 0)); assert.ok(m.waitingTime <= m.workingTime);
  assert.deepEqual(m.cost, operatingCost({ activatedRobots: m.activatedRobots, distance: m.distance, workingTime: m.workingTime }, m.config));
  assert.equal(m.costPerDeliveredPackage, m.cost.total / m.deliveredPackages);
});

test('unseen edits cannot invalidate mission routes or populate individual knowledge', () => {
  const { environment, plan } = setup(), a = new AgentSimulation(structuredClone(environment), { initialPlan: plan }), b = new AgentSimulation(structuredClone(environment), { initialPlan: plan });
  a.step(); b.step();
  const hidden = environment.layers.static.findIndex((terrain, index) => terrain === 'road' && !plan.requiredCells.includes(index) && plan.starts.every(start => manhattan(start.index, index, 32) > 15));
  assert.ok(hidden >= 0); const before = b.agents.map(agent => [...agent.path]);
  const edited = structuredClone(environment); edited.layers.static[hidden] = 'construction'; b.syncEnvironment(edited);
  assert.deepEqual(b.agents.map(agent => agent.path), before);
  a.step(); b.step(); assert.deepEqual(a.agents.map(agent => agent.position), b.agents.map(agent => agent.position));
  assert.ok(b.agents.every(agent => agent.memory.cells[hidden] === null));
});

test('a newly sensed obstacle causes a meaningful mission replan and a factual decision event', () => {
  const { environment, plan } = setup(), sim = new AgentSimulation(environment, { initialPlan: plan });
  let robot;
  for (let n = 0; n < 1000; n++) { sim.step(); robot = sim.delivery.robots.find(agent => agent.delivery.phase === 'delivery' && agent.path.length > 1 && !plan.requiredCells.includes(agent.path[0])); if (robot) break; }
  assert.ok(robot); const blocked = robot.path[0], previous = [...robot.path];
  environment.layers.static[blocked] = 'construction'; sim.syncEnvironment(environment); assert.deepEqual(robot.path, previous);
  sim.step(); assert.equal(robot.memory.cells[blocked].terrain, 'construction'); assert.ok(!robot.path.includes(blocked));
  assert.ok(robot.planning.reasons.obstacle > 0); assert.ok(robot.delivery.decisions.some(event => event.kind === 'obstacle' && event.cells.includes(blocked)));
  auditDelivery(sim.delivery);
});

test('delivery navigation retains an unchanged active plan instead of recomputing every tick', () => {
  const { study } = setup(), sim = study.runA().simulation, robot = sim.delivery.robots[0], from = sim.world.index(robot.position);
  const cells = sim.environment.layers.static.flatMap((_, index) => [{ index, ...sim.world.cell(index) }]); robot.memory.observe({ cells }, 0); robot.seenOccupants = [];
  const target = [...sim.delivery.households.values()].find(household => household.index !== from);
  const updates = { newTraversable: new Set(), terrainChanged: new Set() };
  navigateDelivery(robot, { id: target.id, index: target.index, kind: 'household' }, updates, { time: .2, dt: .2 }, () => {});
  const computations = robot.planning.computations, path = [...robot.path]; assert.ok(path.length > 0);
  for (let n = 2; n < 20; n++) navigateDelivery(robot, { id: target.id, index: target.index, kind: 'household' }, updates, { time: n * .2, dt: .2 }, () => {});
  assert.equal(robot.planning.computations, computations); assert.deepEqual(robot.path, path); assert.equal(robot.replans, 0);
});

test('crowd cost changes delivery estimates only after observation', () => {
  const environment = createEnvironment(16); environment.layers.static.fill('building');
  for (let x = 1; x <= 14; x++) environment.layers.static[8 * 16 + x] = 'road';
  const world = new GridWorld(environment), memory = new SpatialMemory(16, 16), agent = { memory };
  memory.observe({ cells: environment.layers.static.map((_, index) => ({ index, ...world.cell(index) })) }, 0);
  const from = 8 * 16 + 1, to = 8 * 16 + 14, changed = 8 * 16 + 7;
  assert.equal(estimateDeliveryTravel(agent, from, to).cost, 13);
  environment.layers.static[changed] = 'crowd'; world.sync(environment);
  assert.equal(estimateDeliveryTravel(agent, from, to).cost, 13);
  memory.observe({ cells: [{ index: changed, ...world.cell(changed) }] }, .2);
  assert.equal(estimateDeliveryTravel(agent, from, to).cost, 14.5);
});

test('remembered occupant positions are observation-only and are cleared by visible vacancy', () => {
  const { study } = setup(), sim = study.runA().simulation, robot = sim.delivery.robots[0], peer = sim.delivery.robots[1];
  const here = sim.world.index(robot.position), other = sim.world.index(peer.position);
  const cells = [{ index: here, ...sim.world.cell(here) }, { index: other, ...sim.world.cell(other) }];
  sim.delivery.think(robot, { cells, visible: new Set([here, other]), occupants: [{ id: peer.id, type: 'courier', position: { ...peer.position } }] }, { time: .2, dt: .2 });
  assert.equal(robot.delivery.rememberedOccupants[peer.id].index, other);
  sim.delivery.think(robot, { cells: cells.slice(0, 1), visible: new Set([here]), occupants: [] }, { time: .4, dt: .2 });
  assert.equal(robot.delivery.rememberedOccupants[peer.id].index, other);
  sim.delivery.think(robot, { cells, visible: new Set([here, other]), occupants: [] }, { time: .6, dt: .2 });
  assert.equal(robot.delivery.rememberedOccupants[peer.id], undefined);
});

test('delivery overlays preserve square-cell coordinates and hide unobserved households in individual knowledge', () => {
  const { study, plan } = setup(), sim = study.runA().simulation, known = plan.mission.households[0].index;
  const agent = sim.delivery.robots[0]; agent.memory.cells[known] = { terrain: 'road' };
  const calls = [], ctx = new Proxy({}, { get: (target, key) => key in target ? target[key] : (...args) => calls.push({ key, args }) });
  const before = structuredClone(plan.mission), camera = { x: 17, y: 23, cell: 12 };
  drawDeliveryOverlay(ctx, camera, { definition: plan.mission, runtime: sim.delivery, simulation: sim, options: { demand: true, status: true, assignments: true } }, 32, agent);
  const markers = calls.filter(call => call.key === 'strokeRect'); assert.equal(markers.length, 1);
  const [x, y, width, height] = markers[0].args; assert.equal(width, height);
  assert.equal(x + width / 2, camera.x + (known % 32 + .5) * camera.cell); assert.equal(y + height / 2, camera.y + (Math.floor(known / 32) + .5) * camera.cell);
  assert.deepEqual(plan.mission, before);
});

test('controlled mission A/B, fast and frame-accumulated runs preserve identical results and actual trails', () => {
  const { study } = setup({ allocation: 'intelligent', routing: 'intelligent' });
  const a = finish(study.runA()), b = finish(study.runB(study.duplicateB())); assert.deepEqual(a, b);
  const framed = study.runA();
  for (let n = 0; !framed.done; n++) { framed.simulation.advance([16, 17, 33, 8][n % 4] * 16); framed.refreshDone(); }
  assert.deepEqual(framed.result(), a);
  const spatial = analyzeSpatialComparison(study.a, study.b, a, b); assert.equal(spatial.initialConditionsMatch, true);
  assert.ok(spatial.pairedTrips.length > 0 && spatial.pairedTrips.every(trip => !trip.changed));
  assert.equal([...spatial.indexedA.edges.values()].reduce((sum, edge) => sum + edge.count, 0), a.spatial.agents.reduce((sum, agent) => sum + agent.trail.length - 1, 0));
});

test('mission results, conditions and cost survive environment selection, next iteration and valid variations', () => {
  const { environment, study } = setup(), archive = new ScenarioArchive(), conditions = { plan: study.plan, seconds: 900, initialKnowledge: 'empty', stepSeconds: .2 };
  const a = archive.add(environment, { conditions }), b = archive.add(study.duplicateB(), { conditions, parentId: a.id });
  archive.recordResult(a.id, finish(study.runA()), study.plan); archive.recordResult(b.id, finish(study.runB(b.environment)), study.plan);
  const before = structuredClone(a), iteration = archive.completeIteration(a.id, b.id, b.id), baseline = archive.nextBaseline(iteration.id);
  assert.deepEqual(iteration.metrics.a.mission.cost, a.result.mission.cost); assert.deepEqual(baseline.result.mission, b.result.mission);
  const next = EnvironmentComparison.fromRecords(baseline); assert.deepEqual(next.resultA, finish(next.runA()));
  const alternatives = generateAlternatives(baseline.environment, { seed: 5, plan: next.plan });
  for (const env of alternatives) { const run = next.runB(env); assert.deepEqual(run.plan.mission, study.plan.mission); }
  assert.deepEqual(a, before);
});
