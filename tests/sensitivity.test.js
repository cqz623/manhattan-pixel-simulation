import test from 'node:test';
import assert from 'node:assert/strict';
import { createAbstractEnvironment } from '../src/abstract-manhattan.js';
import { createDeliveryPlan, manhattan } from '../src/delivery/mission.js';
import { createFleetStudy, createFleetRun, recordFleetRun, FleetStudy, summarizeFleetStudy, reuseDeadlineRecord, verifyFleetReplay } from '../src/optimization/study.js';
import { createSensitivityStudy, fleetStudySlice } from '../src/optimization/sensitivity.js';
import { createSpatialIntervention, interventionCost, compareSpatialStudies } from '../src/optimization/spatial-design.js';
const environment = () => createAbstractEnvironment({ width: 40, height: 32 });
const options = { minimum: 1, maximum: 1, repetitions: 1, mission: { households: 5, packages: 5, capacity: 5, loadingSeconds: 0, deliverySeconds: 0, deadlineMinutes: 15 } };
const finish = run => { while (!run.advance(100)); return run; };
test('deadline studies freeze demand and starts, keep condition summaries separate, and reuse only safe completed controls', () => {
 const base = createFleetStudy(environment(), options), job = base.jobs[0], record = recordFleetRun(base, job, finish(createFleetRun(base, job))), source = { definition: base, records: [record] };
 const def = createSensitivityStudy(environment(), { ...options, mode: 'deadline', deadlines: [1, 10, 15] }, base);
 assert.equal(def.jobs.length, 12); assert.equal(def.repetitions, 1);
 for (const plan of def.templates) { assert.deepEqual(plan.mission.households, base.templates[0].mission.households); assert.deepEqual(plan.starts, base.templates[0].starts); }
 const reusable = def.jobs.find(j => j.deadlineMinutes === 15 && j.routing === 'baseline'); const cached = reuseDeadlineRecord(def, reusable, source); assert.ok(cached?.reused);
 const actual = recordFleetRun(def, reusable, finish(createFleetRun(def, reusable))); assert.ok(verifyFleetReplay(cached, actual));
 assert.equal(reuseDeadlineRecord(def, { ...reusable, routing: 'decision' }, source), null);
 const study = new FleetStudy(def, source); while (!study.advance(100)); const summary = summarizeFleetStudy(def, study.records);
 assert.equal(summary.variants.length, 3); assert.equal(summary.recommendations.fastest, null); assert.ok(summary.variants[0].summary.configurations.every(c => c.deadlineMinutes === 1));
 assert.ok(summary.variants[0].summary.configurations.some(c => !c.feasible));
 const slice = fleetStudySlice(def, 'deadline-10'); assert.equal(slice.templates.length, 1); assert.equal(slice.templates[0].mission.config.deadlineMinutes, 10);
});
test('demand distributions are reproducible, retain workload and have spatially different geometry without reducing demand', () => {
 const env = createAbstractEnvironment(), plans = Object.fromEntries(['uniform', 'clustered', 'dispersed'].map(distribution => [distribution, createDeliveryPlan(env, { distribution, households: 30, packages: 60 })]));
 const spread = plan => { let total = 0, pairs = 0; for (const a of plan.mission.households) for (const b of plan.mission.households) if (a.id < b.id) { total += manhattan(a.index, b.index, plan.width); pairs++; } return total / pairs; };
 for (const [distribution, plan] of Object.entries(plans)) { assert.equal(plan.mission.packages.length, 60); assert.equal(plan.mission.households.length, 30); assert.deepEqual(plan, createDeliveryPlan(env, { distribution, households: 30, packages: 60 })); }
 assert.ok(spread(plans.clustered) < spread(plans.uniform)); assert.ok(spread(plans.dispersed) > spread(plans.clustered));
 const suite = createSensitivityStudy(env, { ...options, mode: 'demand', demands: ['low', 'high'], distributions: ['uniform', 'clustered'] });
 assert.equal(suite.variants.length, 4); assert.equal(suite.templates[0].mission.packages.length, 30); assert.equal(suite.templates.at(-1).mission.packages.length, 120); assert.deepEqual(suite.templates[0].starts, suite.templates.at(-1).starts);
 assert.throws(() => createDeliveryPlan(createAbstractEnvironment({ width: 16, height: 16 }), { households: 100, packages: 100 }), /Only|staging/);
});
test('spatial interventions preserve matched households, valid routes, snapshots and explicitly separate illustrative design cost', () => {
 const base = createFleetStudy(environment(), options), source = structuredClone(base), run = finish(createFleetRun(base, base.jobs[0])), record = recordFleetRun(base, base.jobs[0], run);
 for (const type of ['connectivity', 'closure', 'congestion', 'depot']) {
   const def = createSpatialIntervention(base, type, { records: [record], costs: { enabled: true } }); assert.ok(def.intervention.changes.cells.length > 0);
   assert.deepEqual(def.templates[0].mission.households, base.templates[0].mission.households); assert.deepEqual(def.templates[0].mission.packages, base.templates[0].mission.packages); assert.deepEqual(def.templates[0].starts, base.templates[0].starts);
   const measured = recordFleetRun(def, def.jobs[0], finish(createFleetRun(def, def.jobs[0]))); const comparison = compareSpatialStudies({ definition: base, records: [record] }, { definition: def, records: [measured] }); assert.equal(comparison.matched, true);
   assert.ok(def.intervention.designCost.total > 0); assert.equal(comparison.b.designCost.total, def.intervention.designCost.total);
 }
 assert.deepEqual(base, source); assert.throws(() => createSpatialIntervention(base, 'closure'), /recorded road usage/);
 const road = structuredClone(base.environment), index = record.usage[0][0]; road.layers.static[index] = 'crowd'; const cost = interventionCost(base.environment, road, { enabled: true, roadModified: 7 }); assert.equal(cost.total, 7); assert.equal(interventionCost(base.environment, road).total, 0);
});

