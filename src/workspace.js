import { PARK_PROFILE } from '../data/nyc-park-profile.js';
import { PROFILES } from './agents/nav.js';
const $ = selector => document.querySelector(selector);
const node = (tag, text, className) => { const item = document.createElement(tag); if (text) item.textContent = text; if (className) item.className = className; return item; };
/** Presentation-only organization. Existing control nodes and their handlers are moved, never cloned. */
export class WorkspaceModes {
  constructor({ panels, delivery, fleet, controls }) {
    Object.assign(this, { panels, delivery, fleet, controls }); this.mode = 'mission';
    const mission = $('#mission-panel .panel-body'), simulation = $('#inspector-panel .panel-body'), optimization = $('#optimization-panel .panel-body');
    const missionSection = $('#mission-households').closest('section');
    const advanced = node('details'); advanced.id = 'mission-advanced'; advanced.append(node('summary', 'Strategies, seed & service assumptions'));
    for (const id of ['mission-seed', 'mission-distribution', 'mission-allocation', 'mission-routing']) advanced.append($(`#${id}`).closest('label'));
    advanced.append($('#mission-loading').closest('details')); missionSection.append(advanced);
    this.missionFooter = $('#mission-panel .panel-footer') || node('div', '', 'panel-footer'); this.missionFooter.replaceChildren($('#mission-generate'), $('#mission-start'), $('#mission-status')); $('#mission-panel').append(this.missionFooter);
    const transport = node('section'); transport.id = 'delivery-playback'; transport.append(node('h2', 'Delivery playback'));
    for (const item of [$('#mission-pause').parentElement, $('#mission-reset'), $('#mission-speed').closest('label'), $('#mission-fast').closest('label')]) transport.append(item);
    const statusHost = node('div'); statusHost.id = 'simulation-mission-status'; transport.append(statusHost); simulation.prepend(transport);
    const agentSection = $('#agent-selection').closest('section'); transport.after(agentSection);
    for (const id of ['mission-metrics', 'mission-costs', 'mission-inspection']) simulation.append($(`#${id}`).closest('section'));
    simulation.append($('[data-delivery-layer]').closest('section'));
    const ab = $('#ab-duration').closest('section'); ab.id = 'workspace-ab'; ab.dataset.workspaceScopes = 'spatial';
    const abDetails = node('details'); abDetails.open = true; abDetails.append(node('summary', 'Single-seed A/B runs & iteration'), ...ab.childNodes); ab.append(abDetails); optimization.append(ab);
    const capture = node('section'); capture.dataset.workspaceScopes = 'spatial'; capture.append(node('h2', 'Use the current mission for A/B'), $('#mission-capture-a'), node('p', 'Capture this frozen mission, then duplicate A, edit B and compare before choosing the next iteration.', 'section-note')); ab.before(capture);
    $('#fleet-mode').closest('section').dataset.workspaceScopes = 'optimization'; $('#fleet-results').dataset.workspaceScopes = 'optimization results'; $('#fleet-spatial-section').dataset.workspaceScopes = 'spatial';
    const runFooter = node('div', '', 'panel-footer work-run-footer'); runFooter.dataset.workspaceScopes = 'optimization results spatial'; runFooter.append($('#fleet-run'), $('#fleet-cancel'), $('#fleet-view'), $('#fleet-progress')); $('#optimization-panel').append(runFooter);
    const retention = $('#compare-run').closest('section'); retention.dataset.workspaceScopes = 'results'; optimization.append(retention);
    const extraSettings = $('#sim-radius').closest('section'), details = node('details'); details.append(node('summary', 'Perception & free-exploration settings'), ...extraSettings.childNodes); extraSettings.append(details);
    const freeTransport = $('.transport'); transport.prepend($('#sim-clock')); details.append(node('p', 'Free exploration transport · separate from a delivery mission.', 'section-note'), freeTransport);
    const simulationFooter = $('#inspector-panel .panel-footer') || node('div'); simulationFooter.className = 'panel-footer simulation-footer'; simulationFooter.replaceChildren($('#sim-clock'), $('#mission-pause').parentElement); $('#inspector-panel').append(simulationFooter);
    const legacyMetrics = $('#sim-metrics').closest('section'), metricsDetails = node('details'); metricsDetails.append(node('summary', 'Exploration diagnostics'), ...legacyMetrics.childNodes); legacyMetrics.append(metricsDetails);
    const quick = node('details'); quick.id = 'quick-start'; quick.append(node('summary', 'Quick Start · five steps'));
    const steps = node('ol'); for (const [mode, text] of [['mission', 'Generate a delivery mission.'], ['simulation', 'Start delivery, observe and inspect robots.'], ['optimization', 'Compare fleet configurations.'], ['spatial', 'Prepare or edit Environment B.'], ['results', 'Inspect evidence and export; select A/B in Spatial Design.']]) { const li = node('li'), button = node('button', text); button.dataset.workTarget = mode; li.append(button); steps.append(li); } quick.append(steps); mission.prepend(quick);
    // Remove outdated free-exploration instructions from the mission definition form.
    for (const paragraph of missionSection.querySelectorAll(':scope > p')) if (!paragraph.id) paragraph.remove();
    const configNote = node('p', '', 'section-note'); configNote.id = 'mission-config-note'; missionSection.prepend(node('p', 'Generate fixes addresses and assumptions. Editing the form requires Generate again. Two Explorers accompany the Couriers.', 'section-note'), configNote);
    for (const type of ['input', 'change']) document.addEventListener(type, event => { if (event.target.id?.startsWith('mission-') || event.target.id?.startsWith('fleet-')) this.refreshContext(); });
    for (const button of document.querySelectorAll('button[data-work-mode]')) {
      button.addEventListener('click', () => this.show(button.dataset.workMode));
      button.addEventListener('keydown', event => { const modes = [...document.querySelectorAll('button[data-work-mode]')], index = modes.indexOf(button); let next; if (event.key === 'ArrowRight') next = (index + 1) % modes.length; if (event.key === 'ArrowLeft') next = (index + modes.length - 1) % modes.length; if (event.key === 'Home') next = 0; if (event.key === 'End') next = modes.length - 1; if (next !== undefined) { event.preventDefault(); modes[next].focus(); this.show(modes[next].dataset.workMode); } });
    }
    document.addEventListener('click', event => { const target = event.target.closest?.('[data-work-target]'); if (target) { this.show(target.dataset.workTarget); $('#help-dialog').close?.(); } });
    $('#assumptions-open').addEventListener('click', () => this.assumptions());
    $('#data-close').addEventListener('click', () => $('#data-dialog').close());
    $('#mission-start').addEventListener('click', () => { if (delivery.running) this.show('simulation'); });
    $('#fleet-view').addEventListener('click', () => this.show('results'));
    fleet.onActivity = () => { this.refreshFooter(); this.refreshContext(); };
    panels.onWorkMode = mode => this.show(mode);
    const mapOptions = node('details'); mapOptions.className = 'map-options'; mapOptions.append(node('summary', 'Map'), $('#zoom-active'), $('#fullscreen')); $('.top-actions').append(mapOptions);
    this.show('mission');
  }
  show(mode) {
    if (!['mission', 'simulation', 'optimization', 'spatial', 'results'].includes(mode)) return;
    const previous = this.mode; this.mode = mode; document.body.dataset.workMode = mode;
    for (const button of document.querySelectorAll('button[data-work-mode]')) { const active = button.dataset.workMode === mode; button.setAttribute('aria-selected', String(active)); button.tabIndex = active ? 0 : -1; }
    for (const section of document.querySelectorAll('[data-workspace-scopes]')) section.hidden = !section.dataset.workspaceScopes.split(' ').includes(mode);
    const panel = mode === 'mission' ? 'mission' : mode === 'simulation' ? 'inspector' : 'optimization';
    if (previous !== mode || $(`#${panel}-panel`).hidden) { for (const id of ['editor', 'inspector', 'mission', 'optimization']) this.panels.setOpen(id, false); this.panels.setOpen(panel, true); if (previous !== mode) $(`#${panel}-panel .panel-body`).scrollTop = 0; }
    $('#optimization-panel .panel-handle h2').textContent = ({ optimization: 'Fleet Optimization', spatial: 'Spatial Design', results: 'Measured Results' })[mode] || 'Fleet Optimization';
    $('#inspector-panel .panel-handle h2').textContent = 'Simulation & knowledge';
    (mode === 'simulation' ? $('#simulation-mission-status') : this.missionFooter).append($('#mission-status'));
    this.fleet.onMode = next => this.show(next); this.delivery.onMode = next => this.show(next); this.refreshFooter(); this.refreshContext();
  }
  refreshContext() {
    const note = $('#mission-config-note'); if (!note) return;
    const form = this.delivery.config(), prepared = this.delivery.plan?.mission.config, changed = prepared && Object.keys(form).some(key => (prepared[key] ?? (key === 'distribution' ? 'uniform' : undefined)) !== form[key]);
    note.textContent = this.fleet.busy || this.fleet.auxiliary ? 'A controlled calculation is active. Finish or cancel it before defining a new mission.' : this.delivery.settingsLocked ? 'Matched-study settings are locked. In Optimization, choose new demand under Demand / assumptions to edit them.' : changed ? 'Form changed: Generate Mission applies it. Start Delivery still uses the prepared frozen mission.' : '';
  }
  refreshFooter() {
    const footer = $('.work-run-footer'); footer.hidden = !['optimization', 'spatial', 'results'].includes(this.mode) || this.mode !== 'optimization' && !this.fleet.busy && !this.fleet.auxiliary && !this.fleet.loadingFocus;
    $('#fleet-run').hidden = this.mode !== 'optimization'; $('#fleet-view').hidden = this.mode === 'results';
    $('button[data-work-mode=optimization]').textContent = this.fleet.busy ? 'Optimization •' : 'Optimization';
  }
  assumptions() {
    const config = this.delivery.displayMission()?.config || this.delivery.plan?.mission.config || this.delivery.config(), host = $('#data-assumptions'); host.replaceChildren();
    const rows = [['Actual source data', `NYC Parks Properties · ${PARK_PROFILE.neighborhoodParks}/${PARK_PROFILE.total} selected Manhattan records; snapshot ${PARK_PROFILE.snapshotDate}.`], ['Transformation', 'Category-count ratio → optional random park-block probability. Not park area, GIS shapes or traffic.'], ['Delivery demand', 'Synthetic seeded building-associated doorsteps and package IDs.'], ['Movement', `${PROFILES.courier.speed} cells/s before terrain costs; 0.2 s simulation steps; no meter conversion.`], ['Capacity', `${config.capacity} packages per Courier in ${this.delivery.plan ? 'the active frozen mission' : 'the current form'}.`], ['Operating cost', `${config.activationCost}/activated Courier + ${config.distanceCost}/actual step + ${config.workingTimeCost}/working second.`], ['Spatial intervention cost', 'Optional, separate one-time illustrative charge. Combined = one mission + one design intervention.'], ['Interpretation', 'An abstract design experiment, not a calibrated prediction of NYC deliveries.']];
    for (const [label, value] of rows) { const row = node('div'); row.append(node('dt', label), node('dd', value)); host.append(row); }
    $('#data-dialog').showModal();
  }
}
