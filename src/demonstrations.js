import { createFleetRun, fleetPlan, recordFleetRun, verifyFleetReplay } from './optimization/study.js';
const $ = id => document.querySelector(`#${id}`);
/** Recorded presentation entry points. Every animated or overlaid path comes from the existing engine. */
export function installDemonstrations(fleet) {
  const status = message => { $('demo-status').textContent = message; };
  let manifestPromise, presenting = false;
  const load = async () => {
    if (fleet.getEnvironment().urban) throw new Error('Presentation records belong to Abstract City. Switch environments first.');
    manifestPromise ||= fetch(new URL('../docs/PRESENTATION_DEMOS.json', import.meta.url)).then(response => { if (!response.ok) throw new Error(`Demo manifest HTTP ${response.status}`); return response.json(); });
    const [manifest, ids] = await Promise.all([manifestPromise, fleet.loadFocused()]); return { manifest, ids };
  };
  function selectRecord(sourceId, key, seed) {
    const study = fleet.studies.find(s => s.sourceId === sourceId), record = study?.records.find(r => r.key === key && r.seed === seed);
    if (!record) throw new Error(`Recorded configuration unavailable: ${sourceId}, ${key}, seed ${seed}.`);
    fleet.selectedStudy = study; fleet.selectedKey = key; fleet.$('study').value = study.id;
    fleet.$('filter-allocation').value = ''; fleet.$('filter-routing').value = ''; fleet.render();
    if (record.variant) { fleet.$('condition').value = record.variant; fleet.render(); }
    fleet.selectedKey = key; fleet.render(); fleet.$('seed').value = String(seed); fleet.selection(); return { study, record };
  }
  const guard = action => async () => { if (presenting || fleet.busy || fleet.auxiliary) { status('Finish or cancel the active calculation before loading a demonstration.'); return; } presenting = true; const buttons = [...document.querySelectorAll('#presentation-demos button')]; buttons.forEach(button => { button.disabled = true; }); try { status('Loading recorded measured evidence…'); await action(); } catch(error) { status(error.message); } finally { presenting = false; buttons.forEach(button => { button.disabled = false; }); } };
  $('demo-fleet').addEventListener('click', guard(async () => {
    const { manifest } = await load(), demo = manifest.demos.find(d => d.id === 'fleet'), representative = demo.representatives.find(r => r.minutes === Number($('demo-deadline').value));
    selectRecord(demo.studyId, representative.key, representative.seed); fleet.onMode?.('results');
    status(`Precomputed measured Demo 1 · ${demo.studyId} / ${representative.key} / seed ${representative.seed}. Compare deadline summaries, then Replay Selected Scenario for its actual movement.`);
  }));
  $('demo-decision').addEventListener('click', guard(async () => {
    const { manifest } = await load(), demo = manifest.demos.find(d => d.id === 'decision');
    selectRecord(demo.studyId, demo.key, demo.seed); fleet.replay(); fleet.delivery.demoPauseAt = demo.pauseAt; fleet.controls.setMode('paths'); fleet.controls.selectAgent(demo.robotId); fleet.onMode?.('simulation');
    status(`Recorded Demo 2 · ${demo.studyId} / ${demo.key} / seed ${demo.seed}; inspect ${demo.robotId}. Playback pauses after its recorded ${demo.pauseAt} s decision. Resume to verify the completed replay.`);
  }));
  for (const which of ['a', 'b']) $(`demo-replay-${which}`).addEventListener('click', guard(async () => { const { manifest } = await load(), demo = manifest.demos.find(d => d.id === 'spatial'); selectRecord(`spatial-${which}`, demo.key, demo.seed); fleet.replay(); status(`Recorded Demo 3 · spatial-${which} / ${demo.key} / seed ${demo.seed}. This is one recorded run, not the mean trajectory.`); }));
  $('demo-spatial').addEventListener('click', guard(async () => {
    const { manifest, ids } = await load(), demo = manifest.demos.find(d => d.id === 'spatial');
    const selected = demo.studyIds.map(id => { const study = fleet.studies.find(s => s.sourceId === id), record = study.records.find(r => r.key === demo.key && r.seed === demo.seed); if (!record) throw new Error('Missing paired measured seed.'); return { study, record, run: createFleetRun(study.definition, record) }; });
    fleet.delivery.running = false; fleet.controls.playing = false; fleet.delivery.settingsLocked = true; fleet.delivery.render();
    const task = { index: 0 }; fleet.auxiliary = task; fleet.sync();
    try {
      await new Promise((resolve, reject) => {
        task.onCancel = () => reject(new Error('Demo verification cancelled; previous archive retained.'));
        const tick = () => { if (fleet.auxiliary !== task) return; try { const start = performance.now(); while (task.index < selected.length && performance.now() - start < 12) { const entry = selected[task.index]; if (entry.run.advance(5)) { if (!verifyFleetReplay(entry.record, recordFleetRun(entry.study.definition, entry.record, entry.run))) throw new Error('Paired demo replay mismatch.'); task.index++; } } status(`Verifying recorded A/B trajectories · ${task.index}/2 · seed ${demo.seed}.`); fleet.$('progress').textContent = $('demo-status').textContent; if (task.index === selected.length) resolve(); else task.frame = requestAnimationFrame(tick); } catch(error) { reject(error); } }; task.frame = requestAnimationFrame(tick);
      });
      const [a, b] = selected, comparison = fleet.comparison, plan = fleetPlan(a.study.definition, a.record), resultA = a.run.result(), resultB = b.run.result();
      comparison.cancel(false); comparison.exitSpatialView(); if (!comparison.captureA(a.study.definition.environment, plan)) throw new Error('Could not initialize recorded A/B demonstration.');
      comparison.session.resultA = resultA; comparison.archive.recordResult(comparison.aId, resultA, plan); comparison.saveB(b.study.definition.environment, 'Demo 3 · recorded closure B'); comparison.session.resultB = resultB; comparison.archive.recordResult(comparison.bId, resultB, plan);
      comparison.apply(b.study.definition.environment, 'Recorded Demo 3: A cyan solid, B pink dashed on B terrain. Changed cells are highlighted.', comparison.bId);
      fleet.delivery.plan = plan; fleet.delivery.syncPlanInputs(); fleet.delivery.attach(b.run); fleet.controls.externalRun = false;
      comparison.spatialMode = 'overlay'; comparison.showChanges = true; comparison.spatialCache = null; comparison.render();
      fleet.$('spatial-a').value = ids['spatial-a']; fleet.$('spatial-b').value = ids['spatial-b']; fleet.selectedStudy = b.study; fleet.$('study').value = b.study.id;
      fleet.onMode?.('spatial'); document.querySelector('#workspace-ab > details').open = true; status(`Precomputed measured Demo 3 · ${demo.key} / seed ${demo.seed}. Both trajectories verified. A missed a garage return; B returned. Use A/B Paths and Changed Cells here; Results offers animated A/B replay. The deeper causal mechanism remains unresolved.`);
    } finally { if (fleet.auxiliary === task) fleet.auxiliary = null; fleet.delivery.settingsLocked = !!fleet.$('reference').value; fleet.delivery.render(); fleet.render(); }
  }));
}
