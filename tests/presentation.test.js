import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
const bytes=readFileSync(new URL('../docs/SPATIAL_STUDIES.json',import.meta.url)),source=JSON.parse(bytes),manifest=JSON.parse(readFileSync(new URL('../docs/PRESENTATION_DEMOS.json',import.meta.url))),investigation=JSON.parse(readFileSync(new URL('../docs/CLOSURE_INVESTIGATION.json',import.meta.url)));
test('presentation IDs, seeds and decision calculations come from unchanged measured evidence',()=>{
 assert.equal(manifest.sourceSha256,createHash('sha256').update(bytes).digest('hex'));
 for(const entry of manifest.demos.find(d=>d.id==='fleet').representatives){const study=source.studies.find(s=>s.id==='deadline'),record=study.records.find(r=>r.key===entry.key&&r.seed===entry.seed);assert.ok(record?.completed);assert.equal(record.deadlineMinutes,entry.minutes);}
 const demo=manifest.demos.find(d=>d.id==='decision'),record=source.studies.find(s=>s.id===demo.studyId).records.find(r=>r.key===demo.key&&r.seed===demo.seed),event=record.robotRecords.find(r=>r.id===demo.robotId).decisions.find(e=>e.time===demo.pauseAt&&e.kind==='decision');assert.deepEqual(event,demo.recordedDecision);assert.ok(event.evaluation.improvement>event.evaluation.threshold);
});
test('closure investigation contains exact paired trajectories and identifies the actual failed-return seed without a fabricated causal claim',()=>{
 assert.equal(investigation.sourceSha256,manifest.sourceSha256);assert.equal(investigation.pairs.length,5);assert.deepEqual(investigation.thresholdSeeds.map(s=>s.seed),[5]);
 for(const pair of investigation.pairs){const a=source.studies.find(s=>s.id==='spatial-a').records.find(r=>r.robots===4&&r.seed===pair.seed),b=source.studies.find(s=>s.id==='spatial-b').records.find(r=>r.robots===4&&r.seed===pair.seed);assert.deepEqual(pair.a.metrics,a.metrics);assert.deepEqual(pair.b.metrics,b.metrics);for(const agent of pair.a.agents){assert.equal(agent.trajectory.length-1,agent.distance);assert.deepEqual(agent.assignments,pair.b.agents.find(r=>r.id===agent.id).assignments);}}
 assert.match(investigation.interpretation,/remains unresolved/);
});