import { evaluateDeliveryDecision } from '../src/delivery/decision-policy.js';
import { SpatialMemory } from '../src/agents/memory.js';
import { MISSION_DEFAULTS } from '../src/delivery/mission.js';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { PARK_PROFILE } from '../data/nyc-park-profile.js';
test('deadline risk can change enhanced-policy decisions, so those policies must rerun for each deadline', () => {
 const memory = new SpatialMemory(16,16); memory.cells.fill({terrain:'road',closure:false});
 const robot={position:{x:0,y:0},memory,path:[16,32,33,34,35,19,3],intendedGoal:'test',delivery:{phase:'parking',cargo:[],sequence:[],rememberedOccupants:{}}};
 const runtime={config:{...MISSION_DEFAULTS,deadlineMinutes:15},definition:{depot:{index:0}},households:new Map(),packages:new Map()};
 assert.equal(evaluateDeliveryDecision(robot,{id:'test',index:3},runtime,60).selected,'continue');
 runtime.config.deadlineMinutes=1; assert.equal(evaluateDeliveryDecision(robot,{id:'test',index:3},runtime,60).selected,'replan');
});
test('retained NYC data has a reproducible source hash, actual review counts and explicit non-calibration limits', () => {
 const source=readFileSync(new URL('../data/geography/parks.geojson',import.meta.url)), review=JSON.parse(readFileSync(new URL('../data/PARK_PROFILE_VALIDATION.json',import.meta.url)));
 assert.equal(createHash('sha256').update(source).digest('hex'),PARK_PROFILE.sourceSha256); assert.equal(review.retainedSourceSha256,PARK_PROFILE.sourceSha256);
 assert.equal(review.liveCounts.reduce((n,c)=>n+c.propertyRecords,0),review.total); assert.equal(review.neighborhoodParks,PARK_PROFILE.neighborhoodParks); assert.equal(review.total,PARK_PROFILE.total); assert.match(review.limitations,/does not calibrate/); assert.match(review.extent,/Manhattan/);
});
