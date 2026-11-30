import { createSensitivityStudy, fleetStudySlice } from './sensitivity.js';
import { createSpatialIntervention, interventionCost, compareSpatialStudies } from './spatial-design.js';
import { createFleetRun } from './study.js';
import { createFleetStudy, FleetStudy, summarizeFleetStudy, fleetCSV, fleetPlan, recordFleetRun, verifyFleetReplay } from './study.js';
import { fleetChart, fleetLegend } from './charts.js';
import { environmentChanges } from '../design.js';
const format = value => Number.isFinite(value) ? value.toLocaleString(undefined, { maximumFractionDigits: 2 }) : '—';
const describe = c => c ? `${c.robots} robots · ${c.allocation} / ${c.routing} · ${format(c.objectiveTime)} s · ${format(c.meanCost)} units · ${format(c.reliability * 100)}% reliable` : 'No feasible configuration';
const element = (tag, text, className) => { const node = document.createElement(tag); if (text !== undefined) node.textContent = text; if (className) node.className = className; return node; };
const shared = ['households', 'packages', 'capacity', 'deadline', 'seed', 'loading', 'service', 'cost-activation', 'cost-distance', 'cost-work', 'distribution','navigation','coordination'];
function download(name, content, type) { const url = URL.createObjectURL(new Blob([content], { type })), a = document.createElement('a'); a.href = url; a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(url), 0); }
export class FleetOptimizationController {
  constructor({ getEnvironment, replaceEnvironment, delivery, comparison, controls, panels, status }) {
    Object.assign(this, { getEnvironment, replaceEnvironment, delivery, comparison, controls, panels, status }); this.$ = id => document.querySelector(`#fleet-${id}`); this.studies = []; this.active = null; this.selectedStudy = null; this.selectedKey = ''; this.busy = false;
    const host = this.$('shared-settings');
    for (const id of shared) {
      const source = document.querySelector(`#mission-${id}`), label = source.parentElement.cloneNode(true), mirror = label.querySelector('input, select'); mirror.id = `fleet-setting-${id}`; (shared.indexOf(id) >= 5 && id !== 'distribution' ? this.$('advanced') : host).append(label);
      mirror.addEventListener('input', () => { source.value = mirror.value; source.dispatchEvent(new window.Event('input', { bubbles: true })); });
      mirror.addEventListener('change', () => { source.value = mirror.value; source.dispatchEvent(new window.Event('change', { bubbles: true })); });
      for (const type of ['input', 'change']) source.addEventListener(type, () => { mirror.value = source.value; });
    }
    for (const id of ['mode', 'condition']) this.$(id).addEventListener('change', () => { this.selectedKey = ''; this.modeChanged(); this.render(); });
    for (const id of ['spatial-a', 'spatial-b']) this.$(id).addEventListener('change', () => this.renderSpatialComparison());
    this.$('prepare-b').addEventListener('click', () => this.prepareSpatialB());
    this.$('select-a').addEventListener('click', () => this.promoteSpatial('a')); this.$('select-b').addEventListener('click', () => this.promoteSpatial('b'));
    this.$('run').addEventListener('click', () => this.run()); this.$('cancel').addEventListener('click', () => this.cancel());
    this.$('view').addEventListener('click', () => { this.$('results').scrollIntoView?.({ block: 'start', behavior: 'smooth' }); this.render(); });
    this.$('study').addEventListener('change', () => { this.selectedStudy = this.studies.find(s => s.id === this.$('study').value); this.selectedKey = ''; this.render(); });
    for (const id of ['filter-allocation', 'filter-routing', 'sort', 'objective']) this.$(id).addEventListener('change', () => this.render());
    for (const id of ['completion', 'reliability']) this.$(id).addEventListener('change', () => this.rule());
    this.$('reference').addEventListener('change', () => this.referenceChanged());
    this.$('replay').addEventListener('click', () => this.replay()); this.$('seed').addEventListener('change', () => this.selection());
    for (const kind of ['json', 'csv']) this.$(`export-${kind}`).addEventListener('click', () => this.export(kind));
    const load = element('button', 'Load measured 200-run Standard Study'); load.id = 'fleet-load-standard'; load.className = 'full';
    load.addEventListener('click', async () => {
      try { if (this.getEnvironment().urban) throw new Error('Standard Study belongs to Abstract City.'); const response = await fetch(new URL('../../docs/FLEET_STANDARD_RESULTS.json', import.meta.url)); if (!response.ok) throw new Error(`HTTP ${response.status}`); const data = await response.json(); if (data.format !== 'pixel-city-fleet-study' || !data.summary.complete) throw new Error('Standard study is not complete.'); const study = this.addStudy(data.definition, data.records); this.onMode?.('results'); this.$('progress').textContent = `Loaded ${study.records.length} actual recorded runs. Replay a specific seed to view its paths.`; this.render(); } catch (error) { this.$('progress').textContent = `Could not load recorded study: ${error.message}`; }
    }); this.$('results').prepend(load);
    const focused = element('button', 'Load measured Phase 4 focused studies'); focused.id = 'fleet-load-focused'; focused.className = 'full';
    focused.addEventListener('click', () => this.loadFocused().catch(error => { this.$('progress').textContent = error.message; }));
    this.$('results').prepend(focused); this.rule(); this.modeChanged(); this.render();
  }
  referenceChanged() {
    const reference = this.studies.find(s => s.id === this.$('reference').value);
    this.pendingDesign = null;
    this.delivery.settingsLocked = !!reference || this.busy;
    if (reference) {
      const config = this.referenceSlice(reference).templates[0].mission.config;
      const mapping = { distribution: 'distribution', households: 'households', packages: 'packages', capacity: 'capacity', deadline: 'deadlineMinutes', seed: 'seed', loading: 'loadingSeconds', service: 'deliverySeconds', 'cost-activation': 'activationCost', 'cost-distance': 'distanceCost', 'cost-work': 'workingTimeCost' };
      for (const [id, key] of Object.entries(mapping)) document.querySelector(`#mission-${id}`).value = String(config[key]);
      this.$('repetitions').value = String(this.referenceSlice(reference).repetitions); this.$('completion').value = String(reference.definition.requiredCompletion * 100); this.$('reliability').value = String(reference.definition.reliability);
    }
    this.delivery.render(); this.sync(); this.rule();
  }
  sync() {
    const referenced = !!this.$('reference').value;
    for (const id of shared) { const source = document.querySelector(`#mission-${id}`), mirror = this.$(`setting-${id}`); mirror.value = source.value; mirror.disabled = this.busy || !!this.auxiliary || referenced || source.disabled; }
    for (const id of ['minimum', 'maximum', 'decision', 'reference', 'mode', 'deadlines', 'demands', 'distributions', 'prepare-b']) this.$(id).disabled = this.busy || !!this.auxiliary;
    for (const id of ['repetitions', 'completion', 'reliability']) this.$(id).disabled = this.busy || referenced;
    document.querySelector('#fleet-load-standard').disabled = this.busy || !!this.auxiliary;
    document.querySelector('#fleet-load-focused').disabled = this.busy || !!this.auxiliary || !!this.loadingFocus;
    this.$('run').disabled = this.busy || !!this.auxiliary; this.$('cancel').disabled = !this.busy && !this.auxiliary; this.onActivity?.();
  }
  rule() { this.$('rule').textContent = `Feasible: ≥${this.$('completion').value}% packages by the deadline in ≥${Number(this.$('reliability').value) * 100}% of all planned repetitions. At 100% delivery, all depot/staging returns must also finish. Partial targets use target time and never become full-mission time samples.`; }
  addStudy(definition, records = []) {
    if (!!definition.environment.urban !== !!this.getEnvironment().urban || definition.environment.urban && definition.environment.urban.datasetId !== this.getEnvironment().urban.datasetId) throw new Error('Recorded study belongs to a different environment workspace.');
    const study = { id: `F${String(this.studies.length + 1).padStart(3, '0')}`, definition, records, cancelled: false, origin: records.length ? 'Precomputed measured results' : 'New study in this session' };
    this.studies.push(study); this.selectedStudy = study; this.selectedKey = '';
    for (const id of ['study', 'reference', ...(!definition.variants ? ['spatial-a', 'spatial-b'] : [])]) { const option = element('option', `${study.id} · ${definition.label}`); option.value = study.id; this.$(id).append(option); }
    this.$('study').value = study.id; if (!definition.variants && this.studies.filter(s => !s.definition.variants).length > 1) this.$('spatial-b').value = study.id; return study;
  }
  run() {
    if (this.busy || this.auxiliary) return;
    try {
      if (this.delivery.historical) throw new Error('Return to the current environment before optimizing; history is read-only.');
      if (this.comparison.runner) throw new Error('Finish or cancel the active A/B run before starting optimization.');
      const reference = this.studies.find(s => s.id === this.$('reference').value);
      const definition = createSensitivityStudy(this.getEnvironment(), { mode: this.$('mode').value, deadlines: this.$('deadlines').value.split(',').map(v => Number(v.trim())), demands: this.$('demands').value.split(','), distributions: this.$('distributions').value.split(','), minimum: Number(this.$('minimum').value), maximum: Number(this.$('maximum').value), repetitions: Number(this.$('repetitions').value), requiredCompletion: Number(this.$('completion').value) / 100, reliability: Number(this.$('reliability').value), includeDecision: this.$('decision').checked, label: `${this.getEnvironment().name} · ${this.comparison.workingId || 'edited map'}`, mission: this.delivery.config() }, this.pendingDesign?.definition || (reference ? this.referenceSlice(reference) : null));
      if (this.pendingDesign && !definition.variants) {
        const policies = new Set(this.pendingDesign.definition.jobs.map(job => `${job.allocation}:${job.routing}`));
        definition.jobs = definition.jobs.filter(job => policies.has(`${job.allocation}:${job.routing}`)).map((job, index) => ({ ...job, index }));
      }
      definition.parentStudy = reference?.id || null;
      definition.environmentChanges = reference ? environmentChanges(reference.definition.environment, definition.environment) : null;
      if (reference && !definition.variants) {
        definition.intervention = { ...(this.pendingDesign?.definition.intervention || { type: 'manual' }), changes: definition.environmentChanges, designCost: interventionCost(reference.definition.environment, definition.environment, this.designCosts(), { depotRelocated: this.pendingDesign?.definition.intervention?.type === 'depot' }) };
      }
      this.delivery.running = false; this.delivery.lastFrame = null; this.controls.playing = false;
      const study = this.addStudy(definition); this.active = study; this.busy = true; this.delivery.settingsLocked = true; this.delivery.render(); this.sync();
      if (typeof Worker === 'function') {
        this.worker = new Worker(new URL('./worker.js', import.meta.url), { type: 'module' });
        this.worker.onmessage = ({ data }) => { if (this.active !== study) return; if (data.type === 'error') { study.error = data.message; this.finish(false); return; }
          const seen = new Set(study.records.map(r => r.index)); study.records.push(...(data.records || []).filter(r => !seen.has(r.index)));
          if (data.type === 'cancelled') { study.cancelled = true; this.finish(false); }
          else if (data.type === 'done') this.finish(true);
          else { this.progress(data.current); if (data.records.length) this.render(); }
        };
        this.worker.onerror = event => { study.error = event.message || 'Worker failed'; this.finish(false); };
        this.worker.postMessage({ type: 'start', definition, reuse: definition.mode === 'deadline' && reference ? { definition: reference.definition, records: reference.records } : null });
      } else {
        this.fallback = new FleetStudy(definition, definition.mode === 'deadline' && reference ? reference : null);
        const tick = () => {
          if (!this.busy || this.active !== study) return;
          const before = this.fallback.records.length, start = performance.now();
          while (!this.fallback.done && performance.now() - start < 12) this.fallback.advance(5);
          study.records = [...this.fallback.records]; this.progress(definition.jobs[study.records.length]);
          if (this.fallback.done) this.finish(!this.fallback.cancelled); else { if (before !== study.records.length) this.render(); this.frame = requestAnimationFrame(tick); }
        }; this.frame = requestAnimationFrame(tick);
      }
      this.progress(definition.jobs[0]); this.render();
    } catch (error) { if (this.busy && this.active) { this.active.error = error.message; this.finish(false); } else this.$('progress').textContent = error.message; }
  }
  progress(current) { const study = this.active; if (study) this.$('progress').textContent = `${study.records.length}/${study.definition.jobs.length} completed · ${current ? `${current.variant ? current.variant + ' · ' : ''}${current.robots} robots · ${current.allocation}/${current.routing} · seed ${current.seed}` : 'finishing'}. Current map edits cannot change the frozen study.`; }
  cancel() {
    if (this.auxiliary) { cancelAnimationFrame(this.auxiliary.frame); this.auxiliary.onCancel?.(); this.auxiliary = null; this.delivery.settingsLocked = !!this.$('reference').value; this.delivery.render(); this.sync(); this.$('spatial-status').textContent = 'Baseline selection cancelled; prior snapshots and measured results retained.'; this.render(); return; }
    if (!this.busy) return;
    if (this.worker) { this.$('progress').textContent = 'Cancelling after current chunk; completed measurements will be retained.'; this.worker.postMessage({ type: 'cancel' }); }
    else { this.fallback.cancel(); this.active.cancelled = true; this.finish(false); }
  }
  finish(complete) {
    const study = this.active; this.worker?.terminate(); this.worker = null; cancelAnimationFrame(this.frame); this.busy = false;
    if (study) { study.records.sort((a, b) => a.index - b.index); study.cancelled ||= !complete && !study.error; this.$('progress').textContent = `${complete ? 'Complete' : 'Incomplete'} · ${study.records.length}/${study.definition.jobs.length} actual runs retained.${study.error ? ` ${study.error}` : ''}`; }
    this.active = null; this.delivery.settingsLocked = !!this.$('reference').value; this.delivery.render(); this.sync(); this.render();
  }
  select(key) { this.selectedKey = key; this.render(); }
  render() {
    this.sync(); const study = this.selectedStudy, summaryHost = this.$('summary'), charts = this.$('charts'), table = this.$('table'); summaryHost.replaceChildren(); charts.replaceChildren(); table.replaceChildren();
    this.$('export-json').disabled = this.$('export-csv').disabled = !study;
    if (!study) { this.$('message').textContent = 'No measured results yet.'; this.$('replay').disabled = true; return; }
    const overall = summarizeFleetStudy(study.definition, study.records); this.renderSensitivity(overall);
    const summary = overall.variants?.find(v => v.id === this.$('condition').value)?.summary || overall; study.summary = summary;
    summaryHost.append(element('p', `${study.origin || 'Measured study'} · ${study.id} · ${summary.complete ? 'Complete' : 'Incomplete'} · ${summary.completedRuns}/${summary.totalRuns} measured runs · ${summary.configurations.filter(c => c.runs).length} configurations · ${study.records.filter(r => r.reused).length} proven reuses`, 'section-note'));
    for (const [key, label] of [['fastest', 'Fastest feasible'], ['lowestCost', 'Lowest cost feasible'], ['minimumFleet', 'Minimum feasible fleet']]) { const row = element('p', `${label}: ${describe(summary.recommendations[key])}${summary.recommendationTies[key].length > 1 ? ` · ${summary.recommendationTies[key].length} tied; cost/time/stable order resolves selection` : ''}`, 'fleet-recommendation'); row.dataset.objective = String(this.$('objective').value === key); summaryHost.append(row); }
    this.$('message').textContent = `${summary.message} ${summary.minimumFleetTies.length > 1 ? `${summary.minimumFleetTies.length} exact minimum-fleet/cost/time ties retained.` : ''} Times use ${study.definition.requiredCompletion === 1 ? 'fully completed missions only' : 'successful partial requirement targets; full mission times remain separate'}. Costs, distance and waiting include failures. ${study.definition.environmentChanges ? `${study.definition.environmentChanges.cells.length} changed cells from ${study.definition.parentStudy}.` : ''}`;
    const filtered = summary.configurations.filter(c => c.runs && (!this.$('filter-allocation').value || c.allocation === this.$('filter-allocation').value) && (!this.$('filter-routing').value || c.routing === this.$('filter-routing').value));
    const sort = this.$('sort').value; filtered.sort((a, b) => sort === 'reliability' ? b.reliability - a.reliability || a.robots - b.robots : (a[sort] ?? Infinity) - (b[sort] ?? Infinity) || a.key.localeCompare(b.key));
    if (!summary.configurations.some(c => c.key === this.selectedKey && c.runs)) this.selectedKey = summary.recommendations[this.$('objective').value]?.key || filtered[0]?.key || '';
    const onSelect = key => this.select(key), objectiveLabel = study.definition.requiredCompletion === 1 ? 'Final package (qualified missions, s)' : 'Required target time (s)';
    fleetLegend(charts);
    for (const [x, y, title, xLabel, yLabel] of [['robots', 'objectiveTime', 'Fleet size / time', 'Robots', objectiveLabel], ['robots', 'meanCost', 'Fleet size / cost', 'Robots', 'Cost units'], ['robots', 'reliability', 'Fleet size / delivery reliability', 'Robots', 'Probability'], ['objectiveTime', 'meanCost', 'Time–cost Pareto frontier', objectiveLabel, 'Cost units']]) fleetChart(charts, filtered, { x, y, title, xLabel, yLabel, frontier: summary.pareto, selected: this.selectedKey, onSelect });
    const head = element('tr'); for (const label of ['Fleet / strategy', 'Time ± SD', 'Cost', 'Reliable', 'Distance', 'Wait', 'Feasible']) head.append(element('th', label)); table.append(head);
    for (const c of filtered) {
      const row = element('tr'); row.setAttribute('aria-selected', String(this.selectedKey === c.key)); const cell = element('td'), button = element('button', `${c.robots} · ${c.allocation}/${c.routing}`); button.addEventListener('click', () => this.select(c.key)); cell.append(button); row.append(cell);
      for (const value of [`${format(c.objectiveTime)} ± ${format(study.definition.requiredCompletion === 1 ? c.timeStdDev : c.targetTimeStdDev)} (${c.successfulRuns}/${c.runs} full)`, format(c.meanCost), `${format(c.reliability * 100)}%`, format(c.meanDistance), format(c.meanWaiting), c.feasible ? 'Yes' : 'No']) row.append(element('td', value)); table.append(row);
    }
    if (!summary.configurations.some(c => c.key === this.selectedKey && c.runs)) this.selectedKey = summary.recommendations[this.$('objective').value]?.key || filtered[0]?.key || '';
    const previousSeed = this.$('seed').value; this.$('seed').replaceChildren();
    for (const record of study.records.filter(r => r.key === this.selectedKey)) { const option = element('option', `Seed ${record.seed} · ${record.completed ? 'full completion' : 'incomplete'} · ${record.metrics.deliveredPackages}/${record.metrics.totalPackages} packages`); option.value = String(record.seed); this.$('seed').append(option); }
    if ([...this.$('seed').options].some(o => o.value === previousSeed)) this.$('seed').value = previousSeed;
    this.selection(); this.renderEnvironments(); this.renderSpatialComparison();
  }
  selection() {
    const study = this.selectedStudy, c = study?.summary?.configurations.find(c => c.key === this.selectedKey), record = study?.records.find(r => r.key === this.selectedKey && r.seed === Number(this.$('seed').value));
    this.$('selection').textContent = c ? `${describe(c)}. Full-completion samples ${c.successfulRuns}/${c.runs}; full-time SD ${format(c.timeStdDev)} s; qualified final package ${format(c.meanTime)} s, full depot/garage return ${format(c.meanMissionTime)} s. Package-only completion ${c.packageCompleteRuns}/${c.runs} (mean final timestamp ${format(c.meanFinalPackageTime)} s). Mean replans ${format(c.meanReplans)}, resequences ${format(c.meanResequences)}. Full mission reliability ${format(c.fullMissionReliability * 100)}%. Mean completion ${format(c.meanCompletion * 100)}%; utilization ${format(c.meanUtilization * 100)}%; coverage ${format(c.meanCoverage === null ? null : c.meanCoverage * 100)}%. Selected seed: ${record ? `${record.metrics.deliveredPackages}/${record.metrics.totalPackages} packages, ${format(record.metrics.cost.total)} cost, trace ${record.movementFingerprint}` : 'none'}.` : 'Select a measured configuration.';
    this.$('replay').disabled = this.busy || !!this.auxiliary || !record || !!this.comparison.runner;
  }
  replay() {
    const study = this.selectedStudy, expected = study?.records.find(r => r.key === this.selectedKey && r.seed === Number(this.$('seed').value)); if (!expected || this.busy || this.auxiliary) return;
    this.$('reference').value = ''; this.delivery.settingsLocked = false;
    this.comparison.cancel(false); this.comparison.exitSpatialView(); this.replaceEnvironment(structuredClone(study.definition.environment), `Replaying ${study.id}, ${expected.key}, seed ${expected.seed}. Undo restores prior map.`);
    this.delivery.demoPauseAt = null; this.delivery.plan = fleetPlan(study.definition, expected); this.delivery.runner = null; this.delivery.historical = null; this.delivery.syncPlanInputs();
    this.delivery.onComplete = runner => { const actual = recordFleetRun(study.definition, expected, runner); this.lastReplay = { studyId: study.id, record: actual, verified: verifyFleetReplay(expected, actual) }; this.$('replay-status').textContent = verifyFleetReplay(expected, actual) ? `Verified seed ${expected.seed}: exact metrics, package ledger, robot decisions and movement fingerprint match.` : 'Replay differs from the recorded run; do not interpret it as the recorded trajectory.'; this.delivery.$('status').textContent += verifyFleetReplay(expected, actual) ? ' Recorded replay verified.' : ' Recorded replay mismatch.'; this.delivery.onComplete = null; };
    document.querySelector('#mission-fast').checked = false; document.querySelector('#mission-speed').value = '16'; this.delivery.start(); this.onMode ? this.onMode('simulation') : this.panels.open('mission');
    this.delivery.$('status').textContent = `Recorded replay · ${study.sourceId || study.id} · ${expected.key} · seed ${expected.seed}. Verification follows completion.`;
    this.$('replay-status').textContent = `Replaying seed ${expected.seed} through the same fixed-step engine; no averaged trajectory. Use Delivery Mission pause/speed and Inspect robots. Editing during replay invalidates equivalence.`;
  }
  export(kind) { const study = this.selectedStudy; if (!study) return; download(`pixel-city-${study.id}.${kind}`, kind === 'json' ? JSON.stringify({ format: 'pixel-city-fleet-study', ...study, summary: summarizeFleetStudy(study.definition, study.records) }, null, 2) : fleetCSV(study.records, study.definition), kind === 'json' ? 'application/json' : 'text/csv'); }
  renderEnvironments() {
    const host = this.$('environments'); host.replaceChildren();
    for (const study of this.studies) { const overall = summarizeFleetStudy(study.definition, study.records), summary = overall.variants?.find(v => v.id === this.$('condition').value)?.summary || overall.variants?.[0]?.summary || overall, button = element('button', `${study.id} · ${study.definition.label}`); button.className = 'full'; button.addEventListener('click', () => { this.selectedStudy = study; this.$('study').value = study.id; this.selectedKey = ''; this.render(); }); host.append(button, element('p', `Demand source: ${study.definition.demandSource}. ${summary.complete ? 'Complete' : 'Incomplete'}. Minimum: ${describe(summary.recommendations.minimumFleet)}. Fastest: ${describe(summary.recommendations.fastest)}. Cheapest: ${describe(summary.recommendations.lowestCost)}. ${summary.pareto.length} Pareto configurations.`, 'section-note')); }
  }
  modeChanged() {
    this.$('deadline-settings').hidden = this.$('mode').value !== 'deadline'; this.$('demand-settings').hidden = this.$('mode').value !== 'demand';
  }
  referenceSlice(study) { return fleetStudySlice(study.definition, this.selectedStudy === study ? this.$('condition').value : null); }
  designCosts() { return { enabled: this.$('design-enabled').checked, ...Object.fromEntries(['roadAdded', 'roadModified', 'depotRelocated', 'obstructionModified'].map(key => [key, Number(this.$(`cost-${key}`).value)])) }; }
  renderSensitivity(overall) {
    const host = this.$('sensitivity-results'), select = this.$('condition'), previous = select.value; host.replaceChildren(); select.replaceChildren(); this.$('condition-label').hidden = !overall.variants;
    if (!overall.variants) return;
    for (const variant of overall.variants) { const option = element('option', variant.label); option.value = variant.id; select.append(option); }
    if (overall.variants.some(v => v.id === previous)) select.value = previous;
    host.append(element('p', `${overall.completedRuns}/${overall.totalRuns} condition evaluations. Each condition has its own feasibility and recommendations; no pooled winner.`, 'section-note'));
    const table = element('table'); table.className = 'comparison-table'; const head = element('tr'); for (const label of ['Condition', 'Min fleet', 'Lowest cost', 'Fastest s', 'Feasible']) head.append(element('th', label)); table.append(head);
    for (const variant of overall.variants) { const summary = variant.summary, row = element('tr'), cell = element('td'), button = element('button', `${variant.label}${variant.households ? ` · ${variant.households} H / ${variant.packages} P` : ''}`); button.addEventListener('click', () => { select.value = variant.id; this.selectedKey = ''; this.render(); }); cell.append(button); row.append(cell); for (const value of [summary.recommendations.minimumFleet?.robots ?? '—', format(summary.recommendations.lowestCost?.meanCost), format(summary.recommendations.fastest?.meanTime), `${summary.configurations.filter(c => c.feasible).length}/${summary.configurations.length}`]) row.append(element('td', value)); table.append(row); } host.append(table);
    if (this.selectedStudy.definition.mode !== 'deadline') return;
    const rows = overall.variants.map(v => ({ ...(v.summary.recommendations.lowestCost || { robots: null, allocation: 'baseline', routing: 'baseline', feasible: false, runs: 0, successfulRuns: 0, reliability: 0 }), key: v.id, deadlineMinutes: v.deadlineMinutes, minFleet: v.summary.recommendations.minimumFleet?.robots ?? null, minimumCost: v.summary.recommendations.lowestCost?.meanCost ?? null }));
    for (const [y, title, yLabel] of [['minFleet', 'Deadline / minimum feasible fleet', 'Robots'], ['minimumCost', 'Deadline / minimum operating cost', 'Operating units']]) fleetChart(host, rows, { x: 'deadlineMinutes', y, title, xLabel: 'Deadline (minutes)', yLabel, onSelect: key => { select.value = key; this.selectedKey = ''; this.render(); } });
    const palette = ['#8ed9ff', '#ff91c9', '#87e4a2', '#c3a6ff', '#ffe46b'];
    const reliability = overall.variants.flatMap((v, i) => v.summary.configurations.filter(c => c.runs && (!this.$('filter-allocation').value || c.allocation === this.$('filter-allocation').value) && (!this.$('filter-routing').value || c.routing === this.$('filter-routing').value)).map(c => ({ ...c, color: palette[i % palette.length] })));
    const legend = element('p', '', 'section-note fleet-legend'); overall.variants.forEach((v, i) => { const span = element('span', v.label); span.style.color = palette[i % palette.length]; legend.append(span); }); host.append(legend);
    fleetChart(host, reliability, { x: 'robots', y: 'reliability', title: 'Fleet size / deadline reliability', xLabel: 'Robots', yLabel: 'Probability', onSelect: key => { const c = reliability.find(c => c.key === key); select.value = c.variant; this.selectedKey = key; this.render(); } });
  }
  prepareSpatialB() {
    if (this.busy || this.auxiliary) return;
    try {
      const source = this.studies.find(s => s.id === this.$('spatial-a').value);
      if (!source || !summarizeFleetStudy(source.definition, source.records).complete) throw new Error('Complete or load a baseline fleet study before preparing B.');
      const evidence = [...source.records]; if (this.lastReplay?.studyId === source.id && this.lastReplay.verified) evidence.push(this.lastReplay.record);
      const x = this.$('depot-x').value, y = this.$('depot-y').value;
      if ((x !== '' || y !== '') && (!Number.isInteger(Number(x)) || !Number.isInteger(Number(y)) || x === '' || y === '')) throw new Error('Enter both integer depot coordinates, or leave both blank.');
      const definition = createSpatialIntervention(source.definition, this.$('intervention').value, { depotIndex: x === '' && y === '' ? null : Number(y) * source.definition.environment.grid.width + Number(x), records: evidence, costs: this.designCosts() });
      this.$('reference').value = source.id; this.referenceChanged(); this.$('mode').value = 'fleet'; this.modeChanged();
      this.$('minimum').value = String(definition.minimum); this.$('maximum').value = String(definition.maximum); this.$('decision').checked = definition.jobs.some(job => job.routing === 'decision');
      this.delivery.running = false; this.comparison.exitSpatialView(); this.replaceEnvironment(structuredClone(definition.environment), `Prepared ${definition.intervention.type} on B. ${definition.intervention.changes.cells.length} cells changed; Undo restores the prior map.`);
      this.pendingDesign = { sourceId: source.id, definition }; this.delivery.plan = fleetPlan(definition, definition.jobs[0]); this.delivery.syncPlanInputs(); this.delivery.overlay(); this.delivery.render();
      this.$('spatial-status').textContent = `Editable B: ${definition.intervention.type}, ${definition.intervention.changes.cells.length} changed cells. Inspect on the map or refine in Editor, then Run Optimization. Demand, seeds, starts, policies and costs come from ${source.id}. Design charge ${format(definition.intervention.designCost.total)} abstract units.`;
      this.render();
    } catch (error) { this.$('spatial-status').textContent = error.message; }
  }
  renderSpatialComparison() {
    const host = this.$('spatial-comparison'); host.replaceChildren();
    const a = this.studies.find(s => s.id === this.$('spatial-a').value), b = this.studies.find(s => s.id === this.$('spatial-b').value);
    this.$('select-a').disabled = this.$('select-b').disabled = this.busy || !!this.auxiliary || !a || !b || a === b || !summarizeFleetStudy(a.definition, a.records).complete || !summarizeFleetStudy(b.definition, b.records).complete;
    if (!a || !b || a === b) { host.append(element('p', 'Choose two measured fleet/environment studies for a side-by-side comparison.', 'section-note')); return; }
    const comparison = compareSpatialStudies(a, b); host.append(element('p', comparison.note, 'section-note'));
    const table = element('table'); table.className = 'comparison-table'; const head = element('tr'); for (const label of ['Measured outcome', `A · ${a.id}`, `B · ${b.id}`]) head.append(element('th', label)); table.append(head);
    const rows = [['Changed cells', c => c.changedCells], ['Intervention', c => c.intervention], ['Minimum feasible fleet', c => describe(c.recommendations.minimumFleet)], ['Lowest-cost feasible', c => describe(c.recommendations.lowestCost)], ['Fastest feasible', c => describe(c.recommendations.fastest)], ['Distance at lowest cost', c => format(c.recommendations.lowestCost?.meanDistance)], ['Waiting at lowest cost', c => format(c.recommendations.lowestCost?.meanWaiting)], ['Replans / resequences at lowest cost', c => `${format(c.recommendations.lowestCost?.meanReplans)} / ${format(c.recommendations.lowestCost?.meanResequences)}`], ['Full return at lowest cost (s)', c => format(c.recommendations.lowestCost?.meanMissionTime)], ['Operating cost', c => format(c.recommendations.lowestCost?.meanCost)], ['One-time design charge', c => format(c.designCost.total)], ['Combined cost', c => format(c.combinedLowestCost)], ['Pareto configurations', c => c.pareto.length]];
    for (const [label, value] of rows) { const row = element('tr'); for (const text of [label, value(comparison.a), value(comparison.b)]) row.append(element('td', text)); table.append(row); } host.append(table);
    host.append(element('p', 'Distance, wait and operating cost refer to each environment’s lowest-cost feasible tested configuration; inspect the Results table for every configuration. Select each study to inspect its full Pareto frontier. Combined cost adds one mission to one illustrative design charge.', 'section-note'));
  }
  promoteSpatial(which) {
    if (this.busy || this.auxiliary) return;
    const study = this.studies.find(s => s.id === this.$(`spatial-${which}`).value); if (!study?.records.length) return;
    const record = study.records.find(r => r.key === this.selectedKey && r.seed === Number(this.$('seed').value)) || study.records[0];
    const runner = createFleetRun(study.definition, record); this.delivery.running = false; this.controls.playing = false; this.delivery.settingsLocked = true; this.delivery.render();
    this.auxiliary = { runner }; this.sync(); this.selection(); this.renderSpatialComparison();
    const tick = () => {
      if (!this.auxiliary) return;
      const start = performance.now(); while (!runner.done && performance.now() - start < 12) runner.advance(5);
      this.$('spatial-status').textContent = `Verifying selected ${which.toUpperCase()} seed ${record.seed} for the next A/B baseline · ${format(runner.simulation.time)} s. Cancel retains the existing baseline.`;
      if (!runner.done) { this.auxiliary.frame = requestAnimationFrame(tick); return; }
      try {
        if (!verifyFleetReplay(record, recordFleetRun(study.definition, record, runner))) throw new Error('Selected seed replay differs; baseline was not changed.');
        if (this.comparison.runner) throw new Error('An A/B run started during verification; finish it before selecting this baseline.');
        const plan = fleetPlan(study.definition, record), result = runner.result(); this.comparison.exitSpatialView(); this.replaceEnvironment(structuredClone(study.definition.environment), `Selected environment ${which.toUpperCase()} from ${study.id} as the next measured A/B baseline.`);
        if (!this.comparison.captureA(this.getEnvironment(), plan)) throw new Error('Could not create the selected A/B baseline.');
        this.comparison.session.resultA = result; this.comparison.archive.recordResult(this.comparison.aId, result, plan); this.comparison.archive.select(this.comparison.aId); this.comparison.archive.get(this.comparison.aId).fleetStudyId = study.id; this.comparison.render();
        this.delivery.plan = plan; this.delivery.syncPlanInputs(); this.delivery.attach(runner); this.controls.externalRun = false; this.delivery.result = result; this.delivery.render();
        study.selectedForIteration = { scenarioId: this.comparison.aId, seed: record.seed, key: record.key };
        this.$('spatial-status').textContent = `Selected ${which.toUpperCase()} / ${study.id}. Verified seed ${record.seed}, ${record.robots} robots, ${record.allocation}/${record.routing}, retained as measured ${this.comparison.aId}. Duplicate A → B in Knowledge Inspector to continue the existing iteration workflow. All fleet-study results remain unchanged.`;
      } catch(error) { this.$('spatial-status').textContent = error.message; }
      this.auxiliary = null; this.delivery.settingsLocked = !!this.$('reference').value; this.delivery.render(); this.controls.publish(true); this.render();
    }; this.auxiliary.frame = requestAnimationFrame(tick);
  }

