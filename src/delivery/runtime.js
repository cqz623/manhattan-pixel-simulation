import { evaluateDeliveryDecision } from './decision-policy.js';
import { allocateDeliveryPackages, deliverySequence, estimateDeliveryTravel } from './allocation.js';
import { navigateDelivery } from './navigation.js';

export function operatingCost({ activatedRobots, distance, workingTime }, config) {
  const activation = activatedRobots * config.activationCost, movement = distance * config.distanceCost, work = workingTime * config.workingTimeCost;
  return { activation, movement, work, total: activation + movement + work };
}

/** Mission ledger extends existing Couriers; it has no world/terrain reference. */
export class DeliveryRuntime {
  constructor(plan, agents) {
    this.definition = structuredClone(plan.mission); this.config = this.definition.config; this.width = plan.width;
    this.households = new Map(this.definition.households.map(household => [household.id, { ...household, deliveredPackages: 0, assignedRobots: [], completedAt: null }]));
    this.packages = new Map(this.definition.packages.map(parcel => [parcel.id, { ...parcel }]));
    this.robots = agents.filter(agent => agent.type === 'courier');
    this.status = 'running'; this.finished = false; this.finalPackageTime = null; this.completionTime = null; this.fleetReturnedAt = null; this.endedAt = null;
    this.at = new Map([...this.households.values()].map(household => [household.index, household]));
    const assignments = allocateDeliveryPackages([...this.packages.values()], [...this.households.values()], this.robots, this.config, this.definition.depot.index);
    for (const robot of this.robots) {
      const assigned = assignments.get(robot.id);
      robot.delivery = { state: assigned.length ? 'Idle' : 'Completed', phase: 'to-depot', cargoCapacity: this.config.capacity, cargo: [], assignedPackages: assigned, assignedHouseholds: [...new Set(assigned.map(id => this.packages.get(id).householdId))], sequence: [], destination: null, service: null, workingTime: 0, waitingTime: 0, completedPackages: 0, returnTrips: 0, completed: !assigned.length, activated: !!assigned.length, tripSerial: 0, retryAt: 0, nextOptimization: 0, nextSequenceCheck: 0, rememberedOccupants: {}, occupancyChanged: false, decisions: [] };
      this.event(robot, 'assignment', assigned.length ? `${assigned.length} packages assigned using ${this.config.allocation} allocation; capacity ${this.config.capacity}.` : 'No packages assigned; robot remains inactive.', { packageIds: [...assigned] }, 0);
    }
    for (const household of this.households.values()) household.assignedRobots = [...new Set([...this.packages.values()].filter(parcel => parcel.householdId === household.id).map(parcel => parcel.assignedRobot))];
  }
  event(robot, kind, explanation, details, time) { robot.delivery.decisions.push({ time, kind, explanation, ...details }); }
  observation(observation) {
    return { ...observation, cells: observation.cells.map(cell => {
      const household = this.at.get(cell.index);
      if (household) return { ...cell, semantic: 'destination', placeId: household.id };
      if (cell.index === this.definition.depot.index) return { ...cell, semantic: 'depot', placeId: this.definition.depot.id };
      return cell;
    }) };
  }
  pending(robot) { return robot.delivery.assignedPackages.filter(id => this.packages.get(id).status === 'assigned'); }
  startLoading(robot, time) {
    const state = robot.delivery, ids = this.pending(robot).slice(0, state.cargoCapacity);
    if (!ids.length) { state.phase = 'parking'; return; }
    state.tripSerial++;
    robot.memory.startTrip(this.config.useLandmarks); robot.reusedThisTrip.clear();
    robot.trip = { number: state.tripSerial, startedAt: time, useLandmarks: this.config.useLandmarks, distance: robot.distance, energy: robot.energy, travelCost: robot.travelCost, reuse: robot.landmarkReuse, replans: robot.replans, packageIds: [...ids], households: [] };
    state.service = { kind: 'loading', ids, until: time + ids.length * this.config.loadingSeconds };
    state.state = 'Loading'; robot.path = []; robot.goal = null;
    this.event(robot, 'loading', `Loading ${ids.length} assigned packages at ${this.definition.depot.id}.`, { packageIds: [...ids], duration: ids.length * this.config.loadingSeconds }, time);
  }
  finishService(robot, time) {
    const state = robot.delivery, service = state.service; state.service = null;
    if (service.kind === 'loading') {
      for (const id of service.ids) {
        const parcel = this.packages.get(id);
        if (parcel.status !== 'assigned' || parcel.assignedRobot !== robot.id) throw new Error('Invalid package loading transition.');
        parcel.status = 'loaded'; parcel.loadedAt = time; state.cargo.push(id);
      }
      state.sequence = deliverySequence(robot, state.cargo, this.packages, this.households, this.config.routing); state.phase = 'delivery';
      this.event(robot, 'sequence', `Loaded ${state.cargo.length} packages; visit order ${state.sequence.join(', ')} using ${this.config.routing} routing.`, { sequence: [...state.sequence] }, time);
    } else {
      const household = this.households.get(service.householdId);
      for (const id of service.ids) {
        const parcel = this.packages.get(id);
        if (!state.cargo.includes(id) || parcel.status === 'delivered' || parcel.assignedRobot !== robot.id) throw new Error('Invalid or duplicate package delivery.');
        parcel.status = 'delivered'; parcel.deliveredAt = time; state.completedPackages++; robot.deliveries++;
        household.deliveredPackages++; robot.memory.deliveries.push({ packageId: id, householdId: household.id, completedAt: time });
      }
      if (household.deliveredPackages === household.requestedPackages) household.completedAt = time;
      state.cargo = state.cargo.filter(id => !service.ids.includes(id)); state.sequence = state.sequence.filter(id => id !== household.id);
      robot.completedVisits++; robot.trip.households.push(household.id);
      this.event(robot, 'delivery', `Delivered ${service.ids.length} packages to ${household.id}; household ${household.deliveredPackages}/${household.requestedPackages}.`, { householdId: household.id, packageIds: [...service.ids] }, time);
      if (!state.cargo.length) { state.phase = 'to-depot'; this.event(robot, 'return', `Cargo exhausted after ${robot.trip.households.length} household visits; returning to ${this.definition.depot.id}.`, {}, time); }
    }
    state.retryAt = 0;
  }
  finishBatch(robot, time) {
    const state = robot.delivery, trip = robot.trip;
    if (!trip) return;
    robot.trips.push({ number: trip.number, type: 'courier', useLandmarks: trip.useLandmarks, startedAt: trip.startedAt, completedAt: time, time: +(time - trip.startedAt).toFixed(6), distance: robot.distance - trip.distance, energy: robot.energy - trip.energy, weightedCost: robot.travelCost - trip.travelCost, landmarkReuse: robot.landmarkReuse - trip.reuse, replans: robot.replans - trip.replans, manhattanDistance: null, destinationId: null, packageIds: [...trip.packageIds], householdIds: [...trip.households] });
    state.returnTrips++; robot.trip = null;
    this.event(robot, 'depot', `Returned to ${this.definition.depot.id}; ${this.pending(robot).length} assigned packages remain to load.`, {}, time);
  }
  think(robot, observation, context) {
    const { time, dt } = context, state = robot.delivery, memory = robot.memory;
    const updates = memory.observe(observation, time); robot.visible = observation.visible; robot.seenOccupants = observation.occupants;
    const observed = new Map(observation.occupants.map(occupant => [occupant.id, occupant.position.y * memory.width + occupant.position.x]));
    state.occupancyChanged = false;
    for (const [id, remembered] of Object.entries(state.rememberedOccupants)) if (time - remembered.observedAt > 30 || observation.visible.has(remembered.index) && observed.get(id) !== remembered.index) { delete state.rememberedOccupants[id]; state.occupancyChanged = true; }
    for (const [id, index] of observed) { if (state.rememberedOccupants[id]?.index !== index) state.occupancyChanged = true; state.rememberedOccupants[id] = { index, observedAt: time }; }
    if (state.completed) { robot.status = state.activated ? 'Completed · returned to depot staging' : 'Idle · no assignment'; return null; }
    state.workingTime += dt;
    const event = (kind, text, details = {}) => this.event(robot, kind, text, details, time);
    if (state.service) {
      state.state = state.service.kind === 'loading' ? 'Loading' : 'Delivering'; robot.status = `${state.state} · service until ${state.service.until.toFixed(1)} s`;
      if (time + 1e-8 < state.service.until) return null;
      this.finishService(robot, time);
    }
    const here = robot.position.y * memory.width + robot.position.x;
    if (state.phase === 'to-depot' && here === this.definition.depot.index) {
      this.finishBatch(robot, time);
      if (this.pending(robot).length) {
        this.startLoading(robot, time);
        if (state.service.until > time + 1e-8) return null;
        this.finishService(robot, time);
      } else { state.phase = 'parking'; robot.path = []; }
    }
    if (state.phase === 'parking' && here === robot.home) {
      state.state = 'Completed'; state.completed = true; state.destination = null; robot.path = []; robot.goal = null;
      event('completed', `All ${state.completedPackages} assigned packages delivered; robot returned through the depot to staging.`, {}); return null;
    }
    if (state.phase === 'delivery' && this.config.routing === 'intelligent' && state.sequence.length > 1 && (updates.newTraversable.size || updates.terrainChanged.size) && time >= state.nextSequenceCheck) {
      state.nextSequenceCheck = time + 2;
      const sequence = deliverySequence(robot, state.cargo, this.packages, this.households, 'intelligent');
      const old = this.households.get(state.sequence[0]), next = this.households.get(sequence[0]);
      const oldEstimate = estimateDeliveryTravel(robot, here, old.index), nextEstimate = estimateDeliveryTravel(robot, here, next.index);
      if (next.id !== old.id && nextEstimate.cost + 1e-8 < oldEstimate.cost) {
        state.sequence = sequence;
        event('sequence', `${next.id} now has a lower estimated travel cost than ${old.id}; delivery sequence updated.`, { old: old.id, next: next.id, oldEstimate, nextEstimate, observed: [...updates.terrainChanged, ...updates.newTraversable] });
      }
    }
    const household = state.phase === 'delivery' ? this.households.get(state.sequence[0]) : null;
    let target = household ? { id: household.id, kind: 'household', index: household.index } : state.phase === 'parking' ? { id: `staging ${robot.id}`, kind: 'staging', index: robot.home } : { ...this.definition.depot, kind: 'depot' };
    if (this.config.routing === 'decision' && here !== target.index && (time >= (state.nextDecision || 0) || state.lastDecisionTarget !== target.id)) {
      state.nextDecision = time + 2; state.lastDecisionTarget = target.id;
      const evaluation = evaluateDeliveryDecision(robot, target, this, time);
      state.evaluation = evaluation;
      event('decision', `${evaluation.selected}: ${evaluation.reason}`, { evaluation });
      if (evaluation.selected === 'reorder') {
        state.sequence = evaluation.sequence;
        const next = this.households.get(state.sequence[0]); target = { id: next.id, kind: 'household', index: next.index };
      }
      if (['replan', 'reorder'].includes(evaluation.selected)) state.policyReplan = true;
      if (evaluation.selected === 'wait') state.policyWaitUntil = time + 1;
    }
    if (this.config.routing === 'decision' && time < (state.policyWaitUntil || 0)) {
      state.waitingTime += dt; state.state = 'Waiting'; robot.status = 'Decision policy · observing temporary occupancy'; return null;
    }
    state.destination = target.id;
    if (household && here === household.index) {
      const ids = state.cargo.filter(id => this.packages.get(id).householdId === household.id);
      state.service = { kind: 'delivery', householdId: household.id, ids, until: time + ids.length * this.config.deliverySeconds };
      state.state = 'Delivering'; robot.path = []; robot.goal = { ...target };
      if (state.service.until <= time + 1e-8) this.finishService(robot, time);
      return null;
    }
    return navigateDelivery(robot, target, updates, context, event);
  }
  moved(robot, time) {
    for (const id of robot.delivery.cargo) { const parcel = this.packages.get(id); if (parcel.status === 'loaded') { parcel.status = 'in transit'; parcel.departedAt = time; } }
  }
  blocked(robot, time, dt) {
    robot.delivery.waitingTime += dt; robot.delivery.state = 'Waiting'; robot.delivery.retryAt = 0;
    this.event(robot, 'blocked', `A physical move toward ${robot.delivery.destination} was rejected; observing before replanning.`, { index: robot.position.y * this.width + robot.position.x }, time);
  }
  finishStep(time) {
    const delivered = [...this.packages.values()].filter(parcel => parcel.status === 'delivered');
    if (delivered.length === this.packages.size && this.finalPackageTime === null) this.finalPackageTime = Math.max(...delivered.map(parcel => parcel.deliveredAt));
    if (this.finalPackageTime !== null && this.robots.every(robot => robot.delivery.completed)) {
      this.status = 'completed'; this.finished = true; this.completionTime = this.finalPackageTime; this.fleetReturnedAt = time; this.endedAt = time;
    } else if (time + 1e-8 >= this.config.deadlineMinutes * 60) { this.status = 'incomplete'; this.finished = true; this.endedAt = time; }
  }
  metrics(time) {
    const delivered = [...this.packages.values()].filter(parcel => parcel.status === 'delivered'), states = this.robots.map(robot => robot.delivery);
    const distanceSteps = this.robots.reduce((sum, robot) => sum + robot.distance, 0), distance = distanceSteps * (this.definition.cellSizeMeters || 1), workingTime = states.reduce((sum, state) => sum + state.workingTime, 0);
    const activatedRobots = states.filter(state => state.activated).length, cost = operatingCost({ activatedRobots, distance, workingTime }, this.config);
    return { ...(this.definition.cellSizeMeters ? { distanceSteps, distanceMeters: distance, cellSizeMeters: this.definition.cellSizeMeters } : {}), status: this.status, feasible: this.status === 'completed', totalHouseholds: this.households.size, completedHouseholds: [...this.households.values()].filter(household => household.completedAt !== null).length,
      totalPackages: this.packages.size, deliveredPackages: delivered.length, remainingPackages: this.packages.size - delivered.length, completion: delivered.length / this.packages.size,
      fleetSize: this.robots.length, activeRobots: states.filter(state => state.activated && !state.completed).length, activatedRobots,
      elapsed: time, distance, workingTime, waitingTime: states.reduce((sum, state) => sum + state.waitingTime, 0), replans: this.robots.reduce((sum, robot) => sum + robot.replans, 0),
      returnTrips: states.reduce((sum, state) => sum + state.returnTrips, 0), finalPackageTime: this.finalPackageTime, completionTime: this.completionTime, fleetReturnedAt: this.fleetReturnedAt, endedAt: this.endedAt,
      averagePackageTime: delivered.length ? delivered.reduce((sum, parcel) => sum + parcel.deliveredAt, 0) / delivered.length : null,
      cost, costPerDeliveredPackage: delivered.length ? cost.total / delivered.length : null };
  }
  snapshot(time) {
    return { ...this.metrics(time), config: structuredClone(this.config), depot: structuredClone(this.definition.depot), households: structuredClone([...this.households.values()]), packages: structuredClone([...this.packages.values()]),
      robots: this.robots.map(robot => ({ id: robot.id, position: { ...robot.position }, path: [...robot.path], distance: robot.distance, ...structuredClone(robot.delivery) })) };
  }
}

