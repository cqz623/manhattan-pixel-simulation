import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createFleetRun, recordFleetRun, fleetPlan, fleetCSV, summarizeFleetStudy, reuseDeadlineRecord, verifyFleetReplay } from '../src/optimization/study.js';
import { operatingCost, auditDelivery } from '../src/delivery/runtime.js';
import { compareSpatialStudies } from '../src/optimization/spatial-design.js';
import { validateDeliveryEnvironment } from '../src/delivery/mission.js';
import { hasValidRoutes } from '../src/design.js';
const data = JSON.parse(readFileSync(new URL('../docs/SPATIAL_STUDIES.json', import.meta.url))), standard = JSON.parse(readFileSync(new URL('../docs/FLEET_STANDARD_RESULTS.json', import.meta.url)));
const totals = { conditions: 0, newRuns: 0, reusedRuns: 0 }, replayChecks = [];
for (const study of data.studies) {
 const { definition, records } = study; assert.equal(records.length, definition.jobs.length); assert.equal(new Set(records.map(r=>r.index)).size, records.length);
 assert.deepEqual(study.summary, summarizeFleetStudy(definition, records));
 for (const record of records) {
   const plan = fleetPlan(definition, record), config = plan.mission.config, metrics = record.metrics;
   assert.equal(record.packages.length, config.packages); assert.equal(new Set(record.packages.map(p=>p.id)).size, config.packages);
   assert.deepEqual(record.packages.map(p=>[p.id,p.householdId]),plan.mission.packages.map(p=>[p.id,p.householdId]));
   assert.equal(record.completed, metrics.status === 'completed' && metrics.fleetReturnedAt <= config.deadlineMinutes*60 + 1e-7); assert.equal(record.requirementMet, record.completed);
   assert.equal(metrics.distance,record.robotRecords.reduce((n,r)=>n+r.distance,0)); assert.deepEqual(metrics.cost,operatingCost(metrics,config));
   if (record.reused) { const cached = reuseDeadlineRecord(definition, record, standard); assert.ok(cached); assert.ok(verifyFleetReplay(cached, record)); totals.reusedRuns++; } else totals.newRuns++;
   totals.conditions++;
 }
}
assert.equal(totals.conditions,1075);
const csv = readFileSync(new URL('../docs/SPATIAL_STUDIES_RUNS.csv', import.meta.url),'utf8').trim().split('\n'); assert.equal(csv.length,1076); const width=csv[0].split(',').length; assert.ok(csv.every(line=>line.split(',').length===width));
const a=data.studies.find(s=>s.id==='spatial-a'), b=data.studies.find(s=>s.id==='spatial-b'), intelligence=data.studies.find(s=>s.id==='intelligence');
assert.ok(compareSpatialStudies(a,b).matched);
for (const plan of b.definition.templates) { validateDeliveryEnvironment(b.definition.environment,plan); assert.ok(hasValidRoutes(b.definition.environment,plan)); }
for (const record of intelligence.records.filter(r=>r.routing==='intelligent')) assert.ok(verifyFleetReplay(record,b.records.find(r=>r.robots===4 && r.seed===record.seed)));
const checks = [];
const deadline = data.studies[0];
for (const variant of deadline.summary.variants) { const key=variant.summary.recommendations.minimumFleet.key; checks.push([deadline,deadline.records.find(r=>r.key===key && r.seed===5)]); }
checks.push([deadline, deadline.records.find(r=>r.deadlineMinutes===10 && r.robots===1 && r.routing==='baseline' && r.allocation==='baseline' && r.seed===1)]);
checks.push([b,b.records.find(r=>r.robots===4 && r.seed===5)]);
checks.push([intelligence,intelligence.records.find(r=>r.routing==='decision' && r.seed===1)]);
for (const [study,expected] of checks) {
 const run=createFleetRun(study.definition,expected); while(!run.advance(100)); auditDelivery(run.simulation.delivery);
 assert.ok(verifyFleetReplay(expected,recordFleetRun(study.definition,expected,run))); replayChecks.push({study:study.id,key:expected.key,seed:expected.seed,exact:true}); console.log(`Verified ${study.id} ${expected.key}, seed ${expected.seed}`);
}
const expected = intelligence.records.find(r=>r.routing==='decision' && r.seed===1), animated=createFleetRun(intelligence.definition,expected);
for(let frame=0;!animated.done;frame++) {animated.simulation.advance([16,17,33,8][frame%4]*16);animated.refreshDone();}
assert.ok(verifyFleetReplay(expected,recordFleetRun(intelligence.definition,expected,animated)));
writeFileSync(new URL('../docs/SPATIAL_VALIDATION.json',import.meta.url),JSON.stringify({verifiedAt:new Date().toISOString(),totals,checks:{individualMetricsAndCosts:true,recordedReuseInputsAndReturns:true,conditionStatistics:true,csvRowsAndSchema:true,spatialMatchingAndRoutes:true,policyControlConsistency:true,enhancedFastAndAnimatedEquivalent:true,packageConservation:true},replayChecks,spatialComparison:compareSpatialStudies(a,b),deadlineRecommendations:deadline.summary.variants.map(v=>({minutes:v.deadlineMinutes,feasible:v.summary.configurations.filter(c=>c.feasible).length,recommendations:v.summary.recommendations})),policyComparison:intelligence.summary.configurations},null,2)+'\n');
console.log(JSON.stringify(totals));
