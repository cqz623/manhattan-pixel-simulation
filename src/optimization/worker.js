import { FleetStudy } from './study.js';
let study = null, timer;
self.onmessage = ({ data }) => {
  if (data.type === 'cancel') { clearTimeout(timer); study?.cancel(); self.postMessage({ type: 'cancelled', records: study?.records || [] }); return; }
  if (data.type !== 'start') return;
  study = new FleetStudy(data.definition, data.reuse || null);
  const tick = () => {
    try {
      const before = study.records.length, start = performance.now();
      while (!study.done && performance.now() - start < 20) study.advance(5);
      self.postMessage({ type: study.done ? 'done' : 'progress', records: study.records.slice(before), completed: study.records.length, current: study.definition.jobs[study.records.length] || null });
      if (!study.done) timer = setTimeout(tick, 0);
    } catch (error) { self.postMessage({ type: 'error', message: error.message }); }
  }; tick();
};