export function auditDelivery(runtime) {
  const parcels = [...runtime.packages.values()], cargo = runtime.robots.flatMap(robot => robot.delivery.cargo);
  if (parcels.length !== runtime.definition.packages.length || new Set(parcels.map(parcel => parcel.id)).size !== parcels.length) throw new Error('Package conservation failed.');
  if (new Set(cargo).size !== cargo.length) throw new Error('Package loaded by multiple robots.');
  for (const robot of runtime.robots) {
    if (robot.delivery.cargo.length > robot.delivery.cargoCapacity) throw new Error('Cargo capacity exceeded.');
    for (const id of robot.delivery.assignedPackages) if (runtime.packages.get(id)?.assignedRobot !== robot.id) throw new Error('Inconsistent assignment.');
    for (const id of robot.delivery.cargo) if (runtime.packages.get(id)?.assignedRobot !== robot.id) throw new Error('Cargo owner mismatch.');
  }
  for (const parcel of parcels) {
    if (!['pending', 'assigned', 'loaded', 'in transit', 'delivered'].includes(parcel.status)) throw new Error('Invalid package status.');
    if (['loaded', 'in transit'].includes(parcel.status) !== cargo.includes(parcel.id)) throw new Error('Cargo and package state disagree.');
    if ((parcel.status === 'delivered') !== (parcel.deliveredAt !== null)) throw new Error('Delivery timestamp and state disagree.');
  }
  for (const household of runtime.households.values()) if (household.deliveredPackages !== parcels.filter(parcel => parcel.householdId === household.id && parcel.status === 'delivered').length) throw new Error('Household completion mismatch.');
  return true;
}