  async loadFocused() {
    if (this.getEnvironment().urban) throw new Error('Focused archives contain Abstract City measurements. Switch environments to inspect them.');
    if (this.focusedIds) { this.$('progress').textContent = 'Precomputed measured focused studies are already loaded.'; return this.focusedIds; }
    if (this.focusedPromise) return this.focusedPromise;
    this.loadingFocus = true; this.$('progress').textContent = 'Loading precomputed measured studies (about 63 MB)…'; this.sync();
    this.focusedPromise = (async () => {
      const response = await fetch(new URL('../../docs/SPATIAL_STUDIES.json', import.meta.url));
      if (!response.ok) throw new Error(`Measured study HTTP ${response.status}`);
      const data = await response.json(); if (data.format !== 'pixel-city-spatial-studies') throw new Error('Invalid measured-study format.');
      const ids = {};
      for (const saved of data.studies) if (saved.summary.complete) { const study = this.addStudy(saved.definition, saved.records); study.sourceId = saved.id; ids[saved.id] = study.id; }
      if (ids['spatial-a']) this.$('spatial-a').value = ids['spatial-a']; if (ids['spatial-b']) this.$('spatial-b').value = ids['spatial-b'];
      this.focusedIds = ids; this.$('progress').textContent = 'Precomputed measured studies loaded. Select a condition and recorded seed; replay verifies actual motion.'; this.render(); return ids;
    })();
    try { return await this.focusedPromise; } catch (error) { this.focusedPromise = null; throw error; } finally { this.loadingFocus = false; this.sync(); }
  }

}
