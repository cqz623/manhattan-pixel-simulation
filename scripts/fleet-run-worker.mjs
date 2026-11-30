import { parentPort, workerData } from 'node:worker_threads';
import { createFleetRun, recordFleetRun } from '../src/optimization/study.js';
parentPort.on('message', job => { try { const run = createFleetRun(workerData, job); while (!run.advance(100)) {} parentPort.postMessage({ record: recordFleetRun(workerData, job, run) }); } catch (error) { parentPort.postMessage({ error: error.stack }); } });
