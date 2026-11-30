import { Worker } from 'node:worker_threads';
import { writeFileSync } from 'node:fs';
import { createAbstractEnvironment } from '../src/abstract-manhattan.js';
import { createFleetStudy, summarizeFleetStudy, fleetCSV } from '../src/optimization/study.js';
const definition = createFleetStudy(createAbstractEnvironment(), { label: 'Standard abstract city / 60 minute deadline', mission: { households: 30, packages: 60, capacity: 5, deadlineMinutes: 60, seed: 1 } });
const records = [], workers = []; let next = 0, failed = false;
const output = new URL('../docs/FLEET_STANDARD_RESULTS.json', import.meta.url), csv = new URL('../docs/FLEET_STANDARD_RUNS.csv', import.meta.url);
function save() { records.sort((a, b) => a.index - b.index); writeFileSync(output, JSON.stringify({ format: 'pixel-city-fleet-study', generatedAt: new Date().toISOString(), definition, records, summary: summarizeFleetStudy(definition, records) }, null, 2) + '\n'); writeFileSync(csv, fleetCSV(records, definition)); }
process.on('SIGINT', () => { save(); for (const worker of workers) worker.terminate(); process.exitCode = 130; });
await Promise.all(Array.from({ length: 3 }, () => new Promise((resolve, reject) => {
  const worker = new Worker(new URL('./fleet-run-worker.mjs', import.meta.url), { workerData: definition }); workers.push(worker);
  const dispatch = () => { if (next < definition.jobs.length && !failed) worker.postMessage(definition.jobs[next++]); else worker.terminate().then(resolve); };
  worker.on('message', message => { if (message.error) { failed = true; save(); reject(new Error(message.error)); for (const w of workers) w.terminate(); return; } records.push(message.record); if (records.length % 10 === 0) { save(); console.log(`${records.length}/${definition.jobs.length} measured runs`); } dispatch(); });
  worker.on('error', reject); dispatch();
})));
save(); console.log(JSON.stringify(summarizeFleetStudy(definition, records).recommendations, null, 2));
