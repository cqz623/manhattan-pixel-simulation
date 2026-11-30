import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createFleetRun, recordFleetRun, summarizeFleetStudy, verifyFleetReplay, fleetCSV } from '../src/optimization/study.js';
import { operatingCost } from '../src/delivery/runtime.js';
const data = JSON.parse(readFileSync(new URL('../docs/FLEET_STANDARD_RESULTS.json', import.meta.url))), { definition, records } = data;
assert.equal(records.length, 200); assert.equal(definition.jobs.length, 200); assert.equal(new Set(records.map(r => r.index)).size, 200);
for (const record of records) {
  const job = definition.jobs[record.index], template = definition.templates[record.repetition], metrics = record.metrics;
  assert.equal(record.robots, job.robots); assert.equal(record.seed, job.seed); assert.equal(record.packages.length, 60);
  assert.deepEqual(record.packages.map(p => [p.id, p.householdId]), template.mission.packages.map(p => [p.id, p.householdId]));
  assert.equal(record.robotRecords.length, job.robots); assert.equal(metrics.distance, record.robotRecords.reduce((n, r) => n + r.distance, 0));
  assert.equal(metrics.returnTrips, record.robotRecords.reduce((n, r) => n + r.returnTrips, 0));
  assert.deepEqual(metrics.cost, operatingCost(metrics, template.mission.config));
  assert.equal(record.completed, metrics.status === 'completed' && metrics.fleetReturnedAt <= template.mission.config.deadlineMinutes * 60);
  assert.equal(record.requirementMet, record.completed); assert.ok(Number.isFinite(metrics.explorationCoverage));
}
assert.deepEqual(data.summary, summarizeFleetStudy(definition, records));
assert.equal(readFileSync(new URL('../docs/FLEET_STANDARD_RUNS.csv', import.meta.url), 'utf8'), fleetCSV(records, definition));
const previous = JSON.parse(readFileSync(new URL('../docs/DELIVERY_VALIDATION_RESULTS.json', import.meta.url))).experiments;
for (const reference of previous) {
  const record = records.find(r => r.robots === 4 && r.seed === 1 && r.allocation === reference.allocation && r.routing === reference.routing);
  for (const key of ['distance', 'workingTime', 'waitingTime', 'returnTrips', 'replans', 'completionTime', 'fleetReturnedAt', 'cost']) assert.deepEqual(record.metrics[key], reference.metrics[key]);
}
const ids = new Set(records.filter(r => r.robots === 4 && r.seed === 1).map(r => r.index));
for (const key of [data.summary.recommendations.fastest.key, data.summary.recommendations.minimumFleet.key]) for (const seed of [1, 5]) ids.add(records.find(r => r.key === key && r.seed === seed).index);
for (const record of records.filter(r => !r.completed)) ids.add(record.index);
const replayChecks = [];
for (const index of ids) {
  const expected = records.find(r => r.index === index), run = createFleetRun(definition, expected);
  while (!run.advance(100));
  const actual = recordFleetRun(definition, expected, run); assert.ok(verifyFleetReplay(expected, actual), `Replay mismatch ${expected.key} seed ${expected.seed}`);
  replayChecks.push({ key: expected.key, seed: expected.seed, movementFingerprint: expected.movementFingerprint, exact: true });
  console.log(`Verified ${expected.key}, seed ${expected.seed}`);
}
const pair = records.filter(r => r.robots === 4 && r.seed === 1 && r.allocation === 'intelligent');
const diagnostics = pair.map(record => ({ routing: record.routing, metrics: record.metrics, robots: record.robotRecords.map(robot => ({ id: robot.id, assignedPackages: robot.assignedPackages, distance: robot.distance, waitingTime: robot.waitingTime, workingTime: robot.workingTime, returnTrips: robot.returnTrips, replans: robot.replans, completedAt: robot.decisions.find(e => e.kind === 'completed')?.time ?? null, eventCounts: Object.fromEntries([...new Set(robot.decisions.map(e => e.kind))].map(kind => [kind, robot.decisions.filter(e => e.kind === kind).length])), sequenceEvents: robot.decisions.filter(e => e.kind === 'sequence'), trips: robot.trips })) }));
writeFileSync(new URL('../docs/FLEET_VALIDATION.json', import.meta.url), JSON.stringify({ generatedAt: new Date().toISOString(), recordedRunsChecked: records.length, checks: { costAndFleetMetrics: true, demandAndSeedMatching: true, conditionalCompletionStatistics: true, summaryRecomputed: true, csvMatchesJSON: true, previousFourControlsUnchanged: true }, replayChecks, diagnostics }, null, 2) + '\n');
console.log(`Validated ${records.length} actual records and ${replayChecks.length} exact replays.`);
