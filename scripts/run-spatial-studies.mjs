/** Focused Phase 4 comparisons. No demand × geography × deadline full-factorial expansion. */
import { Worker } from 'node:worker_threads';
import { readFileSync, writeFileSync } from 'node:fs';
import { createSensitivityStudy } from '../src/optimization/sensitivity.js';
import { createSpatialIntervention } from '../src/optimization/spatial-design.js';
import { createFleetRun, recordFleetRun, summarizeFleetStudy, reuseDeadlineRecord, fleetCSV } from '../src/optimization/study.js';
const standard = JSON.parse(readFileSync(new URL('../docs/FLEET_STANDARD_RESULTS.json', import.meta.url)));
const studies = [], startedAt = new Date().toISOString();
const output = new URL('../docs/SPATIAL_STUDIES.json', import.meta.url);
function save() {
  for (const study of studies) { study.records.sort((a,b)=>a.index-b.index); study.summary = summarizeFleetStudy(study.definition, study.records); }
  writeFileSync(output, JSON.stringify({ format: 'pixel-city-spatial-studies', version: 1, startedAt, generatedAt: new Date().toISOString(), protocol: '30 households, 60 packages, capacity 5, two fixed Explorers, seeds 1–5. Study 1: deadlines 10/15/20/30/60 min across original 40 configurations, reusing only proven deadline-independent completed records. Study 2: matched baseline/closure, 10 min, intelligent allocation/routing, fleets 1–6 (minimum among that range). Study 3: same closure, 10 min, fleet 4, intelligent allocation, baseline/intelligent/decision routing. Demand remains synthetic; no physical/economic calibration.', studies }) + '\n');
  const lines = ['study,' + fleetCSV([], studies[0]?.definition).trim()];
  // All rows use the same expanded schema, including condition columns for ordinary studies.
  for (const study of studies) for (const line of fleetCSV(study.records, { ...study.definition, variants: study.definition.variants || [] }).trim().split('\n').slice(1)) lines.push(study.id + ',' + line);
  writeFileSync(new URL('../docs/SPATIAL_STUDIES_RUNS.csv', import.meta.url), lines.join('\n')+'\n');
}
async function execute(id, definition, source = null) {
  const study = { id, definition, records: [] }; studies.push(study); let next = 0, failed = false;
  console.log(`${id}: ${definition.jobs.length} controlled evaluations`);
  await Promise.all(Array.from({ length: 3 }, () => new Promise((resolve, reject) => {
    const worker = new Worker(new URL('./fleet-run-worker.mjs', import.meta.url), { workerData: definition });
    const receive = record => { study.records.push(record); if (study.records.length % 25 === 0) console.log(`${id}: ${study.records.length}/${definition.jobs.length} (${study.records.filter(r=>r.reused).length} reused)`); };
    const dispatch = () => {
      while (next < definition.jobs.length && !failed) { const job = definition.jobs[next++], reused = reuseDeadlineRecord(definition, job, source); if (reused) { receive(reused); continue; } worker.postMessage(job); return; }
      worker.terminate().then(resolve);
    };
    worker.on('message', message => { if (message.error) { failed = true; save(); worker.terminate(); reject(new Error(message.error)); } else { receive(message.record); dispatch(); } }); worker.on('error', reject); dispatch();
  })));
  save(); return study;
}
const deadline = createSensitivityStudy(standard.definition.environment, { mode: 'deadline', minimum: 1, maximum: 10, repetitions: 5, deadlines: [10, 15, 20, 30, 60] }, standard.definition);
await execute('deadline', deadline, standard);
const base = structuredClone(standard.definition); base.label = 'A · baseline / 10 minutes'; base.minimum = 1; base.maximum = 6; base.mode = 'deadline';
for (const plan of base.templates) plan.mission.config.deadlineMinutes = 10;
base.jobs = base.jobs.filter(job => job.robots <= 6 && job.allocation === 'intelligent' && job.routing === 'intelligent').map((job,index)=>({...job,index,deadlineMinutes:10}));
const representativeJob = standard.definition.jobs.find(job=>job.robots===4 && job.allocation==='intelligent' && job.routing==='intelligent' && job.seed===1);
const representativeRun = createFleetRun(standard.definition, representativeJob); while(!representativeRun.advance(100));
const evidence = recordFleetRun(standard.definition, representativeJob, representativeRun);
const closure = createSpatialIntervention(base, 'closure', { records: [evidence], costs: { enabled: true, roadModified: 5 } }); closure.label = 'B · measured high-use road closure / 10 minutes';
await execute('spatial-a', base, standard); await execute('spatial-b', closure);
const intelligence = structuredClone(closure); intelligence.label = 'B · matched routing policies / fleet 4'; intelligence.minimum = intelligence.maximum = 4;
intelligence.jobs = ['baseline','intelligent','decision'].flatMap(routing=>intelligence.templates.map((plan,repetition)=>({robots:4, allocation:'intelligent',routing,seed:plan.seed,repetition,deadlineMinutes:10}))).map((job,index)=>({...job,index}));
await execute('intelligence', intelligence);
save(); console.log('All focused studies complete.');
