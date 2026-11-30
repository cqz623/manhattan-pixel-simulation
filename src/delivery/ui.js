import { createDeliveryPlan, validateDeliveryEnvironment } from './mission.js';
import { FixedEnvironmentRun } from '../ab-comparison.js';

const number = value => Number.isFinite(value) ? value.toLocaleString(undefined, { maximumFractionDigits: 2 }) : '—';
const seconds = value => Number.isFinite(value) ? `${number(value)} s` : '—';
const note = text => { const p = document.createElement('p'); p.className = 'section-note'; p.textContent = text; return p; };
const fields = { households: 'households', packages: 'packages', robots: 'robots', capacity: 'capacity', deadlineMinutes: 'deadline', seed: 'seed', loadingSeconds: 'loading', deliverySeconds: 'service', activationCost: 'cost-activation', distanceCost: 'cost-distance', workingTimeCost: 'cost-work' };
function metrics(host, rows) {
  host.replaceChildren(); for (const [label, value] of rows) { const row = document.createElement('div'), dt = document.createElement('dt'), dd = document.createElement('dd'); dt.textContent = label; dd.textContent = value; row.append(dt, dd); host.append(row); }
}

export class DeliveryMissionController {
  constructor({ getEnvironment, controls, comparison, panels, onOverlay, status }) {
    Object.assign(this, { getEnvironment, controls, comparison, panels, onOverlay, status }); this.$ = id => document.querySelector(`#mission-${id}`);
    this.plan = null; this.runner = null; this.running = false; this.lastFrame = null; this.lastRender = 0; this.historical = null; this.selectedHousehold = null;
    this.layers = Object.fromEntries([...document.querySelectorAll('[data-delivery-layer]')].map(input => [input.dataset.deliveryLayer, input.checked]));
    this.$('generate').addEventListener('click', () => this.generate());
    this.$('start').addEventListener('click', () => this.start());
    this.$('pause').addEventListener('click', () => { this.running = false; this.lastFrame = null; this.$('status').textContent = `Delivery paused at ${seconds(this.controls.simulation.time)}. Packages, cargo and memory are retained.`; this.render(); });
    this.$('resume').addEventListener('click', () => { if (this.runner && !this.runner.done) { this.running = true; this.lastFrame = null; this.$('status').textContent = `Delivery resumed at ${seconds(this.controls.simulation.time)}.`; this.render(); } });
    this.$('reset').addEventListener('click', () => this.reset());
    this.$('capture-a').addEventListener('click', () => {
      if (!this.plan) return;
      this.running = false; this.controls.externalRun = false;
      if (this.comparison.captureA(this.getEnvironment(), this.plan)) { this.onMode?.('spatial'); this.status('Mission captured as A. Duplicate A into B, edit spatial conditions and run matched A + B.'); }
      this.controls.publish(true); this.render();
    });
    for (const input of document.querySelectorAll('[data-delivery-layer]')) input.addEventListener('change', () => {
      this.layers[input.dataset.deliveryLayer] = input.checked;
      if (input.dataset.deliveryLayer === 'knowledge') {
        if (this.historical) { this.comparison.showKnowledge = input.checked; this.comparison.renderSpatial(); }
        else this.controls.setMode(input.checked ? 'shared' : 'none');
      }
      this.overlay();
    });
    this.render(); this.frame = requestAnimationFrame(time => this.animate(time));
  }
  config() {
    return { ...(this.getEnvironment().urban?{navigation:this.$('navigation').value,coordination:this.$('coordination').value}:{}),...Object.fromEntries(Object.entries(fields).map(([key, id]) => [key, Number(this.$(id).value)])), allocation: this.$('allocation').value, routing: this.$('routing').value, distribution: this.$('distribution').value, radius: this.controls.options().radius, useLandmarks: this.controls.options().useLandmarks };
  }
  syncPlanInputs() {
    if (!this.plan) return;
    const config = this.plan.mission.config;
    for (const [key, id] of Object.entries(fields)) this.$(id).value = String(config[key]);
    for(const key of ['navigation','coordination'])this.$(key).value=config[key]||(key==='navigation'?'grid':'legacy');
    for (const key of ['allocation', 'routing', 'distribution']) this.$(key).value = config[key] || (key === 'distribution' ? 'uniform' : '');
  }
  generate() {
    if (this.controls.externalRun && this.controls.simulation !== this.runner?.simulation) return;
    try {
      const plan = createDeliveryPlan(this.getEnvironment(), this.config());
      this.running = false; this.runner = null; this.controls.externalRun = false; this.comparison.exitSpatialView(); this.controls.reset();
      this.demoPauseAt = null; this.onComplete = null; this.plan = plan; this.result = null; this.selectedHousehold = null;
      this.$('status').textContent = `Prepared ${plan.mission.households.length} households and ${plan.mission.packages.length} pending packages. Depot at (${plan.mission.depot.position.x}, ${plan.mission.depot.position.y}). No simulation has run. Start Delivery uses this frozen mission.${plan.mission.demandEligibility?` Network scope: ${plan.mission.demandEligibility.depotComponentCandidates}/${plan.mission.demandEligibility.accessCandidates} candidate entrances in the depot component; ${plan.mission.demandEligibility.unreachableAccessCandidates} disconnected, ${plan.mission.demandEligibility.buildingsWithoutCandidates??'unknown'} buildings without a candidate. Those buildings are not represented by this synthetic mission.`:''}`;
      this.overlay(); this.render();
    } catch (error) { this.$('status').textContent = error.message; this.status(error.message); }
  }
  attach(runner) {
    this.runner = runner; this.controls.cancelComparison(); this.controls.playing = false; this.controls.externalRun = true;
    this.controls.environment = this.getEnvironment(); this.controls.simulation = runner.simulation; this.controls.selectedId = ''; this.controls.knowledgeView = false;
    this.controls.populateAgents(); this.controls.publish(true); this.overlay();
  }
  start() {
    if (!this.plan || this.running || this.historical) return;
    try {
      validateDeliveryEnvironment(this.getEnvironment(), this.plan);
      this.comparison.cancel(false); this.comparison.exitSpatialView();
      const runner = new FixedEnvironmentRun(this.getEnvironment(), this.plan, this.plan.mission.config.deadlineMinutes * 60);
      this.result = null;
      this.syncPlanInputs();
      document.querySelector('#sim-seed').value = String(this.plan.seed); document.querySelector('#sim-radius').value = String(this.plan.radius); document.querySelector('#use-landmarks').checked = this.plan.useLandmarks;
      this.attach(runner); this.running = true; this.lastFrame = null; this.onMode?.('simulation');
      this.$('status').textContent = 'Delivery running with empty initial memory. Costs and service times use illustrative simulation units.'; this.render();
    } catch (error) { this.$('status').textContent = error.message; }
  }
  reset() {
    if (!this.plan || this.historical) return;
    this.demoPauseAt = null; this.onComplete = null; this.running = false; this.runner = null; this.result = null; this.controls.externalRun = false; this.controls.reset(); this.syncPlanInputs(); this.overlay();
    this.$('status').textContent = 'Mission reset to the same addresses, package IDs, demand and starts. Memory and measurements cleared; press Start Delivery.'; this.render();
  }
  viewChanged(view) {
    const changed = this.lastSimulation !== view.simulation; this.lastSimulation = view.simulation;
    if (this.runner && view.simulation !== this.runner.simulation) { this.running = false; this.runner = null; }
    if (view.simulation.initialPlan?.mission && !this.plan) { this.plan = structuredClone(view.simulation.initialPlan); this.syncPlanInputs(); }
    this.overlay(); if (changed || view.refreshUI) this.render();
  }
  spatialView(view) { this.historical = view && view.mode !== 'off' ? view : null; this.render(); }
  environmentChanged(change) {
    if (!this.plan || !change || ['initial', 'rename', 'cells', 'rules'].includes(change.kind)) return;
    this.running = false; this.runner = null; this.plan = null; this.controls.externalRun = false; this.overlay(); this.$('status').textContent = 'Environment replaced. Generate a new mission for this map.'; this.render();
  }
  overlay() { this.onOverlay({ definition: this.plan?.mission || null, width: this.plan?.width, height: this.plan?.height, options: { ...this.layers } }); }
  displayMission() {
    if (this.historical) return this.historical.mode === 'a' ? this.historical.data.resultA?.mission : this.historical.data.resultB?.mission;
    return this.controls.simulation.delivery || null;
  }
  inspectAt(cell) {
    const mission = this.displayMission(), source = mission?.households instanceof Map ? [...mission.households.values()] : mission?.households || (!this.historical ? this.plan?.mission.households : null);
    const width = this.historical ? this.historical.environment.grid.width : this.getEnvironment().grid.width;
    const household = source?.find(item => item.index === cell[1] * width + cell[0]);
    const individual = this.controls.knowledgeView && this.controls.simulation.agents.find(agent => agent.id === this.controls.selectedId);
    if (!household || !this.historical && individual && !individual.memory.cells[household.index]) return false;
    this.selectedHousehold = household.id; this.panels.open('inspector'); this.renderInspection(); this.$('inspection').scrollIntoView?.({ block: 'nearest' }); return true;
  }
  renderInspection() {
    const host = this.$('inspection'), mission = this.displayMission();
    const household = mission?.households instanceof Map ? mission.households.get(this.selectedHousehold) : (mission?.households || (!this.historical ? this.plan?.mission.households : []))?.find(item => item.id === this.selectedHousehold);
    if (!household) { host.replaceChildren(note('Inspect a household doorstep on the map.')); return; }
    const parcels = mission?.packages instanceof Map ? [...mission.packages.values()] : mission?.packages || this.plan?.mission.packages || [];
    const packages = parcels.filter(parcel => parcel.householdId === household.id);
    const list = document.createElement('dl'); list.className = 'metrics';
    metrics(list, [['Household', household.id], ['Building cell', `(${household.buildingPosition.x}, ${household.buildingPosition.y})`], ['Delivery point', `(${household.position.x}, ${household.position.y})`], ['Requested / delivered', `${household.requestedPackages} / ${household.deliveredPackages || 0}`], ['Assigned robots', household.assignedRobots?.join(', ') || 'Unassigned'], ['Completed at', seconds(household.completedAt)]]);
    host.replaceChildren(list, note(packages.map(parcel => `${parcel.id}: ${parcel.status}${parcel.assignedRobot ? ' · ' + parcel.assignedRobot : ''}`).join('; ')));
  }
  render() {
    const external = this.controls.externalRun && this.controls.simulation !== this.runner?.simulation, readOnly = !!this.historical;
    const locked = this.running || external || readOnly || this.settingsLocked;
    for (const id of [...Object.values(fields), 'allocation', 'routing', 'distribution','navigation','coordination']) this.$(id).disabled = locked;
    this.$('generate').disabled = locked;
    this.$('start').disabled = locked || !this.plan || !!this.runner;
    this.$('pause').disabled = !this.running;
    this.$('resume').disabled = locked || !this.runner || this.runner.done;
    this.$('reset').disabled = external || readOnly || this.settingsLocked || !this.plan;
    this.$('capture-a').disabled = locked || !this.plan;
    const mission = this.displayMission(), value = mission?.metrics ? mission.metrics(this.controls.simulation.time) : mission;
    const prepared = this.historical ? null : this.plan?.mission;
    const totalHouseholds = value?.totalHouseholds ?? prepared?.households.length, totalPackages = value?.totalPackages ?? prepared?.packages.length;
    metrics(this.$('metrics'), [['Total / completed households', value ? `${value.totalHouseholds} / ${value.completedHouseholds}` : prepared ? `${totalHouseholds} / 0` : '—'], ['Total / delivered packages', value ? `${value.totalPackages} / ${value.deliveredPackages}` : prepared ? `${totalPackages} / 0` : '—'], ['Remaining packages', value ? number(value.remainingPackages) : prepared ? number(totalPackages) : '—'], ['Active / fleet robots', value ? `${value.activeRobots} / ${value.fleetSize}` : prepared ? `0 / ${prepared.config.robots}` : '—'], ['Package completion', value ? `${number(value.completion * 100)}%` : '—'], ['Elapsed time', value ? seconds(value.elapsed) : '—'], ['Actual robot distance', value ? `${number(value.distance)} ${value.cellSizeMeters ? 'm' : 'cells'}` : '—'], ['Robot working time', value ? seconds(value.workingTime) : '—'], ['Waiting time', value ? seconds(value.waitingTime) : '—'], ['Meaningful replans', value ? number(value.replans) : '—'], ['Depot return trips', value ? number(value.returnTrips) : '—'], ['Final package delivered', seconds(value?.finalPackageTime)], ['Mission completion time', seconds(value?.completionTime)], ['Fleet returned at', seconds(value?.fleetReturnedAt)]]);
    metrics(this.$('costs'), [['Fleet activation', value ? number(value.cost.activation) : '—'], ['Actual movement', value ? number(value.cost.movement) : '—'], ['Working time', value ? number(value.cost.work) : '—'], ['Total cost', value ? number(value.cost.total) : '—'], ['Cost / delivered package', value ? number(value.costPerDeliveredPackage) : '—']]);
    this.$('feasibility').textContent = value ? `${readOnly ? 'Recorded · ' : ''}${value.status}. Feasible requires all packages and depot returns by the deadline. Costs alone do not establish a preferred environment.` : 'No measured result. Generate and start a mission.';
    this.renderInspection();
  }
  animate(timestamp) {
    if (this.running && this.runner) {
      const elapsed = this.lastFrame === null ? 0 : Math.min(250, timestamp - this.lastFrame); this.lastFrame = timestamp;
      if (!document.hidden && !document.querySelector('dialog[open]')) {
        if (this.$('fast').checked) this.runner.advance(30);
        else { this.runner.simulation.advance(elapsed * Number(this.$('speed').value)); this.runner.refreshDone(); }
      }
      if (this.demoPauseAt != null && this.runner.simulation.time >= this.demoPauseAt) { this.running = false; this.lastFrame = null; this.$('status').textContent = `Demo paused at ${seconds(this.runner.simulation.time)} after a recorded decision. Inspect alternatives, then Resume.`; this.demoPauseAt = null; this.controls.publish(true); this.render(); }
      if (timestamp - this.lastRender >= 150 || this.runner.done) { this.lastRender = timestamp; this.controls.publish(true); }
      else this.controls.publish();
      if (this.runner.done) {
        this.running = false; this.controls.externalRun = false; this.result = this.runner.result();
        this.$('status').textContent = `${this.result.mission.status === 'completed' ? 'Mission completed' : 'Deadline reached · mission incomplete'}: ${this.result.mission.deliveredPackages}/${this.result.mission.totalPackages} packages delivered. Actual result retained until reset.`;
        this.controls.publish(true); this.render(); this.onComplete?.(this.runner);
      }
    }
    this.frame = requestAnimationFrame(time => this.animate(time));
  }
}
