import { planPath as findPath } from '../real-city/hybrid.js';
import { traversalCost, walkable, observedOccupancy } from '../agents/nav.js';
import { manhattan } from './mission.js';
import { deliverySequence } from './allocation.js';

/** No world argument: estimates use private observed cells and public assigned addresses only. */
export function evaluateDeliveryDecision(robot, target, runtime, time, threshold = 5) {
  const state = robot.delivery, memory = robot.memory, here = robot.position.y * memory.width + robot.position.x, config = runtime.config;
  const occupied = observedOccupancy(robot,Object.values(state.rememberedOccupants).map(other => other.index));
  const estimate = (from, to, blocked = occupied) => {
    const route = findPath(memory, from, to, { blocked });
    return route ? { cost: route.cost, distance: route.route.length - 1, uncertainty: 0, basis: 'observed route' } : { cost: manhattan(from, to, memory.width), distance: manhattan(from, to, memory.width), uncertainty: 1, basis: 'public address lower bound; route unknown' };
  };
  const routeValid = robot.path.length && robot.path.every(index => walkable(memory.cells[index])) && robot.intendedGoal === target.id;
  const remainder = routeValid ? estimate(robot.path.at(-1), target.index) : null;
  const current = routeValid ? { cost: robot.path.reduce((sum, index) => sum + traversalCost(memory.cells[index]), 0) + remainder.cost, distance: robot.path.length + remainder.distance, uncertainty: remainder.uncertainty, basis: 'current observed path + estimated address remainder' } : null;
  const sequenceEstimate = (sequence, first) => {
    let from = target.index, cost = first.cost, distance = first.distance, uncertainty = first.uncertainty;
    if (sequence?.length) {
      from = runtime.households.get(sequence[0]).index;
      for (const id of sequence.slice(1)) { const to = runtime.households.get(id).index, next = estimate(from, to); cost += next.cost; distance += next.distance; uncertainty += next.uncertainty; from = to; }
      const back = estimate(from, runtime.definition.depot.index); cost += back.cost; distance += back.distance; uncertainty += back.uncertainty;
    }
    return { cost, distance, uncertainty };
  };
  const serviceSeconds = state.cargo.length * config.deliverySeconds;
  const candidates = [];
  function action(id, first, sequence = state.phase === 'delivery' ? state.sequence : [], waitSeconds = 0, available = true, reason = '') {
    const total = sequenceEstimate(sequence, first), travelSeconds = total.cost / (robot.speedCellsPerSecond ?? 2.5);
    const remainingSeconds = travelSeconds + serviceSeconds + waitSeconds;
    const deadlineRisk = Math.max(0, time + remainingSeconds - config.deadlineMinutes * 60);
    const movementCost = total.distance * (robot.cellSizeMeters ?? 1) * config.distanceCost, waitingCost = waitSeconds * config.workingTimeCost;
    const uncertaintyPenalty = total.uncertainty * 5;
    // Explicit illustrative score: seconds + numeric cost units + 2×lateness + uncertainty.
    const score = remainingSeconds + movementCost + remainingSeconds * config.workingTimeCost + deadlineRisk * 2 + uncertaintyPenalty;
    candidates.push({ action: id, available, reason, remainingSeconds, travelSeconds, movementCost, waitingCost, waitSeconds, deadlineRisk, uncertainty: total.uncertainty, uncertaintyPenalty, distance: total.distance, score, basis: first.basis, sequence: [...sequence] });
  }
  const direct = estimate(here, target.index);
  action('continue', current || direct, undefined, 0, !!current, current ? '' : 'No valid active route');
  action('replan', direct);
  if (state.phase === 'delivery' && state.sequence.length > 1) {
    const sequence = deliverySequence(robot, state.cargo, runtime.packages, runtime.households, 'intelligent');
    const first = estimate(here, runtime.households.get(sequence[0]).index); action('reorder', first, sequence, 0, sequence[0] !== state.sequence[0], sequence[0] === state.sequence[0] ? 'Same first destination' : 'Loaded cargo only');
  }
  const obstructed = robot.path.some(index => occupied.has(index));
  action('wait', current || estimate(here, target.index, new Set()), undefined, 1, obstructed, obstructed ? 'One-second observation interval; clearance is not guaranteed' : 'No observed obstruction');
  if (state.phase !== 'delivery' && !state.cargo.length) action('return', direct, [], 0, true, 'Cargo empty or assignments complete; required depot/staging return');
  const baseline = candidates[0], valid = candidates.filter(candidate => candidate.available), best = [...valid].sort((a, b) => a.score - b.score || a.action.localeCompare(b.action))[0];
  let selected = baseline.available ? baseline : best;
  if (!baseline.available || baseline.score - best.score > threshold) selected = best;
  // An occupied path cannot be continued physically; compare known detour versus a short observation wait.
  if (obstructed && selected.action === 'continue') selected = valid.find(c => c.action === 'wait');
  const improvement = baseline.score - selected.score;
  for (const candidate of candidates) candidate.additionalDetour = candidate.distance - baseline.distance;
  return { time, objective: state.phase, destination: target.id, cargo: [...state.cargo], knownObstacles: memory.cells.filter(cell => cell && !walkable(cell)).length, threshold, alternatives: candidates, selected: selected.action, remainingSeconds: selected.remainingSeconds, improvement, scoreFormula: 'remaining seconds + movement units + working units + 2 × late seconds + 5 × unknown legs', reason: !baseline.available ? 'No valid active route; choose the lowest available estimated score.' : obstructed ? 'Observed occupancy requires a detour or a one-second observation wait.' : selected.action === 'continue' ? `No estimated score improvement exceeds ${threshold}.` : `Estimated score improves by ${improvement.toFixed(2)}, above threshold ${threshold}.`, sequence: selected.sequence };
}
