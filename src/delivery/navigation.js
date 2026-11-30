import { observedYield } from '../real-city/navigation.js';
import { planPath as findPath, planFrontier as findFrontier } from '../real-city/hybrid.js';
import { neighbors, walkable, traversalCost, positionOf, PROFILES, knownConnection, observedOccupancy } from '../agents/nav.js';
import { searchRoute, recordPlan, sameRoute } from '../agents/planning-metrics.js';

/** Delivery extension of the existing memory-only planner; physics stays in AgentSimulation. */
export function navigateDelivery(agent, target, updates, { time, dt }, event) {
  const memory = agent.memory, state = agent.delivery, here = agent.position.y * memory.width + agent.position.x;
  const occupied = observedOccupancy(agent,[...Object.values(state.rememberedOccupants).map(occupant => occupant.index), ...agent.seenOccupants.map(other => other.position.y * memory.width + other.position.x)]);
  const key = `${state.tripSerial}:${state.phase}:${target.id}`, previous = [...agent.path];
  const invalid = agent.path.some((index,n) => !walkable(memory.cells[index]) || !knownConnection(memory,n ? agent.path[n-1] : here,index));
  const goalChanged = agent.navigationKey !== null && agent.navigationKey !== key;
  const costChanged = agent.path.some(index => updates.terrainChanged.has(index));
  const occupiedRoute = (memory.hybridNavigation?agent.path.slice(0,Math.ceil(12/(memory.cellSizeMeters||1))):agent.path).some(index => occupied.has(index));
  const decisionPolicy = !!state.evaluation;
  const requestedReplan = !!state.policyReplan; state.policyReplan = false;
  const reason = invalid ? 'obstacle' : goalChanged ? 'goal' : ((costChanged && !decisionPolicy) || requestedReplan) ? 'information' : occupiedRoute ? 'occupancy' : null;
  if (reason) {
    if (invalid) { agent.obstacleEncounters++; event('obstacle', `Observed terrain blocked the route toward ${target.id}.`, { cells: [...updates.terrainChanged] }); }
    if (reason === 'occupancy') event('occupancy', `An observed or recently remembered occupant blocks the route toward ${target.id}; evaluating an observed detour.`, { cells: agent.path.filter(index => occupied.has(index)) });
    agent.path = [];
  }
  const learned = updates.newTraversable.size || updates.terrainChanged.size;
  if (!decisionPolicy && agent.path.length && learned && time >= state.nextOptimization && agent.goal?.index === target.index) {
    state.nextOptimization = time + (memory.hybridNavigation?10:1);
    const improved = searchRoute(agent, () => findPath(memory, here, target.index, { blocked: occupied }));
    const oldCost = agent.path.reduce((sum, index) => sum + traversalCost(memory.cells[index]), 0);
    if (improved && improved.cost + 1e-8 < oldCost && !sameRoute(agent.path, improved.route.slice(1))) {
      recordPlan(agent, { previous: agent.path, next: improved.route.slice(1), reason: 'information', time, goalKey: key, observed: [...updates.terrainChanged, ...updates.newTraversable] });
      agent.path = improved.route.slice(1); event('route', `Observed space offers a cheaper route toward ${target.id}.`, { oldCost, newCost: improved.cost });
    }
  }
  if (!agent.path.length && (learned || reason || state.occupancyChanged || time >= state.retryAt)) {
    agent.plans++;
    let plan = searchRoute(agent, () => findPath(memory, here, target.index, { blocked: occupied }));
    const direct = !!plan;
    if (!plan) plan = searchRoute(agent, () => findFrontier(memory, here, { blocked: occupied, address: target.index }));
    agent.goal = plan ? { id: target.id, kind: direct ? target.kind : 'frontier toward address', index: plan.route.at(-1) } : { ...target };
    agent.intendedGoal = target.id; agent.routeGoal = direct ? target.id : null;
    agent.path = plan ? plan.route.slice(1) : [];
    recordPlan(agent, { previous, next: agent.path, reason, time, goalKey: key, observed: [...updates.terrainChanged] });
    state.retryAt = time + 2;
    if (direct && agent.trip?.useLandmarks && memory.landmarks.has(target.id) && !agent.reusedThisTrip.has(target.id)) {
      const place = memory.landmarks.get(target.id);
      if (place.foundAt < agent.trip.startedAt) { agent.landmarkReuse++; agent.reusedThisTrip.add(target.id); }
    }
  }
  if (!agent.path.length) {
    agent.heading = (agent.heading + Math.PI / 2) % (2 * Math.PI);
    state.state = 'Waiting'; state.waitingTime += dt; agent.status = `Waiting · no observed route/frontier toward ${target.id}`;
    if(memory.metricNavigationVersion===2)return observedYield(agent,time);
    return null;
  }
  let next = agent.path[0];
  if (occupied.has(next)) {
    state.state = 'Waiting'; state.waitingTime += dt; agent.wait += dt; agent.status = `Waiting for a visible occupant toward ${target.id}`;
    if (decisionPolicy || agent.wait < 1) return null;
    const options = neighbors(here, memory.width, memory.height).filter(index => walkable(memory.cells[index]) && knownConnection(memory,here,index) && !occupied.has(index));
    options.sort((a, b) => Number(a === agent.trail.at(-2)?.index) - Number(b === agent.trail.at(-2)?.index) || a - b);
    const old = [...agent.path]; agent.path = options.length ? [options[(agent.recoveries++ + Number(agent.id.split('-')[1])) % options.length]] : [];
    recordPlan(agent, { previous: old, next: agent.path, reason: 'occupancy', time });
    if (!agent.path.length) return null;
    next = agent.path[0]; event('yield', `Visible passage occupied; taking an observed sidestep toward ${target.id}.`, { index: next });
  }
  const point = positionOf(next, memory.width);
  agent.heading = Math.atan2(point.y - agent.position.y, point.x - agent.position.x);
  agent.credit = Math.min(1.5, agent.credit + dt * (agent.speedCellsPerSecond ?? PROFILES.courier.speed) / traversalCost(memory.cells[next]));
  state.state = reason ? 'Replanning' : state.phase === 'to-depot' || state.phase === 'parking' ? 'Returning to depot' : 'Traveling';
  agent.status = `${state.state} · ${target.id} · cargo ${state.cargo.length}/${state.cargoCapacity}`;
  return agent.credit >= 1 ? next : null;
}
